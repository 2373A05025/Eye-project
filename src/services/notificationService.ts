/**
 * EyeGuard AI — Smart Notification Manager
 * Handles real-time in-app alert banners, browser Notifications, and native Windows desktop toasts.
 * Synchronized with WarningEngine and SoundService.
 */

import { apiService } from './api';
import { soundService } from './sound';
import { UserSettings } from '../types';

export type NotificationType =
  | 'LOW_BLINK'
  | 'LONG_SESSION'
  | 'TOO_CLOSE'
  | 'TOO_FAR'
  | 'BREAK_20_20_20'
  | 'NO_FACE'
  | 'CAMERA_ISSUE'
  | 'SUMMARY'
  | 'COMFORT_RISK';

export interface InAppAlertEvent {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  severity: 'warning' | 'info' | 'error';
  timestamp: number;
}

export class NotificationService {
  private lastCategoryToastTimes: Record<string, number> = {};

  // In-app alert subscribers
  private alertSubscribers: Array<(alert: InAppAlertEvent | null) => void> = [];
  private currentInAppAlert: InAppAlertEvent | null = null;

  // Active settings reference
  private settings: Partial<UserSettings> = {
    desktopNotificationsEnabled: true,
    notifyLowBlink: true,
    notifyScreenTime: true,
    notifyBreaks: true,
    notifyDistance: true,
    notifyNoFace: true,
    notifyBlinkSummary: true,
    notificationCooldownMinutes: 3,
  };

  constructor() {
    this.requestBrowserPermission();
  }

  /**
   * Subscribe to real-time non-blocking in-app alert events
   */
  public onInAppAlert(callback: (alert: InAppAlertEvent | null) => void): () => void {
    this.alertSubscribers.push(callback);
    callback(this.currentInAppAlert);
    return () => {
      this.alertSubscribers = this.alertSubscribers.filter((cb) => cb !== callback);
    };
  }

  private emitInAppAlert(alert: InAppAlertEvent | null) {
    this.currentInAppAlert = alert;
    this.alertSubscribers.forEach((cb) => cb(alert));
  }

  public clearInAppAlert() {
    this.emitInAppAlert(null);
  }

  public clearInAppAlertIfType(type: NotificationType) {
    if (this.currentInAppAlert && this.currentInAppAlert.type === type) {
      this.clearInAppAlert();
    }
  }

