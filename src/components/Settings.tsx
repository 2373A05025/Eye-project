import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  Sliders,
  Volume2,
  VolumeX,
  Bell,
  Clock,
  ShieldCheck,
  Save,
  CheckCircle2,
  Download,
  RotateCcw,
  Eye,
  Coffee,
  Droplets,
  Palette,
  Monitor,
  Play
} from 'lucide-react';
import { UserSettings } from '../types';
import { soundService } from '../services/sound';

interface SettingsProps {
  settings: UserSettings;
  onUpdateSettings: (updated: Partial<UserSettings>) => void;
  onResetData: () => void;
}

export const Settings: React.FC<SettingsProps> = ({
  settings,
  onUpdateSettings,
  onResetData,
}) => {
  const [settingsData, setSettingsData] = useState<UserSettings>({
    desktopNotificationsEnabled: true,
    notifyLowBlink: true,
    notifyScreenTime: true,
    notifyBreaks: true,
    notifyDistance: true,
    notifyNoFace: true,
    notifyBlinkSummary: true,
    notificationCooldownMinutes: 3,
    alertSoundsEnabled: true,
    soundVolume: 75,
    distanceAudioAlert: true,
    soundDistanceWarning: true,
    soundLowBlink: true,
    soundScreenBreak: true,
    sound202020: true,
    soundFaceNotDetected: true,
    ...settings,
  });
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(settingsData);
    soundService.updateSettings(settingsData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleExportJSON = () => {
    const backupData = {
      settings: settingsData,
      exportDate: new Date().toISOString(),
      version: '2.0.0-wellness',
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eyeguard_wellness_settings_${settings.userId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVolumeChange = (vol: number) => {
    setSettingsData({ ...settingsData, soundVolume: vol });
    soundService.setVolume(vol);
  };

  return (
    <div className="space-y-8 pb-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-850 to-emerald-950/60 border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
              <Sliders className="w-3.5 h-3.5" />
              <span>Preferences & Ergonomics</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Application Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Fine-tune vision guard sensitivity, 20-20-20 timers, audio alert synthesizer, and Windows desktop notifications.
            </p>
          </div>

          <button
            onClick={handleExportJSON}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export Settings</span>
          </button>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Distance & Computer Vision Sensitivity */}
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-5">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Eye className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">Monitor Distance Guard</h3>
                <p className="text-xs text-slate-400">Controls safe distance detection and proximity flags.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 flex justify-between">
                  <span>Proximity Warning Sensitivity</span>
                  <span className="font-mono text-emerald-400">Ratio: {settingsData.distanceThresholdRatio}</span>
                </label>
                <input
                  type="range"
                  min="0.22"
                  max="0.45"
                  step="0.02"
                  value={settingsData.distanceThresholdRatio}
                  onChange={(e) => setSettingsData({ ...settingsData, distanceThresholdRatio: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Closer Tolerance (0.22)</span>
                  <span>Recommended (0.32)</span>
                  <span>Strict (0.45)</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs text-slate-200 font-medium">Distance Warning Visual Overlay</span>
                  <input
                    type="checkbox"
                    checked={settingsData.distanceAudioAlert}
                    onChange={(e) => setSettingsData({ ...settingsData, distanceAudioAlert: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-500 accent-emerald-500 cursor-pointer"
                  />
                </label>
                <p className="text-[11px] text-slate-400">
                  Shows in-app warning and HUD highlights when leaning closer than 45cm to the screen.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs text-slate-200 font-medium">Low Blink Frequency Flag</span>
                  <input
                    type="checkbox"
                    checked={settingsData.blinkLowAlert}
                    onChange={(e) => setSettingsData({ ...settingsData, blinkLowAlert: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-500 accent-emerald-500 cursor-pointer"
                  />
                </label>
                <p className="text-[11px] text-slate-400">
                  Flags periods when your rolling blink rate falls below 10 blinks/min (dry eye risk).
                </p>
              </div>
            </div>
          </div>

          {/* 2. Breaks & Hydration Intervals */}
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-5">
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Coffee className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">Rest & Hydration Intervals</h3>
                <p className="text-xs text-slate-400">Timers for ciliary eye rest and hydration prompts.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 flex justify-between">
                  <span>20-20-20 Break Interval</span>
                  <span className="font-semibold text-amber-400">{settingsData.breakIntervalMinutes} minutes</span>
                </label>
                <input
                  type="range"
                  min="15"
                  max="45"
                  step="5"
                  value={settingsData.breakIntervalMinutes}
                  onChange={(e) => setSettingsData({ ...settingsData, breakIntervalMinutes: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 flex justify-between">
                  <span>Break Rest Duration</span>
                  <span className="font-semibold text-amber-400">{settingsData.breakDurationSeconds} seconds</span>
                </label>
                <input
                  type="range"
                  min="15"
                  max="60"
                  step="5"
                  value={settingsData.breakDurationSeconds}
                  onChange={(e) => setSettingsData({ ...settingsData, breakDurationSeconds: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 flex justify-between">
                  <span>Hydration Reminder Frequency</span>
                  <span className="font-semibold text-cyan-400">{settingsData.waterReminderIntervalMinutes} minutes</span>
                </label>
                <input
                  type="range"
                  min="30"
                  max="120"
                  step="15"
                  value={settingsData.waterReminderIntervalMinutes}
                  onChange={(e) => setSettingsData({ ...settingsData, waterReminderIntervalMinutes: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <span className="text-xs font-medium text-slate-300">Relaxation Orb Theme</span>
                <select
                  value={settingsData.eyeRelaxTheme}
                  onChange={(e) => setSettingsData({ ...settingsData, eyeRelaxTheme: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="forest-calm">Forest Calm (Emerald & Teal)</option>
                  <option value="ocean-rest">Ocean Rest (Cyan & Indigo)</option>
                  <option value="soft-warm">Soft Warm (Amber & Sunset)</option>
                  <option value="dark-soothing">Dark Soothing (Slate & Violet)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Audio Alert System Card */}
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
            <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400 border border-violet-500/20">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Audio Alert System</h3>
              <p className="text-xs text-slate-400">Synthesized acoustic cues for meaningful wellness events. Never triggers continuously or on every blink.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 md:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-200 font-semibold">Master Audio Alerts</span>
                  <p className="text-[11px] text-slate-400">Master switch for all auditory chimes and notification sounds.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsData.alertSoundsEnabled !== false}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSettingsData({ ...settingsData, alertSoundsEnabled: checked });
                    soundService.setMuted(!checked);
                  }}
                  className="w-4 h-4 rounded text-violet-500 accent-violet-500 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5 pt-2">
                <label className="text-xs font-medium text-slate-300 flex justify-between">
                  <span>Master Volume</span>
                  <span className="font-semibold text-violet-400">{settingsData.soundVolume ?? 75}%</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={settingsData.soundVolume ?? 75}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-violet-400"
                />
              </div>
            </div>

            {/* Distance Warning Sound */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div className="space-y-1 pr-2">
                <label className="text-xs text-slate-200 font-medium cursor-pointer flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settingsData.soundDistanceWarning !== false}
                    onChange={(e) => setSettingsData({ ...settingsData, soundDistanceWarning: e.target.checked })}
                    className="w-4 h-4 rounded text-violet-500 accent-violet-500 cursor-pointer"
                  />
                  <span>Distance Warning Sound</span>
                </label>
                <p className="text-[10px] text-slate-400">Plays when sitting closer than 45cm.</p>
              </div>
              <button
                type="button"
                onClick={() => soundService.playTestSound('distance')}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition shrink-0"
              >
                <Play className="w-3 h-3" />
                <span>Test</span>
              </button>
            </div>

            {/* Low Blink Warning Sound */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div className="space-y-1 pr-2">
                <label className="text-xs text-slate-200 font-medium cursor-pointer flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settingsData.soundLowBlink !== false}
                    onChange={(e) => setSettingsData({ ...settingsData, soundLowBlink: e.target.checked })}
                    className="w-4 h-4 rounded text-violet-500 accent-violet-500 cursor-pointer"
                  />
                  <span>Low Blink Warning Sound</span>
                </label>
                <p className="text-[10px] text-slate-400">Plays gentle reminder on low blink rate.</p>
              </div>
              <button
                type="button"
                onClick={() => soundService.playTestSound('lowBlink')}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition shrink-0"
              >
                <Play className="w-3 h-3" />
                <span>Test</span>
              </button>
            </div>

            {/* Screen Break Sound */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div className="space-y-1 pr-2">
                <label className="text-xs text-slate-200 font-medium cursor-pointer flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settingsData.soundScreenBreak !== false}
                    onChange={(e) => setSettingsData({ ...settingsData, soundScreenBreak: e.target.checked })}
                    className="w-4 h-4 rounded text-violet-500 accent-violet-500 cursor-pointer"
                  />
                  <span>Screen Break Sound</span>
                </label>
                <p className="text-[10px] text-slate-400">Plays when session timer limit is reached.</p>
              </div>
              <button
                type="button"
                onClick={() => soundService.playTestSound('screenBreak')}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition shrink-0"
              >
                <Play className="w-3 h-3" />
                <span>Test</span>
              </button>
            </div>

            {/* 20-20-20 Reminder Sound */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div className="space-y-1 pr-2">
                <label className="text-xs text-slate-200 font-medium cursor-pointer flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settingsData.sound202020 !== false}
                    onChange={(e) => setSettingsData({ ...settingsData, sound202020: e.target.checked })}
                    className="w-4 h-4 rounded text-violet-500 accent-violet-500 cursor-pointer"
                  />
                  <span>20-20-20 Reminder Sound</span>
                </label>
                <p className="text-[10px] text-slate-400">Plays harmonious chord for 20-20-20 break.</p>
              </div>
              <button
                type="button"
                onClick={() => soundService.playTestSound('break202020')}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition shrink-0"
              >
                <Play className="w-3 h-3" />
                <span>Test</span>
              </button>
            </div>

            {/* Face Not Detected Sound */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between md:col-span-2">
              <div className="space-y-1 pr-2">
                <label className="text-xs text-slate-200 font-medium cursor-pointer flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settingsData.soundFaceNotDetected !== false}
                    onChange={(e) => setSettingsData({ ...settingsData, soundFaceNotDetected: e.target.checked })}
                    className="w-4 h-4 rounded text-violet-500 accent-violet-500 cursor-pointer"
                  />
                  <span>Face Not Detected Advisory Sound</span>
                </label>
                <p className="text-[10px] text-slate-400">Plays soft chime when face is not seen during active monitoring.</p>
              </div>
              <button
                type="button"
                onClick={() => soundService.playTestSound('noFace')}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition shrink-0"
              >
                <Play className="w-3 h-3" />
                <span>Test</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4. Windows Desktop Notifications & Background Monitoring Card */}
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
            <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Windows Desktop Notifications & Background Monitoring</h3>
              <p className="text-xs text-slate-400">Configure native Windows desktop toast alerts when minimized or working in VS Code, Chrome, Word, etc.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-200 font-medium">Master Desktop Toast Alerts</span>
                <input
                  type="checkbox"
                  checked={settingsData.desktopNotificationsEnabled !== false}
                  onChange={(e) => setSettingsData({ ...settingsData, desktopNotificationsEnabled: e.target.checked })}
                  className="w-4 h-4 rounded text-teal-500 accent-teal-500 cursor-pointer"
                />
              </label>
              <p className="text-[11px] text-slate-400">
                Pops up native Windows desktop toast notifications in bottom right corner over external apps.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-200 font-medium">Low Blink Rate Warnings</span>
                <input
                  type="checkbox"
                  checked={settingsData.notifyLowBlink !== false}
                  onChange={(e) => setSettingsData({ ...settingsData, notifyLowBlink: e.target.checked })}
                  className="w-4 h-4 rounded text-teal-500 accent-teal-500 cursor-pointer"
                />
              </label>
              <p className="text-[11px] text-slate-400">
                Notifies when rolling blink rate falls below 10 bpm.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-200 font-medium">20-20-20 Break Desktop Prompts</span>
                <input
                  type="checkbox"
                  checked={settingsData.notifyBreaks !== false}
                  onChange={(e) => setSettingsData({ ...settingsData, notifyBreaks: e.target.checked })}
                  className="w-4 h-4 rounded text-teal-500 accent-teal-500 cursor-pointer"
                />
              </label>
              <p className="text-[11px] text-slate-400">
                Sends 20-20-20 eye break reminders to look 20 feet away.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-slate-200 font-medium">Screen Distance Violations</span>
                <input
                  type="checkbox"
                  checked={settingsData.notifyDistance !== false}
                  onChange={(e) => setSettingsData({ ...settingsData, notifyDistance: e.target.checked })}
                  className="w-4 h-4 rounded text-teal-500 accent-teal-500 cursor-pointer"
                />
              </label>
              <p className="text-[11px] text-slate-400">
                Alerts when leaning closer than 45cm to the screen.
              </p>
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <label className="text-xs font-medium text-slate-300 flex justify-between">
              <span>Notification Cooldown Period</span>
              <span className="font-semibold text-teal-400">{settingsData.notificationCooldownMinutes || 3} minutes</span>
            </label>
            <input
              type="range"
              min="1"
              max="15"
              step="1"
              value={settingsData.notificationCooldownMinutes || 3}
              onChange={(e) => setSettingsData({ ...settingsData, notificationCooldownMinutes: Number(e.target.value) })}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-teal-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>Short (1m)</span>
              <span>Default (3m)</span>
              <span>Long (15m)</span>
            </div>
          </div>
        </div>

        {/* Save & Reset Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 rounded-3xl bg-slate-900/90 border border-slate-800">
          <button
            type="button"
            onClick={onResetData}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 text-xs font-semibold transition"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Today's Session Data</span>
          </button>

          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs sm:text-sm shadow-xl shadow-emerald-500/20 transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save All Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
};
