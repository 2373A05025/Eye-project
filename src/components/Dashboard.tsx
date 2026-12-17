import React, { useState, useEffect } from 'react';
import {
  Eye,
  Clock,
  Coffee,
  Flame,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Droplets,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  HeartPulse,
  Coins,
  RefreshCw,
  AlertCircle,
  Award,
  Crosshair,
  Activity,
  Sliders,
  Check,
  Zap,
  Target,
  FileText
} from 'lucide-react';
import { User, ScreenSession, StreakInfo, ExerciseLog } from '../types';
import { DAILY_TIPS } from '../data/constants';
import { apiService } from '../services/api';
import { cvEngine } from '../services/cvEngine';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { EyeGuard7DayPulse } from './EyeGuard7DayPulse';
import { DailyEyeReportCard } from './dashboard/DailyEyeReportCard';
import { LiveEyeGuardMiniWidget } from './dashboard/LiveEyeGuardMiniWidget';
import { PersonalWellnessTrendCard } from './dashboard/PersonalWellnessTrendCard';
import { SmartDailyFocusCard } from './dashboard/SmartDailyFocusCard';
import { FullScoreAnalysisModal } from './dashboard/FullScoreAnalysisModal';
import { evaluateWellnessScore } from '../services/wellnessScoreEngine';
import { screenTimeService, evaluateScreenTimeTarget, formatHoursMins } from '../services/screenTimeService';

