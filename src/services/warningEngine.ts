/**
 * EyeGuard AI — Centralized Warning State Machine & Alert Engine
 * Single source of truth for all warning conditions, stability periods, active states,
 * cooldown timers, recovery conditions, and notification/audio transitions.
 *
 * Rules:
 * 1. A warning activates ONLY when its condition remains valid for the required stability duration.
 * 2. On activation: exactly ONE notification and ONE sound are dispatched.
 * 3. While condition remains true: ZERO additional sound or notification spam.
 * 4. On recovery: warning transitions to inactive, in-app banners are cleared, and pending audio is cancelled.
 * 5. Re-triggering requires a full cooldown period after condition occurs again.
 * 6. Stop / Pause / Logout / Reset immediately cancels all active warnings and pending timers.
 */

import { soundService, AlertSoundType } from './sound';
import { notificationService, NotificationType } from './notificationService';
import { CVMetrics } from './cvEngine';
import { UserSettings } from '../types';

export type WarningType =
  | 'VIEWING_DISTANCE'
  | 'LOW_BLINK_ACTIVITY'
  | 'SCREEN_TIME'
  | 'BREAK_20_20_20'
  | 'FACE_NOT_DETECTED'
  | 'CAMERA_ERROR';

export interface WarningDefinition {
  type: WarningType;
  notificationType: NotificationType;
  title: string;
  message: string;
  severity: 'warning' | 'info' | 'error';
  soundCategory: AlertSoundType;
  stabilityRequiredMs: number;
  cooldownMs: number;
}

export interface WarningRuntimeState {
  isActive: boolean;
  conditionMetStartTime: number; // 0 if condition currently false
  lastTriggeredTime: number; // timestamp when last triggered
}

export const WARNING_CONFIGS: Record<WarningType, WarningDefinition> = {
  VIEWING_DISTANCE: {
    type: 'VIEWING_DISTANCE',
    notificationType: 'TOO_CLOSE',
    title: 'EyeGuard AI\nViewing Distance Alert',
    message: 'You appear to be sitting too close (< 45cm) to the screen. Push monitor back or sit upright.',
    severity: 'warning',
    soundCategory: 'distance',
    stabilityRequiredMs: 1200, // 1.2s sustained proximity
    cooldownMs: 25000, // 25s cooldown before re-alerting if continuously bad
  },
  LOW_BLINK_ACTIVITY: {
    type: 'LOW_BLINK_ACTIVITY',
    notificationType: 'LOW_BLINK',
    title: 'EyeGuard AI\nBlink Activity Reminder',
    message: 'Your recent blink activity is low (< 10 bpm). Try blinking naturally to rehydrate tear film.',
    severity: 'warning',
    soundCategory: 'lowBlink',
    stabilityRequiredMs: 15000, // 15s sustained low blink
    cooldownMs: 90000, // 90s cooldown
  },
  SCREEN_TIME: {
    type: 'SCREEN_TIME',
    notificationType: 'LONG_SESSION',
    title: 'EyeGuard AI\nScreen Break Recommended',
    message: 'You have been working continuously for a long session. Consider taking a relaxing break.',
    severity: 'warning',
    soundCategory: 'screenBreak',
    stabilityRequiredMs: 1000,
    cooldownMs: 600000, // 10 mins
  },
  BREAK_20_20_20: {
    type: 'BREAK_20_20_20',
    notificationType: 'BREAK_20_20_20',
    title: 'EyeGuard AI\n20-20-20 Break Reminder',
    message: 'Look at an object 20 feet away for 20 seconds to relax your ciliary eye muscles.',
    severity: 'info',
    soundCategory: 'break202020',
    stabilityRequiredMs: 1000,
    cooldownMs: 300000, // 5 mins
  },
  FACE_NOT_DETECTED: {
    type: 'FACE_NOT_DETECTED',
    notificationType: 'NO_FACE',
    title: 'EyeGuard AI\nFace Not Detected',
    message: 'Face not detected for over 60 seconds. Please check your camera position and room lighting.',
    severity: 'info',
    soundCategory: 'noFace',
    stabilityRequiredMs: 60000, // 60s without face
    cooldownMs: 120000, // 2 mins
  },
  CAMERA_ERROR: {
    type: 'CAMERA_ERROR',
    notificationType: 'CAMERA_ISSUE',
    title: 'EyeGuard AI\nCamera Interrupted',
    message: 'Webcam video stream was interrupted. Please check your camera device.',
    severity: 'error',
    soundCategory: 'cameraIssue',
    stabilityRequiredMs: 500,
    cooldownMs: 60000,
  },
};

