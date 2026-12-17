import React, { useState, useEffect } from 'react';
import { Sparkles, ArrowRight, ShieldCheck, X, AlertTriangle, Eye, RefreshCw, CheckCircle2 } from 'lucide-react';
import { apiService } from '../../services/api';

export interface PersonalizedRecommendation {
  id: string;
  priority: 'High' | 'Medium' | 'Low';
  title: string;
  reason: string;
  metric: string;
  suggestedAction: string;
  targetTab: string;
}

interface PersonalizedSuggestionsCardProps {
  onNavigate: (tab: string) => void;
  userId: number;
}

export const PersonalizedSuggestionsCard: React.FC<PersonalizedSuggestionsCardProps> = ({
  onNavigate,
  userId,
}) => {
  const [recommendations, setRecommendations] = useState<PersonalizedRecommendation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecommendations = async () => {
    setLoading(true);
    try {
      const res = await apiService.getPersonalizedRecommendations();
      if (res && res.recommendations) {
        setRecommendations(res.recommendations);
      }
    } catch (err) {
      console.warn('Could not fetch recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [userId]);

  const handleDismiss = async (ruleId: string) => {
    setRecommendations((prev) => prev.filter((r) => r.id !== ruleId));
    try {
      await apiService.dismissRecommendation(ruleId);
    } catch (err) {
      console.warn('Dismiss error:', err);
    }
  };

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'High':
        return { label: 'HIGH PRIORITY', bg: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
      case 'Medium':
        return { label: 'MEDIUM PRIORITY', bg: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      default:
        return { label: 'WELLNESS TIP', bg: 'bg-teal-500/20 text-teal-300 border-teal-500/40' };
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <span>Personalized Eye-Care Recommendations</span>
          </h2>
          <p className="text-xs text-slate-400">
            Dynamic, data-driven habit optimizations evaluated from your continuous telemetry
          </p>
        </div>
        <button
          onClick={fetchRecommendations}
          className="text-xs text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          title="Refresh Insights"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-500 animate-pulse">
          Evaluating telemetry algorithms for personalized recommendations...
        </div>
      ) : recommendations.length === 0 ? (
        <div className="p-6 rounded-xl bg-slate-950/60 border border-dashed border-slate-800 text-center space-y-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto" />
          <h4 className="text-xs font-bold text-white">All Recommendations Complete!</h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
            Your current screen duration, viewing distance, and break habits are within healthy ergonomic limits.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {recommendations.map((rec) => {
            const pStyle = getPriorityStyle(rec.priority);
            return (
              <div
                key={rec.id}
                className="relative p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between space-y-3 group"
              >
                {/* Dismiss Button */}
                <button
                  onClick={() => handleDismiss(rec.id)}
                  className="absolute top-3 right-3 p-1 rounded-md bg-slate-900 text-slate-500 hover:text-slate-200 transition"
                  title="Dismiss recommendation"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                <div className="space-y-2 pr-6">
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold border ${pStyle.bg}`}>
                      {pStyle.label}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">• {rec.metric}</span>
                  </div>

                  <h3 className="text-xs font-bold text-slate-100 group-hover:text-emerald-300 transition">
                    {rec.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{rec.reason}</p>
                </div>

                <div className="pt-2 border-t border-slate-900">
                  <button
                    onClick={() => onNavigate(rec.targetTab)}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-400 text-xs font-bold border border-slate-800 hover:border-emerald-500/30 transition flex items-center justify-between"
                  >
                    <span>{rec.suggestedAction}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center space-x-1.5 text-[10px] text-slate-500 pt-1">
        <ShieldCheck className="w-3 h-3 text-teal-400 shrink-0" />
        <span>General wellness suggestions based on app telemetry (Non-Medical)</span>
      </div>
    </div>
  );
};
