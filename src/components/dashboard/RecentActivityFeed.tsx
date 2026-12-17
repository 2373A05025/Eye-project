import React from 'react';
import { CheckCircle2, Clock, Sparkles, AlertTriangle, Coffee } from 'lucide-react';
import { ExerciseLog } from '../../types';

interface RecentActivityFeedProps {
  recentExercises: ExerciseLog[];
  breaksTaken: number;
  distanceWarnings: number;
  onNavigate: (tab: string) => void;
}

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  recentExercises,
  breaksTaken,
  distanceWarnings,
  onNavigate,
}) => {
  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <h3 className="text-base font-bold text-white">Today's Ocular Activity Log</h3>
        </div>
        <button
          onClick={() => onNavigate('exercises')}
          className="text-xs text-emerald-400 hover:underline font-medium"
        >
          View All History
        </button>
      </div>

      <div className="space-y-3">
        {/* Break Summary Item */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20">
              <Coffee className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-semibold text-white">20-20-20 Ciliary Muscle Rest Breaks</h4>
              <p className="text-[10px] text-slate-400">{breaksTaken} break sessions recorded today</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-300 text-[10px] font-bold border border-teal-500/30">
            +{breaksTaken * 10} Coins Earned 🪙
          </span>
        </div>

        {/* Distance Warning Item */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-semibold text-white">Screen Distance Ergonomics</h4>
              <p className="text-[10px] text-slate-400">{distanceWarnings} distance alerts (&lt; 45cm) logged</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 text-[10px] font-medium border border-slate-700">
            Monitored
          </span>
        </div>

        {/* Exercise Items */}
        {recentExercises.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950/60 border border-dashed border-slate-800 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400">No relaxation exercises completed yet today.</p>
            <button
              onClick={() => onNavigate('exercises')}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 transition inline-block"
            >
              Start 1-Min Exercise (+15 Eye Coins)
            </button>
          </div>
        ) : (
          recentExercises.slice(0, 3).map((ex) => (
            <div key={ex.id} className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-white">{ex.exerciseName}</h4>
                  <p className="text-[10px] text-slate-400">Duration: {ex.durationSeconds}s</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                +15 Coins 🪙
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
