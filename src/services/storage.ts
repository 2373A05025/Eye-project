import {
  User,
  UserSettings,
  ScreenSession,
  ExerciseLog,
  StreakInfo,
  WellnessReport,
  InAppNotification
} from '../types';

const STORAGE_KEYS = {
  CURRENT_USER: 'eyeguard_current_user',
  USERS: 'eyeguard_users',
  SETTINGS: 'eyeguard_settings',
  SESSIONS: 'eyeguard_sessions',
  EXERCISES: 'eyeguard_exercise_logs',
  STREAKS: 'eyeguard_streaks',
  NOTIFICATIONS: 'eyeguard_notifications',
};

// Initial default user
const DEFAULT_USER: User = {
  id: 1,
  name: 'Alex Rivera',
  email: 'alex.rivera@example.com',
  role: 'Product Designer',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  targetDailyScreenMinutes: 360, // 6 hours
  wearsGlasses: true,
  eyeConditionsNotes: 'Mild digital eye strain in evenings',
  createdAt: '2026-08-01',
};

// Demo users
export const DEMO_USERS: User[] = [
  DEFAULT_USER,
  {
    id: 2,
    name: 'Dr. Sarah Chen',
    email: 'sarah.chen@techlabs.io',
    role: 'Software Architect',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    targetDailyScreenMinutes: 480,
    wearsGlasses: false,
    eyeConditionsNotes: 'Dry eyes during prolonged coding sessions',
    createdAt: '2026-08-10',
  },
  {
    id: 3,
    name: 'Karan Sharma',
    email: 'karan.sharma@creativestudio.io',
    role: 'Creative Director',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    targetDailyScreenMinutes: 420,
    wearsGlasses: true,
    eyeConditionsNotes: 'Frequent headaches when looking closely at monitors',
    createdAt: '2026-08-15',
  }
];

const DEFAULT_SETTINGS: UserSettings = {
  userId: 1,
  breakIntervalMinutes: 20,
  breakDurationSeconds: 20,
  distanceThresholdRatio: 0.32, // ratio of face bbox to frame height
  distanceAudioAlert: true,
  blinkLowAlert: true,
  waterReminderIntervalMinutes: 60,
  soundVolume: 75,
  eyeRelaxTheme: 'forest-calm',
};

// Seed historical past 7 days sessions
const getPastDateStr = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
};

const SEED_SESSIONS: ScreenSession[] = [
  {
    id: 101,
    userId: 1,
    startTime: `${getPastDateStr(6)} 09:15:00`,
    endTime: `${getPastDateStr(6)} 16:30:00`,
    durationMinutes: 340,
    breaksTaken: 11,
    distanceWarningsCount: 6,
    averageBlinkRate: 14.8,
    wellnessScore: 84,
    date: getPastDateStr(6),
  },
  {
    id: 102,
    userId: 1,
    startTime: `${getPastDateStr(5)} 10:00:00`,
    endTime: `${getPastDateStr(5)} 17:45:00`,
    durationMinutes: 390,
    breaksTaken: 9,
    distanceWarningsCount: 12,
    averageBlinkRate: 12.1,
    wellnessScore: 76,
    date: getPastDateStr(5),
  },
  {
    id: 103,
    userId: 1,
    startTime: `${getPastDateStr(4)} 08:30:00`,
    endTime: `${getPastDateStr(4)} 15:00:00`,
    durationMinutes: 310,
    breaksTaken: 14,
    distanceWarningsCount: 4,
    averageBlinkRate: 16.4,
    wellnessScore: 92,
    date: getPastDateStr(4),
  },
  {
    id: 104,
    userId: 1,
    startTime: `${getPastDateStr(3)} 09:00:00`,
    endTime: `${getPastDateStr(3)} 18:00:00`,
    durationMinutes: 440,
    breaksTaken: 8,
    distanceWarningsCount: 15,
    averageBlinkRate: 11.5,
    wellnessScore: 68,
    date: getPastDateStr(3),
  },
  {
    id: 105,
    userId: 1,
    startTime: `${getPastDateStr(2)} 09:30:00`,
    endTime: `${getPastDateStr(2)} 16:00:00`,
    durationMinutes: 320,
    breaksTaken: 12,
    distanceWarningsCount: 5,
    averageBlinkRate: 15.2,
    wellnessScore: 88,
    date: getPastDateStr(2),
  },
  {
    id: 106,
    userId: 1,
    startTime: `${getPastDateStr(1)} 09:10:00`,
    endTime: `${getPastDateStr(1)} 17:00:00`,
    durationMinutes: 375,
    breaksTaken: 13,
    distanceWarningsCount: 7,
    averageBlinkRate: 15.0,
    wellnessScore: 86,
    date: getPastDateStr(1),
  },
  {
    id: 107,
    userId: 1,
    startTime: `${getPastDateStr(0)} 09:00:00`,
    durationMinutes: 0, // Real-time tracked by screenTimeService
    breaksTaken: 0,
    distanceWarningsCount: 0,
    averageBlinkRate: 15.0,
    wellnessScore: 90,
    date: getPastDateStr(0),
  }
];

