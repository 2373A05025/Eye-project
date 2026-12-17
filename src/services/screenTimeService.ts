import { apiService } from './api';
import { soundService } from './sound';
import { notificationService } from './notificationService';

export type ReminderStatus = 'counting' | 'triggered' | 'in_progress' | 'completed';

export interface ScreenTimeStats {
  activeSessionSeconds: number;
  todayTotalMinutes: number;
  completedTodayMinutes: number;
  isPaused: boolean;
  sessionCount: number;
  secondsUntilNextBreak: number;
  reminderStatus: ReminderStatus;
  reminderIntervalSeconds: number;
  isTargetReached: boolean;
  isRecoveryMode: boolean;
  isLockedForToday: boolean;
  targetDailyMinutes: number;
}

export interface ScreenTimeTargetEvaluation {
  screenMinutes: number;
  targetMinutes: number;
  progressPercent: number; // 0 to 100%
  rawProgressPercent: number;
  isReached: boolean;
  isExceeded: boolean;
  isLockedForToday: boolean;
  isRecoveryMode: boolean;
  overtimeMinutes: number;
  remainingMinutes: number;
  status: 'On Track' | 'Target Reached' | 'Recovery Mode Active';
  statusBadgeClass: string;
  statusTextClass: string;
  formattedActual: string; // e.g. "8h 00m"
  formattedTarget: string; // e.g. "8h 00m"
  formattedOvertime: string; // e.g. "0m"
  formattedRemaining: string; // e.g. "0m"
  summaryLabel: string; // e.g. "8h 00m / 8h 00m"
  overtimeLabel: string;
  recoveryModeTitle: string;
  recoveryModeMessage: string;
  recommendation: string;
}

export function formatHoursMins(totalMinutes: number): string {
  const safeMins = Math.max(0, Math.round(totalMinutes || 0));
  const hours = Math.floor(safeMins / 60);
  const mins = safeMins % 60;
  if (hours === 0) return `${mins}m`;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins.toString().padStart(2, '0')}m`;
}

export function evaluateScreenTimeTarget(
  screenMinutes: number,
  targetMinutes: number,
  forceRecoveryMode: boolean = false
): ScreenTimeTargetEvaluation {
  const target = Math.max(1, Math.round(targetMinutes || 480));
  const rawActual = Math.max(0, Math.round(screenMinutes || 0));
  // Screen time is capped at target once locked
  const actual = Math.min(target, rawActual);

  const isReached = rawActual >= target || forceRecoveryMode;
  const isLockedForToday = isReached;
  const isRecoveryMode = isReached;
  const overtimeMinutes = 0; // Locked at target
  const remainingMinutes = Math.max(0, target - actual);

  const progressPercent = isReached ? 100 : Math.min(100, Math.round((actual / target) * 100));
  const rawProgressPercent = progressPercent;

  let status: 'On Track' | 'Target Reached' | 'Recovery Mode Active' = 'On Track';
  let statusBadgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
  let statusTextClass = 'text-emerald-400';
  let recommendation = 'Healthy screen pacing maintained! Take periodic 20-20-20 breaks every 20 minutes.';

  if (isRecoveryMode) {
    status = 'Recovery Mode Active';
    statusBadgeClass = 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    statusTextClass = 'text-amber-400';
    recommendation = `Daily target of ${formatHoursMins(target)} reached. Screen-time tracking is paused for today. Recovery Mode activated — give your eyes a break.`;
  } else if (isReached) {
    status = 'Target Reached';
    statusBadgeClass = 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    statusTextClass = 'text-amber-400';
    recommendation = 'You have reached your daily screen-time target. Recovery Mode activated.';
  }

  const formattedActual = formatHoursMins(actual);
  const formattedTarget = formatHoursMins(target);
  const formattedOvertime = '0m';
  const formattedRemaining = formatHoursMins(remainingMinutes);

  const summaryLabel = `${formattedActual} / ${formattedTarget}`;
  const overtimeLabel = isReached ? 'Daily Target Reached (Recovery Mode)' : `${formattedRemaining} remaining`;

  return {
    screenMinutes: actual,
    targetMinutes: target,
    progressPercent,
    rawProgressPercent,
    isReached,
    isExceeded: false,
    isLockedForToday,
    isRecoveryMode,
    overtimeMinutes,
    remainingMinutes,
    status,
    statusBadgeClass,
    statusTextClass,
    formattedActual,
    formattedTarget,
    formattedOvertime,
    formattedRemaining,
    summaryLabel,
    overtimeLabel,
    recoveryModeTitle: '🎯 Daily Screen-Time Target Reached',
    recoveryModeMessage: `You've completed your daily ${formatHoursMins(target)} screen-time target. Screen-time tracking is paused for today. Recovery Mode activated — give your eyes a break.`,
    recommendation,
  };
}

