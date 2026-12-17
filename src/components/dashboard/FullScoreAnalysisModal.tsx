import React from 'react';
import {
  X,
  HeartPulse,  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  Zap,
  Info,
  Sliders
} from 'lucide-react';
import {
  evaluateWellnessScore,
  ScoreBreakdown,
  WellnessEvaluation
} from '../../services/wellnessScoreEngine';
export interface FullScoreAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  breakdown?: Partial<ScoreBreakdown> | null;
  overallScore?: number | null;
  onNavigate?: (tab: string) => void;
}

export const FullScoreAnalysisModal: React.FC<FullScoreAnalysisModalProps> = ({
  isOpen,
  onClose,
  breakdown,
  overallScore,
  onNavigate,
}) => {
  if (!isOpen) return null;

  const evaluation: WellnessEvaluation = evaluateWellnessScore(breakdown, overallScore);
  const {
    overallScore: score,
    factors,
    classification,
    strongestFactor,
    weakestFactor,
    personalizedNextAction,
  } = evaluation;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">EyeGuard Wellness Analysis</h2>
              <p className="text-xs text-slate-400">Comprehensive 5-Factor Ergonomic Diagnostic (0–100 PTS)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Overall Score Banner */}
        <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-inner">
          <div className="flex items-center space-x-6">
            {/* Radial Ring */}
            <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-slate-800"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className={score >= 85 ? 'text-emerald-400' : score >= 70 ? 'text-teal-400' : 'text-amber-400'}
                  strokeDasharray={`${score}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-white tracking-tight font-mono">{score}</span>
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">/ 100</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">STATUS:</span>
                <span className={`text-xs font-extrabold px-3 py-0.5 rounded-full border ${classification.badgeClass}`}>
                  {classification.label.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
                {classification.tagline}
              </p>
            </div>
          </div>

          <div className="text-right sm:border-l sm:border-slate-800 sm:pl-6 space-y-1 shrink-0">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Composite Sum</span>
            <span className="text-lg font-bold text-emerald-400 font-mono">{score} / 100 PTS</span>
          </div>
        </div>

        {/* 5 Factors Breakdown Table */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            <span>5-Factor Contribution Breakdown</span>
          </h3>

          <div className="space-y-2.5">
            {factors.map((factor) => (
              <div
                key={factor.key}
                className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-2 hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-white">{factor.name}</span>
                    <span className={`text-[10px] font-semibold ${factor.statusColor}`}>({factor.statusLabel})</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-bold text-slate-200">{factor.score} / {factor.max} pts</span>
                    <span className="text-[10px] text-slate-400 font-mono">({factor.percentage}%)</span>
                  </div>
                </div>

                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${factor.colorClass} transition-all duration-500`}
                    style={{ width: `${(factor.score / factor.max) * 100}%` }}
                  />
                </div>


                <p className="text-[11px] text-slate-400">{factor.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Strongest vs Weakest Factors Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
            <div className="flex items-center space-x-1.5 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4" />
              <span>Strongest Factor</span>
            </div>
            <div className="text-sm font-extrabold text-white">{strongestFactor.name}</div>
            <p className="text-xs text-emerald-300 font-mono">
              {strongestFactor.score}/{strongestFactor.max} pts ({strongestFactor.percentage}% compliance)
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-1">
            <div className="flex items-center space-x-1.5 text-amber-400 text-xs font-bold uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4" />
              <span>Main Area to Improve</span>
            </div>
            <div className="text-sm font-extrabold text-white">{weakestFactor.name}</div>
            <p className="text-xs text-amber-300 font-mono">
              {weakestFactor.score}/{weakestFactor.max} pts ({weakestFactor.percentage}% compliance)
            </p>
          </div>
        </div>

        {/* Personalized Next Action */}
        <div className="p-5 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-3">
          <div className="flex items-center space-x-2 text-emerald-400">
            <Sparkles className="w-4 h-4" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              What Should You Improve Next?
            </h4>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h5 className="text-sm font-bold text-white">{personalizedNextAction.focusTitle}</h5>
              <p className="text-xs text-slate-400 leading-relaxed max-w-md">
                {personalizedNextAction.description}
              </p>
            </div>

            {onNavigate && (
              <button
                onClick={() => {
                  onClose();
                  onNavigate(personalizedNextAction.targetTab);
                }}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:brightness-110 shadow-lg shadow-emerald-500/20 transition cursor-pointer shrink-0 active:scale-95"
              >
                <span>{personalizedNextAction.actionText}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Non-Medical Disclaimer */}
        <div className="flex items-center space-x-2 text-[10px] text-slate-500 pt-2 border-t border-slate-800">
          <Info className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span>
            EyeGuard AI evaluates ergonomic habits and screen routine compliance. Not intended for clinical or medical diagnostic use.
          </span>
        </div>
      </div>
    </div>
  );
};