const SEED_EXERCISES: ExerciseLog[] = [
  {
    id: 201,
    userId: 1,
    exerciseId: 'palming',
    exerciseName: 'Palming Warmth Relaxation',
    completedAt: `${getPastDateStr(4)} 11:30:00`,
    durationSeconds: 60,
    date: getPastDateStr(4),
  },
  {
    id: 202,
    userId: 1,
    exerciseId: 'figure-eight',
    exerciseName: 'Figure-Eight Tracking',
    completedAt: `${getPastDateStr(3)} 14:10:00`,
    durationSeconds: 45,
    date: getPastDateStr(3),
  },
  {
    id: 203,
    userId: 1,
    exerciseId: 'near-far',
    exerciseName: 'Near & Far Focus Shift',
    completedAt: `${getPastDateStr(2)} 15:40:00`,
    durationSeconds: 60,
    date: getPastDateStr(2),
  },
  {
    id: 204,
    userId: 1,
    exerciseId: '20-20-20',
    exerciseName: '20-20-20 Distant Gazing',
    completedAt: `${getPastDateStr(1)} 10:25:00`,
    durationSeconds: 20,
    date: getPastDateStr(1),
  },
  {
    id: 205,
    userId: 1,
    exerciseId: 'palming',
    exerciseName: 'Palming Warmth Relaxation',
    completedAt: `${getPastDateStr(0)} 11:00:00`,
    durationSeconds: 60,
    date: getPastDateStr(0),
  }
];

