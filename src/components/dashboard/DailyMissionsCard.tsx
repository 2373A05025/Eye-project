import React, { useState, useEffect } from 'react';
import { Target, CheckCircle2, Coins, Star, History, Sparkles, X, Clock, Eye, Shield } from 'lucide-react';
import { apiService } from '../../services/api';
import confetti from 'canvas-confetti';

interface DailyMissionsCardProps {
  onNavigate: (tab: string) => void;
}

export const DailyMissionsCard: React.FC<DailyMissionsCardProps> = ({ onNavigate }) => {
  const [missions, setMissions] = useState<any[]>([]);
  const [showXpHistoryModal, setShowXpHistoryModal] = useState(false);
  const [xpHistory, setXpHistory] = useState<any[]>([]);
  const [completionToast, setCompletionToast] = useState<{ title: string; coins: number; xp: number } | null>(null);

  const fetchMissions = async () => {
    try {
      const data = await apiService.getDailyMissions();
      if (data && data.missions) {
        setMissions(data.missions);
        if (data.newlyCompleted && data.newlyCompleted.length > 0) {
          const firstNew = data.newlyCompleted[0];
          setCompletionToast({ title: firstNew.title, coins: firstNew.reward_coins, xp: firstNew.reward_xp });
          confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
        }
      }
    } catch (err) {
      console.warn('Could not fetch daily missions:', err);
    }
  };

  const fetchXpHistory = async () => {
    try {
      const history = await apiService.getXpTransactions();
      setXpHistory(history);
    } catch (err) {
      console.warn('Could not fetch XP history:', err);
    }
  };

  useEffect(() => {
    fetchMissions();
  }, []);

  const openHistoryModal = () => {
    fetchXpHistory();
    setShowXpHistoryModal(true);
  };

  const getMissionIcon = (type: string) => {
    switch (type) {
      case 'exercise': return Eye;
      case 'break': return Clock;
      case 'distance': return Shield;
      default: return Target;
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4 relative">
      {/* Newly Completed Mission Toast */}
      {completionToast && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-slate-900 border border-emerald-500/40 text-white flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top duration-300">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-emerald-400">🎯 Mission Complete!</span>
              <div className="text-xs font-extrabold">{completionToast.title}</div>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs font-bold text-amber-300">+{completionToast.coins} 🪙 +{completionToast.xp} XP ⭐</span>
            <button onClick={() => setCompletionToast(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white tracking-tight">Today's Eye Missions</h3>
            <p className="text-xs text-slate-400">Complete daily eye-care routines to earn Eye Coins and XP.</p>
          </div>
        </div>

        <button
          onClick={openHistoryModal}
          className="flex items-center space-x-1 text-xs text-slate-300 hover:text-white font-bold bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 hover:border-slate-700 transition"
        >
          <History className="w-3.5 h-3.5 text-amber-400" />
          <span>XP History</span>
        </button>
      </div>

      {/* 3 DAILY MISSIONS LIST */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {missions.map((mission, idx) => {
          const IconComp = getMissionIcon(mission.mission_type);
          const isDone = mission.completed;

          return (
            <div
              key={idx}
              className={`p-4 rounded-xl border flex flex-col justify-between space-y-3 transition ${
                isDone
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-300'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2">
                  <div className={`p-2 rounded-lg ${isDone ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-900 text-slate-400'}`}>
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-white">{mission.title}</h4>
                    <span className="text-[10px] text-slate-400 block line-clamp-1">{mission.description}</span>
                  </div>
                </div>

                {isDone && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>Done ✓</span>
                  </span>
                )}
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 text-[11px] font-extrabold">
                  <span className="text-amber-300">+{mission.reward_coins} 🪙</span>
                  <span className="text-emerald-400">+{mission.reward_xp} XP</span>
                </div>

                <span className="text-[10px] font-bold text-slate-400">
                  Progress: {mission.progress} / {mission.target}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* XP HISTORY MODAL */}
      {showXpHistoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                <h3 className="text-base font-extrabold text-white">Experience Points (XP) History Ledger</h3>
              </div>
              <button
                onClick={() => setShowXpHistoryModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {xpHistory.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">No XP transactions recorded yet.</div>
              ) : (
                xpHistory.map((tx, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-bold text-white">{tx.description || tx.source}</div>
                      <div className="text-[10px] text-slate-500 font-medium">{(tx.created_at || '').slice(0, 16)}</div>
                    </div>
                    <span className="font-extrabold text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      +{tx.amount} XP
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
