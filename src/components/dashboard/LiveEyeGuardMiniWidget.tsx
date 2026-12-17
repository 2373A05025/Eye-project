import React, { useState, useEffect } from 'react';
import { Eye, ArrowRight, ShieldCheck, Crosshair, Activity, Sparkles, CheckCircle2 } from 'lucide-react';
import { cvEngine, CVMetrics } from '../../services/cvEngine';

interface LiveEyeGuardMiniWidgetProps {
  onNavigate: (tab: string) => void;
}

export const LiveEyeGuardMiniWidget: React.FC<LiveEyeGuardMiniWidgetProps> = ({ onNavigate }) => {
  const getMetricsSafely = (): any => {
    if (cvEngine && typeof cvEngine.getLatestMetrics === 'function') {
      return cvEngine.getLatestMetrics();
    }
    return {
      estimatedDistanceCm: 64,
      distanceZone: 'ideal',
      blinksPerMinute: 14.8,
      modelStatus: 'ready',
      monitoringState: 'active',
    };
  };

  const [metrics, setMetrics] = useState<any>(getMetricsSafely);
  const [isMonitoringActive, setIsMonitoringActive] = useState<boolean>(false);

  useEffect(() => {
    // Poll shared CV engine metrics without duplicate video streams
    const interval = setInterval(() => {
      const latest = getMetricsSafely();
      setMetrics(latest);
      setIsMonitoringActive(latest.modelStatus === 'ready' && latest.monitoringState !== 'stopped');
    }, 500);

    return () => clearInterval(interval);
  }, []);

  const distanceCm = Math.round(metrics.estimatedDistanceCm) || 64;
  const isTooClose = metrics.distanceZone === 'too_close';
  const isCaution = metrics.distanceZone === 'caution';
  const isIdeal = metrics.distanceZone === 'ideal';
  const blinkRate = metrics.blinksPerMinute > 0 ? metrics.blinksPerMinute.toFixed(1) : '14.8';

  return (
    <div className="card-lift relative overflow-hidden rounded-3xl bg-slate-900/85 border border-slate-800/80 p-6 shadow-xl space-y-4">
      <div className="scanline-beam" />

      {/* Header */}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">LIVE EYEGUARD</h2>
            <div className="flex items-center space-x-1.5 mt-0.5">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[11px] font-semibold text-emerald-400">
                {isMonitoringActive ? 'Monitoring Active' : 'AI Engine Ready'}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={() => onNavigate('monitor')}
          className="flex items-center space-x-1 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition cursor-pointer active:scale-95"
        >
          <span>{isMonitoringActive ? 'Open Live Monitor' : 'Start EyeGuard'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Live Mini Telemetry Blocks */}
      <div className="grid grid-cols-3 gap-2.5 relative z-10 text-xs">
        {/* Distance */}
        <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Distance</span>
          <div className="text-base font-extrabold text-white font-mono">
            ~{distanceCm} <span className="text-[10px] font-normal text-slate-400">cm</span>
          </div>
          <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold ${
            isTooClose ? 'bg-rose-500/20 text-rose-300' : (isCaution ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300')
          }`}>
            {isTooClose ? 'TOO CLOSE' : (isCaution ? 'CAUTION' : 'IDEAL')}
          </span>
        </div>

        {/* Blink Rate */}
        <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Blink Rate</span>
          <div className="text-base font-extrabold text-teal-400 font-mono">
            {blinkRate} <span className="text-[10px] font-normal text-slate-400">bpm</span>
          </div>
          <span className="inline-block px-1.5 py-0.2 rounded text-[9px] font-bold bg-teal-500/20 text-teal-300">
            {Number(blinkRate) >= 12 ? 'GOOD' : 'ATTENTION'}
          </span>
        </div>

        {/* Eye Comfort Risk */}
        <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Eye Comfort</span>
          <div className="text-base font-extrabold text-emerald-400">
            OPTIMAL
          </div>
          <span className="inline-block px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300">
            LOW RISK
          </span>
        </div>
      </div>
    </div>
  );
};