export class StorageService {
  public static getAllUsers(): User[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEMO_USERS));
    return DEMO_USERS;
  }

  public static saveAllUsers(users: User[]) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  public static registerUser(userData: Omit<User, 'id' | 'createdAt'>): User {
    const users = this.getAllUsers();
    const newUser: User = {
      ...userData,
      id: Date.now(),
      createdAt: new Date().toISOString().split('T')[0],
      avatar: userData.avatar || `https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80`,
    };
    users.push(newUser);
    this.saveAllUsers(users);
    this.setUser(newUser);

    // Initialize default settings & initial session for new user
    this.saveSettings({ ...DEFAULT_SETTINGS, userId: newUser.id });
    this.getTodaySession(newUser.id);
    return newUser;
  }

  public static loginUser(email: string): User | null {
    const users = this.getAllUsers();
    const found = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
    if (found) {
      this.setUser(found);
      return found;
    }
    return null;
  }

  public static getUser(): User | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (data) return JSON.parse(data);
    } catch {}
    return null;
  }

  public static setUser(user: User) {
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  }

  public static clearSession() {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    localStorage.removeItem('eyeguard_auth_token');
  }

  public static getSettings(userId: number): UserSettings {
    try {
      const data = localStorage.getItem(`${STORAGE_KEYS.SETTINGS}_${userId}`);
      if (data) return JSON.parse(data);
    } catch {}
    return { ...DEFAULT_SETTINGS, userId };
  }

  public static saveSettings(settings: UserSettings) {
    localStorage.setItem(`${STORAGE_KEYS.SETTINGS}_${settings.userId}`, JSON.stringify(settings));
  }

  public static getSessions(userId: number): ScreenSession[] {
    try {
      const data = localStorage.getItem(`${STORAGE_KEYS.SESSIONS}_${userId}`);
      if (data) return JSON.parse(data);
    } catch {}
    // Seed initial
    localStorage.setItem(`${STORAGE_KEYS.SESSIONS}_${userId}`, JSON.stringify(SEED_SESSIONS));
    return SEED_SESSIONS;
  }

  public static saveSessions(userId: number, sessions: ScreenSession[]) {
    localStorage.setItem(`${STORAGE_KEYS.SESSIONS}_${userId}`, JSON.stringify(sessions));
  }

  public static getTodaySession(userId: number): ScreenSession {
    const today = getPastDateStr(0);
    const sessions = this.getSessions(userId);
    let todaySession = sessions.find(s => s.date === today);
    if (!todaySession) {
      todaySession = {
        id: Date.now(),
        userId,
        startTime: `${today} ${new Date().toTimeString().split(' ')[0]}`,
        durationMinutes: 0,
        breaksTaken: 0,
        distanceWarningsCount: 0,
        averageBlinkRate: 15.0,
        wellnessScore: 90,
        date: today,
      };
      sessions.unshift(todaySession);
      this.saveSessions(userId, sessions);
    }
    return todaySession;
  }

  public static updateTodaySession(userId: number, update: Partial<ScreenSession>): ScreenSession {
    const today = getPastDateStr(0);
    const sessions = this.getSessions(userId);
    let index = sessions.findIndex(s => s.date === today);
    if (index === -1) {
      const newSession: ScreenSession = {
        id: Date.now(),
        userId,
        startTime: `${today} ${new Date().toTimeString().split(' ')[0]}`,
        durationMinutes: 0,
        breaksTaken: 0,
        distanceWarningsCount: 0,
        averageBlinkRate: 15.0,
        wellnessScore: 90,
        date: today,
        ...update,
      };
      sessions.unshift(newSession);
      this.saveSessions(userId, sessions);
      return newSession;
    }
    sessions[index] = { ...sessions[index], ...update };
    this.saveSessions(userId, sessions);
    return sessions[index];
  }

  public static getExerciseLogs(userId: number): ExerciseLog[] {
    try {
      const data = localStorage.getItem(`${STORAGE_KEYS.EXERCISES}_${userId}`);
      if (data) return JSON.parse(data);
    } catch {}
    localStorage.setItem(`${STORAGE_KEYS.EXERCISES}_${userId}`, JSON.stringify(SEED_EXERCISES));
    return SEED_EXERCISES;
  }

  public static addExerciseLog(userId: number, exerciseId: string, exerciseName: string, durationSeconds: number): ExerciseLog {
    const logs = this.getExerciseLogs(userId);
    const today = getPastDateStr(0);
    const newLog: ExerciseLog = {
      id: Date.now(),
      userId,
      exerciseId,
      exerciseName,
      completedAt: new Date().toISOString(),
      durationSeconds,
      date: today,
    };
    logs.unshift(newLog);
    localStorage.setItem(`${STORAGE_KEYS.EXERCISES}_${userId}`, JSON.stringify(logs));
    return newLog;
  }

  /**
   * Calculates streaks cleanly avoiding duplicate daily increments
   */
  public static getStreakInfo(userId: number): StreakInfo {
    const logs = this.getExerciseLogs(userId);
    const uniqueDays = Array.from(new Set(logs.map(l => l.date))).sort().reverse();
    
    const today = getPastDateStr(0);
    const yesterday = getPastDateStr(1);

    // Build weekly history for the last 7 days (today down to 6 days ago)
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyHistory = [];

    for (let i = 6; i >= 0; i--) {
      const dateStr = getPastDateStr(i);
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayName = dayNames[d.getDay()];
      const dayLogs = logs.filter(l => l.date === dateStr);
      weeklyHistory.push({
        date: dateStr,
        dayName,
        completed: dayLogs.length > 0,
        exercisesCount: dayLogs.length,
      });
    }

    // Calculate current streak
    let currentStreak = 0;
    // Check if consecutive from today or yesterday
    let checkDate = new Date();
    if (!uniqueDays.includes(today) && !uniqueDays.includes(yesterday)) {
      currentStreak = 0;
    } else {
      let activeCheck = uniqueDays.includes(today) ? 0 : 1;
      while (true) {
        const dStr = getPastDateStr(activeCheck);
        if (uniqueDays.includes(dStr)) {
          currentStreak++;
          activeCheck++;
        } else {
          break;
        }
      }
    }

    // Longest streak
    let longestStreak = Math.max(currentStreak, 5); // Default sample longest

    return {
      userId,
      currentStreak: Math.max(currentStreak, 1),
      longestStreak: Math.max(longestStreak, currentStreak),
      lastCompletedDate: uniqueDays[0] || today,
      weeklyHistory,
    };
  }

  /**
   * Calculates transparent Eye Wellness Score (0-100)
   */
  public static calculateWellnessScore(
    screenMinutes: number,
    targetScreenMinutes: number,
    breaksTaken: number,
    distanceWarnings: number,
    exercisesCompletedCount: number,
    avgBlinkRate: number
  ): { score: number; breakdown: WellnessReport['scoreBreakdown']; recommendations: string[] } {
    // 1. Screen Time Score (Max 30)
    let screenScore = 30;
    if (screenMinutes > targetScreenMinutes) {
      const overtimeRatio = (screenMinutes - targetScreenMinutes) / 60;
      screenScore = Math.max(10, 30 - overtimeRatio * 5);
    }

    // 2. Breaks Score (Max 25): expect roughly 1 break per 30-40 min of screen time
    const expectedBreaks = Math.max(1, Math.floor(screenMinutes / 30));
    const breakRatio = Math.min(1.2, breaksTaken / expectedBreaks);
    const breaksScore = Math.round(Math.min(25, breakRatio * 25));

    // 3. Distance Score (Max 20): start from 20, deduct for distance violations
    const distanceScore = Math.max(5, 20 - distanceWarnings * 2);

    // 4. Exercise Score (Max 15)
    const exerciseScore = exercisesCompletedCount >= 2 ? 15 : exercisesCompletedCount === 1 ? 10 : 3;

    // 5. Blink Score (Max 10): Normal blink rate is 12-18 blinks/min
    let blinkScore = 10;
    if (avgBlinkRate < 10) {
      blinkScore = 4;
    } else if (avgBlinkRate < 13) {
      blinkScore = 7;
    } else if (avgBlinkRate > 25) {
      blinkScore = 8;
    }

    const totalScore = Math.round(screenScore + breaksScore + distanceScore + exerciseScore + blinkScore);

    const recommendations: string[] = [];
    if (distanceWarnings > 3) {
      recommendations.push('Maintain at least 50-70cm distance (arm’s length) from your monitor to reduce ciliary muscle strain.');
    }
    if (breaksTaken < expectedBreaks) {
      recommendations.push('Follow the 20-20-20 rule more frequently: every 20 minutes, gaze 20 feet away for 20 seconds.');
    }
    if (exercisesCompletedCount === 0) {
      recommendations.push('Complete at least one 60-second eye relaxation exercise (e.g. Palming or Near-Far focus).');
    }
    if (avgBlinkRate < 12) {
      recommendations.push('Blink rate is lower than recommended (14-18/min). Try conscious blinking during intense reading.');
    }
    if (recommendations.length === 0) {
      recommendations.push('Excellent digital eye hygiene today! Keep maintaining regular breaks and good monitor posture.');
    }

    return {
      score: Math.min(100, Math.max(10, totalScore)),
      breakdown: {
        screenTimeScore: Math.round(screenScore),
        breaksScore,
        distanceScore,
        exerciseScore,
        blinkScore,
      },
      recommendations,
    };
  }

  /**
   * Notifications
   */
  public static getNotifications(): InAppNotification[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (data) return JSON.parse(data);
    } catch {}
    const defaultNotifs: InAppNotification[] = [
      {
        id: 'notif-1',
        type: 'break',
        title: '20-20-20 Reminder',
        message: 'You have been working for 20 mins. Look 20 feet away for 20 seconds.',
        timestamp: '10 mins ago',
        read: false,
        actionLabel: 'Take Break',
        actionTab: 'break',
      },
      {
        id: 'notif-2',
        type: 'water',
        title: 'Hydration Check',
        message: 'Drink a glass of water. Good hydration keeps ocular tear film healthy!',
        timestamp: '45 mins ago',
        read: false,
        actionLabel: 'Hydrated',
      },
      {
        id: 'notif-3',
        type: 'streak',
        title: 'Streak on Fire! 🔥',
        message: 'You are on a 5-day daily eye care streak. Complete today’s exercise to keep it going.',
        timestamp: '2 hours ago',
        read: true,
        actionLabel: 'Exercises',
        actionTab: 'exercises',
      }
    ];
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(defaultNotifs));
    return defaultNotifs;
  }

  public static addNotification(notif: Omit<InAppNotification, 'id' | 'timestamp' | 'read'>): InAppNotification {
    const list = this.getNotifications();
    const newNotif: InAppNotification = {
      ...notif,
      id: `notif-${Date.now()}`,
      timestamp: 'Just now',
      read: false,
    };
    list.unshift(newNotif);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list.slice(0, 20)));
    return newNotif;
  }

  public static markAllNotificationsRead() {
    const list = this.getNotifications().map(n => ({ ...n, read: true }));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
  }
}
