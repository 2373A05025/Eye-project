import React, { useState, useEffect } from 'react';
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
  BarChart3,
  Calendar,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Activity,
  Flame,
  Award,
  TrendingUp,
  History,
  Coffee
} from 'lucide-react';
import { ScreenSession, User } from '../types';
import { screenTimeService, evaluateScreenTimeTarget, formatHoursMins } from '../services/screenTimeService';
import { apiService } from '../services/api';
import { EyeGuard7DayPulse } from './EyeGuard7DayPulse';

interface ScreenTimeTrackerProps {
  user: User;
  todaySession: ScreenSession;
  sessions: ScreenSession[];
  onTakeBreakClick?: () => void;
}

export const ScreenTimeTracker: React.FC<ScreenTimeTrackerProps> = ({
  user,
  todaySession,
  sessions,
  onTakeBreakClick,
}) => {
  const [stats, setStats] = useState(() => screenTimeService.getStats());
  const [dbStats, setDbStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStatsFromBackend = async () => {
    setLoading(true);
    const data = await apiService.getScreenTimeStats();
    if (data) {
      setDbStats(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    screenTimeService.setUserId(user.id);
    screenTimeService.setTargetDailyMinutes(user.targetDailyScreenMinutes || 480);
    fetchStatsFromBackend();

    const unsubscribe = screenTimeService.subscribe((newStats) => {
      setStats(newStats);
    });

    return () => {
      unsubscribe();
    };
  }, [user.id, user.targetDailyScreenMinutes]);

  const formatStopwatch = (totalSecs: number) => {
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Authoritative single-source target evaluation
  const targetMinutes = user.targetDailyScreenMinutes || dbStats?.targetDailyMinutes || 480;
  const currentTotalMins = stats.todayTotalMinutes;
  const targetEval = evaluateScreenTimeTarget(currentTotalMins, targetMinutes);
  const progressPct = targetEval.progressPercent;
  const remainingMinutes = targetEval.remainingMinutes;
  const overtimeMinutes = targetEval.overtimeMinutes;

  const weeklyData = dbStats?.weeklyHistory || [
    { date: new Date().toISOString().split('T')[0], dayName: 'Today', durationMinutes: currentTotalMins, targetMinutes }
  ];
  const maxWeeklyMins = Math.max(...weeklyData.map((d: any) => d.durationMinutes), targetMinutes, 480);

  const recentSessionsList = dbStats?.recentSessions || sessions || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
            <Clock className="w-6 h-6 text-teal-400" />
            <span>Screen Time & Active Session Analytics</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Real-time screen usage tracking synchronized with your live session timer and daily health budget.
          </p>
        </div>

        {/* Live Tracking Status Badge */}
        <div className="flex items-center space-x-2 shrink-0">
          <span className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center space-x-1.5 shadow-md ${
            targetEval.isRecoveryMode || stats.isRecoveryMode
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : !stats.isPaused
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              targetEval.isRecoveryMode || stats.isRecoveryMode
                ? 'bg-amber-400'
                : !stats.isPaused
                ? 'bg-emerald-400 animate-pulse'
                : 'bg-amber-400'
            }`} />
            <span>
              {targetEval.isRecoveryMode || stats.isRecoveryMode
                ? 'RECOVERY MODE (LOCKED)'
                : !stats.isPaused
                ? 'MONITORING ACTIVE (LIVE)'
                : 'PAUSED'}
            </span>
          </span>
        </div>
      </div>

      {/* Smart Recovery Mode Banner (Visible when daily target is reached) */}
      {(targetEval.isRecoveryMode || stats.isRecoveryMode) && (
        <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 shadow-xl space-y-3">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
              <Lock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight flex items-center space-x-2">
                <span>🎯 Daily Screen-Time Target Reached</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  RECOVERY MODE ACTIVE
                </span>
              </h3>
              <p className="text-xs text-amber-200/90 mt-0.5">
                You've completed your daily {targetEval.formattedTarget} screen-time target. Screen-time tracking is paused for today. Recovery Mode activated — give your eyes a break.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs border-t border-amber-500/20 text-slate-300">
            <span className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              <span>Today's Time Locked: <strong className="text-white font-mono">{targetEval.formattedTarget} (100%)</strong></span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Auto-Resets Tomorrow at 00:00</span>
            </span>
          </div>
        </div>
      )}

      {/* Overview Analytics Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>TODAY'S SCREEN TIME</span>
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${targetEval.statusBadgeClass}`}>
              {targetEval.status.toUpperCase()}
            </span>
          </div>
          <div className="text-2xl font-extrabold text-white font-mono">
            {targetEval.formattedActual}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>{targetEval.isRecoveryMode ? 'Target Completed (100%)' : `Target: ${targetEval.formattedTarget}`}</span>
            <span className={`${targetEval.statusTextClass} font-bold`}>{targetEval.progressPercent}%</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>ACTIVE SESSIONS TODAY</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {dbStats?.sessionCountToday || stats.sessionCount} <span className="text-xs text-slate-400 font-normal">sessions</span>
          </div>
          <div className="text-[11px] text-slate-300 truncate">
            {targetEval.isRecoveryMode ? 'All sessions locked for today' : `Current Session #${stats.sessionCount} active`}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>7-DAY DAILY AVERAGE</span>
            <TrendingUp className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {formatHoursMins(Math.round(dbStats?.averageDailyMinutes || currentTotalMins))}
          </div>
          <div className="text-[11px] text-slate-400">
            Based on SQLite past 7 days
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>LONGEST SESSION</span>
            <Award className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {formatHoursMins(dbStats?.longestSessionMinutes || currentTotalMins)}
          </div>
          <div className="text-[11px] text-indigo-300 font-medium">
            Ergonomic peak duration
          </div>
        </div>
      </div>

      {/* Main Grid: Live Session Stopwatch + Daily Budget Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Session Stopwatch Card (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Activity className="w-4 h-4 text-teal-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {targetEval.isRecoveryMode ? 'Recovery Mode Session Status' : `Session #${stats.sessionCount} Active Duration`}
              </span>
            </div>
            <span className="text-[10px] text-emerald-400 font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              Database Sync 30s
            </span>
          </div>

          {/* Big Digital Stopwatch Display */}
          <div className="text-center py-4">
            <div className="font-mono text-4xl sm:text-5xl font-extrabold text-white tracking-widest bg-slate-950/90 py-5 px-6 rounded-2xl border border-slate-800 shadow-inner">
              {formatStopwatch(stats.activeSessionSeconds)}
            </div>
            <p className="text-xs text-slate-400 mt-2">
              {targetEval.isRecoveryMode
                ? 'Target reached. Session locked for today to promote ocular wellness.'
                : 'Continuous background-resilient timer (`Date.now() - sessionStartTimestamp`)'}
            </p>
          </div>

          {/* Stopwatch Controls */}
          <div className="flex items-center justify-center space-x-3 pt-2">
            {targetEval.isRecoveryMode || stats.isRecoveryMode ? (
              <div className="px-6 py-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center space-x-2">
                <Lock className="w-4 h-4" />
                <span>Locked for Today (Recovery Mode)</span>
              </div>
            ) : !stats.isPaused ? (
              <button
                onClick={() => screenTimeService.pause('user_click')}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold hover:bg-amber-500/30 transition"
              >
                <Pause className="w-4 h-4" />
                <span>Pause Session</span>
              </button>
            ) : (
              <button
                onClick={() => screenTimeService.resume()}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold hover:brightness-110 shadow-lg shadow-teal-500/20 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Resume Session</span>
              </button>
            )}

            {!targetEval.isRecoveryMode && (
              <button
                onClick={() => screenTimeService.resetSession()}
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                title="Start New Session Interval"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Daily Screen Budget & Targets (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-teal-400" />
              <span>Today's Daily Screen Budget</span>
            </h2>
            <div className="flex items-center space-x-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${targetEval.statusBadgeClass}`}>
                {targetEval.status}
              </span>
              <span className="text-xs text-slate-400">
                Target: <span className="text-white font-semibold">{targetEval.formattedTarget}</span>
              </span>
            </div>
          </div>

          {/* Progress Statistics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <span className="text-[10px] text-slate-400 font-semibold uppercase">Logged Today</span>
              <div className="text-xl font-bold text-white font-mono mt-1">
                {targetEval.formattedActual}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <span className="text-[10px] text-slate-400 font-semibold uppercase">
                {targetEval.isExceeded ? 'Over Target Limit' : (targetEval.isReached ? 'Target Limit' : 'Remaining Budget')}
              </span>
              <div className={`text-xl font-bold font-mono mt-1 ${
                targetEval.isExceeded
                  ? 'text-rose-400'
                  : (targetEval.isReached ? 'text-amber-400' : 'text-teal-400')
              }`}>
                {targetEval.isExceeded
                  ? `+${targetEval.formattedOvertime}`
                  : (targetEval.isReached ? '0m (Reached)' : targetEval.formattedRemaining)}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <span className="text-[10px] text-slate-400 font-semibold uppercase">Total Sessions</span>
              <div className="text-xl font-bold text-white mt-1">
                {dbStats?.sessionCountToday || stats.sessionCount} sessions
              </div>
            </div>
          </div>

          {/* Visual Progress Bar - Visually Capped at 100% */}
          <div className="space-y-1.5 pt-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>0h</span>
              <span>
                {targetEval.isExceeded ? (
                  <span className="text-rose-400 font-bold">{targetEval.overtimeLabel}</span>
                ) : (
                  `Daily Target (${targetEval.formattedTarget})`
                )}
              </span>
            </div>
            <div className="w-full bg-slate-800 h-3.5 rounded-full overflow-hidden p-0.5 border border-slate-700/60">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  targetEval.isExceeded
                    ? 'bg-rose-500'
                    : (targetEval.isReached
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-teal-500 to-emerald-400')
                }`}
                style={{ width: `${targetEval.progressPercent}%` }}
              />
            </div>
          </div>

          {/* Calm Recommendation Alert Box */}
          <div className={`p-3.5 rounded-xl border text-xs flex items-center space-x-2.5 ${
            targetEval.isExceeded
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              : (targetEval.isReached
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300')
          }`}>
            {targetEval.isExceeded ? (
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            ) : (targetEval.isReached ? (
              <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ))}
            <span className="leading-relaxed">{targetEval.recommendation}</span>
          </div>
        </div>
      </div>

      {/* EyeGuard 7-Day Pulse AI Analytics */}
      <EyeGuard7DayPulse user={user} />

      {/* Recent Sessions History Table */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <History className="w-4 h-4 text-teal-400" />
            <span>Recent Sessions History</span>
          </h3>
          <span className="text-xs text-slate-400 font-medium">Persisted in SQLite DB</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] font-semibold">
              <tr>
                <th className="px-4 py-3 rounded-l-xl">Session Date</th>
                <th className="px-4 py-3">Start Time</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Breaks Taken</th>
                <th className="px-4 py-3">Wellness Score</th>
                <th className="px-4 py-3 rounded-r-xl">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {recentSessionsList.length > 0 ? (
                recentSessionsList.map((sess: any) => (
                  <tr key={sess.id} className="hover:bg-slate-800/40 transition">
                    <td className="px-4 py-3 font-medium text-white">{sess.session_date || sess.date}</td>
                    <td className="px-4 py-3 text-slate-400">{sess.start_time ? sess.start_time.split(' ')[1] || sess.start_time : '09:00:00'}</td>
                    <td className="px-4 py-3 font-bold text-teal-300">{formatHoursMins(sess.duration_minutes || 0)}</td>
                    <td className="px-4 py-3 text-amber-300 font-medium flex items-center space-x-1">
                      <Coffee className="w-3.5 h-3.5 text-amber-400" />
                      <span>{sess.breaks_taken || 0} breaks</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        (sess.wellness_score || 85) >= 85
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {sess.wellness_score || 85} / 100
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {sess.is_active ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 animate-pulse">
                          Active Now
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-400">
                          Completed
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No sessions recorded yet. Start monitoring to log your first screen time session!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
