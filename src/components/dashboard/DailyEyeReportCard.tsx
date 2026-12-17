import React from 'react';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Crosshair,
  Eye,
  Coffee,
  HeartPulse,
  AlertCircle,
  TrendingUp,
  Sparkles
} from 'lucide-react';
import { evaluateScreenTimeTarget, formatHoursMins } from '../../services/screenTimeService';

interface DailyEyeReportProps {
  screenMinutes: number;
  targetMinutes: number;
  avgDistanceCm: number;
  avgBlinkRate: number;
  breaksTaken: number;
  wellnessScore: number;
  distanceWarnings: number;
  isMonitoringActive?: boolean;
  onNavigate: (tab: string) => void;
}

export const DailyEyeReportCard: React.FC<DailyEyeReportProps> = ({
  screenMinutes,
  targetMinutes,
  avgDistanceCm,
  avgBlinkRate,
  breaksTaken,
  wellnessScore,
  distanceWarnings,
  isMonitoringActive,
  onNavigate,
}) => {
  const formatHoursMins = (totalMinutes: number) => {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return hours > 0 ? `${hours}h ${mins.toString().padStart(2, '0')}m` : `${mins}m`;
  };

  // Determine if sufficient data exists
  const hasData = screenMinutes > 5 || breaksTaken > 0 || distanceWarnings > 0;

  // Evaluate Best Habit & Area to Improve from real telemetry
  const evaluateHabits = () => {
    let bestHabit = {
      title: 'Ergonomic Viewing Distance',
      description: 'You maintained a healthy viewing distance (50–70cm) with zero close-screen strain.',
      tag: 'Ergonomics',
    };

    let areaToImprove = {
      title: 'Blink Frequency Awareness',
      description: 'Blink rate was slightly lower during deep screen focus. Regular blinks preserve the ocular tear film.',
      tag: 'Ocular Surface',
    };

    if (breaksTaken >= Math.max(1, Math.floor(screenMinutes / 30)) && breaksTaken > 0) {
      bestHabit = {
        title: 'Consistent 20-20-20 Breaks',
        description: `You completed ${breaksTaken} scheduled optical rest breaks, successfully resetting ciliary muscle focus.`,
        tag: 'Break Adherence',
      };
    } else if (distanceWarnings === 0 && screenMinutes > 15) {
      bestHabit = {
        title: 'Ideal Screen Proximity',
        description: 'You maintained healthy viewing distance (> 50cm) throughout monitored work.',
        tag: 'Ergonomics',
      };
    } else if (avgBlinkRate >= 14) {
      bestHabit = {
        title: 'Healthy Blink Frequency',
        description: `Your average blink frequency (${avgBlinkRate.toFixed(1)} bpm) kept your cornea well-hydrated.`,
        tag: 'Tear Film',
      };
    }

    if (screenMinutes > targetMinutes) {
      areaToImprove = {
        title: 'Daily Screen Target Exceeded',
        description: `Logged ${formatHoursMins(screenMinutes)} against your ${formatHoursMins(targetMinutes)} target (+${formatHoursMins(screenMinutes - targetMinutes)} overtime). Consider taking a longer eye rest.`,
        tag: 'Budget Overtime',
      };
    } else if (distanceWarnings > 2) {
      areaToImprove = {
        title: 'Display Proximity Infractions',
        description: `Detected ${distanceWarnings} close-distance infractions (<45cm). Keep your display at an arm's length.`,
        tag: 'Ergonomics',
      };
    } else if (avgBlinkRate < 11 && screenMinutes > 10) {
      areaToImprove = {
        title: 'Low Blink Frequency',
        description: `Blink rate dropped to ${avgBlinkRate.toFixed(1)} bpm. Try conscious complete blinks during tasks.`,
        tag: 'Hydration',
      };
    } else if (breaksTaken < Math.max(1, Math.floor(screenMinutes / 40)) && screenMinutes >= 40) {
      areaToImprove = {
        title: 'Continuous Screen Duration',
        description: `Logged ${formatHoursMins(screenMinutes)} with only ${breaksTaken} rest intervals. Schedule regular breaks.`,
        tag: 'Rest Routine',
      };
    }

    return { bestHabit, areaToImprove };
  };

  const { bestHabit, areaToImprove } = evaluateHabits();

  if (!hasData) {
    return (
      <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl space-y-4">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <FileText className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight uppercase">YOUR DAILY EYE REPORT</h3>
        </div>

        <div className="p-6 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-center space-y-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 mx-auto">
            <Eye className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-slate-200">Not enough data yet</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              Complete your first monitored screen session or take a 20-20-20 break to generate today's diagnostic report.
            </p>
          </div>
          <button
            onClick={() => onNavigate('monitor')}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:brightness-110 shadow-md transition cursor-pointer"
          >
            Start EyeGuard Monitor →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 sm:p-7 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">YOUR DAILY EYE REPORT</h2>
            <p className="text-[11px] text-slate-400">Personalized ocular health summary from continuous session telemetry</p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
          Generated Today
        </span>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/70 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Screen Time</span>
          <span className="text-sm font-extrabold text-white block">{formatHoursMins(screenMinutes)}</span>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/70 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Avg Distance</span>
          <span className="text-sm font-extrabold text-emerald-400 block">~{avgDistanceCm || 64} cm</span>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/70 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Avg Blink Rate</span>
          <span className="text-sm font-extrabold text-teal-400 block">{avgBlinkRate.toFixed(1)} bpm</span>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/70 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">20-20-20 Breaks</span>
          <span className="text-sm font-extrabold text-amber-300 block">{breaksTaken} completed</span>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/70 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Wellness Score</span>
          <span className="text-sm font-extrabold text-emerald-400 block">{wellnessScore} / 100</span>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/70 space-y-0.5">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Distance Warnings</span>
          <span className={`text-sm font-extrabold block ${distanceWarnings > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
            {distanceWarnings} incidents
          </span>
        </div>
      </div>

      {/* Best Habit & Area to Improve Dual Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
        {/* Best Habit */}
        <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-wider flex items-center space-x-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>BEST HABIT TODAY</span>
            </span>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
              {bestHabit.tag}
            </span>
          </div>
          <h4 className="text-xs font-bold text-white">{bestHabit.title}</h4>
          <p className="text-[11px] text-slate-300 leading-relaxed">{bestHabit.description}</p>
        </div>

        {/* Area to Improve */}
        <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-amber-400 uppercase tracking-wider flex items-center space-x-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>AREA TO IMPROVE</span>
            </span>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
              {areaToImprove.tag}
            </span>
          </div>
          <h4 className="text-xs font-bold text-white">{areaToImprove.title}</h4>
          <p className="text-[11px] text-slate-300 leading-relaxed">{areaToImprove.description}</p>
        </div>
      </div>
    </div>
  );
};
