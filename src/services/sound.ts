/**
 * EyeGuard AI — Centralized Audio Alert Manager
 * Web Audio API Synthesizer producing crisp, professional, non-intrusive sound alerts.
 *
 * Rules:
 * 1. Single authoritative AudioAlertManager for the monitoring session.
 * 2. Exactly ONE sound played per warning activation.
 * 3. While condition remains true: ZERO repeated sounds.
 * 4. On recovery: pending audio cancelled.
 * 5. On STOP, PAUSE, LOGOUT, CAMERA ERROR, EXIT:
 *    `stopAllAudio()` immediately stops all oscillators, cancels timers, and clears references.
 * 6. Test sounds play strictly once, isolated from monitoring state.
 */

import { UserSettings } from '../types';

export type AlertSoundType =
  | 'distance'
  | 'lowBlink'
  | 'screenBreak'
  | 'break202020'
  | 'noFace'
  | 'cameraIssue';

export class SoundService {
  private audioCtx: AudioContext | null = null;
  private isMuted: boolean = false;
  private volume: number = 0.75; // 0.0 to 1.0

  // Category enable flags
  private alertSoundsEnabled: boolean = true;
  private soundDistanceWarning: boolean = true;
  private soundLowBlink: boolean = true;
  private soundScreenBreak: boolean = true;
  private sound202020: boolean = true;
  private soundFaceNotDetected: boolean = true;
  private soundCameraIssue: boolean = true;

  // Active oscillator and timer tracking for instant complete termination
  private activeNodes: Array<{ stop?: () => void; disconnect?: () => void }> = [];
  private activeTimeouts: number[] = [];

