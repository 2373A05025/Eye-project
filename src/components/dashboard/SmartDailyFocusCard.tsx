import React from 'react';
import { Target, ArrowRight, Eye, Crosshair, Coffee, Sparkles, Clock, Droplets } from 'lucide-react';
import { formatHoursMins } from '../../services/screenTimeService';

interface SmartDailyFocusProps {
  distanceWarnings: number;
  avgBlinkRate: number;
  screenMinutes: number;
  targetMinutes: number;
  breaksTaken: number;
  exercisesCompletedCount: number;
  onNavigate: (tab: string) => void;
}

export const SmartDailyFocusCard: React.FC<SmartDailyFocusProps> = ({
  distanceWarnings,
  avgBlinkRate,
  screenMinutes,
  targetMinutes,
  breaksTaken,
  exercisesCompletedCount,
  onNavigate,
}) => {
  // Select ONE single priority automatically based on real telemetry
  const determineFocus = () => {
    if (screenMinutes > targetMinutes && targetMinutes > 0) {
      return {
        icon: Clock,
        iconColor: 'text-rose-400',
        iconBg: 'bg-rose-500/10 border-rose-500/20',
        title: 'Daily Screen Limit Exceeded',
        subtitle: `You exceeded your daily target by ${formatHoursMins(screenMinutes - targetMinutes)}. Taking an extended screen break is recommended.`,
        actionLabel: 'Take Rest Break',
        targetTab: 'break',
        priorityTag: 'HEALTH ALERT',
      };
    }
    if (screenMinutes >= targetMinutes && targetMinutes > 0) {
      return {
        icon: Clock,
        iconColor: 'text-amber-400',
        iconBg: 'bg-amber-500/10 border-amber-500/20',
        title: 'Daily Screen Target Reached',
        subtitle: 'You have reached your daily screen-time target. Rest your eyes to prevent fatigue.',
        actionLabel: 'Start Break Timer',
        targetTab: 'break',
        priorityTag: 'TARGET REACHED',
      };
    }
    if (distanceWarnings > 2) {
      return {
        icon: Crosshair,
        iconColor: 'text-amber-400',
        iconBg: 'bg-amber-500/10 border-amber-500/20',
        title: 'Improve Viewing Distance',
        subtitle: 'Maintain approximately 50–70 cm display distance to relieve ciliary convergence.',
        actionLabel: 'Launch Distance HUD',
        targetTab: 'monitor',
        priorityTag: 'TOP PRIORITY',
      };
    }
    if (avgBlinkRate < 11 && screenMinutes > 10) {
      return {
        icon: Eye,
        iconColor: 'text-teal-400',
        iconBg: 'bg-teal-500/10 border-teal-500/20',
        title: 'Hydrate Cornea via Regular Blinking',
        subtitle: 'Perform conscious complete blinks every few minutes to replenish your tear film.',
        actionLabel: '1-Min Blink Routine',
        targetTab: 'exercises',
        priorityTag: 'CORNEAL CARE',
      };
    }
    if (breaksTaken < Math.max(1, Math.floor(screenMinutes / 30)) && screenMinutes >= 30) {
      return {
        icon: Coffee,
        iconColor: 'text-emerald-400',
        iconBg: 'bg-emerald-500/10 border-emerald-500/20',
        title: 'Take 20-20-20 Visual Breaks',
        subtitle: 'Look 20 feet away into optical infinity for 20 seconds to reset accommodation.',
        actionLabel: 'Start Break Timer',
        targetTab: 'break',
        priorityTag: 'REST SCHEDULE',
      };
    }
    if (exercisesCompletedCount === 0) {
      return {
        icon: Sparkles,
        iconColor: 'text-emerald-400',
        iconBg: 'bg-emerald-500/10 border-emerald-500/20',
        title: 'Complete Daily Eye Care Exercise',
        subtitle: 'Spend 1 minute with palming or near-far focus to improve ocular flexibility.',
        actionLabel: 'Explore Eye Exercises',
        targetTab: 'exercises',
        priorityTag: 'DAILY HABIT',
      };
    }
    return {
      icon: Target,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10 border-emerald-500/20',
      title: 'Maintain Healthy Screen Routine',
      subtitle: 'Keep up your balanced posture, regular blinks, and ergonomic distance.',
      actionLabel: 'Start Live Monitor',
      targetTab: 'monitor',
      priorityTag: 'ON TRACK',
    };
  };

  const focus = determineFocus();
  const Icon = focus.icon;

  return (
    <div className="card-lift relative overflow-hidden rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className={`p-1.5 rounded-lg border ${focus.iconBg} ${focus.iconColor}`}>
            <Icon className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight uppercase">TODAY'S FOCUS</h3>
        </div>
        <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
          {focus.priorityTag}
        </span>
      </div>

      {/* Main Focus Content */}
      <div className="space-y-1.5">
        <h4 className="text-sm font-extrabold text-white">{focus.title}</h4>
        <p className="text-xs text-slate-300 leading-relaxed">{focus.subtitle}</p>
      </div>

      {/* Action CTA */}
      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
        <span className="text-[10px] text-slate-400 uppercase font-semibold">Single Priority Action</span>
        <button
          onClick={() => onNavigate(focus.targetTab)}
          className="flex items-center space-x-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition cursor-pointer active:scale-95 shadow-md shadow-emerald-500/20"
        >
          <span>{focus.actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