const COMPLETED_TODAY_KEY = 'eyeguard_completed_today_seconds';
const ACTIVE_SESSION_ACCUMULATED_KEY = 'eyeguard_active_session_accumulated_seconds';
const RUNNING_STARTED_AT_KEY = 'eyeguard_active_running_started_at';
const ACTIVE_SESSION_ID_KEY = 'eyeguard_active_session_id';
const IS_PAUSED_KEY = 'eyeguard_active_is_paused';
const IS_LOCKED_KEY = 'eyeguard_active_is_locked';
const SESSIONS_COUNT_KEY = 'eyeguard_active_sessions_count';
const LAST_DATE_KEY = 'eyeguard_active_date';
const BREAK_CYCLE_STARTED_KEY = 'eyeguard_break_cycle_started_session_secs';

const TARGET_REACHED_NOTIFIED_KEY = 'eyeguard_target_reached_notified_date';

class ScreenTimeService {
  // Authoritative Single Source of Truth
  private completedTodaySeconds: number = 0;
  private accumulatedSessionSeconds: number = 0;
  private runningStartedAt: number | null = Date.now();
  private activeSessionId: number | null = null;
  private isPaused: boolean = false;
  private isLockedForToday: boolean = false;
  private isRecoveryMode: boolean = false;
  private sessionCount: number = 1;
  private breakCycleStartedAtSessionSeconds: number = 0;
  private lastSyncedActiveMinutes: number = 0;

  private timerId: number | null = null;
  private syncTimerId: number | null = null;
  private activeUserId: number = 1;

  // 20-20-20 Break Reminder Engine
  private reminderIntervalSeconds: number = 1200; // 20 minutes default (1200s)
  private reminderStatus: ReminderStatus = 'counting';

  // Target Health Threshold Engine (Default: 480 mins = 8 hours)
  private userTargetDailyMinutes: number = 480;

  private listeners: Set<(stats: ScreenTimeStats) => void> = new Set();
  private reminderTriggerListeners: Set<() => void> = new Set();
  private targetReachedListeners: Set<(evalResult: ScreenTimeTargetEvaluation) => void> = new Set();

  constructor() {
    this.initFromStorage();
    this.bindEvents();
    this.startTimer();
    this.startPeriodicSync();
  }

  public setUserId(userId: number) {
    if (this.activeUserId !== userId) {
      this.activeUserId = userId;
      this.initFromStorage();
    }
  }

  public setTargetDailyMinutes(mins: number) {
    if (mins > 0) {
      this.userTargetDailyMinutes = mins;
      this.checkTargetThresholds();
      this.notifyListeners();
    }
  }

  public getTargetDailyMinutes(): number {
    return this.userTargetDailyMinutes;
  }

  public onTargetReached(listener: (evalResult: ScreenTimeTargetEvaluation) => void) {
    this.targetReachedListeners.add(listener);
    return () => {
      this.targetReachedListeners.delete(listener);
    };
  }

