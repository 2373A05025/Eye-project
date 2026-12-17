import React, { useState } from 'react';
import { Eye, Activity, ShieldCheck, AlertCircle, Info, X, ChevronRight, HeartPulse } from 'lucide-react';

export interface ComfortRiskFactor {
  factor: string;
  severity: 'normal' | 'medium' | 'high';
  message: string;
}

export interface ComfortRiskData {
  user_id: number;
  risk_level: 'Low Risk' | 'Moderate Risk' | 'Elevated Risk';
  risk_score: number;
  status_color: 'green' | 'yellow' | 'red';
  primary_reason: string;
  contributing_factors: ComfortRiskFactor[];
  timestamp?: string;
}

interface EyeComfortRiskCardProps {
  riskData: ComfortRiskData | null;
  onRefresh?: () => void;
}

export const EyeComfortRiskCard: React.FC<EyeComfortRiskCardProps> = ({ riskData, onRefresh }) => {
  const [showModal, setShowModal] = useState<boolean>(false);

  const riskLevel = riskData?.risk_level || 'Low Risk';
  const primaryReason = riskData?.primary_reason || 'Blink activity and viewing distance are within a comfortable range.';
  const factors = riskData?.contributing_factors || [];

  const getStatusBadge = () => {
    switch (riskLevel) {
      case 'Elevated Risk':
        return {
          label: 'Elevated Risk',
          bg: 'bg-rose-500/20',
          text: 'text-rose-300',
          border: 'border-rose-500/30',
          dot: 'bg-rose-400'
        };
      case 'Moderate Risk':
        return {
          label: 'Moderate Risk',
          bg: 'bg-amber-500/20',
          text: 'text-amber-300',
          border: 'border-amber-500/30',
          dot: 'bg-amber-400'
        };
      case 'Low Risk':
      default:
        return {
          label: 'Low Risk',
          bg: 'bg-emerald-500/20',
          text: 'text-emerald-300',
          border: 'border-emerald-500/30',
          dot: 'bg-emerald-400'
        };
    }
  };

  const badge = getStatusBadge();

  return (
    <>
      {/* Compact Secondary Card */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl relative overflow-hidden flex flex-col justify-between space-y-4">
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-bold text-white tracking-tight">Eye Comfort</h3>
                <span className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-slate-800 text-[10px] text-emerald-400 border border-emerald-500/30 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Live</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Real-time screen-use comfort indicator</p>
            </div>
          </div>

          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badge.bg} ${badge.text} border ${badge.border} flex items-center space-x-1.5`}>
            <span className={`w-2 h-2 rounded-full ${badge.dot}`} />
            <span>{badge.label}</span>
          </span>
        </div>

        {/* Primary Reason Display */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Current Monitoring Reason</span>
          <p className="text-xs font-semibold text-slate-200 leading-relaxed">
            "{primaryReason}"
          </p>
        </div>

        {/* Card Footer Action */}
        <div className="flex items-center justify-between pt-1 text-xs">
          <span className="text-[11px] text-slate-400">
            Measures live posture & blink telemetry
          </span>
          <button
            onClick={() => setShowModal(true)}
            className="text-xs text-teal-400 hover:text-teal-300 font-bold flex items-center space-x-1 transition"
          >
            <span>View Details</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Analysis Details Glassmorphism Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative space-y-5 animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.bg} ${badge.text} border ${badge.border}`}>
                  {badge.label}
                </span>
                <span className="text-xs font-semibold text-slate-400">Live Telemetry Analysis</span>
              </div>
              <h3 className="text-lg font-bold text-white">Eye Comfort Risk Breakdown</h3>
            </div>

            {/* Contributing Factors List */}
            <div className="space-y-2.5 text-xs">
              {factors.length > 0 ? (
                factors.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex items-start space-x-2.5 ${
                      item.severity === 'high'
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                        : item.severity === 'medium'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="mt-0.5">
                      {item.severity === 'normal' ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-400" />
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <span className="font-bold text-white block">{item.factor}</span>
                      <p className="text-[11px] opacity-90 leading-snug">{item.message}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center text-slate-400">
                  Comfort risk conditions are optimal.
                </div>
              )}
            </div>

            {/* Non-Medical Disclaimer */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-[11px] text-slate-400 flex items-start space-x-2">
              <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                Eye Comfort Risk measures instant posture and blink telemetry. It operates independently from your overall long-term Eye Wellness Score. (Non-Medical Awareness Tool).
              </span>
            </div>

            <button
              onClick={() => setShowModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition"
            >
              Close Breakdown
            </button>
          </div>
        </div>
      )}
    </>
  );
};
