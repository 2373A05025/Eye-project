/**
 * EyeGuard AI: Smart Digital Eye Care Assistant
 * Real-time vision wellness, digital ergonomics & screen posture companion
 */

import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { WelcomeHome } from './components/WelcomeHome';
import { Dashboard } from './components/Dashboard';
import { EyeMonitor } from './components/EyeMonitor';
import { ScreenTimeTracker } from './components/ScreenTimeTracker';
import { BreakReminder } from './components/BreakReminder';
import { EyeExercises } from './components/EyeExercises';
import { FoodSuggestions } from './components/FoodSuggestions';
import { Reports } from './components/Reports';
import { Reminders } from './components/Reminders';
import { Profile } from './components/Profile';
import { Settings } from './components/Settings';
import { RewardsStore } from './components/RewardsStore';
import { AuthModal } from './components/AuthModal';
import { ScratchCardModal } from './components/ScratchCardModal';
import { BreakReminderModal } from './components/common/BreakReminderModal';
import { NotificationToast } from './components/NotificationToast';

import { StorageService } from './services/storage';
import { apiService } from './services/api';
import { cvEngine } from './services/cvEngine';
import { warningEngine } from './services/warningEngine';
import { soundService } from './services/sound';
import { screenTimeService } from './services/screenTimeService';
import { notificationService } from './services/notificationService';
import { User, UserSettings, ScreenSession, StreakInfo, ExerciseLog, InAppNotification } from './types';
import confetti from 'canvas-confetti';