  /**
   * SMART TARGET LOCK & RECOVERY MODE EVALUATION
   * Evaluates if today's screen time has reached or exceeded the configured target.
   * If reached: automatically stops active session, clamps to target, locks tracking for today,
   * activates Recovery Mode, and dispatches target reached notification once.
   */
  private checkTargetThresholds() {
    const targetMins = this.userTargetDailyMinutes;
    const targetSecs = targetMins * 60;
    const rawTodaySecs = this.completedTodaySeconds + this.getActiveSessionSeconds();
    const todayStr = new Date().toISOString().split('T')[0];
    const userPrefix = `user_${this.activeUserId}_`;

    if (rawTodaySecs >= targetSecs && targetSecs > 0) {
      if (!this.isLockedForToday) {
        this.isLockedForToday = true;
        this.isRecoveryMode = true;
        this.isPaused = true;

        // Clamp active session duration so total strictly equals targetSecs
        const cappedActiveSecs = Math.max(0, targetSecs - this.completedTodaySeconds);
        this.accumulatedSessionSeconds = cappedActiveSecs;
        this.runningStartedAt = null;

        this.saveToStorage();
        this.syncToBackend();

        // Trigger Target-Reached Notification ONCE per day
        const notifiedDate =
          localStorage.getItem(userPrefix + TARGET_REACHED_NOTIFIED_KEY) ||
          localStorage.getItem(TARGET_REACHED_NOTIFIED_KEY);

        if (notifiedDate !== todayStr) {
          localStorage.setItem(userPrefix + TARGET_REACHED_NOTIFIED_KEY, todayStr);
          localStorage.setItem(TARGET_REACHED_NOTIFIED_KEY, todayStr);
          notificationService.triggerTargetReachedNotification(targetMins);
          soundService.playBreakStart();
          const evalRes = evaluateScreenTimeTarget(targetMins, targetMins, true);
          this.targetReachedListeners.forEach((listener) => listener(evalRes));
        }

        this.notifyListeners();
      }
    }
  }

  /**
   * ACTIVE SESSION DURATION:
   * Duration in seconds of the currently active monitoring session only.
   * Capped automatically if daily target is reached.
   */
  public getActiveSessionSeconds(): number {
    const targetSecs = this.userTargetDailyMinutes * 60;
    if (this.isLockedForToday || this.isPaused || this.runningStartedAt === null) {
      return this.accumulatedSessionSeconds;
    }
    const currentRun = Math.max(0, Math.floor((Date.now() - this.runningStartedAt) / 1000));
    const maxAllowedRun = Math.max(0, targetSecs - this.completedTodaySeconds - this.accumulatedSessionSeconds);
    return this.accumulatedSessionSeconds + Math.min(currentRun, maxAllowedRun);
  }

  /**
   * COMPLETED SESSIONS TODAY:
   * Total duration in seconds of all finalized sessions today.
   */
  public getCompletedTodaySeconds(): number {
    return this.completedTodaySeconds;
  }

  /**
   * TODAY'S SCREEN TIME:
   * Total screen duration accumulated during TODAY.
   * Defined as: sum(all completed valid sessions today) + current active session duration
   * Strictly clamped to target once Target Reached / Recovery Mode is active.
   */
  public getTodayTotalSeconds(): number {
    const targetSecs = this.userTargetDailyMinutes * 60;
    if (this.isLockedForToday) {
      return targetSecs;
    }
    const calculated = this.getCompletedTodaySeconds() + this.getActiveSessionSeconds();
    return Math.min(targetSecs, calculated);
  }

  /**
   * Calculate seconds remaining until next 20-20-20 break.
   */
  public getSecondsUntilNextBreak(): number {
    if (this.isLockedForToday) return 0;
    const currentSessionSecs = this.getActiveSessionSeconds();
    const elapsedInCycle = Math.max(0, currentSessionSecs - this.breakCycleStartedAtSessionSeconds);
    return Math.max(0, this.reminderIntervalSeconds - elapsedInCycle);
  }

  public setReminderIntervalSeconds(seconds: number) {
    this.reminderIntervalSeconds = Math.max(5, seconds);
    if (this.reminderStatus === 'counting') {
      this.breakCycleStartedAtSessionSeconds = this.getActiveSessionSeconds();
    }
    this.saveToStorage();
    this.notifyListeners();
  }

  public getReminderIntervalSeconds(): number {
    return this.reminderIntervalSeconds;
  }

