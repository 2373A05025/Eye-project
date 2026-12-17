import React, { useState } from 'react';
import {
  Bell,
  Coffee,
  Droplets,
  Eye,
  Moon,
  Volume2,
  VolumeX,
  Sparkles,
  CheckCircle2,
  Trash2,
  Clock,
  Settings2,
  Play,
  Heart
} from 'lucide-react';
import { InAppNotification, UserSettings } from '../types';
import { soundService } from '../services/sound';
import { StorageService } from '../services/storage';

interface RemindersProps {
  settings: UserSettings;
  notifications: InAppNotification[];
  onUpdateSettings: (updated: Partial<UserSettings>) => void;
  onNotificationsChange: (notifs: InAppNotification[]) => void;
  onNavigate: (tab: string) => void;
}

export const Reminders: React.FC<RemindersProps> = ({
  settings,
  notifications,
  onUpdateSettings,
  onNotificationsChange,
  onNavigate,
}) => {
  const [testSuccess, setTestSuccess] = useState<string | null>(null);

  const handleTestChime = (type: 'break' | 'water' | 'distance') => {
    if (type === 'break') {
      soundService.playBreakStart();
      setTestSuccess('Played 20-20-20 Break gentle chime 🔔');
    } else if (type === 'water') {
      soundService.playWaterReminder();
      setTestSuccess('Played Hydration reminder droplet sound 💧');
    } else {
      soundService.playDistanceWarning();
      setTestSuccess('Played Distance alert soft chime ⚠️');
    }
    setTimeout(() => setTestSuccess(null), 3000);
  };

  const handleMarkAllRead = () => {
    StorageService.markAllNotificationsRead();
    onNotificationsChange(StorageService.getNotifications());
  };

  const handleClearNotifications = () => {
    localStorage.removeItem('eyeguard_notifications');
    onNotificationsChange([]);
  };

  return (
    <div className="space-y-8 pb-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-850 to-indigo-950/60 border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-semibold">
              <Bell className="w-3.5 h-3.5" />
              <span>Smart Habit Prompts</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Reminders & Notification Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Gentle audio and visual nudges to help you stay hydrated, sit at a safe distance, and rest your eyes throughout the day.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              Mark All Read
            </button>
            <button
              onClick={handleClearNotifications}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 text-xs font-semibold transition"
            >
              Clear All
            </button>
          </div>
        </div>
      </div>

      {testSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{testSuccess}</span>
        </div>
      )}

      {/* Reminder Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* 1. 20-20-20 Break Reminder */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Coffee className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                Every {settings.breakIntervalMinutes} mins
              </span>
            </div>

            <div>
              <h3 className="font-bold text-white text-base">20-20-20 Digital Rest Prompt</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Plays a soothing bell when it's time to gaze 20 feet away to relax your ciliary muscles.
              </p>
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="text-xs text-slate-300 flex justify-between">
                <span>Prompt Interval</span>
                <span className="font-semibold text-amber-400">{settings.breakIntervalMinutes} minutes</span>
              </label>
              <input
                type="range"
                min="15"
                max="45"
                step="5"
                value={settings.breakIntervalMinutes}
                onChange={(e) => onUpdateSettings({ breakIntervalMinutes: Number(e.target.value) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
              />
            </div>
          </div>

          <button
            onClick={() => handleTestChime('break')}
            className="w-full py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold transition flex items-center justify-center space-x-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-amber-300" />
            <span>Test 20-20-20 Chime</span>
          </button>
        </div>

        {/* 2. Hydration Reminder */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                <Droplets className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300">
                Every {settings.waterReminderIntervalMinutes} mins
              </span>
            </div>

            <div>
              <h3 className="font-bold text-white text-base">Water & Tear Film Hydration</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Reminds you to drink water periodically, maintaining smooth ocular tear film and preventing dry eye sensation.
              </p>
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="text-xs text-slate-300 flex justify-between">
                <span>Hydration Frequency</span>
                <span className="font-semibold text-cyan-400">{settings.waterReminderIntervalMinutes} minutes</span>
              </label>
              <input
                type="range"
                min="30"
                max="120"
                step="15"
                value={settings.waterReminderIntervalMinutes}
                onChange={(e) => onUpdateSettings({ waterReminderIntervalMinutes: Number(e.target.value) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>
          </div>

          <button
            onClick={() => handleTestChime('water')}
            className="w-full py-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition flex items-center justify-center space-x-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-cyan-300" />
            <span>Test Water Droplet Sound</span>
          </button>
        </div>

        {/* 3. Distance & Posture Audio Alert */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Eye className="w-5 h-5" />
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${settings.distanceAudioAlert ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                {settings.distanceAudioAlert ? 'Enabled' : 'Muted'}
              </span>
            </div>

            <div>
              <h3 className="font-bold text-white text-base">Screen Proximity Sound</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Plays a gentle warning when you lean closer than 45cm to the monitor for more than 3 consecutive seconds.
              </p>
            </div>

            <div className="pt-2">
              <label className="flex items-center space-x-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.distanceAudioAlert}
                  onChange={(e) => onUpdateSettings({ distanceAudioAlert: e.target.checked })}
                  className="w-4 h-4 rounded text-emerald-500 accent-emerald-500 cursor-pointer"
                />
                <span>Enable audio chime on close distance</span>
              </label>
            </div>
          </div>

          <button
            onClick={() => handleTestChime('distance')}
            className="w-full py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition flex items-center justify-center space-x-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-emerald-300" />
            <span>Test Distance Chime</span>
          </button>
        </div>
      </div>

      {/* Notification Activity History */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <Bell className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-white">Recent Reminders & Activity</h2>
          </div>
          <span className="text-xs text-slate-400">
            {notifications.length} {notifications.length === 1 ? 'alert' : 'alerts'} logged today
          </span>
        </div>

        {notifications.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto opacity-70" />
            <p className="text-sm font-semibold text-slate-300">All caught up!</p>
            <p className="text-xs text-slate-500">Your reminder inbox is clean. Keep practicing healthy screen habits.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-2xl border transition flex items-start justify-between gap-3 ${
                  n.read
                    ? 'bg-slate-950/60 border-slate-800/80 text-slate-400'
                    : 'bg-slate-850/80 border-slate-700 text-slate-200 shadow-md'
                }`}
              >
                <div className="flex items-start space-x-3 min-w-0">
                  <div className={`p-2 rounded-xl mt-0.5 shrink-0 ${
                    n.type === 'water'
                      ? 'bg-cyan-500/10 text-cyan-400'
                      : n.type === 'break'
                      ? 'bg-amber-500/10 text-amber-400'
                      : n.type === 'streak'
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'bg-rose-500/10 text-rose-400'
                  }`}>
                    {n.type === 'water' ? <Droplets className="w-4 h-4" /> : n.type === 'break' ? <Coffee className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center space-x-2">
                      <h4 className="text-xs font-bold text-white">{n.title}</h4>
                      <span className="text-[10px] text-slate-500">{n.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
                  </div>
                </div>

                {n.actionTab && (
                  <button
                    onClick={() => onNavigate(n.actionTab!)}
                    className="shrink-0 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold border border-slate-700 transition"
                  >
                    {n.actionLabel || 'View'} →
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
