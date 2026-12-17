import React from 'react';
import {
  Eye,
  Coffee,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Heart,
  Droplets,
  Zap,
  Lightbulb,
  Quote,
  Activity,
  Shield
} from 'lucide-react';
import { User, StreakInfo } from '../types';
import { AnimatedEyeGuardLogo } from './common/AnimatedEyeGuardLogo';

interface WelcomeHomeProps {
  user: User;
  streakInfo: StreakInfo;
  onNavigate: (tab: string) => void;
  onOpenAuth: () => void;
  onStartQuickExercise: (exerciseId: string) => void;
}

export const WelcomeHome: React.FC<WelcomeHomeProps> = ({
  user,
  streakInfo,
  onNavigate,
  onOpenAuth,
  onStartQuickExercise,
}) => {
  return (
    <div className="space-y-8 pb-8 animate-in fade-in duration-300">
      {/* 1. Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-850 to-teal-950/80 border border-slate-800 p-8 sm:p-12 shadow-2xl">
        <div className="absolute top-0 right-0 -mr-24 -mt-24 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-20 w-80 h-80 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Hero Text, Feature Badges & CTAs */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Smart Vision & Ergonomics Assistant</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight">
                Let's take care of <br />
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
                  your eyes today.
                </span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 font-medium leading-relaxed max-w-xl">
                Your eyes deserve a break. Built for professionals, creators, students, and anyone spending long hours on computer screens.
              </p>
            </div>

            {/* 5 Feature Labels (Standardized) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
              <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <Eye className="w-4 h-4 text-teal-400" />
                <span className="text-[10px] font-semibold text-slate-300">Smart Distance Monitoring</span>
              </div>
              <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <Heart className="w-4 h-4 text-emerald-400" />
                <span className="text-[10px] font-semibold text-slate-300">Conscious Blink Tracking</span>
              </div>
              <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <Coffee className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-semibold text-slate-300">20-20-20 Break Guidance</span>
              </div>
              <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] font-semibold text-slate-300">Eye Exercises & Wellness</span>
              </div>
              <div className="flex flex-col items-center text-center p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1 col-span-2 sm:col-span-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-[10px] font-semibold text-slate-300">Privacy First</span>
              </div>
            </div>

            {/* Action CTAs (Aligned in a single row on desktop) */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 w-full flex-wrap xl:flex-nowrap">
              <button
                onClick={() => onNavigate('dashboard')}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs sm:text-sm shadow-xl shadow-emerald-500/25 transition transform active:scale-95 cursor-pointer shrink-0"
              >
                <span>Go to Personalized Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onNavigate('monitor')}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-750 text-slate-200 font-bold text-xs sm:text-sm transition cursor-pointer shrink-0"
              >
                <Eye className="w-4 h-4 text-emerald-400" />
                <span>Launch Live EyeGuard</span>
              </button>

              <button
                onClick={() => onStartQuickExercise('palming')}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 px-4 py-3.5 rounded-2xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 font-semibold text-xs sm:text-sm transition cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>1-Min Quick Palming</span>
              </button>
            </div>
          </div>

          {/* Right Column: High-Tech Animated EyeGuard AI Logo Shield */}
          <div className="lg:col-span-5 flex items-center justify-center pt-4 lg:pt-0">
            <AnimatedEyeGuardLogo showStatusIndicator={true} isMonitoringActive={false} />
          </div>
        </div>
      </div>

      {/* 2. Three Middle Info & Pro-Tip Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Mascot Greetings */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex items-center space-x-4">
          <div className="relative w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-400/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-2xl shadow-lg">
            🤖
          </div>
          <div className="space-y-1">
            <h4 className="text-xs font-extrabold text-white flex items-center space-x-1">
              <span>👋 Hi! I'm EyeGuard AI</span>
            </h4>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              I'm here to monitor your screen habits, guide healthy breaks, and help you build <span className="text-emerald-400 font-bold">better digital wellness habits.</span>
            </p>
          </div>
        </div>

        {/* Card 2: Pro-Tip Lightbulb */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex items-center space-x-4">
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
            <Lightbulb className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-xs font-extrabold text-amber-300">Pro Tip:</h4>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Follow the <span className="text-emerald-400 font-bold">20-20-20 rule</span> to reduce eye strain and refresh your focus!
            </p>
          </div>
        </div>

        {/* Card 3: Inspiring Quote */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex items-center space-x-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shrink-0">
            <Quote className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-200 italic leading-relaxed">
              "Healthy eyes, better focus, brighter future." 🍃
            </p>
          </div>
        </div>
      </div>

      {/* 3. The 4 Pillars of Healthy Screen Habits */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-white flex items-center space-x-2">
              <span className="text-emerald-400 text-xl">🏛</span>
              <span>The 4 Pillars of Healthy Screen Habits</span>
            </h2>
            <p className="text-xs text-slate-400">Simple, research-backed everyday habits to keep your vision crisp and comfortable.</p>
          </div>
          <button
            onClick={() => onNavigate('dashboard')}
            className="hidden sm:flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Pillar 1: Monitor */}
          <button
            onClick={() => onNavigate('monitor')}
            className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-emerald-500/50 transition text-left space-y-3 group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
              <Eye className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-white text-sm flex items-center justify-between">
                <span>Monitor</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition" />
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Track distance, posture & screen time.
              </p>
            </div>
          </button>

          {/* Pillar 2: Blink */}
          <button
            onClick={() => onNavigate('exercises')}
            className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-teal-500/50 transition text-left space-y-3 group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 group-hover:scale-110 transition">
              <Heart className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-white text-sm flex items-center justify-between">
                <span>Blink</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-teal-400 transition" />
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Build conscious blinking habits.
              </p>
            </div>
          </button>

          {/* Pillar 3: Break */}
          <button
            onClick={() => onNavigate('break')}
            className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-amber-500/50 transition text-left space-y-3 group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition">
              <Coffee className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-white text-sm flex items-center justify-between">
                <span>Break</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition" />
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Follow 20-20-20 rule & take breaks.
              </p>
            </div>
          </button>

          {/* Pillar 4: Exercise */}
          <button
            onClick={() => onNavigate('exercises')}
            className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-cyan-500/50 transition text-left space-y-3 group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition">
              <Activity className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-white text-sm flex items-center justify-between">
                <span>Exercise</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 transition" />
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Relax your eyes with simple exercises.
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