  /**
   * Initial recovery from persisted storage or new day reset
   */
  private initFromStorage() {
    const todayStr = new Date().toISOString().split('T')[0];
    const userPrefix = `user_${this.activeUserId}_`;
    const savedDate = localStorage.getItem(userPrefix + LAST_DATE_KEY) || localStorage.getItem(LAST_DATE_KEY);

    if (savedDate !== todayStr) {
      // NEXT-DAY AUTOMATIC RESET:
      // Reset today's live state to 0:00 without altering previous days' historical records
      this.completedTodaySeconds = 0;
      this.accumulatedSessionSeconds = 0;
      this.sessionCount = 1;
      this.isPaused = false;
      this.isLockedForToday = false;
      this.isRecoveryMode = false;
      this.runningStartedAt = Date.now();
      this.activeSessionId = null;
      this.breakCycleStartedAtSessionSeconds = 0;
      this.saveToStorage();
    } else {
      // RESTORE TODAY'S PERSISTED STATE
      const savedCompleted = localStorage.getItem(userPrefix + COMPLETED_TODAY_KEY) ?? localStorage.getItem(COMPLETED_TODAY_KEY);
      this.completedTodaySeconds = savedCompleted !== null ? parseInt(savedCompleted, 10) || 0 : 0;

      const savedAccSession = localStorage.getItem(userPrefix + ACTIVE_SESSION_ACCUMULATED_KEY) ?? localStorage.getItem(ACTIVE_SESSION_ACCUMULATED_KEY);
      this.accumulatedSessionSeconds = savedAccSession !== null ? parseInt(savedAccSession, 10) || 0 : 0;

      const savedLocked = localStorage.getItem(userPrefix + IS_LOCKED_KEY) ?? localStorage.getItem(IS_LOCKED_KEY);
      this.isLockedForToday = savedLocked === 'true';
      this.isRecoveryMode = this.isLockedForToday;

      const savedSessId = localStorage.getItem(userPrefix + ACTIVE_SESSION_ID_KEY) ?? localStorage.getItem(ACTIVE_SESSION_ID_KEY);
      this.activeSessionId = savedSessId ? parseInt(savedSessId, 10) || null : null;

      const savedCount = localStorage.getItem(userPrefix + SESSIONS_COUNT_KEY) ?? localStorage.getItem(SESSIONS_COUNT_KEY);
      this.sessionCount = savedCount !== null ? parseInt(savedCount, 10) || 1 : 1;

      const savedBreakCycle = localStorage.getItem(userPrefix + BREAK_CYCLE_STARTED_KEY) ?? localStorage.getItem(BREAK_CYCLE_STARTED_KEY);
      this.breakCycleStartedAtSessionSeconds = savedBreakCycle !== null ? parseInt(savedBreakCycle, 10) || 0 : 0;

      const savedPaused = localStorage.getItem(userPrefix + IS_PAUSED_KEY) ?? localStorage.getItem(IS_PAUSED_KEY);
      this.isPaused = this.isLockedForToday || savedPaused === 'true';

      const savedStartedAt = localStorage.getItem(userPrefix + RUNNING_STARTED_AT_KEY) ?? localStorage.getItem(RUNNING_STARTED_AT_KEY);
      if (!this.isPaused && !this.isLockedForToday) {
        this.runningStartedAt = savedStartedAt !== null ? parseInt(savedStartedAt, 10) || Date.now() : Date.now();
      } else {
        this.runningStartedAt = null;
      }

      // Check if target was previously reached today
      const targetSecs = this.userTargetDailyMinutes * 60;
      if (this.completedTodaySeconds + this.accumulatedSessionSeconds >= targetSecs && targetSecs > 0) {
        this.isLockedForToday = true;
        this.isRecoveryMode = true;
        this.isPaused = true;
        this.runningStartedAt = null;
      }
    }

    this.lastSyncedActiveMinutes = Math.floor(this.getActiveSessionSeconds() / 60);
  }