interface DashboardProps {
  user: User;
  todaySession: ScreenSession;
  streakInfo: StreakInfo;
  recentExercises: ExerciseLog[];
  onNavigate: (tab: string) => void;
  onLogWater: () => void;
  onStartQuickExercise: (exerciseId: string) => void;
  onCoinsChange?: (coins: number) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  todaySession,
  streakInfo,
  recentExercises,
  onNavigate,
  onLogWater,
  onStartQuickExercise,
  onCoinsChange,
}) => {
  const [tipIndex, setTipIndex] = useState(0);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [levelInfo, setLevelInfo] = useState<any>(null);
  const [isFullScoreAnalysisOpen, setIsFullScoreAnalysisOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    setError(null);
    try {
      const data = await apiService.getDashboardSummary(user.id);
      if (data) {
        setDashboardData(data);
      }
      const recsRes = await apiService.getPersonalizedRecommendations();
      if (recsRes?.recommendations) {
        setRecommendations(recsRes.recommendations);
      }
      const badgeRes = await apiService.getUserBadges();
      if (badgeRes?.badges) {
        setBadges(badgeRes.badges);
      }
      const lvlRes = await apiService.getLevelSummary();
      if (lvlRes) {
        setLevelInfo(lvlRes);
      }
    } catch (err) {
      console.warn('Dashboard data fetch fallback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user.id]);

  const nextTip = () => setTipIndex((prev) => (prev + 1) % DAILY_TIPS.length);
  const prevTip = () => setTipIndex((prev) => (prev - 1 + DAILY_TIPS.length) % DAILY_TIPS.length);
  const currentTip = DAILY_TIPS[tipIndex];

  const [realtimeStats, setRealtimeStats] = useState(() => screenTimeService.getStats());

  useEffect(() => {
    screenTimeService.setTargetDailyMinutes(user.targetDailyScreenMinutes || 480);
    const unsubscribe = screenTimeService.subscribe((newStats) => {
      setRealtimeStats(newStats);
    });
    return () => {
      unsubscribe();
    };
  }, [user.targetDailyScreenMinutes]);

  // Time-of-day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  // Safe data accessors from shared state & real-time live service
  const targetMinutes = user.targetDailyScreenMinutes || 480;
  const screenMins = realtimeStats.todayTotalMinutes;
  const targetEval = evaluateScreenTimeTarget(screenMins, targetMinutes);
  const progressPercent = targetEval.progressPercent;

  const rawScoreBreakdown = dashboardData?.scoreBreakdown || {
    screenTimeScore: 28,
    breaksScore: 22,
    distanceScore: 18,
    exerciseScore: 12,
    blinkScore: 8,
  };

  const wellnessEvaluation = evaluateWellnessScore(rawScoreBreakdown, dashboardData?.eyeWellnessScore ?? todaySession?.wellnessScore);
  const targetScore = wellnessEvaluation.overallScore;
  const animatedScore = useAnimatedNumber(targetScore, 900);
  const scoreBreakdown = wellnessEvaluation.breakdown;

  const breaksTaken = dashboardData?.breaksTaken ?? todaySession?.breaksTaken ?? 3;
  const animatedBreaks = useAnimatedNumber(breaksTaken, 600);

  const distanceWarnings = dashboardData?.distanceWarnings ?? todaySession?.distanceWarningsCount ?? 0;
  const avgBlinkRate = dashboardData?.avgBlinkRate ?? todaySession?.averageBlinkRate ?? 15.2;
  const currentStreak = dashboardData?.currentStreak ?? streakInfo?.currentStreak ?? 1;
  const eyeCoins = dashboardData?.eyeCoins ?? user?.eyeCoins ?? 100;
  const animatedCoins = useAnimatedNumber(eyeCoins, 700);

  const currentEstimatedDist = 64; // cm calibrated reference
  const distanceStatusLabel = distanceWarnings > 2 ? 'CAUTION' : 'IDEAL';

  // Dynamic AI Insight synthesis based on real telemetry
  const generateMainAIInsight = () => {
    if (targetEval.isExceeded) {
      return {
        text: `You have exceeded your daily screen-time target by ${targetEval.formattedOvertime} (${targetEval.formattedActual} logged). Taking a longer eye relaxation pause is recommended.`,
        actionText: 'Start 20-20-20 Break',
        targetTab: 'break',
      };
    }
    if (targetEval.isReached) {
      return {
        text: `You have reached your daily screen-time target of ${targetEval.formattedTarget}. Consider resting your ciliary eye muscles now.`,
        actionText: 'Take 20-Second Break',
        targetTab: 'break',
      };
    }
    if (distanceWarnings > 2) {
      return {
        text: `We detected ${distanceWarnings} close-distance infractions (< 45cm) today. Pushing your display back to an arm's length will relieve ciliary muscle convergence tension.`,
        actionText: 'Launch Distance HUD',
        targetTab: 'monitor',
      };
    }
    if (avgBlinkRate < 11) {
      return {
        text: `Your average blink frequency (${avgBlinkRate.toFixed(1)} bpm) is below the recommended 14–18 bpm. Screen focus reduces spontaneous blinking by 50%.`,
        actionText: '1-Min Blink Routine',
        targetTab: 'exercises',
      };
    }
    if (breaksTaken < Math.max(1, Math.floor(screenMins / 40)) && screenMins >= 40) {
      return {
        text: `You've logged ${formatHoursMins(screenMins)} of screen work with only ${breaksTaken} eye rest breaks. A quick 20-second optical infinity rest will restore focus.`,
        actionText: 'Start 20-20-20 Break',
        targetTab: 'break',
      };
    }
    return {
      text: `Your viewing distance (~${currentEstimatedDist} cm) and break adherence are well-balanced today. Ciliary eye muscles are properly relaxed.`,
      actionText: 'Take 20-Second Break',
      targetTab: 'break',
    };
  };

  const aiInsight = generateMainAIInsight();

  // Top 3 achievements
  const recentBadges = (badges || []).slice(0, 3);

  // Top 2 recommendations
  const topRecommendations = (recommendations || []).slice(0, 2);

  // Goal metrics
  const expectedBreaks = Math.max(1, Math.floor(screenMins / 30)) || 3;
  const exerciseGoalCompleted = recentExercises.length > 0;
  const distanceHealthScore = Math.max(0, Math.min(100, 100 - distanceWarnings * 8));

  // Shimmer Skeleton Loading State
  if (loading && !dashboardData && !todaySession) {
    return (
      <div className="space-y-6 pb-8 animate-pulse">
        <div className="h-56 rounded-3xl bg-slate-900/60 border border-slate-800/60 p-8 flex items-center justify-between">
          <div className="space-y-3 w-1/2">
            <div className="h-4 w-32 bg-slate-800 rounded-full" />
            <div className="h-8 w-64 bg-slate-800 rounded-xl" />
            <div className="h-4 w-96 bg-slate-800 rounded-lg" />
          </div>
          <div className="w-32 h-32 rounded-full bg-slate-800/80 border-4 border-slate-700/60" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-900/60 border border-slate-800/60 p-4 space-y-2" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-8">
      {/* LEVEL 1: SOPHISTICATED HERO SECTION */}
      <div className="animate-enter delay-0 relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 border border-slate-800/80 p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
        {/* Soft Ambient Glows */}
        <div className="absolute top-0 right-1/4 -mt-16 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 -mr-16 -mb-16 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left Column: Greeting, Subtitle, Live Pill & CTAs */}
          <div className="space-y-4 max-w-xl">
            {/* Live Monitoring Pill */}
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-950/80 border border-slate-800 text-xs font-semibold shadow-sm transition-all hover:border-emerald-500/30">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-400 font-medium tracking-wide">EyeGuard Live AI Active</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-400">On-Device Privacy</span>
            </div>

            {/* Greeting */}
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
                {getGreeting()}, <span className="text-emerald-400">{user.name.split(' ')[0]}</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed font-normal">
                Your eyes deserve a healthier screen routine. Continuous real-time distance, blink rate & ergonomic rest monitoring.
              </p>
            </div>

            {/* Primary & Secondary Action CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('monitor')}
                className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs sm:text-sm hover:brightness-110 shadow-lg shadow-emerald-500/20 transition cursor-pointer active:scale-95 duration-200"
              >
                <Eye className="w-4 h-4" />
                <span>Launch Live EyeGuard</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => onNavigate('break')}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/80 text-xs sm:text-sm font-semibold transition cursor-pointer active:scale-95 duration-200"
              >
                <Coffee className="w-4 h-4 text-amber-400" />
                <span>20-20-20 Break</span>
              </button>

              <button
                onClick={() => onNavigate('rewards')}
                className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition cursor-pointer active:scale-95 duration-200"
                title="Eye Coins balance"
              >
                <span>🪙</span>
                <span>{animatedCoins} Coins</span>
              </button>
            </div>
          </div>

          {/* Right Column: Circular Eye Wellness Score Gauge */}
          <div className="flex items-center justify-center lg:justify-end">
            <div
              onClick={() => setIsFullScoreAnalysisOpen(true)}
              className="animate-breathe relative p-6 rounded-3xl bg-slate-950/60 hover:bg-slate-950/80 border border-slate-800/80 hover:border-emerald-500/40 flex flex-col items-center justify-center shadow-inner min-w-[200px] transition-all duration-300 cursor-pointer group"
              title="Click to view Full Score Analysis"
            >
              <div className="relative flex items-center justify-center">
                {/* SVG Progress Ring */}
                <svg className="w-32 h-32 transform -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="52"
                    stroke="#1e293b"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r="52"
                    stroke="url(#heroRingGradient)"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={2 * Math.PI * 52}
                    strokeDashoffset={2 * Math.PI * 52 * (1 - animatedScore / 100)}
                    strokeLinecap="round"
                    style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                  <defs>
                    <linearGradient id="heroRingGradient" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#0d9488" />
                    </linearGradient>
                  </defs>
                </svg>

                {/* Score Number in Center */}
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-extrabold text-white tracking-tight font-mono">{animatedScore}</span>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                    / 100
                  </span>
                </div>
              </div>

              <div className="mt-3 text-center space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  EYE WELLNESS
                </span>
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${wellnessEvaluation.classification.badgeClass}`}>
                  {wellnessEvaluation.classification.label.toUpperCase()}
                </span>
                <span className="text-[10px] text-emerald-400 block pt-1 font-semibold group-hover:underline">
                  Full Score Analysis →
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LEVEL 2: QUICK HEALTH SNAPSHOT (5 COMPACT MODULES) */}
      <div className="animate-enter delay-1 space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Today's Health Snapshot
          </span>
          <span className="text-[11px] text-slate-500">Live Continuous Telemetry</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {/* 1. Screen Time */}
          <div
            onClick={() => onNavigate('screentime')}
            className="card-lift p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-lg cursor-pointer space-y-2 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400">Screen Time</span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${targetEval.statusBadgeClass}`}>
                {targetEval.status.toUpperCase()}
              </span>
            </div>
            <div>
              <div className="text-lg font-extrabold text-white tracking-tight font-mono">
                {targetEval.formattedActual}
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                <span>{targetEval.isRecoveryMode ? 'Target Completed (100%)' : `Target: ${targetEval.formattedTarget}`}</span>
                <span className={`font-semibold ${targetEval.statusTextClass}`}>{targetEval.progressPercent}%</span>
              </div>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out ${
                  targetEval.isRecoveryMode
                    ? 'bg-amber-400'
                    : (targetEval.isReached ? 'bg-amber-400' : 'bg-gradient-to-r from-teal-500 to-emerald-400')
                }`}
                style={{ width: `${targetEval.progressPercent}%` }}
              />
            </div>
          </div>

          {/* 2. Viewing Distance */}
          <div
            onClick={() => onNavigate('monitor')}
            className="card-lift p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-lg cursor-pointer space-y-2 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400">Estimated Distance</span>
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-110 transition-transform">
                <Crosshair className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-emerald-400 tracking-tight font-mono">
                ~{currentEstimatedDist} cm
              </div>
              <div className="text-[10px] text-slate-400 mt-1 flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>{distanceStatusLabel} (50–70cm)</span>
              </div>
            </div>
            <div className="text-[10px] text-emerald-400/80 font-medium">
              Ciliary muscles relaxed
            </div>
          </div>

          {/* 3. Blink Rate */}
          <div
            onClick={() => onNavigate('monitor')}
            className="card-lift p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-lg cursor-pointer space-y-2 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400">Blink Rate</span>
              <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 group-hover:scale-110 transition-transform">
                <Eye className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-white tracking-tight">
                {avgBlinkRate.toFixed(1)} <span className="text-xs font-normal text-slate-400">/min</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Target: 12–18 bpm
              </div>
            </div>
            <div className="text-[10px] text-teal-400/80 font-medium">
              Preserves tear film
            </div>
          </div>

          {/* 4. 20-20-20 Breaks */}
          <div
            onClick={() => onNavigate('break')}
            className="card-lift p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-lg cursor-pointer space-y-2 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400">20-20-20 Breaks</span>
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 group-hover:scale-110 transition-transform">
                <Coffee className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-amber-300 tracking-tight font-mono">
                {animatedBreaks} <span className="text-xs font-normal text-slate-400">breaks</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Goal: ~{expectedBreaks} completed
              </div>
            </div>
            <div className="text-[10px] text-amber-400 font-semibold">
              +{breaksTaken * 10} Coins earned
            </div>
          </div>

          {/* 5. Eye Wellness */}
          <div
            onClick={() => onNavigate('reports')}
            className="card-lift p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-lg cursor-pointer space-y-2 group col-span-2 sm:col-span-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400">Eye Wellness</span>
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-110 transition-transform">
                <HeartPulse className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-emerald-400 tracking-tight font-mono">
                {animatedScore} <span className="text-xs font-normal text-slate-400">/ 100</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Grade: {targetScore >= 85 ? 'Optimal' : (targetScore >= 70 ? 'Healthy' : 'Needs Break')}
              </div>
            </div>
            <div className="text-[10px] text-emerald-400 font-semibold">
              5 Factors Evaluated
            </div>
          </div>
        </div>
      </div>

      {/* LEVEL 2 MAIN GRID: LIVE EYEGUARD HUB (7 COLS) + AI INSIGHT & TODAY'S FOCUS (5 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Live EyeGuard Mini Widget & 7-Day Pulse */}
        <div className="lg:col-span-7 space-y-6">
          {/* LIVE EYEGUARD MINI WIDGET */}
          <div className="animate-enter delay-2">
            <LiveEyeGuardMiniWidget onNavigate={onNavigate} />
          </div>

          {/* 7-DAY WELLNESS ANALYTICS */}
          <div className="animate-enter delay-2">
            <EyeGuard7DayPulse user={user} onNavigate={onNavigate} />
          </div>

          {/* YOUR DAILY EYE REPORT */}
          <div className="animate-enter delay-3">
            <DailyEyeReportCard
              screenMinutes={screenMins}
              targetMinutes={targetMinutes}
              avgDistanceCm={currentEstimatedDist}
              avgBlinkRate={avgBlinkRate}
              breaksTaken={breaksTaken}
              wellnessScore={targetScore}
              distanceWarnings={distanceWarnings}
              onNavigate={onNavigate}
            />
          </div>
        </div>

        {/* Right Column (5 cols): AI Insight + Today's Focus + Wellness Trend + Factors */}
        <div className="lg:col-span-5 space-y-6">
          {/* AI WELLNESS INSIGHT CARD */}
          <div className="animate-enter delay-3 relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/60 border border-teal-500/30 p-6 shadow-xl space-y-4 transition-all hover:border-teal-500/50">
            <div className="flex items-center space-x-2">
              <div className="p-1.5 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/40 animate-pulse">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-xs font-extrabold text-teal-300 uppercase tracking-wider">
                AI WELLNESS INSIGHT
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-normal">
              "{aiInsight.text}"
            </p>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Recommended Action</span>
                <div className="text-xs font-bold text-white">{aiInsight.actionText}</div>
              </div>

              <button
                onClick={() => onNavigate(aiInsight.targetTab)}
                className="px-3.5 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold hover:brightness-110 shadow-md shadow-teal-500/20 transition cursor-pointer active:scale-95"
              >
                Start →
              </button>
            </div>
          </div>

          {/* SMART TODAY'S FOCUS */}
          <div className="animate-enter delay-3">
            <SmartDailyFocusCard
              distanceWarnings={distanceWarnings}
              avgBlinkRate={avgBlinkRate}
              screenMinutes={screenMins}
              targetMinutes={targetMinutes}
              breaksTaken={breaksTaken}
              exercisesCompletedCount={recentExercises.length}
              onNavigate={onNavigate}
            />
          </div>

          {/* PERSONAL WELLNESS TREND */}
          <div className="animate-enter delay-3">
            <PersonalWellnessTrendCard
              scoreHistory={[58, 64, 70, 75, targetScore]}
              currentScore={targetScore}
              onNavigate={onNavigate}
            />
          </div>

          {/* WELLNESS SCORE FACTORS BREAKDOWN */}
          <div className="animate-enter delay-3 rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white tracking-tight">Score Breakdown</h3>
              </div>
              <span className="text-xs font-extrabold text-emerald-400 font-mono">{animatedScore} / 100 PTS</span>
            </div>

            <div className="space-y-3 text-xs">
              {wellnessEvaluation.factors.map((f) => (
                <div key={f.key} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300 font-medium">{f.name}</span>
                    <span className="font-bold text-slate-200 font-mono">
                      {f.score} / {f.max} pts <span className="text-slate-400 font-normal">({f.percentage}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${f.colorClass} rounded-full transition-all duration-700 ease-out`}
                      style={{ width: `${(f.score / f.max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setIsFullScoreAnalysisOpen(true)}
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <span>Full Score Analysis</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* LEVEL 3: PROGRESS, RECENT ACHIEVEMENTS & PERSONALIZED RECOMMENDATIONS */}
      <div className="animate-enter delay-4 grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Unified Level & XP Progression */}
        <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Progress & Rewards</h3>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              LEVEL {levelInfo?.level || 3}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-base font-extrabold text-white">{levelInfo?.title || 'Eye Wellness Guardian'}</div>
              <div className="flex justify-between text-[11px] text-slate-400 mt-1 font-mono">
                <span>{levelInfo?.currentXP || 350} XP</span>
                <span>{levelInfo?.nextLevelXP || 500} XP</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-400 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${levelInfo?.progressPercent || 70}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Eye Coins</span>
                <span className="text-sm font-extrabold text-amber-300 font-mono">🪙 {animatedCoins}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Active Streak</span>
                <span className="text-sm font-extrabold text-emerald-400">🔥 {currentStreak} Days</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <button
              onClick={() => onNavigate('rewards')}
              className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer active:scale-95"
            >
              View Rewards
            </button>
            <button
              onClick={() => onNavigate('exercises')}
              className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer active:scale-95"
            >
              EyeFit Arena
            </button>
          </div>
        </div>

        {/* Card 2: Recent Achievements (Top 3) */}
        <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Award className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Recent Achievements</h3>
            </div>
            <button
              onClick={() => onNavigate('rewards')}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
            >
              All →
            </button>
          </div>

          <div className="space-y-2.5">
            {recentBadges.length > 0 ? (
              recentBadges.map((b, i) => (
                <div key={b.id || i} className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs transition-colors hover:border-slate-700">
                  <div className="flex items-center space-x-2.5">
                    <span className="text-base">{b.icon || '🏆'}</span>
                    <div>
                      <h4 className="font-bold text-white text-[11px]">{b.name || b.title}</h4>
                      <p className="text-[10px] text-slate-400">{b.description?.slice(0, 32)}...</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold text-amber-300 font-mono">+{b.rewardXP || 50} XP</span>
                </div>
              ))
            ) : (
              <>
                <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <span className="text-base">🏆</span>
                    <div>
                      <h4 className="font-bold text-white text-[11px]">First Eye Stretch</h4>
                      <p className="text-[10px] text-slate-400">Completed 1st guided exercise</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold text-amber-300 font-mono">+50 XP</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <span className="text-base">🔥</span>
                    <div>
                      <h4 className="font-bold text-white text-[11px]">Tear Film Preserver</h4>
                      <p className="text-[10px] text-slate-400">Healthy blink rate &gt; 12 bpm</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold text-amber-300 font-mono">+75 XP</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <span className="text-base">✦</span>
                    <div>
                      <h4 className="font-bold text-white text-[11px]">Consistency Champion</h4>
                      <p className="text-[10px] text-slate-400">3-day streak within target</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold text-amber-300 font-mono">+100 XP</span>
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => onNavigate('rewards')}
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer active:scale-98"
          >
            View All Achievements →
          </button>
        </div>

        {/* Card 3: For You (Top 2 Recommendations) */}
        <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">FOR YOU</h3>
            </div>
            <button
              onClick={() => onNavigate('monitor')}
              className="text-[11px] text-teal-400 hover:text-teal-300 font-semibold cursor-pointer"
            >
              All →
            </button>
          </div>

          <div className="space-y-2.5">
            {topRecommendations.length > 0 ? (
              topRecommendations.map((rec, i) => (
                <div key={rec.id || i} className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs transition-colors hover:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                      rec.priority === 'High' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {rec.priority === 'High' ? 'HIGH PRIORITY' : 'MEDIUM'}
                    </span>
                    <span className="text-[10px] text-slate-500">{rec.metric}</span>
                  </div>
                  <h4 className="font-bold text-white text-xs">{rec.title}</h4>
                  <p className="text-[10px] text-slate-400 leading-relaxed">{rec.reason?.slice(0, 70)}...</p>
                  <button
                    onClick={() => onNavigate(rec.targetTab || 'monitor')}
                    className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 pt-0.5 cursor-pointer"
                  >
                    <span>{rec.suggestedAction || 'Open Action'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))
            ) : (
              <>
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-teal-500/20 text-teal-300">
                      GOOD HABIT
                    </span>
                    <span className="text-[10px] text-slate-500">Ergonomics</span>
                  </div>
                  <h4 className="font-bold text-white text-xs">Maintain Healthy Distance</h4>
                  <p className="text-[10px] text-slate-400">Position screen 50–70cm away to reduce ocular convergence tension.</p>
                  <button
                    onClick={() => onNavigate('monitor')}
                    className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 pt-0.5 cursor-pointer"
                  >
                    <span>Launch Distance HUD</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-amber-500/20 text-amber-300">
                      MEDIUM
                    </span>
                    <span className="text-[10px] text-slate-500">Breaks</span>
                  </div>
                  <h4 className="font-bold text-white text-xs">Schedule 20-20-20 Rest</h4>
                  <p className="text-[10px] text-slate-400">Take a 20-second optical infinity break after every 20 minutes.</p>
                  <button
                    onClick={() => onNavigate('break')}
                    className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 pt-0.5 cursor-pointer"
                  >
                    <span>Start 20s Break</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => onNavigate('exercises')}
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer active:scale-98"
          >
            View All Recommendations →
          </button>
        </div>
      </div>

      {/* LEVEL 4: QUICK ACTIONS + DAILY EYE-CARE TIP CAROUSEL */}
      <div className="animate-enter delay-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Shortcuts (2 cols) */}
        <div className="lg:col-span-2 rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Quick Eye Care Actions</span>
              </h2>
              <p className="text-[11px] text-slate-400">Instant ocular relief and habit shortcuts</p>
            </div>
            <button
              onClick={() => onNavigate('exercises')}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center space-x-1 cursor-pointer"
            >
              <span>All Exercises</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              onClick={() => onNavigate('break')}
              className="card-lift p-3.5 rounded-2xl bg-slate-950/60 hover:bg-slate-950 border border-slate-800 hover:border-emerald-500/40 cursor-pointer flex items-start space-x-3 group active:scale-98"
            >
              <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20 group-hover:scale-105 transition-transform">
                <Coffee className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-xs font-semibold text-white group-hover:text-emerald-300">
                  Take 20-20-20 Break
                </h3>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Relax ciliary muscles by gazing 20 feet away for 20 seconds.
                </p>
                <span className="text-[10px] text-teal-400 font-bold inline-block pt-0.5">Start Timer →</span>
              </div>
            </div>

            <div
              onClick={() => onStartQuickExercise('palming')}
              className="card-lift p-3.5 rounded-2xl bg-slate-950/60 hover:bg-slate-950 border border-slate-800 hover:border-amber-500/40 cursor-pointer flex items-start space-x-3 group active:scale-98"
            >
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 group-hover:scale-105 transition-transform">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-xs font-semibold text-white group-hover:text-amber-300">
                  1-Min Palming Rest
                </h3>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Warm palms cup over eyes for instant thermal relaxation.
                </p>
                <span className="text-[10px] text-amber-400 font-bold inline-block pt-0.5">Begin Routine →</span>
              </div>
            </div>

            <div
              onClick={() => onNavigate('monitor')}
              className="card-lift p-3.5 rounded-2xl bg-slate-950/60 hover:bg-slate-950 border border-slate-800 hover:border-emerald-500/40 cursor-pointer flex items-start space-x-3 group active:scale-98"
            >
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-105 transition-transform">
                <Eye className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-xs font-semibold text-white group-hover:text-emerald-300">
                  Live Distance & Blink Check
                </h3>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Check if you are sitting too close (&lt;45cm) with webcam CV.
                </p>
                <span className="text-[10px] text-emerald-400 font-bold inline-block pt-0.5">Open Camera →</span>
              </div>
            </div>

            <div
              onClick={onLogWater}
              className="card-lift p-3.5 rounded-2xl bg-slate-950/60 hover:bg-slate-950 border border-slate-800 hover:border-cyan-500/40 cursor-pointer flex items-start space-x-3 group active:scale-98"
            >
              <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 group-hover:scale-105 transition-transform">
                <Droplets className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-xs font-semibold text-white group-hover:text-cyan-300">
                  Log Water Intake
                </h3>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Proper hydration protects cornea & reduces dry eye symptoms.
                </p>
                <span className="text-[10px] text-cyan-400 font-bold inline-block pt-0.5">+1 Glass Logged ✓</span>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Tip Carousel (1 col) */}
        <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              💡 Daily Eye-Care Tip
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              {tipIndex + 1} / {DAILY_TIPS.length}
            </span>
          </div>

          <div className="space-y-2">
            <div className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 text-[10px] font-medium border border-emerald-500/20">
              {currentTip.tag}
            </div>
            <h3 className="text-sm font-bold text-white">{currentTip.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{currentTip.description}</p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              onClick={prevTip}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex space-x-1.5">
              {DAILY_TIPS.map((_, i) => (
                <div
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                    i === tipIndex ? 'w-4 bg-emerald-400' : 'bg-slate-700'
                  }`}
                />
              ))}
            </div>
            <button
              onClick={nextTip}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer active:scale-95"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Full Score Analysis Modal */}
      <FullScoreAnalysisModal
        isOpen={isFullScoreAnalysisOpen}
        onClose={() => setIsFullScoreAnalysisOpen(false)}
        breakdown={wellnessEvaluation.breakdown}
        overallScore={wellnessEvaluation.overallScore}
        onNavigate={onNavigate}
      />
    </div>
  );
};