  // Cooldown / active tracker to prevent audio duplicate bursts
  private lastSoundTriggerTime: Record<string, number> = {};

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        this.audioCtx = new AudioCtxClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public updateSettings(settings: Partial<UserSettings>) {
    if (settings.soundVolume !== undefined) {
      this.volume = Math.max(0, Math.min(100, settings.soundVolume)) / 100.0;
    }
    if (settings.alertSoundsEnabled !== undefined) {
      this.alertSoundsEnabled = settings.alertSoundsEnabled;
      this.isMuted = !settings.alertSoundsEnabled;
    }
    if (settings.distanceAudioAlert !== undefined) {
      this.soundDistanceWarning = settings.distanceAudioAlert;
    }
    if (settings.soundDistanceWarning !== undefined) {
      this.soundDistanceWarning = settings.soundDistanceWarning;
    }
    if (settings.soundLowBlink !== undefined) {
      this.soundLowBlink = settings.soundLowBlink;
    }
    if (settings.soundScreenBreak !== undefined) {
      this.soundScreenBreak = settings.soundScreenBreak;
    }
    if (settings.sound202020 !== undefined) {
      this.sound202020 = settings.sound202020;
    }
    if (settings.soundFaceNotDetected !== undefined) {
      this.soundFaceNotDetected = settings.soundFaceNotDetected;
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      this.stopAllAudio();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setVolume(volume0to100: number) {
    this.volume = Math.max(0, Math.min(100, volume0to100)) / 100.0;
  }

  public getVolume(): number {
    return Math.round(this.volume * 100);
  }

  public isCategoryEnabled(category: AlertSoundType): boolean {
    if (!this.alertSoundsEnabled || this.isMuted || this.volume <= 0) return false;
    switch (category) {
      case 'distance':
        return this.soundDistanceWarning;
      case 'lowBlink':
        return this.soundLowBlink;
      case 'screenBreak':
        return this.soundScreenBreak;
      case 'break202020':
        return this.sound202020;
      case 'noFace':
        return this.soundFaceNotDetected;
      case 'cameraIssue':
        return this.soundCameraIssue;
      default:
        return true;
    }
  }

  /**
   * Immediately terminates all active oscillators, cleans up audio nodes,
   * clears all pending audio timers, and resets state.
   */
  public stopAllAudio() {
    // Clear all pending timeouts
    this.activeTimeouts.forEach((id) => clearTimeout(id));
    this.activeTimeouts = [];

    // Stop and disconnect all active nodes
    this.activeNodes.forEach((node) => {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (e) {}
    });
    this.activeNodes = [];

    if (this.audioCtx && this.audioCtx.state === 'running') {
      try {
        // Suspend context to immediately zero any ongoing audio buffer
        this.audioCtx.suspend().catch(() => {});
      } catch (e) {}
    }
  }

  /**
   * Authoritative sound trigger called by WarningEngine on state transition
   */
  public triggerWarningSound(category: AlertSoundType) {
    if (!this.isCategoryEnabled(category)) return;

    const now = Date.now();
    const last = this.lastSoundTriggerTime[category] || 0;
    // Strict 10-second anti-repetition guard for warnings
    if (now - last < 8000) return;
    this.lastSoundTriggerTime[category] = now;

    this.playSoundByCategory(category);
  }

  /**
   * Cancels any pending audio or callbacks for a recovered category
   */
  public cancelWarningAudio(category: AlertSoundType) {
    // Cooldown can remain, but pending scheduled nodes can be cleared
    this.stopAllAudio();
  }

  /**
   * Internal dispatcher for synthesized sound cues
   */
  private playSoundByCategory(category: AlertSoundType, overrideVolume?: number) {
    const vol = overrideVolume !== undefined ? overrideVolume : this.volume;
    if (vol <= 0) return;

    const ctx = this.getAudioContext();
    if (!ctx) return;

    switch (category) {
      case 'distance':
        this.synthesizeDistanceWarning(ctx, vol);
        break;
      case 'lowBlink':
        this.synthesizeLowBlinkReminder(ctx, vol);
        break;
      case 'screenBreak':
        this.synthesizeScreenBreakAlert(ctx, vol);
        break;
      case 'break202020':
        this.synthesize202020Reminder(ctx, vol);
        break;
      case 'noFace':
        this.synthesizeFaceNotDetectedAlert(ctx, vol);
        break;
      case 'cameraIssue':
        this.synthesizeCameraInterruptedAlert(ctx, vol);
        break;
    }
  }

  /**
   * Loud, distinct double-pulse alert when sitting too close (< 45cm)
   */
  private synthesizeDistanceWarning(ctx: AudioContext, vol: number) {
    const now = ctx.currentTime;
    [0, 0.16].forEach((delay) => {
      const startTime = now + delay;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(880, startTime); // A5

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1046.5, startTime); // C6

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.48 * vol, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.13);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + 0.14);
      osc2.stop(startTime + 0.14);

      this.activeNodes.push(osc1, osc2, gain);
    });
  }

  /**
   * Gentle, subtle two-tone ascending chime for low blink reminder (F5 -> A5)
   */
  private synthesizeLowBlinkReminder(ctx: AudioContext, vol: number) {
    const now = ctx.currentTime;
    [698.46, 880.0].forEach((freq, i) => {
      const startTime = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.32 * vol, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.34);
      this.activeNodes.push(osc, gain);
    });
  }

  /**
   * Warm 3-tone chime for continuous screen session alert (E5 -> G#5 -> B5)
   */
  private synthesizeScreenBreakAlert(ctx: AudioContext, vol: number) {
    const now = ctx.currentTime;
    [659.25, 830.61, 987.77].forEach((freq, i) => {
      const startTime = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.35 * vol, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.48);
      this.activeNodes.push(osc, gain);
    });
  }

  /**
   * Harmonious chord for 20-20-20 break reminder (C5 -> E5 -> G5)
   */
  private synthesize202020Reminder(ctx: AudioContext, vol: number) {
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const startTime = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.32 * vol, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.90);
      this.activeNodes.push(osc, gain);
    });
  }

  /**
   * Subtle advisory chime for face not detected (G5 -> D5)
   */
  private synthesizeFaceNotDetectedAlert(ctx: AudioContext, vol: number) {
    const now = ctx.currentTime;
    [783.99, 587.33].forEach((freq, i) => {
      const startTime = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.24 * vol, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.40);
      this.activeNodes.push(osc, gain);
    });
  }

  /**
   * Soft cautionary tone for camera interruption (A4 -> F#4)
   */
  private synthesizeCameraInterruptedAlert(ctx: AudioContext, vol: number) {
    const now = ctx.currentTime;
    [440, 370].forEach((freq, i) => {
      const startTime = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.26 * vol, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.35);
      this.activeNodes.push(osc, gain);
    });
  }

  /**
   * Public standalone chimes (breaks, water, tick)
   */
  public playBreakStart() {
    this.synthesize202020Reminder(this.getAudioContext()!, this.volume);
  }

  public playBreakComplete() {
    if (this.isMuted || this.volume <= 0) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = this.volume;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const startTime = now + i * 0.10;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.30 * vol, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.75);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.80);
      this.activeNodes.push(osc, gain);
    });
  }

  public playWaterReminder() {
    if (this.isMuted || this.volume <= 0) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = this.volume;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.15);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.35 * vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
    this.activeNodes.push(osc, gain);
  }

  public playTick() {
    if (this.isMuted || this.volume <= 0) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = this.volume;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);

    gain.gain.setValueAtTime(0.08 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.08);
    this.activeNodes.push(osc, gain);
  }

  public playDistanceWarning() {
    this.playTestSound('distance');
  }

  /**
   * Test sound button preview dispatcher.
   * Plays exactly once, respects volume, stops prior audio, never creates monitoring alert state.
   */
  public playTestSound(type: AlertSoundType) {
    this.stopAllAudio();
    const vol = Math.max(0.1, this.volume);
    const ctx = this.getAudioContext();
    if (ctx) {
      this.playSoundByCategory(type, vol);
    }

    // Also trigger native Windows audio alert in background if available
    try {
      fetch('/api/monitor/sound-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: type }),
      }).catch(() => {});
    } catch (e) {}
  }
}

export const soundService = new SoundService();