  private saveToStorage() {
    const todayStr = new Date().toISOString().split('T')[0];
    const userPrefix = `user_${this.activeUserId}_`;

    localStorage.setItem(userPrefix + LAST_DATE_KEY, todayStr);
    localStorage.setItem(LAST_DATE_KEY, todayStr);

    localStorage.setItem(userPrefix + COMPLETED_TODAY_KEY, String(this.completedTodaySeconds));
    localStorage.setItem(COMPLETED_TODAY_KEY, String(this.completedTodaySeconds));

    localStorage.setItem(userPrefix + ACTIVE_SESSION_ACCUMULATED_KEY, String(this.accumulatedSessionSeconds));
    localStorage.setItem(ACTIVE_SESSION_ACCUMULATED_KEY, String(this.accumulatedSessionSeconds));

    localStorage.setItem(userPrefix + SESSIONS_COUNT_KEY, String(this.sessionCount));
    localStorage.setItem(SESSIONS_COUNT_KEY, String(this.sessionCount));

    localStorage.setItem(userPrefix + IS_PAUSED_KEY, String(this.isPaused));
    localStorage.setItem(IS_PAUSED_KEY, String(this.isPaused));

    localStorage.setItem(userPrefix + IS_LOCKED_KEY, String(this.isLockedForToday));
    localStorage.setItem(IS_LOCKED_KEY, String(this.isLockedForToday));

    localStorage.setItem(userPrefix + BREAK_CYCLE_STARTED_KEY, String(this.breakCycleStartedAtSessionSeconds));
    localStorage.setItem(BREAK_CYCLE_STARTED_KEY, String(this.breakCycleStartedAtSessionSeconds));

    if (this.activeSessionId !== null) {
      localStorage.setItem(userPrefix + ACTIVE_SESSION_ID_KEY, String(this.activeSessionId));
      localStorage.setItem(ACTIVE_SESSION_ID_KEY, String(this.activeSessionId));
    }

    if (this.runningStartedAt !== null) {
      localStorage.setItem(userPrefix + RUNNING_STARTED_AT_KEY, String(this.runningStartedAt));
      localStorage.setItem(RUNNING_STARTED_AT_KEY, String(this.runningStartedAt));
    } else {
      localStorage.removeItem(userPrefix + RUNNING_STARTED_AT_KEY);
      localStorage.removeItem(RUNNING_STARTED_AT_KEY);
    }
  }

  private bindEvents() {
    // Single authoritative timer - sync before unload/refresh
    window.addEventListener('beforeunload', () => {
      this.syncToBackend();
    });
  }

  private startTimer() {
    if (this.timerId) return;

    this.timerId = window.setInterval(() => {
      if (!this.isPaused && !this.isLockedForToday) {
        const activeSecs = this.getActiveSessionSeconds();
        const secsUntilBreak = this.getSecondsUntilNextBreak();

        if (this.reminderStatus === 'counting' && secsUntilBreak <= 0 && activeSecs > 0) {
          this.triggerReminder();
        }

        this.checkTargetThresholds();
        this.saveToStorage();
        this.notifyListeners();
      }
    }, 1000);
  }

  private startPeriodicSync() {
    if (this.syncTimerId) return;

    // Sync active session duration to SQLite backend every 30s
    this.syncTimerId = window.setInterval(() => {
      if (!this.isPaused && !this.isLockedForToday && this.getActiveSessionSeconds() > 0) {
        this.syncToBackend();
      }
    }, 30000);
  }

  public triggerReminder() {
    if (this.reminderStatus === 'triggered' || this.isLockedForToday) return;
    this.reminderStatus = 'triggered';
    soundService.playBreakStart();
    this.notifyListeners();
    this.reminderTriggerListeners.forEach((listener) => listener());
  }

  public resetReminderTimer() {
    this.breakCycleStartedAtSessionSeconds = this.getActiveSessionSeconds();
    this.reminderStatus = 'counting';
    this.saveToStorage();
    this.notifyListeners();
  }

  public async syncToBackend() {
    const activeMins = Math.floor(this.getActiveSessionSeconds() / 60);
    this.lastSyncedActiveMinutes = activeMins;
    await apiService.heartbeatSession(activeMins);
  }

  /**
   * Synchronize session tracking with backend persistence upon app launch / login / refresh.
   */
  public async startUserSession(
    userId: number,
    backendCompletedMinutes: number = 0,
    backendActiveSession: any = null,
    sessionCount: number = 1
  ) {
    this.activeUserId = userId;
    const todayStr = new Date().toISOString().split('T')[0];
    const userPrefix = `user_${userId}_`;
    const savedDate = localStorage.getItem(userPrefix + LAST_DATE_KEY);

    if (savedDate === todayStr) {
      // Reconcile with local high-resolution storage
      const savedCompleted = parseInt(localStorage.getItem(userPrefix + COMPLETED_TODAY_KEY) || '0', 10);
      this.completedTodaySeconds = Math.max(savedCompleted, backendCompletedMinutes * 60);

      if (backendActiveSession && backendActiveSession.id) {
        this.activeSessionId = backendActiveSession.id;
      }
    } else {
      // Initial mount for today
      this.completedTodaySeconds = backendCompletedMinutes * 60;
      if (backendActiveSession && backendActiveSession.id) {
        this.activeSessionId = backendActiveSession.id;
        this.accumulatedSessionSeconds = (backendActiveSession.duration_minutes || 0) * 60;
      } else {
        this.accumulatedSessionSeconds = 0;
      }
      this.sessionCount = Math.max(1, sessionCount);
      this.isPaused = false;
      this.runningStartedAt = Date.now();
    }

    this.checkTargetThresholds();
    this.saveToStorage();
    this.notifyListeners();
  }

