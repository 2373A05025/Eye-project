import React, { useState, useEffect } from 'react';
import {
  Award,
  Flame,
  Trophy,
  Coins,
  Sparkles,
  ChevronRight,
  Gift,
  History,
  Lock,
  CheckCircle2,
  Coffee,
  ShieldCheck,
  Droplets,
  HeartPulse,
  X
} from 'lucide-react';
import { User, StreakInfo } from '../../types';
import { apiService } from '../../services/api';
import confetti from 'canvas-confetti';

interface GamificationCardProps {
  user: User;
  streakInfo: StreakInfo;
  onNavigate: (tab: string) => void;
}

export const GamificationCard: React.FC<GamificationCardProps> = ({
  user,
  streakInfo,
  onNavigate,
}) => {
  const [badgesData, setBadgesData] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [unlockToast, setUnlockToast] = useState<{ badgeName: string; coins: number } | null>(null);

  const fetchBadgesAndCoins = async () => {
    try {
      const data = await apiService.getUserBadges();
      if (data) {
        setBadgesData(data.badges || []);
        if (data.newlyUnlocked && data.newlyUnlocked.length > 0) {
          const firstNew = data.newlyUnlocked[0];
          setUnlockToast({ badgeName: firstNew.badge_name, coins: firstNew.coins_awarded });
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
        }
      }
      const txs = await apiService.getCoinTransactions();
      if (txs) setTransactions(txs);
    } catch (err) {
      console.warn('Could not fetch badges/coins:', err);
    }
  };

  useEffect(() => {
    fetchBadgesAndCoins();
  }, [user.eyeCoins, streakInfo.currentStreak]);

  const getBadgeIcon = (iconName: string) => {
    switch (iconName) {
      case 'Sparkles': return Sparkles;
      case 'Flame': return Flame;
      case 'Trophy': return Trophy;
      case 'Coffee': return Coffee;
      case 'ShieldCheck': return ShieldCheck;
      case 'Droplets': return Droplets;
      case 'HeartPulse': return HeartPulse;
      default: return Award;
    }
  };

  const currentStreak = streakInfo.currentStreak || 0;
  const longestStreak = streakInfo.longestStreak || currentStreak;
  const daysToNextCard = 3 - (currentStreak % 3);
  const progressPercent = Math.min(100, Math.round(((3 - daysToNextCard) / 3) * 100));

  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-5 relative">
      {/* Newly Unlocked Badge Toast Notification */}
      {unlockToast && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-emerald-500/20 to-slate-900 border border-amber-500/40 text-white flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top duration-300">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-300">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-amber-400">🏆 Badge Unlocked!</span>
              <div className="text-xs font-extrabold">{unlockToast.badgeName}</div>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs font-bold text-emerald-400">+{unlockToast.coins} 🪙 Earned</span>
            <button onClick={() => setUnlockToast(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white tracking-tight">Eye Coins & Achievement Badges</h3>
            <p className="text-xs text-slate-400">Earn persistent Eye Coins for optical breaks, streaks, and vision habits.</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center space-x-1 text-xs text-slate-300 hover:text-white font-bold bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 hover:border-slate-700 transition"
          >
            <History className="w-3.5 h-3.5 text-teal-400" />
            <span>Coin History</span>
          </button>

          <button
            onClick={() => onNavigate('rewards')}
            className="flex items-center space-x-1 text-xs text-amber-400 hover:text-amber-300 font-bold bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/20 hover:border-amber-500/40 transition"
          >
            <span>Rewards Shop</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Top Stats Pits */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* 1. Eye Coins Balance */}
        <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/30 space-y-1">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Eye Coins Balance</span>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">🪙</span>
            <span className="text-2xl font-extrabold text-amber-300 tracking-tight">{user.eyeCoins}</span>
          </div>
          <span className="text-[10px] text-amber-400/90 block pt-0.5 font-semibold">Spendable in Rewards Shop</span>
        </div>

        {/* 2. Active Streak */}
        <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/30 space-y-1">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Current Active Streak</span>
          <div className="flex items-center space-x-2">
            <Flame className="w-6 h-6 text-amber-400 fill-amber-400 animate-pulse" />
            <span className="text-2xl font-extrabold text-white tracking-tight">{currentStreak} <span className="text-xs font-semibold text-slate-400">Days</span></span>
          </div>
          <span className="text-[10px] text-emerald-400 block pt-0.5 font-semibold">Qualifying daily rest logged</span>
        </div>

        {/* 3. Longest Streak */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Longest Personal Streak</span>
          <div className="flex items-center space-x-2">
            <Trophy className="w-6 h-6 text-yellow-400" />
            <span className="text-2xl font-extrabold text-slate-200 tracking-tight">{longestStreak} <span className="text-xs font-semibold text-slate-400">Days</span></span>
          </div>
          <span className="text-[10px] text-slate-400 block pt-0.5 font-semibold">All-time personal record</span>
        </div>
      </div>

      {/* 8 REAL ACHIEVEMENT BADGES GRID */}
      {(() => {
        const safeBadges = Array.isArray(badgesData) ? badgesData : (Array.isArray((badgesData as any)?.badges) ? (badgesData as any).badges : []);
        return (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center space-x-1.5">
                <Award className="w-4 h-4 text-amber-400" />
                <span>Achievement Badges & Rewards</span>
              </span>
              <span className="text-xs font-bold text-amber-400">
                {safeBadges.filter((b: any) => b?.is_unlocked).length} / {safeBadges.length} Unlocked
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {safeBadges.map((badge: any) => {
                const IconComp = getBadgeIcon(badge.badge_icon);
                const isUnlocked = badge.is_unlocked;
                const progress = badge.progress || 0;
                const target = badge.target || 1;
                const pct = Math.min(100, Math.round((progress / target) * 100));

            return (
              <div
                key={badge.badge_id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between space-y-2.5 transition relative overflow-hidden ${
                  isUnlocked
                    ? 'bg-gradient-to-b from-amber-500/10 to-slate-950 border-amber-500/40 text-amber-300 shadow-md'
                    : 'bg-slate-950/70 border-slate-800/80 text-slate-400 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className={`p-2 rounded-xl border ${
                    isUnlocked ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-slate-900 border-slate-800 text-slate-600'
                  }`}>
                    <IconComp className="w-5 h-5" />
                  </div>

                  {isUnlocked ? (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>Unlocked ✓</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-slate-500 flex items-center space-x-1">
                      <Lock className="w-3 h-3" />
                      <span>Locked</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h4 className={`text-xs font-extrabold truncate ${isUnlocked ? 'text-white' : 'text-slate-300'}`}>
                    {badge.badge_name}
                  </h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {badge.badge_description}
                  </p>
                </div>

                {/* Status & Progress Bar */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1">
                  <div className="flex justify-between items-center text-[10px] font-bold">
                    {isUnlocked ? (
                      <span className="text-amber-300">+{badge.coin_reward} 🪙 Earned</span>
                    ) : (
                      <span className="text-slate-400">Progress: {progress} / {target}</span>
                    )}
                    <span className="text-slate-400">{pct}%</span>
                  </div>

                  <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isUnlocked ? 'bg-gradient-to-r from-amber-400 to-amber-500' : 'bg-slate-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  })()}

      {/* COIN HISTORY MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <History className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-extrabold text-white">Eye Coins Ledger & Transaction History</h3>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {transactions.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">No coin transactions recorded yet.</div>
              ) : (
                transactions.map((tx, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-bold text-white">{tx.description || tx.action_type}</div>
                      <div className="text-[10px] text-slate-500 font-medium">{(tx.created_at || '').slice(0, 16)}</div>
                    </div>
                    <span className={`font-extrabold text-xs px-2.5 py-1 rounded-lg ${
                      tx.amount >= 0 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                    }`}>
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} 🪙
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
