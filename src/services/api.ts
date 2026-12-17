import {
  User,
  UserSettings,
  ScreenSession,
  ExerciseLog,
  StreakInfo,
  Reward,
  ScratchCard,
  Badge,
  InAppNotification
} from '../types';
import { StorageService } from './storage';

const API_BASE =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_BASE) ||
  '/api';
const TOKEN_KEY = 'eyeguard_auth_token';

class ApiService {
  private activeUserId: number = 1;
  private token: string | null =
    typeof window !== 'undefined' && typeof localStorage !== 'undefined'
      ? localStorage.getItem(TOKEN_KEY)
      : null;

  public setActiveUserId(userId: number) {
    this.activeUserId = userId;
  }

  public setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    }
  }

  public getToken(): string | null {
    if (this.token) return this.token;
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      return localStorage.getItem(TOKEN_KEY);
    }
    return null;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<{ data: T | null; error?: string; status?: number }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const activeToken = this.getToken();
      const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
      const headers: Record<string, string> = {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        'X-User-Id': String(this.activeUserId),
        ...((options.headers as Record<string, string>) || {}),
      };

      if (activeToken) {
        headers['Authorization'] = `Bearer ${activeToken}`;
      }

      const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
        credentials: 'include',
      });

      clearTimeout(timeoutId);
      const resData = await res.json().catch(() => null);

      if (!res.ok) {
        console.warn(`API request to ${endpoint} returned status ${res.status}`, resData);
        if (res.status === 401) {
          // Token expired or unauthorized
          this.setToken(null);
        }
        return { data: null, error: resData?.error || resData?.message || 'Server error', status: res.status };
      }

      return { data: resData as T, status: res.status };
    } catch (err: any) {
      clearTimeout(timeoutId);
      const isAbort = err?.name === 'AbortError';
      console.warn(`Flask backend request to ${endpoint} ${isAbort ? 'timed out after 5s' : 'failed'}. Falling back gracefully to local storage.`, err);
      return { data: null, error: isAbort ? 'Request timed out' : 'Network error or backend server offline' };
    }
  }

  // Auth
  public async login(email: string, password?: string): Promise<{ success: boolean; user?: User; error?: string }> {
    const res = await this.request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (res.data && res.data.user) {
      if (res.data.token) {
        this.setToken(res.data.token);
      }
      this.setActiveUserId(res.data.user.id);
      StorageService.setUser(res.data.user);
      return { success: true, user: res.data.user };
    }

    if (res.error) {
      if (res.error === 'Network error or backend server offline') {
        return { success: false, error: 'Cannot connect to authentication server. Please verify the Flask backend is running.' };
      }
      return { success: false, error: res.error || 'Incorrect email or password. Please try again.' };
    }

    return { success: false, error: 'Incorrect email or password. Please try again.' };
  }

  public async register(userData: Partial<User> & { password?: string }): Promise<{ success: boolean; user?: User; error?: string }> {
    const res = await this.request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    if (res.data && res.data.user) {
      if (res.data.token) {
        this.setToken(res.data.token);
      }
      this.setActiveUserId(res.data.user.id);
      StorageService.setUser(res.data.user);
      return { success: true, user: res.data.user };
    }

    if (res.error) {
      return { success: false, error: res.error };
    }

    return { success: false, error: 'Registration failed.' };
  }

  public async logout(): Promise<void> {
    await this.request('/auth/logout', { method: 'POST' });
    this.setToken(null);
    StorageService.clearSession();
  }

  public async sendDesktopNotification(title: string, message: string): Promise<boolean> {
    try {
      const res = await this.request<any>('/desktop-notification', {
        method: 'POST',
        body: JSON.stringify({ title, message, timeout: 6 }),
      });
      return res.data?.success || false;
    } catch (err) {
      console.warn('Backend desktop notification call exception:', err);
      return false;
    }
  }

  public async getMe(): Promise<User | null> {
    const token = this.getToken();
    if (!token) {
      StorageService.clearSession();
      return null;
    }

    const res = await this.request<{ user: User }>('/auth/me');
    if (res.data && res.data.user) {
      this.setActiveUserId(res.data.user.id);
      StorageService.setUser(res.data.user);
      return res.data.user;
    }

    this.setToken(null);
    StorageService.clearSession();
    return null;
  }

  public async updateUserProfile(profileData: Partial<User>): Promise<User | null> {
    const res = await this.request<{ message: string; user: User }>('/user/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
    if (res.data && res.data.user) {
      StorageService.setUser(res.data.user);
      return res.data.user;
    }
    return null;
  }

  public async getUserSettings(): Promise<UserSettings | null> {
    const res = await this.request<{ success: boolean; settings: UserSettings }>('/user/settings');
    if (res.data && res.data.settings) {
      StorageService.saveSettings(res.data.settings);
      return res.data.settings;
    }
    return null;
  }

  public async updateUserSettings(settingsData: Partial<UserSettings>): Promise<UserSettings | null> {
    const res = await this.request<{ success: boolean; settings: UserSettings }>('/user/settings', {
      method: 'PUT',
      body: JSON.stringify(settingsData),
    });
    if (res.data && res.data.settings) {
      StorageService.saveSettings(res.data.settings);
      return res.data.settings;
    }
    return null;
  }

  // Dashboard & Sessions
  public async getDashboardSummary(userId: number) {
    this.setActiveUserId(userId);
    const res = await this.request<any>('/dashboard/summary');
    if (res.data && res.data.user) {
      return {
        user: res.data.user,
        todayScreenMinutes: res.data.todayScreenMinutes,
        targetDailyScreenMinutes: res.data.targetDailyScreenMinutes,
        breaksTaken: res.data.breaksTaken,
        distanceWarnings: res.data.distanceWarnings,
        avgBlinkRate: res.data.avgBlinkRate,
        eyeWellnessScore: res.data.eyeWellnessScore,
        scoreBreakdown: res.data.scoreBreakdown,
        todaySession: {
          id: Date.now(),
          userId,
          startTime: `${new Date().toISOString().split('T')[0]} 09:00:00`,
          durationMinutes: res.data.todayScreenMinutes,
          breaksTaken: res.data.breaksTaken,
          distanceWarningsCount: res.data.distanceWarnings,
          averageBlinkRate: res.data.avgBlinkRate,
          wellnessScore: res.data.eyeWellnessScore,
          date: new Date().toISOString().split('T')[0],
        },
        streakInfo: {
          userId,
          currentStreak: res.data.currentStreak,
          longestStreak: res.data.longestStreak,
          lastCompletedDate: new Date().toISOString().split('T')[0],
          weeklyHistory: res.data.weeklyStreakHistory || [],
        },
        eyeCoins: res.data.eyeCoins ?? 100,
      };
    }

    const user = StorageService.getUser();
    const todaySession = StorageService.getTodaySession(userId);
    const streakInfo = StorageService.getStreakInfo(userId);
    return { user, todaySession, streakInfo, eyeCoins: user.eyeCoins || 100 };
  }

  public async startScreenSession(): Promise<ScreenSession | null> {
    const res = await this.request<{ success: boolean; session: ScreenSession }>('/sessions/start', {
      method: 'POST',
    });
    if (res.data && res.data.session) {
      return res.data.session;
    }
    return null;
  }

  public async getActiveSession(): Promise<{ activeSession: ScreenSession | null; completedTodayMinutes: number; todayTotalMinutes: number; sessionCountToday: number }> {
    const res = await this.request<{ activeSession: ScreenSession | null; completedTodayMinutes: number; todayTotalMinutes: number; sessionCountToday: number }>('/sessions/active');
    if (res.data) {
      return {
        activeSession: res.data.activeSession,
        completedTodayMinutes: res.data.completedTodayMinutes || 0,
        todayTotalMinutes: res.data.todayTotalMinutes || 0,
        sessionCountToday: res.data.sessionCountToday || 1,
      };
    }
    return { activeSession: null, completedTodayMinutes: 0, todayTotalMinutes: 0, sessionCountToday: 1 };
  }

  public async heartbeatSession(durationMinutes?: number, additionalMinutes: number = 0): Promise<boolean> {
    const res = await this.request<any>('/sessions/heartbeat', {
      method: 'POST',
      body: JSON.stringify({ durationMinutes, additionalMinutes }),
    });
    return res.data?.success || false;
  }

  public async finalizeSession(sessionId?: number, finalDuration?: number): Promise<boolean> {
    const res = await this.request<any>('/sessions/finalize', {
      method: 'POST',
      body: JSON.stringify({ sessionId, finalDuration }),
    });
    return res.data?.success || false;
  }

  public async getScreenTimeStats(): Promise<any> {
    const res = await this.request<{ success: boolean; stats: any }>('/sessions/stats');
    if (res.data && res.data.stats) {
      return res.data.stats;
    }
    return null;
  }

  public async getWeeklyScreenTimePulse(): Promise<any> {
    const res = await this.request<{ success: boolean; data: any }>('/screen-time/weekly');
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return null;
  }

  public async getEyeFitSummary(): Promise<any> {
    const res = await this.request<{ success: boolean; data: any }>('/eyefit/summary');
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return null;
  }

  public async completeEyeFitMission(exerciseId: string, exerciseName: string, durationSeconds: number, score: number = 95): Promise<any> {
    const res = await this.request<any>('/eyefit/complete-mission', {
      method: 'POST',
      body: JSON.stringify({ exerciseId, exerciseName, durationSeconds, score }),
    });
    return res.data || null;
  }

  public async getUserBadges(): Promise<{ success: boolean; badges: any[]; newlyUnlocked: any[]; eyeCoins: number }> {
    const res = await this.request<{ success: boolean; badges: any[]; newlyUnlocked: any[]; eyeCoins: number }>('/badges');
    const bList = Array.isArray(res.data?.badges) ? res.data!.badges : (Array.isArray(res.data) ? res.data : []);
    return {
      success: res.data?.success ?? true,
      badges: bList,
      newlyUnlocked: res.data?.newlyUnlocked || [],
      eyeCoins: res.data?.eyeCoins ?? 100
    };
  }

  public async getUserCoins(): Promise<number | null> {
    const res = await this.request<{ success: boolean; eyeCoins: number }>('/coins');
    if (res.data && res.data.eyeCoins !== undefined) {
      return res.data.eyeCoins;
    }
    return null;
  }

  public async getUserProgress(): Promise<any> {
    const res = await this.request<{ success: boolean; progress: any }>('/progress');
    if (res.data && res.data.progress) {
      return res.data.progress;
    }
    return null;
  }

  public async getDailyMissions(): Promise<any> {
    const res = await this.request<{ success: boolean; missions: any[]; newlyCompleted: any[] }>('/missions');
    return res.data || null;
  }

  public async getXpTransactions(): Promise<any[]> {
    const res = await this.request<{ success: boolean; history: any[] }>('/xp-history');
    if (res.data && res.data.history) {
      return res.data.history;
    }
    return [];
  }

  public async getEyeComfortRisk(): Promise<any> {
    const res = await this.request<{ success: boolean; comfortRisk: any }>('/telemetry/comfort-risk');
    if (res.data && res.data.comfortRisk) {
      return res.data.comfortRisk;
    }
    return null;
  }

  public async evaluateComfortRisk(payload: {
    blinkRate?: number;
    distanceCm?: number;
    faceRatio?: number;
    continuousMinutes?: number;
    breaksTaken?: number;
  }): Promise<any> {
    const res = await this.request<{ success: boolean; comfortRisk: any }>('/telemetry/comfort-risk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.data && res.data.comfortRisk) {
      return res.data.comfortRisk;
    }
    return null;
  }

  public async updateSessionDuration(additionalMinutes: number = 1): Promise<ScreenSession> {
    await this.heartbeatSession(additionalMinutes);
    return StorageService.updateTodaySession(this.activeUserId, {
      durationMinutes: (StorageService.getTodaySession(this.activeUserId).durationMinutes || 0) + additionalMinutes,
    });
  }

  public async logBreak(): Promise<{ breaksTaken: number; eyeCoins: number }> {
    const res = await this.request<{ eyeCoins: number }>('/sessions/break', {
      method: 'POST',
    });

    const user = StorageService.getUser();
    const currentToday = StorageService.getTodaySession(user.id);
    const updated = StorageService.updateTodaySession(user.id, {
      breaksTaken: (currentToday.breaksTaken || 0) + 1,
    });

    const newCoins = res.data?.eyeCoins ?? ((user.eyeCoins || 100) + 10);
    StorageService.setUser({ ...user, eyeCoins: newCoins });

    return { breaksTaken: updated.breaksTaken, eyeCoins: newCoins };
  }

  public async logDistanceWarning(distanceCm: number, faceRatio: number): Promise<void> {
    await this.request('/telemetry/distance-warning', {
      method: 'POST',
      body: JSON.stringify({ distanceCm, faceRatio }),
    });

    const user = StorageService.getUser();
    const currentToday = StorageService.getTodaySession(user.id);
    StorageService.updateTodaySession(user.id, {
      distanceWarningsCount: (currentToday.distanceWarningsCount || 0) + 1,
      wellnessScore: Math.max(50, (currentToday.wellnessScore || 85) - 1),
    });
  }

  public async logBlinkStats(blinksPerMinute: number, eyeAspectRatio: number, isBlinking: boolean = false): Promise<void> {
    await this.request('/telemetry/blink-stats', {
      method: 'POST',
      body: JSON.stringify({ blinksPerMinute, eyeAspectRatio, isBlinking }),
    });
  }

  public async getBlinkStats(): Promise<any[]> {
    const res = await this.request<{ blinkLogs: any[] }>('/telemetry/blink-stats', { method: 'GET' });
    return res.data?.blinkLogs || [];
  }

  public async uploadAvatar(fileOrBase64: File | string): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      let bodyData: any;
      if (typeof fileOrBase64 === 'string') {
        bodyData = JSON.stringify({ imageData: fileOrBase64 });
      } else {
        const formData = new FormData();
        formData.append('file', fileOrBase64);
        bodyData = formData;
      }

      const res = await this.request<{ message: string; avatarUrl: string; user: any }>('/user/avatar', {
        method: 'POST',
        body: bodyData,
      });

      if (res.data && res.data.user) {
        const user = StorageService.getUser();
        const updatedUser = { ...user, ...res.data.user, avatar: res.data.avatarUrl || res.data.user.avatar };
        StorageService.setUser(updatedUser);
        return { success: true, user: updatedUser };
      }
      return { success: false, error: res.error || 'Upload failed' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Avatar upload error' };
    }
  }

  public async deleteAvatar(): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const res = await this.request<{ message: string; user: any }>('/user/avatar', {
        method: 'DELETE',
      });

      if (res.data && res.data.user) {
        const user = StorageService.getUser();
        const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=0D9488&color=fff&bold=true`;
        const updatedUser = { ...user, avatar: defaultAvatar };
        StorageService.setUser(updatedUser);
        return { success: true, user: updatedUser };
      }
      return { success: false, error: res.error || 'Delete failed' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Avatar removal error' };
    }
  }

  public async logReminderHistory(status: 'completed' | 'skipped' | 'triggered', durationSeconds: number = 20): Promise<void> {
    await this.request('/reminders/history', {
      method: 'POST',
      body: JSON.stringify({ status, durationSeconds }),
    });
  }

  public async getReminderHistory(): Promise<any[]> {
    const res = await this.request<{ breakHistory: any[] }>('/reminders/history', { method: 'GET' });
    return res.data?.breakHistory || [];
  }

  public async getPersonalizedRecommendations(): Promise<{ recommendations: any[]; disclaimer: string }> {
    const res = await this.request<{ recommendations: any[]; disclaimer: string }>('/recommendations', { method: 'GET' });
    return res.data || { recommendations: [], disclaimer: 'General wellness suggestions (Non-Medical)' };
  }

  public async dismissRecommendation(ruleId: string): Promise<void> {
    await this.request('/recommendations/dismiss', {
      method: 'POST',
      body: JSON.stringify({ ruleId }),
    });
  }

  public async getAnalyticsReport(range: 'today' | '7days' | '30days' = '7days'): Promise<{ summary: any; sessions: any[]; days: number; disclaimer: string }> {
    const res = await this.request<any>(`/reports/analytics?range=${range}`, { method: 'GET' });
    return res.data || { summary: {}, sessions: [], days: 7, disclaimer: 'General Ergonomic Analytics (Non-Medical)' };
  }

  public async getCoinTransactions(): Promise<any[]> {
    const res = await this.request<{ transactions: any[] }>('/rewards/transactions', { method: 'GET' });
    return res.data?.transactions || [];
  }

  public async getRewards(): Promise<{ catalog: any[]; rewards: any[]; eyeCoins: number; appliedTheme?: string; appliedFrame?: string }> {
    const res = await this.request<any>('/rewards', { method: 'GET' });
    return {
      catalog: res.data?.catalog || res.data?.rewards || [],
      rewards: res.data?.catalog || res.data?.rewards || [],
      eyeCoins: res.data?.eyeCoins ?? 100,
      appliedTheme: res.data?.appliedTheme,
      appliedFrame: res.data?.appliedFrame,
    };
  }

  public async purchaseReward(rewardId: number): Promise<{ success: boolean; message?: string; eyeCoins?: number; error?: string; required?: number; current?: number }> {
    const res = await this.request<any>('/rewards/purchase', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    });
    if (res.data) {
      if (res.data.eyeCoins !== undefined) {
        const user = StorageService.getUser();
        if (user) StorageService.setUser({ ...user, eyeCoins: res.data.eyeCoins });
      }
      return res.data;
    }
    return { success: false, error: res.error || 'Purchase failed' };
  }

  public async applyReward(rewardId: number): Promise<{ success: boolean; appliedTheme?: string; appliedFrame?: string; error?: string }> {
    const res = await this.request<any>('/rewards/apply', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    });
    return res.data || { success: false, error: res.error || 'Apply failed' };
  }

  public async getUserCustomization(): Promise<any> {
    const res = await this.request<{ success: boolean; customization: any }>('/profile/customization');
    return res.data?.customization || null;
  }

  public async getBadges(): Promise<any[]> {
    const res = await this.request<{ badges: any[] }>('/badges', { method: 'GET' });
    if (Array.isArray(res.data?.badges)) return res.data!.badges;
    if (Array.isArray(res.data)) return res.data as any[];
    return [];
  }

  public async getChallenges(): Promise<{ challenges: any[]; periodDate: string }> {
    const res = await this.request<{ challenges: any[]; periodDate: string }>('/challenges', { method: 'GET' });
    return res.data || { challenges: [], periodDate: '' };
  }

  public async claimChallenge(challengeId: string): Promise<{ success: boolean; claimed_coins: number; total_coins: number }> {
    const res = await this.request<any>('/challenges/claim', {
      method: 'POST',
      body: JSON.stringify({ challengeId }),
    });
    return res.data || { success: false, claimed_coins: 0, total_coins: 0 };
  }

  public async getLevelSummary(): Promise<{ level: number; title: string; totalXP: number; nextLevelXP: number; progressPercent: number }> {
    const res = await this.request<any>('/level/summary', { method: 'GET' });
    return res.data || { level: 1, title: 'Vision Novice', totalXP: 0, nextLevelXP: 150, progressPercent: 0 };
  }

  // Exercises
  public async logExercise(exerciseId: string, exerciseName: string, durationSeconds: number) {
    const res = await this.request<any>('/exercises/log', {
      method: 'POST',
      body: JSON.stringify({ exerciseId, exerciseName, durationSeconds }),
    });

    const user = StorageService.getUser();
    StorageService.addExerciseLog(user.id, exerciseId, exerciseName, durationSeconds);
    const updatedStreak = StorageService.getStreakInfo(user.id);

    const newCoins = res.data?.eyeCoins ?? ((user.eyeCoins || 100) + 15);
    StorageService.setUser({ ...user, eyeCoins: newCoins });

    return {
      streak: res.data?.streak ? {
        userId: user.id,
        currentStreak: res.data.streak.current_streak,
        longestStreak: res.data.streak.longest_streak,
        lastCompletedDate: new Date().toISOString().split('T')[0],
        weeklyHistory: res.data.streak.weekly_history || [],
      } : updatedStreak,
      eyeCoins: newCoins,
    };
  }

  public async redeemReward(rewardId: number): Promise<{ success: boolean; message?: string; eyeCoins?: number; error?: string }> {
    return this.purchaseReward(rewardId);
  }

  // Gamification: Scratch Cards
  public async getScratchCards(): Promise<ScratchCard[]> {
    const res = await this.request<{ scratchCards: ScratchCard[] }>('/scratch-cards');
    if (res.data && res.data.scratchCards) {
      return res.data.scratchCards;
    }
    return [
      { id: 1, userId: this.activeUserId, coins_won: 50, is_scratched: 0, created_at: new Date().toISOString() }
    ];
  }

  public async scratchCard(cardId: number): Promise<{ success: boolean; coins_won: number; total_coins: number; error?: string }> {
    const res = await this.request<any>('/scratch-cards/scratch', {
      method: 'POST',
      body: JSON.stringify({ cardId }),
    });

    if (res.data && res.data.success) {
      const user = StorageService.getUser();
      StorageService.setUser({ ...user, eyeCoins: res.data.total_coins });
      return res.data;
    }

    const user = StorageService.getUser();
    const newCoins = (user.eyeCoins || 100) + 50;
    StorageService.setUser({ ...user, eyeCoins: newCoins });
    return { success: true, coins_won: 50, total_coins: newCoins };
  }

  // Gamification: Badges fallback
  public async getBadgesLegacy(): Promise<any[]> {
    return this.getBadges();
  }

  // Reports
  public async getReportsSummary() {
    const res = await this.request<any>('/reports/summary');
    if (res.data && res.data.sessions) {
      return res.data;
    }
    const user = StorageService.getUser();
    return {
      today_score: {
        total_score: 88,
        screen_score: 28,
        breaks_score: 22,
        distance_score: 18,
        exercise_score: 12,
        blink_score: 8,
      },
      sessions: StorageService.getSessions(user.id),
    };
  }

  // Notifications
  public async getNotifications(): Promise<InAppNotification[]> {
    const res = await this.request<{ notifications: InAppNotification[] }>('/notifications');
    if (res.data && res.data.notifications) {
      return res.data.notifications;
    }
    return StorageService.getNotifications();
  }

  public async markNotificationsRead() {
    await this.request('/notifications/read', { method: 'POST' });
    StorageService.markAllNotificationsRead();
  }

  // Background Computer Vision & Desktop Monitor
  public async startBackgroundMonitoring(settings?: any): Promise<{ success: boolean; state?: string; error?: string }> {
    const res = await this.request<{ success: boolean; state: string; session?: any }>('/monitor/start', {
      method: 'POST',
      body: JSON.stringify({ settings }),
    });
    return res.data || { success: false, error: res.error || 'Failed to start background monitoring' };
  }

  public async pauseBackgroundMonitoring(): Promise<{ success: boolean; state?: string }> {
    const res = await this.request<{ success: boolean; state: string }>('/monitor/pause', {
      method: 'POST',
    });
    return res.data || { success: false };
  }

  public async resumeBackgroundMonitoring(): Promise<{ success: boolean; state?: string }> {
    const res = await this.request<{ success: boolean; state: string }>('/monitor/resume', {
      method: 'POST',
    });
    return res.data || { success: false };
  }

  public async stopBackgroundMonitoring(): Promise<{ success: boolean; state?: string }> {
    const res = await this.request<{ success: boolean; state: string }>('/monitor/stop', {
      method: 'POST',
    });
    return res.data || { success: false };
  }

  public async getBackgroundMonitorStatus(): Promise<{ success: boolean; status?: any }> {
    const res = await this.request<{ success: boolean; status: any }>('/monitor/status');
    return res.data || { success: false, status: null };
  }

  public async updateBackgroundSettings(settings: any): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/monitor/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
    return res.data?.success || false;
  }

  public async testAlertSound(category: string): Promise<boolean> {
    const res = await this.request<{ success: boolean }>('/monitor/sound-test', {
      method: 'POST',
      body: JSON.stringify({ category }),
    });
    return res.data?.success || false;
  }
}

export const apiService = new ApiService();

