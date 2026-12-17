export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  avatar: string;
  targetDailyScreenMinutes: number; // e.g. 480 mins (8 hours)
  wearsGlasses: boolean;
  eyeConditionsNotes?: string;
  eyeCoins?: number;
  createdAt: string;
}

export interface Reward {
  id: number;
  title: string;
  description: string;
  coin_cost: number;
  category: 'theme' | 'badge' | 'soundpack';
  icon: string;
  is_unlocked?: boolean;
}

export interface ScratchCard {
  id: number;
  userId: number;
  coins_won: number;
  is_scratched: number;
  scratched_at?: string;
  created_at: string;
}

export interface Badge {
  id: number | string;
  badge_id: string;
  badge_name: string;
  badge_description: string;
  badge_icon: string;
  unlocked_at?: string;
}


export interface UserSettings {
  userId: number;
  breakIntervalMinutes: number; // 20
  breakDurationSeconds: number; // 20
  distanceThresholdRatio: number; // 0.28 (lower = closer)
  distanceAudioAlert: boolean;
  blinkLowAlert: boolean;
  waterReminderIntervalMinutes: number; // 60
  soundVolume: number; // 0-100
  eyeRelaxTheme: 'dark-soothing' | 'soft-warm' | 'forest-calm' | 'ocean-rest';

  // Desktop Notifications & Background Monitoring
  desktopNotificationsEnabled?: boolean;
  notifyLowBlink?: boolean;
  notifyScreenTime?: boolean;
  notifyBreaks?: boolean;
  notifyDistance?: boolean;
  notifyNoFace?: boolean;
  notifyBlinkSummary?: boolean;
  notificationCooldownMinutes?: number;

  // Audio Alert System
  alertSoundsEnabled?: boolean;
  soundDistanceWarning?: boolean;
  soundLowBlink?: boolean;
  soundScreenBreak?: boolean;
  sound202020?: boolean;
  soundFaceNotDetected?: boolean;
}

export interface ScreenSession {
  id: number;
  userId: number;
  startTime: string;
  endTime?: string;
  start_time?: string;
  end_time?: string;
  is_active?: number;
  durationMinutes: number;
  breaksTaken: number;
  distanceWarningsCount: number;
  averageBlinkRate: number; // blinks per min
  wellnessScore: number;
  date: string; // YYYY-MM-DD
}

export interface Exercise {
  id: string;
  name: string;
  tagline: string;
  category: 'relaxation' | 'focus' | 'mobility' | 'lubrication';
  durationSeconds: number;
  instructions: string[];
  benefits: string;
  difficulty: 'Easy' | 'Moderate';
  icon: string;
}

export interface ExerciseLog {
  id: number;
  userId: number;
  exerciseId: string;
  exerciseName: string;
  completedAt: string;
  durationSeconds: number;
  date: string; // YYYY-MM-DD
}

export interface StreakInfo {
  userId: number;
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate: string;
  weeklyHistory: { date: string; dayName: string; completed: boolean; exercisesCount: number }[];
}

export interface FoodItem {
  id: string;
  name: string;
  category: 'Vegetables' | 'Fruits' | 'Nuts & Seeds' | 'Proteins' | 'Beverages';
  nutrients: string[];
  keyNutrient: string;
  relevance: string;
  servingSuggestion: string;
  icon: string;
  dietType: 'Vegetarian' | 'Vegan' | 'Non-Vegetarian';
}

export interface WellnessReport {
  date: string;
  score: number;
  totalScreenMinutes: number;
  breaksTaken: number;
  targetBreaks: number;
  distanceWarnings: number;
  exercisesCompleted: number;
  avgBlinkRate: number;
  scoreBreakdown: {
    screenTimeScore: number; // max 30
    breaksScore: number; // max 25
    distanceScore: number; // max 20
    exerciseScore: number; // max 15
    blinkScore: number; // max 10
  };
  recommendations: string[];
}

export interface InAppNotification {
  id: string;
  type: 'break' | 'distance' | 'water' | 'exercise' | 'streak' | 'tip';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionLabel?: string;
  actionTab?: string;
}