export class WarningEngine {
  private states: Record<WarningType, WarningRuntimeState> = {
    VIEWING_DISTANCE: { isActive: false, conditionMetStartTime: 0, lastTriggeredTime: 0 },
    LOW_BLINK_ACTIVITY: { isActive: false, conditionMetStartTime: 0, lastTriggeredTime: 0 },
    SCREEN_TIME: { isActive: false, conditionMetStartTime: 0, lastTriggeredTime: 0 },
    BREAK_20_20_20: { isActive: false, conditionMetStartTime: 0, lastTriggeredTime: 0 },
    FACE_NOT_DETECTED: { isActive: false, conditionMetStartTime: 0, lastTriggeredTime: 0 },
    CAMERA_ERROR: { isActive: false, conditionMetStartTime: 0, lastTriggeredTime: 0 },
  };

  private sessionStartTime: number = 0;
  private isMonitoringActive: boolean = false;
  private isPaused: boolean = false;
  private settings: Partial<UserSettings> = {};

  public startSession(settings?: Partial<UserSettings>) {
    this.sessionStartTime = Date.now();
    this.isMonitoringActive = true;
    this.isPaused = false;
    if (settings) {
      this.settings = settings;
    }
    this.resetAllStates();
  }

  public pause() {
    this.isPaused = true;
    soundService.stopAllAudio();
  }

  public resume() {
    this.isPaused = false;
  }

  public stopSession() {
    this.isMonitoringActive = false;
    this.isPaused = false;
    this.resetAllStates();
    soundService.stopAllAudio();
    notificationService.clearInAppAlert();
  }

  public updateSettings(settings: Partial<UserSettings>) {
    this.settings = { ...this.settings, ...settings };
  }

  public resetAllStates() {
    const types: WarningType[] = [
      'VIEWING_DISTANCE',
      'LOW_BLINK_ACTIVITY',
      'SCREEN_TIME',
      'BREAK_20_20_20',
      'FACE_NOT_DETECTED',
      'CAMERA_ERROR',
    ];
    for (const type of types) {
      this.states[type] = {
        isActive: false,
        conditionMetStartTime: 0,
        lastTriggeredTime: 0,
      };
    }
  }

  public getWarningState(type: WarningType): WarningRuntimeState {
    return this.states[type];
  }

  public isAnyWarningActive(): boolean {
    return Object.values(this.states).some((s) => s.isActive);
  }

  /**
   * Evaluates all real-time CV metrics and triggers or recovers warning states.
   * Called on every frame/sample from the authoritative monitoring loop.
   */
  public evaluateMetrics(metrics: CVMetrics, continuousSessionMinutes: number = 0) {
    if (!this.isMonitoringActive || this.isPaused) return;

    const now = Date.now();
    const sessionAgeMs = this.sessionStartTime > 0 ? now - this.sessionStartTime : 0;

    // 1. EVALUATE: VIEWING_DISTANCE (< 45cm with face detected)
    const isTooClose = metrics.faceDetected && metrics.estimatedDistanceCm > 0 && metrics.estimatedDistanceCm < 45.0;
    const isDistanceSafe = !metrics.faceDetected || metrics.estimatedDistanceCm >= 47.0; // 2cm hysteresis
    this.evaluateSingleWarning('VIEWING_DISTANCE', isTooClose, isDistanceSafe, now);

    // 2. EVALUATE: LOW_BLINK_ACTIVITY (< 10 BPM, after 25s grace period, with at least 2 blinks recorded or 30s session)
    const isLowBlink =
      metrics.faceDetected &&
      sessionAgeMs > 25000 &&
      metrics.blinkCount >= 2 &&
      metrics.blinksPerMinute > 0 &&
      metrics.blinksPerMinute < 10;
    const isBlinkSafe = !metrics.faceDetected || metrics.blinksPerMinute >= 12 || metrics.isBlinking;
    this.evaluateSingleWarning('LOW_BLINK_ACTIVITY', isLowBlink, isBlinkSafe, now);

    // 3. EVALUATE: FACE_NOT_DETECTED (no face during active monitoring)
    const isNoFace = !metrics.faceDetected;
    const isFacePresent = metrics.faceDetected;
    this.evaluateSingleWarning('FACE_NOT_DETECTED', isNoFace, isFacePresent, now);
  }