export default function App() {
  const initialUser = StorageService.getUser();
  const hasToken = typeof window !== 'undefined' && !!apiService.getToken();

  // Authentication & Navigation state (Immediate setup, no splash screen delay)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!(hasToken && initialUser));
  const [user, setUser] = useState<User | null>(hasToken ? initialUser : null);

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [appliedTheme, setAppliedTheme] = useState<string>('default');
  const [settings, setSettings] = useState<UserSettings>(() => ({
    userId: 0,
    breakIntervalMinutes: 20,
    breakDurationSeconds: 20,
    distanceThresholdRatio: 0.32,
    distanceAudioAlert: true,
    blinkLowAlert: true,
    waterReminderIntervalMinutes: 60,
    soundVolume: 75,
    eyeRelaxTheme: 'forest-calm',
  }));
  const [sessions, setSessions] = useState<ScreenSession[]>([]);
  const [todaySession, setTodaySession] = useState<ScreenSession | null>(() => {
    return initialUser ? StorageService.getTodaySession(initialUser.id) : null;
  });
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseLog[]>([]);
  const [streakInfo, setStreakInfo] = useState<StreakInfo>({
    userId: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: '',
    weeklyHistory: [],
  });
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [activeToast, setActiveToast] = useState<InAppNotification | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isBreakModalOpen, setIsBreakModalOpen] = useState<boolean>(false);

  // Helper to initialize screen time tracking upon auth
  const initializeScreenTime = async (userId: number) => {
    const statsData = await apiService.getActiveSession();
    let activeSession = statsData.activeSession;
    if (!activeSession) {
      activeSession = await apiService.startScreenSession();
    }

    screenTimeService.startUserSession(
      userId,
      statsData.completedTodayMinutes || 0,
      activeSession,
      statsData.sessionCountToday || 1
    );
  };

  // Validate authentication session on app launch silently in background
  useEffect(() => {
    async function checkAuthSession() {
      if (!hasToken) {
        setIsAuthenticated(false);
        setUser(null);
        return;
      }

      const currentUser = await apiService.getMe();
      if (currentUser) {
        setUser(currentUser);
        setIsAuthenticated(true);
        apiService.setActiveUserId(currentUser.id);

        const backendSettings = await apiService.getUserSettings();
        const userSettings = backendSettings || StorageService.getSettings(currentUser.id);
        setSettings(userSettings);
        notificationService.updateSettings(userSettings);
        screenTimeService.setReminderIntervalSeconds((userSettings.breakIntervalMinutes || 20) * 60);

        const userSessions = StorageService.getSessions(currentUser.id);
        setSessions(userSessions);
        const today = StorageService.getTodaySession(currentUser.id);
        setTodaySession(today);

        const summary = await apiService.getDashboardSummary(currentUser.id);
        if (summary) {
          setUser(summary.user);
          setTodaySession(summary.todaySession);
          setStreakInfo(summary.streakInfo);
        }
        const notifs = await apiService.getNotifications();
        setNotifications(notifs);
        const logs = StorageService.getExerciseLogs(currentUser.id);
        setExerciseLogs(logs);

        const cust = await apiService.getUserCustomization();
        if (cust && cust.appliedTheme) {
          setAppliedTheme(cust.appliedTheme);
        }

        await initializeScreenTime(currentUser.id);
      } else {
        setIsAuthenticated(false);
        setUser(null);
        StorageService.clearSession();
      }
    }

    checkAuthSession();

    // Subscribe to 20-20-20 break triggers
    const unsubscribeReminder = screenTimeService.onReminderTriggered(() => {
      setIsBreakModalOpen(true);
    });

    // Subscribe to Target Reached / Exceeded health alerts
    const unsubscribeTarget = screenTimeService.onTargetReached((evalResult) => {
      const notif = StorageService.addNotification({
        type: 'break',
        title: evalResult.isExceeded ? 'Daily Target Exceeded ⚠️' : 'Daily Target Reached 🎯',
        message: evalResult.recommendation,
        actionLabel: 'Take a Break',
        actionTab: 'break',
      });
      setNotifications(StorageService.getNotifications());
      setActiveToast(notif);
    });

    return () => {
      unsubscribeReminder();
      unsubscribeTarget();
    };
  }, []);

  // Real-time Screen Time Subscription (updates todaySession duration in real time)
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const unsubscribe = screenTimeService.subscribe((stats) => {
      setTodaySession((prev) => {
        if (!prev) return prev;
        if (prev.durationMinutes !== stats.todayTotalMinutes) {
          return { ...prev, durationMinutes: stats.todayTotalMinutes };
        }
        return prev;
      });
    });
    return () => {
      unsubscribe();
    };
  }, [isAuthenticated, user?.id]);

  // Protected route handler
  const handleTabChange = (tab: string) => {
    if (!isAuthenticated || !user) {
      setIsAuthenticated(false);
      return;
    }
    setActiveTab(tab);
  };

  // Auth success handler (on Sign In or Registration)
  const handleAuthSuccess = async (authenticatedUser: User) => {
    setUser(authenticatedUser);
    setIsAuthenticated(true);
    apiService.setActiveUserId(authenticatedUser.id);

    const backendSettings = await apiService.getUserSettings();
    const userSettings = backendSettings || StorageService.getSettings(authenticatedUser.id);
    setSettings(userSettings);
    notificationService.updateSettings(userSettings);
    screenTimeService.setReminderIntervalSeconds((userSettings.breakIntervalMinutes || 20) * 60);

    const userSessions = StorageService.getSessions(authenticatedUser.id);
    setSessions(userSessions);
    const today = StorageService.getTodaySession(authenticatedUser.id);
    setTodaySession(today);

    const summary = await apiService.getDashboardSummary(authenticatedUser.id);
    if (summary) {
      setUser(summary.user);
      setTodaySession(summary.todaySession);
      setStreakInfo(summary.streakInfo);
    }
    const notifs = await apiService.getNotifications();
    setNotifications(notifs);
    const logs = StorageService.getExerciseLogs(authenticatedUser.id);
    setExerciseLogs(logs);

    await initializeScreenTime(authenticatedUser.id);

    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    // 1. Finalize screen time session in SQLite & stop background monitor
    try {
      await apiService.stopBackgroundMonitoring();
    } catch (e) {}
    await screenTimeService.finalizeCurrentSession();

    // 2. Stop active webcam, computer vision monitoring, warning states, and all audio
    window.dispatchEvent(new CustomEvent('eyeguard-tray-command', { detail: { action: 'stop' } }));
    warningEngine.stopSession();
    soundService.stopAllAudio();
    cvEngine.resetAll();
    notificationService.reset();

    // 3. Invalidate session & token
    await apiService.logout();
    apiService.setToken(null);
    StorageService.clearSession();

    // 4. Clear in-memory user data & enforce Login screen
    setIsAuthenticated(false);
    setUser(null);
    setTodaySession(null);
    setSessions([]);
    setExerciseLogs([]);
    setActiveTab('dashboard');
  };

  // Listen for System Tray Actions (view-stats, sign-out)
  useEffect(() => {
    const handleTrayEvent = (e: Event) => {
      const customEvt = e as CustomEvent;
      const action = customEvt.detail?.action;
      if (action === 'view-stats') {
        if (isAuthenticated) {
          setActiveTab('dashboard');
        }
      } else if (action === 'settings') {
        if (isAuthenticated) {
          setActiveTab('settings');
        }
      } else if (action === 'sign-out') {
        handleLogout();
      }
    };

    window.addEventListener('eyeguard-tray-command', handleTrayEvent);
    return () => {
      window.removeEventListener('eyeguard-tray-command', handleTrayEvent);
    };
  }, [isAuthenticated]);

  const handleUpdateUser = async (updatedUser: User) => {
    StorageService.setUser(updatedUser);
    setUser(updatedUser);
    const allUsers = StorageService.getAllUsers();
    const idx = allUsers.findIndex(u => u.id === updatedUser.id);
    if (idx !== -1) {
      allUsers[idx] = updatedUser;
      StorageService.saveAllUsers(allUsers);
    }
    const savedUser = await apiService.updateUserProfile(updatedUser);
    if (savedUser) {
      setUser(savedUser);
    }
  };

  const handleUpdateSettings = async (updatedSettings: Partial<UserSettings>) => {
    if (!user) return;
    const combined = { ...settings, ...updatedSettings };
    StorageService.saveSettings(combined);
    setSettings(combined);
    notificationService.updateSettings(combined);
    if (updatedSettings.breakIntervalMinutes) {
      screenTimeService.setReminderIntervalSeconds(updatedSettings.breakIntervalMinutes * 60);
    }
    await apiService.updateUserSettings(combined);
  };

  // Reset today's session
  const handleResetData = () => {
    if (!user) return;
    if (window.confirm("Reset today's screen time and break counters?")) {
      const reset = StorageService.updateTodaySession(user.id, {
        durationMinutes: 0,
        breaksTaken: 0,
        distanceWarningsCount: 0,
        wellnessScore: 95,
      });
      setTodaySession(reset);
      setSessions(StorageService.getSessions(user.id));
    }
  };

  // Periodic water & posture reminder check
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const waterInterval = setInterval(() => {
      soundService.playWaterReminder();
      const notif = StorageService.addNotification({
        type: 'water',
        title: 'Hydration Break 💧',
        message: 'Remember to drink a glass of water. Proper hydration keeps ocular tear film healthy!',
        actionLabel: 'Logged',
      });
      setNotifications(StorageService.getNotifications());
      setActiveToast(notif);
    }, (settings.waterReminderIntervalMinutes || 60) * 60 * 1000);

    return () => clearInterval(waterInterval);
  }, [settings.waterReminderIntervalMinutes, isAuthenticated, user?.id]);

  // Log water button
  const handleLogWater = () => {
    soundService.playWaterReminder();
    const notif = StorageService.addNotification({
      type: 'water',
      title: 'Water Logged ✓',
      message: 'Great job staying hydrated. Your tear film and ocular surface thank you!',
    });
    setNotifications(StorageService.getNotifications());
    setActiveToast(notif);
  };

  // 20-20-20 Break taken
  const handleTakeBreak = async () => {
    if (!user) return;
    screenTimeService.resetReminderTimer();
    const breakRes = await apiService.logBreak();

    const updated = StorageService.updateTodaySession(user.id, {
      breaksTaken: breakRes.breaksTaken,
    });
    setTodaySession(updated);
    setSessions(StorageService.getSessions(user.id));
    setUser(prev => prev ? { ...prev, eyeCoins: breakRes.eyeCoins } : null);

    const notif = StorageService.addNotification({
      type: 'break',
      title: '20-20-20 Break Completed! 🌟',
      message: `You relaxed your ciliary eye muscles. Earned +10 Eye Coins! (Total: ${breakRes.eyeCoins})`,
    });
    setNotifications(StorageService.getNotifications());
    setActiveToast(notif);
  };

  // Exercise completed
  const handleCompleteExercise = async (exerciseId: string, exerciseName: string, durationSeconds: number) => {
    if (!user || !todaySession) return;
    const exRes = await apiService.logExercise(exerciseId, exerciseName, durationSeconds);

    const updatedLogs = StorageService.getExerciseLogs(user.id);
    setExerciseLogs(updatedLogs);

    setStreakInfo(exRes.streak);
    setUser(prev => prev ? { ...prev, eyeCoins: exRes.eyeCoins } : null);

    const updated = StorageService.updateTodaySession(user.id, {
      wellnessScore: Math.min(100, (todaySession.wellnessScore || 85) + 3),
    });
    setTodaySession(updated);
    setSessions(StorageService.getSessions(user.id));

    const notif = StorageService.addNotification({
      type: 'streak',
      title: 'Exercise Completed! 🔥',
      message: `Completed "${exerciseName}". Earned +15 Eye Coins! Active streak: ${exRes.streak.currentStreak} days!`,
      actionLabel: 'View Coins',
      actionTab: 'rewards',
    });
    setNotifications(StorageService.getNotifications());
    setActiveToast(notif);
  };

  // Distance warning logged
  const handleLogDistanceWarning = async () => {
    if (!user || !todaySession) return;
    await apiService.logDistanceWarning(40, 0.38);

    const updated = StorageService.updateTodaySession(user.id, {
      distanceWarningsCount: (todaySession.distanceWarningsCount || 0) + 1,
      wellnessScore: Math.max(50, (todaySession.wellnessScore || 85) - 1),
    });
    setTodaySession(updated);
    setSessions(StorageService.getSessions(user.id));
  };



  // 2. LOGIN-FIRST MANDATORY AUTHENTICATION VIEW
  if (!isAuthenticated || !user) {
    return (
      <AuthModal
        isOpen={true}
        isPage={true}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  const getThemeClass = (t: string) => {
    if (t === 'theme_aurora') return 'theme-aurora';
    if (t === 'theme_ocean') return 'theme-ocean';
    if (t === 'theme_sunset') return 'theme-sunset';
    return '';
  };

  // 3. AUTHENTICATED APPLICATION MAIN VIEW
  return (
    <div className={`min-h-screen min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950 ${getThemeClass(appliedTheme)}`}>
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        user={user}
        currentStreak={streakInfo.currentStreak}
        todayScreenMinutes={todaySession?.durationMinutes || 0}
        notifications={notifications}
        onOpenProfile={() => handleTabChange('profile')}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'home' && (
          <WelcomeHome
            user={user}
            streakInfo={streakInfo}
            onNavigate={handleTabChange}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onStartQuickExercise={() => {
              handleTabChange('exercises');
            }}
          />
        )}

        {activeTab === 'dashboard' && (
          <Dashboard
            user={user}
            todaySession={todaySession || StorageService.getTodaySession(user.id)}
            streakInfo={streakInfo}
            recentExercises={exerciseLogs}
            onNavigate={handleTabChange}
            onLogWater={handleLogWater}
            onStartQuickExercise={() => {
              handleTabChange('exercises');
            }}
          />
        )}

        <div className={activeTab === 'monitor' ? 'block' : 'hidden'}>
          <EyeMonitor
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onLogDistanceWarning={handleLogDistanceWarning}
          />
        </div>

        {activeTab === 'rewards' && (
          <RewardsStore
            user={user}
            eyeCoins={user.eyeCoins || 100}
            onCoinsChange={(newCoins) => setUser(prev => prev ? { ...prev, eyeCoins: newCoins } : null)}
            onNavigate={handleTabChange}
          />
        )}

        {activeTab === 'screentime' && (
          <ScreenTimeTracker
            user={user}
            todaySession={todaySession || {
              id: Date.now(),
              userId: user.id,
              startTime: `${new Date().toISOString().split('T')[0]} 09:00:00`,
              durationMinutes: 0,
              breaksTaken: 0,
              distanceWarningsCount: 0,
              averageBlinkRate: 15,
              wellnessScore: 90,
              date: new Date().toISOString().split('T')[0]
            }}
            sessions={sessions}
            onTakeBreakClick={handleTakeBreak}
          />
        )}

        {activeTab === 'break' && (
          <BreakReminder
            settings={settings}
            onBreakComplete={handleTakeBreak}
          />
        )}

        {activeTab === 'exercises' && (
          <EyeExercises
            exerciseLogs={exerciseLogs}
            onCompleteExercise={handleCompleteExercise}
            currentStreak={streakInfo.currentStreak}
          />
        )}

        {activeTab === 'food' && (
          <FoodSuggestions />
        )}

        {activeTab === 'reports' && (
          <Reports
            user={user}
            sessions={sessions}
            streakInfo={streakInfo}
            exerciseLogs={exerciseLogs}
          />
        )}

        {activeTab === 'reminders' && (
          <Reminders
            settings={settings}
            notifications={notifications}
            onUpdateSettings={handleUpdateSettings}
            onNotificationsChange={setNotifications}
            onNavigate={handleTabChange}
          />
        )}

        {activeTab === 'profile' && (
          <Profile
            user={user}
            streakInfo={streakInfo}
            onUpdateUser={handleUpdateUser}
            onSwitchUser={handleAuthSuccess}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}

        {activeTab === 'settings' && (
          <Settings
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onResetData={handleResetData}
          />
        )}
      </main>

      {/* Auth Modal (for switching accounts while authenticated) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      {/* 20-20-20 Break Reminder Modal Overlay */}
      <BreakReminderModal
        isOpen={isBreakModalOpen}
        onClose={() => setIsBreakModalOpen(false)}
        onCompleteBreak={handleTakeBreak}
        durationSeconds={settings.breakDurationSeconds || 20}
      />

      {/* Notification Toast Popup */}
      <NotificationToast
        notification={activeToast}
        onClose={() => setActiveToast(null)}
        onAction={(tab) => {
          if (tab) handleTabChange(tab);
          setActiveToast(null);
        }}
      />
    </div>
  );
}
