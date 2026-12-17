import React, { useState } from 'react';
import {
  User as UserIcon,
  Settings,
  Database,
  Shield,
  Sliders,
  Volume2,
  Bell,
  Clock,
  Glasses,
  Sparkles,
  Save,
  RotateCcw,
  CheckCircle2,
  Download,
  Trash2,
  FileCode,
  Users
} from 'lucide-react';
import { User, UserSettings } from '../types';
import { DEMO_USERS, StorageService } from '../services/storage';

interface ProfileSettingsProps {
  user: User;
  settings: UserSettings;
  onUpdateUser: (updated: User) => void;
  onUpdateSettings: (updated: UserSettings) => void;
  onSwitchUser: (newUser: User) => void;
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({
  user,
  settings,
  onUpdateUser,
  onUpdateSettings,
  onSwitchUser,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'settings' | 'sqlite'>('profile');
  const [formData, setFormData] = useState<User>({ ...user });
  const [settingsData, setSettingsData] = useState<UserSettings>({ ...settings });
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser(formData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(settingsData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleExportSQL = () => {
    const sqlDump = `-- EyeGuard AI: SQLite Database Backup
-- Generated: ${new Date().toISOString()}

-- Users
INSERT INTO users (id, name, email, target_daily_screen_minutes, wears_glasses)
VALUES (${user.id}, '${user.name}', '${user.email}', ${user.targetDailyScreenMinutes}, ${user.wearsGlasses ? 1 : 0});

-- User Settings
INSERT INTO user_settings (user_id, break_interval_minutes, break_duration_seconds, distance_threshold_ratio, distance_audio_alert)
VALUES (${settings.userId}, ${settings.breakIntervalMinutes}, ${settings.breakDurationSeconds}, ${settings.distanceThresholdRatio}, ${settings.distanceAudioAlert ? 1 : 0});
`;
    const blob = new Blob([sqlDump], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eyeguard_sqlite_backup_${user.id}.sql`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
          <Settings className="w-6 h-6 text-emerald-400" />
          <span>User Profile, Ergonomic Settings & SQLite</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Configure screen thresholds, eye-care intervals, switch demo user profiles, and inspect the SQLite database layer.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'profile'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>User Profile</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'settings'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
              : 'bg-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Ergonomic & Sound Settings</span>
        </button>

        <button
          onClick={() => setActiveTab('sqlite')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'sqlite'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
              : 'bg-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>SQLite Database Inspector</span>
        </button>
      </div>

      {savedSuccess && (
        <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4" />
          <span>Changes saved successfully to SQLite database!</span>
        </div>
      )}

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Switch Demo Accounts */}
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Switch User Profile</span>
            </h3>
            <p className="text-xs text-slate-400">
              Quickly switch between pre-configured workspace personas or create your custom profile.
            </p>

            <div className="space-y-2.5 pt-2">
              {DEMO_USERS.map((demo) => (
                <div
                  key={demo.id}
                  onClick={() => {
                    onSwitchUser(demo);
                    setFormData(demo);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-center space-x-3 ${
                    user.id === demo.id
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-slate-800/60 border-slate-700/50 hover:bg-slate-800'
                  }`}
                >
                  <img
                    src={demo.avatar}
                    alt={demo.name}
                    className="w-9 h-9 rounded-full object-cover border border-slate-600"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-white truncate">{demo.name}</h4>
                    <p className="text-[11px] text-slate-400 truncate">{demo.role}</p>
                  </div>
                  {user.id === demo.id && (
                    <span className="text-[10px] text-emerald-400 font-bold">Active</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Edit Profile Form */}
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-5">
            <h3 className="text-sm font-bold text-white">Edit Profile Information</h3>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Daily Screen Time Target (Minutes)
                  </label>
                  <input
                    type="number"
                    min="60"
                    max="960"
                    step="30"
                    value={formData.targetDailyScreenMinutes}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        targetDailyScreenMinutes: parseInt(e.target.value) || 480,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    {Math.floor(formData.targetDailyScreenMinutes / 60)} hours {formData.targetDailyScreenMinutes % 60} mins
                  </p>
                </div>

                <div className="flex flex-col justify-center">
                  <label className="flex items-center space-x-2 cursor-pointer pt-2">
                    <input
                      type="checkbox"
                      checked={formData.wearsGlasses}
                      onChange={(e) =>
                        setFormData({ ...formData, wearsGlasses: e.target.checked })
                      }
                      className="w-4 h-4 rounded text-emerald-500 accent-emerald-500 bg-slate-800 border-slate-700"
                    />
                    <span className="text-slate-200 font-medium">I wear corrective glasses / contacts</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Eye Conditions / Ergonomic Notes
                </label>
                <textarea
                  rows={3}
                  value={formData.eyeConditionsNotes || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, eyeConditionsNotes: e.target.value })
                  }
                  placeholder="e.g. Mild astigmatism, dry eyes after 4 hours of coding..."
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold hover:brightness-110 shadow-lg shadow-emerald-500/20 transition"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Profile to SQLite</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="max-w-2xl rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-5">
          <h3 className="text-sm font-bold text-white">Ergonomic Rules & Notification Toggles</h3>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-slate-200">Screen Distance Audio Warning</h4>
                  <p className="text-[11px] text-slate-400">
                    Play a gentle audio chime when sitting closer than 45cm
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsData.distanceAudioAlert}
                  onChange={(e) =>
                    setSettingsData({ ...settingsData, distanceAudioAlert: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-emerald-500 accent-emerald-500"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-700/60">
                <div>
                  <h4 className="font-semibold text-slate-200">Low Blink Rate Alert</h4>
                  <p className="text-[11px] text-slate-400">
                    Notify when blinks drop below 10 blinks/min (dry eye risk)
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsData.blinkLowAlert}
                  onChange={(e) =>
                    setSettingsData({ ...settingsData, blinkLowAlert: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-emerald-500 accent-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  20-20-20 Work Interval (Minutes)
                </label>
                <input
                  type="number"
                  min="10"
                  max="60"
                  value={settingsData.breakIntervalMinutes}
                  onChange={(e) =>
                    setSettingsData({
                      ...settingsData,
                      breakIntervalMinutes: parseInt(e.target.value) || 20,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Break Look-Away Duration (Seconds)
                </label>
                <input
                  type="number"
                  min="10"
                  max="60"
                  value={settingsData.breakDurationSeconds}
                  onChange={(e) =>
                    setSettingsData({
                      ...settingsData,
                      breakDurationSeconds: parseInt(e.target.value) || 20,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold hover:brightness-110 shadow-lg shadow-teal-500/20 transition"
              >
                <Save className="w-4 h-4" />
                <span>Save Settings</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SQLite Database Inspector Tab */}
      {activeTab === 'sqlite' && (
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Database className="w-4 h-4 text-indigo-400" />
                <span>SQLite 3 Relational Database Schema & Tables</span>
              </h3>
              <p className="text-xs text-slate-400">
                Primary and Foreign Key relationships enforcing database integrity.
              </p>
            </div>

            <button
              onClick={handleExportSQL}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-semibold hover:bg-indigo-500/30 transition"
            >
              <Download className="w-4 h-4" />
              <span>Export SQL Dump</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-emerald-400">Table: users</h4>
              <ul className="text-[11px] text-slate-300 font-mono space-y-1">
                <li>• id INTEGER PRIMARY KEY</li>
                <li>• name TEXT NOT NULL</li>
                <li>• email TEXT UNIQUE</li>
                <li>• password_hash TEXT</li>
                <li>• target_daily_screen_minutes INT</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-teal-400">Table: screen_sessions</h4>
              <ul className="text-[11px] text-slate-300 font-mono space-y-1">
                <li>• id INTEGER PRIMARY KEY</li>
                <li>• user_id INT (FK -&gt; users.id)</li>
                <li>• duration_minutes INT</li>
                <li>• breaks_taken INT</li>
                <li>• distance_warnings_count INT</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-amber-400">Table: streaks (Anti-Duplicate)</h4>
              <ul className="text-[11px] text-slate-300 font-mono space-y-1">
                <li>• user_id INT PRIMARY KEY</li>
                <li>• current_streak INT</li>
                <li>• longest_streak INT</li>
                <li>• last_completed_date DATE</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-indigo-400">Table: exercise_history</h4>
              <ul className="text-[11px] text-slate-300 font-mono space-y-1">
                <li>• id INTEGER PRIMARY KEY</li>
                <li>• user_id INT (FK -&gt; users.id)</li>
                <li>• exercise_id TEXT</li>
                <li>• duration_seconds INT</li>
                <li>• log_date DATE</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