  /**
   * Evaluates a single warning condition with stability duration, cooldown gate, and clean recovery.
   */
  private evaluateSingleWarning(
    type: WarningType,
    isConditionMet: boolean,
    isRecoveryMet: boolean,
    now: number
  ) {
    const config = WARNING_CONFIGS[type];
    const state = this.states[type];

    if (isConditionMet) {
      // Condition has started
      if (state.conditionMetStartTime === 0) {
        state.conditionMetStartTime = now;
      }

      const sustainedDuration = now - state.conditionMetStartTime;
      const cooldownElapsed = now - state.lastTriggeredTime >= config.cooldownMs;

      // Activate warning ONLY when sustained long enough and not currently active / on cooldown
      if (sustainedDuration >= config.stabilityRequiredMs && !state.isActive && cooldownElapsed) {
        state.isActive = true;
        state.lastTriggeredTime = now;

        // Dispatches exactly ONE in-app banner, ONE desktop notification, and ONE sound
        this.triggerWarning(type);
      }
    } else {
      // Condition no longer met
      state.conditionMetStartTime = 0;

      if (isRecoveryMet && state.isActive) {
        // Recovery transition: mark inactive, clear in-app alert, reset state
        state.isActive = false;
        this.recoverWarning(type);
      }
    }
  }

  /**
   * Triggers the warning actions: 1 in-app banner, 1 desktop toast, 1 sound alert
   */
  private triggerWarning(type: WarningType) {
    const config = WARNING_CONFIGS[type];

    // 1. Play single authoritative sound
    soundService.triggerWarningSound(config.soundCategory);

    // 2. Dispatch non-blocking in-app alert banner & native Windows desktop toast
    notificationService.dispatchAlert(
      config.notificationType,
      config.title,
      config.message,
      config.severity,
      false // Sound already handled authoritatively above
    );
  }

  /**
   * Handles recovery transition when a warning condition clears.
   */
  private recoverWarning(type: WarningType) {
    const config = WARNING_CONFIGS[type];
    // Cancel any pending audio or chimes for this category
    soundService.cancelWarningAudio(config.soundCategory);

    // Clear matching in-app banner
    notificationService.clearInAppAlertIfType(config.notificationType);
  }

  /**
   * Explicitly triggers 20-20-20 break reminder (e.g. from timer)
   */
  public trigger202020Reminder() {
    if (!this.isMonitoringActive || this.isPaused) return;
    const state = this.states.BREAK_20_20_20;
    const now = Date.now();
    if (now - state.lastTriggeredTime < WARNING_CONFIGS.BREAK_20_20_20.cooldownMs) return;

    state.isActive = true;
    state.lastTriggeredTime = now;
    this.triggerWarning('BREAK_20_20_20');

    // Auto-recover state after 25 seconds
    setTimeout(() => {
      state.isActive = false;
      this.recoverWarning('BREAK_20_20_20');
    }, 25000);
  }

  /**
   * Explicitly triggers continuous session screen break reminder
   */
  public triggerScreenBreakReminder(sessionMinutes: number) {
    if (!this.isMonitoringActive || this.isPaused) return;
    const state = this.states.SCREEN_TIME;
    const now = Date.now();
    if (now - state.lastTriggeredTime < WARNING_CONFIGS.SCREEN_TIME.cooldownMs) return;

    state.isActive = true;
    state.lastTriggeredTime = now;

    const config = WARNING_CONFIGS.SCREEN_TIME;
    soundService.triggerWarningSound(config.soundCategory);
    notificationService.dispatchAlert(
      config.notificationType,
      config.title,
      `Continuous screen session has reached ${sessionMinutes} minutes. Consider taking a short eye break.`,
      config.severity,
      false
    );
  }

  /**
   * Explicitly triggers camera interruption error warning
   */
  public triggerCameraError(errorMessage?: string) {
    const state = this.states.CAMERA_ERROR;
    const now = Date.now();
    if (now - state.lastTriggeredTime < WARNING_CONFIGS.CAMERA_ERROR.cooldownMs) return;

    state.isActive = true;
    state.lastTriggeredTime = now;

    const config = WARNING_CONFIGS.CAMERA_ERROR;
    soundService.triggerWarningSound(config.soundCategory);
    notificationService.dispatchAlert(
      config.notificationType,
      config.title,
      errorMessage || config.message,
      config.severity,
      false
    );
  }
}

export const warningEngine = new WarningEngine();
