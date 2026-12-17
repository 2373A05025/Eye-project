import React, { useState } from 'react';
import { HeartPulse, Info, CheckCircle2, AlertTriangle, Sparkles, ArrowRight } from 'lucide-react';
import {
  evaluateWellnessScore,
  ScoreBreakdown,
  WellnessEvaluation
} from '../../services/wellnessScoreEngine';
import { FullScoreAnalysisModal } from './FullScoreAnalysisModal';

interface WellnessScoreCardProps {
  score?: number;
  category?: string;
  positiveDrivers?: string[];
  improvementAreas?: string[];
  breakdown?: Partial<ScoreBreakdown> | null;
  onNavigate?: (tab: string) => void;
}

export const WellnessScoreCard: React.FC<WellnessScoreCardProps> = ({
  score = 88,
  breakdown = {
    screenTimeScore: 28,
    breaksScore: 22,
    distanceScore: 18,
    exerciseScore: 12,
    blinkScore: 8,
  },
  onNavigate,
}) => {
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);

  // Authoritative single-source evaluation
  const evaluation: WellnessEvaluation = evaluateWellnessScore(breakdown, score);
  const {
    overallScore: finalScore,
    factors,
    classification,
    positiveDrivers,
    improvementAreas,
  } = evaluation;

  return (
    <>
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Eye Wellness Score Engine</h3>
              <p className="text-xs text-slate-400">Algorithmic 5-metric composite wellness score (0 - 100 PTS)</p>
            </div>
          </div>
          <span className={`text-xs font-extrabold px-3 py-1 rounded-full border ${classification.badgeClass}`}>
            {classification.label.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 pt-1">
          {/* Main Circular Score Ring */}
          <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-800"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className={finalScore >= 85 ? 'text-emerald-400' : finalScore >= 70 ? 'text-teal-400' : 'text-amber-400'}
                strokeDasharray={`${finalScore}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold text-white tracking-tight font-mono">{finalScore}</span>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">/ 100 PTS</span>
            </div>
          </div>

          {/* 5 Subscore Category Breakdown Bars */}
          <div className="flex-1 w-full space-y-2.5">
            {factors.map((cat) => (
              <div key={cat.key} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">{cat.name}</span>
                  <span className="text-slate-400 font-semibold font-mono">
                    {cat.score} / {cat.max} pts ({cat.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${cat.colorClass} transition-all duration-700`}
                    style={{ width: `${(cat.score / cat.max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Explainable Insights: Positive Drivers & Actionable Recommendations */}
        <div className="space-y-2 pt-2 border-t border-slate-800 text-xs">
          {positiveDrivers.length > 0 && (
            <div className="flex items-start space-x-2 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">{positiveDrivers[0]}</p>
            </div>
          )}

          {improvementAreas.length > 0 && (
            <div className="flex items-start space-x-2 text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">{improvementAreas[0]}</p>
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
            <span className="flex items-center space-x-1">
              <Info className="w-3 h-3 text-teal-400" />
              <span>Application-based habit & ergonomics score (Non-Medical)</span>
            </span>
            <button
              onClick={() => setIsAnalysisModalOpen(true)}
              className="text-emerald-400 hover:text-emerald-300 hover:underline font-bold flex items-center space-x-1 cursor-pointer"
            >
              <span>Full Score Analysis</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Full Score Analysis Modal */}
      <FullScoreAnalysisModal
        isOpen={isAnalysisModalOpen}
        onClose={() => setIsAnalysisModalOpen(false)}
        breakdown={breakdown}
        overallScore={finalScore}
        onNavigate={onNavigate}
      />
    </>
  );
};