  public async finalizeCurrentSession() {
    const activeSecs = this.getActiveSessionSeconds();
    const activeMins = Math.floor(activeSecs / 60);
    await apiService.finalizeSession(this.activeSessionId || undefined, activeMins);
    this.completedTodaySeconds += activeSecs;
    this.accumulatedSessionSeconds = 0;
    this.runningStartedAt = null;
    this.isPaused = true;
    this.saveToStorage();
    this.notifyListeners();
  }

  public pause(reason?: string) {
    if (this.isPaused) return;

    const now = Date.now();
    if (this.runningStartedAt !== null) {
      const runSeconds = Math.max(0, Math.floor((now - this.runningStartedAt) / 1000));
      this.accumulatedSessionSeconds += runSeconds;
      this.runningStartedAt = null;
    }
    this.isPaused = true;

    this.saveToStorage();
    this.notifyListeners();
    this.syncToBackend();
  }

  public resume() {
    if (this.isLockedForToday) {
      // Locked for today in Recovery Mode
      this.notifyListeners();
      return;
    }
    if (!this.isPaused) return;

    this.runningStartedAt = Date.now();
    this.isPaused = false;

    this.saveToStorage();
    this.notifyListeners();
  }

  /**
   * Resets active session interval (finalizes previous session and starts new interval).
   * Blocked if today's target is already reached (Recovery Mode).
   */
  public async resetSession() {
    if (this.isLockedForToday) {
      // Locked for today in Recovery Mode
      this.notifyListeners();
      return;
    }

    const activeSecs = this.getActiveSessionSeconds();
    const activeMins = Math.floor(activeSecs / 60);

    // 1. Finalize current session in SQLite & accumulate into completedTodaySeconds
    if (activeSecs > 0) {
      this.completedTodaySeconds += activeSecs;
      await apiService.finalizeSession(this.activeSessionId || undefined, activeMins);
    }

    // 2. Start fresh active session
    this.accumulatedSessionSeconds = 0;
    if (!this.isPaused) {
      this.runningStartedAt = Date.now();
    } else {
      this.runningStartedAt = null;
    }
    this.sessionCount++;
    this.breakCycleStartedAtSessionSeconds = 0;
    this.resetReminderTimer();

    // 3. Create new session on backend
    const newSession = await apiService.startScreenSession();
    if (newSession) {
      this.activeSessionId = newSession.id;
    }

    this.saveToStorage();
    this.notifyListeners();
  }

  public onReminderTriggered(listener: () => void) {
    this.reminderTriggerListeners.add(listener);
    return () => {
      this.reminderTriggerListeners.delete(listener);
    };
  }

  public subscribe(listener: (stats: ScreenTimeStats) => void) {
    this.listeners.add(listener);
    listener(this.getStats());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    const stats = this.getStats();
    this.listeners.forEach((listener) => listener(stats));
  }

  public getStats(): ScreenTimeStats {
    return {
      activeSessionSeconds: this.getActiveSessionSeconds(),
      todayTotalMinutes: Math.floor(this.getTodayTotalSeconds() / 60),
      completedTodayMinutes: Math.floor(this.getCompletedTodaySeconds() / 60),
      isPaused: this.isPaused,
      sessionCount: this.sessionCount,
      secondsUntilNextBreak: this.getSecondsUntilNextBreak(),
      reminderStatus: this.reminderStatus,
      reminderIntervalSeconds: this.reminderIntervalSeconds,
      isTargetReached: this.isLockedForToday,
      isRecoveryMode: this.isRecoveryMode,
      isLockedForToday: this.isLockedForToday,
      targetDailyMinutes: this.userTargetDailyMinutes,
    };
  }
}

export const screenTimeService = new ScreenTimeService();
