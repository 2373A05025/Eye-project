import React from 'react';
import { Eye, Activity, ShieldCheck } from 'lucide-react';

interface BlinkActivityCardProps {
  avgBlinkRate: number;
  distanceWarnings: number;
  onLaunchMonitor?: () => void;
}

export const BlinkActivityCard: React.FC<BlinkActivityCardProps> = ({
  avgBlinkRate = 15.2,
  distanceWarnings = 2,
  onLaunchMonitor,
}) => {
  const getBlinkHealth = (rate: number) => {
    if (rate < 10) return { label: 'Low (Dry Eye Risk)', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30' };
    if (rate > 24) return { label: 'High (Fatigue Alert)', color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/30' };
    return { label: 'Healthy (12-18 bpm)', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30' };
  };

  const blinkHealth = getBlinkHealth(avgBlinkRate);

  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Blink & Ergonomics Telemetry</h3>
            <p className="text-xs text-slate-400">MediaPipe Face Mesh (468 landmarks) eye monitoring</p>
          </div>
        </div>

        <button
          onClick={onLaunchMonitor}
          className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 transition flex items-center space-x-1.5"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Live CV HUD</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        {/* Blink Frequency Box */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
          <span className="text-[11px] font-medium text-slate-400 flex items-center space-x-1">
            <Activity className="w-3.5 h-3.5 text-teal-400" />
            <span>Average Blink Frequency</span>
          </span>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-extrabold text-white">{avgBlinkRate}</span>
            <span className="text-xs text-slate-400">blinks/min</span>
          </div>
          <div className={`text-[10px] px-2.5 py-1 rounded-md font-semibold border ${blinkHealth.bg} ${blinkHealth.color} inline-block`}>
            {blinkHealth.label}
          </div>
        </div>

        {/* Distance Warnings Box */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
          <span className="text-[11px] font-medium text-slate-400 flex items-center space-x-1">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
            <span>Distance Infractions Today</span>
          </span>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-extrabold text-white">{distanceWarnings}</span>
            <span className="text-xs text-slate-400">warnings</span>
          </div>
          <div className="text-[10px] text-slate-400 font-medium">
            Recommended distance: <span className="text-slate-200 font-semibold">50 - 70 cm</span>
          </div>
        </div>
      </div>
    </div>
  );
};