  /**
   * Request browser native notification permissions if needed
   */
  public async requestBrowserPermission(): Promise<NotificationPermission> {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const permission = await Notification.requestPermission();
        return permission;
      } catch (e) {
        console.warn('Browser Notification permission request error:', e);
        return Notification.permission;
      }
    }
    return 'denied';
  }

  public getNotificationPermission(): NotificationPermission | 'unsupported' {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  }

  public updateSettings(newSettings: Partial<UserSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    soundService.updateSettings(newSettings);
  }

  /**
   * Check if a desktop notification category is allowed by user settings & cooldown rules
   */
  private canSendDesktopToast(type: NotificationType): boolean {
    if (this.settings.desktopNotificationsEnabled === false) return false;

    const now = Date.now();
    const baseCooldownMin = this.settings.notificationCooldownMinutes || 3;
    let cooldownMs = baseCooldownMin * 60000;

    switch (type) {
      case 'TOO_CLOSE':
      case 'TOO_FAR':
        if (this.settings.notifyDistance === false) return false;
        cooldownMs = 30000; // 30 seconds cooldown for proximity
        break;
      case 'LOW_BLINK':
        if (this.settings.notifyLowBlink === false) return false;
        cooldownMs = 60000; // 60 seconds
        break;
      case 'LONG_SESSION':
        if (this.settings.notifyScreenTime === false) return false;
        cooldownMs = Math.max(300000, cooldownMs);
        break;
      case 'BREAK_20_20_20':
        if (this.settings.notifyBreaks === false) return false;
        cooldownMs = Math.max(180000, cooldownMs);
        break;
      case 'NO_FACE':
        if (this.settings.notifyNoFace === false) return false;
        cooldownMs = 60000;
        break;
      case 'CAMERA_ISSUE':
        cooldownMs = 60000;
        break;
      case 'SUMMARY':
        if (this.settings.notifyBlinkSummary === false) return false;
        cooldownMs = 600000;
        break;
      case 'COMFORT_RISK':
        cooldownMs = 120000;
        break;
    }

    const lastTime = this.lastCategoryToastTimes[type] || 0;
    return now - lastTime >= cooldownMs;
  }

  /**
   * Dispatch real-time in-app alert banner, optional audio alert, browser notification, and Windows desktop toast
   */
  public async dispatchAlert(
    type: NotificationType,
    title: string,
    message: string,
    severity: 'warning' | 'info' | 'error' = 'warning',
    playSound: boolean = false
  ): Promise<boolean> {
    const now = Date.now();

    // 1. Emit real-time in-app alert banner
    this.emitInAppAlert({
      id: `${type}_${now}`,
      type,
      title,
      message,
      severity,
      timestamp: now,
    });

    // 2. Play sound if explicitly requested (usually sound is handled by WarningEngine)
    if (playSound) {
      switch (type) {
        case 'TOO_CLOSE':
          soundService.triggerWarningSound('distance');
          break;
        case 'LOW_BLINK':
          soundService.triggerWarningSound('lowBlink');
          break;
        case 'LONG_SESSION':
          soundService.triggerWarningSound('screenBreak');
          break;
        case 'BREAK_20_20_20':
          soundService.triggerWarningSound('break202020');
          break;
        case 'NO_FACE':
          soundService.triggerWarningSound('noFace');
          break;
        case 'CAMERA_ISSUE':
          soundService.triggerWarningSound('cameraIssue');
          break;
      }
    }

    // 3. Desktop / Browser notification with cooldown gate
    if (!this.canSendDesktopToast(type)) return false;
    this.lastCategoryToastTimes[type] = now;

    // Send HTML5 Browser Notification if allowed
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body: message,
          icon: '/favicon.ico',
          tag: type,
        });
      } catch (err) {
        console.warn('HTML5 Notification exception:', err);
      }
    }

    // Send Native Windows 10/11 Toast Notification via Flask backend
    try {
      await apiService.sendDesktopNotification(title, message);
    } catch (err) {
      // Backend may be offline or in web-only mode
    }

    return true;
  }

  /**
   * Periodic 15-minute summary notification
   */
  public sendPeriodicSummary(blinkCount: number, bpm: number, intervalMinutes: number = 15) {
    if (this.settings.notifyBlinkSummary === false) return;
    this.dispatchAlert(
      'SUMMARY',
      'EyeGuard AI — 15-Min Eye Health Summary',
      `You've logged ${blinkCount} blinks (avg ${bpm.toFixed(1)} bpm) over the last ${intervalMinutes} minutes. Keep up the healthy habits!`,
      'info',
      false
    );
  }

  /**
   * Eye Comfort Risk transition notification
   */
  public notifyComfortRiskTransition(riskLevel: string, reason?: string) {
    if (riskLevel === 'High Risk' || riskLevel === 'Severe Risk') {
      this.dispatchAlert(
        'COMFORT_RISK',
        `EyeGuard AI — Comfort Alert: ${riskLevel}`,
        reason || 'Eye strain indicators elevated. Consider taking a short break or adjusting screen distance.',
        'warning',
        false
      );
    }
  }

  /**
   * Dispatches notification once when daily screen-time target is reached
   */
  public triggerTargetReachedNotification(targetMinutes: number) {
    const hours = Math.floor(targetMinutes / 60);
    const mins = targetMinutes % 60;
    const formatted = hours > 0 ? `${hours}h ${mins.toString().padStart(2, '0')}m` : `${mins}m`;
    this.dispatchAlert(
      'LONG_SESSION',
      'EyeGuard AI — Daily Screen Target Reached',
      `You reached your daily target of ${formatted}. Recovery Mode is now active — rest your eyes.`,
      'warning',
      false
    );
  }

  /**
   * Reset all alert state and timers (e.g. on logout or stop)
   */
  public reset() {
    this.lastCategoryToastTimes = {};
    this.clearInAppAlert();
  }
}

export const notificationService = new NotificationService();
