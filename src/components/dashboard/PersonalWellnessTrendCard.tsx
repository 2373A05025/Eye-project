import React from 'react';
import { TrendingUp, ArrowUpRight, ArrowDownRight, Calendar, HeartPulse, Activity } from 'lucide-react';

interface PersonalWellnessTrendProps {
  scoreHistory?: number[];
  currentScore: number;
  onNavigate: (tab: string) => void;
}

export const PersonalWellnessTrendCard: React.FC<PersonalWellnessTrendProps> = ({
  scoreHistory = [58, 64, 70, 75, 82, 85],
  currentScore,
  onNavigate,
}) => {
  // Ensure we have a valid history array ending with currentScore
  const history = scoreHistory.length >= 2 ? scoreHistory : [Math.max(40, currentScore - 12), currentScore];
  const lastScore = history[history.length - 2];
  const diff = currentScore - lastScore;
  const isPositive = diff >= 0;

  return (
    <div className="card-lift rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <TrendingUp className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight uppercase">YOUR WELLNESS TREND</h3>
        </div>
        <span className="text-xs font-extrabold text-emerald-400">
          {isPositive ? `+${diff}` : `${diff}`} pts vs last check
        </span>
      </div>

      {/* Progression Sequence */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-1">
          {history.map((s, i) => (
            <React.Fragment key={i}>
              <span className={`font-extrabold ${i === history.length - 1 ? 'text-emerald-400 text-sm' : 'text-slate-400'}`}>
                {s}
              </span>
              {i < history.length - 1 && <span className="text-slate-600 font-normal">→</span>}
            </React.Fragment>
          ))}
        </div>

        {/* Mini Step Progression Bar */}
        <div className="flex items-center space-x-1.5 pt-1">
          {history.map((s, i) => (
            <div key={i} className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-700 ease-out"
                style={{ width: `${Math.min(100, (s / 100) * 100)}%` }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Comparison Grid */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs">
        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">This Week</span>
          <span className="text-sm font-extrabold text-white font-mono">{currentScore} pts</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Last Week</span>
          <span className="text-sm font-extrabold text-slate-300 font-mono">{lastScore} pts</span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Change</span>
          <span className={`text-sm font-extrabold font-mono flex items-center space-x-0.5 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            <span>{isPositive ? `+${diff}` : `${diff}`} pts</span>
          </span>
        </div>
      </div>
    </div>
  );
};
