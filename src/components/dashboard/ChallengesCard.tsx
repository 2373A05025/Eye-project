import React, { useState, useEffect } from 'react';
import { Target, Award, CheckCircle2, Zap, Trophy, Sparkles, Lock, Flame, Coffee, ShieldCheck, Droplets, HeartPulse } from 'lucide-react';
import confetti from 'canvas-confetti';
import { apiService } from '../../services/api';
import { soundService } from '../../services/sound';

interface ChallengesCardProps {
  userId: number;
  onCoinsChange: (newCoins: number) => void;
  onNavigate: (tab: string) => void;
}

export const ChallengesCard: React.FC<ChallengesCardProps> = ({
  userId,
  onCoinsChange,
  onNavigate,
}) => {
  const [challenges, setChallenges] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [levelInfo, setLevelInfo] = useState<{
    level: number;
    title: string;
    totalXP: number;
    nextLevelXP: number;
    progressPercent: number;
  }>({
    level: 1,
    title: 'Vision Novice',
    totalXP: 0,
    nextLevelXP: 150,
    progressPercent: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchGamificationData = async () => {
    setLoading(true);
    try {
      const [chRes, bdgRes, lvlRes] = await Promise.all([
        apiService.getChallenges(),
        apiService.getBadges(),
        apiService.getLevelSummary(),
      ]);

      if (chRes && chRes.challenges) setChallenges(chRes.challenges);
      if (bdgRes) setBadges(Array.isArray(bdgRes) ? bdgRes : ((bdgRes as any)?.badges || []));
      if (lvlRes) setLevelInfo(lvlRes);
    } catch (err) {
      console.warn('Could not fetch challenges/badges:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGamificationData();
  }, [userId]);

  const handleClaimChallenge = async (challengeId: string) => {
    try {
      const res = await apiService.claimChallenge(challengeId);
      if (res.success) {
        soundService.playBreakComplete();
        confetti({
          particleCount: 75,
          spread: 75,
          origin: { y: 0.6 },
        });
        onCoinsChange(res.total_coins);
        fetchGamificationData();
      }
    } catch (err) {
      console.warn('Claim challenge error:', err);
    }
  };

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

  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-6">
      {/* Level & XP Progression Header */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950/60 border border-indigo-500/30 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-extrabold text-lg">
              L{levelInfo.level}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-bold text-white">Level {levelInfo.level}: {levelInfo.title}</h3>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {levelInfo.totalXP} XP
                </span>
              </div>
              <p className="text-xs text-slate-400">Earn XP by taking breaks, finishing exercises, and earning coins</p>
            </div>
          </div>
        </div>

        {/* Level XP Progress Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-slate-400 font-medium">
            <span>Level {levelInfo.level}</span>
            <span>{levelInfo.totalXP} / {levelInfo.nextLevelXP} XP ({levelInfo.progressPercent}%)</span>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active Daily Challenges Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <Target className="w-4 h-4 text-emerald-400" />
            <span>Active Daily & Weekly Challenges</span>
          </h3>
          <span className="text-[11px] text-slate-400">Resets Daily</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {challenges.map((c) => (
            <div
              key={c.id}
              className={`p-4 rounded-xl border transition flex flex-col justify-between space-y-3 ${
                c.claimed
                  ? 'bg-slate-950/50 border-slate-850 opacity-75'
                  : c.isCompleted
                  ? 'bg-emerald-950/20 border-emerald-500/40'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">{c.title}</span>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    +{c.reward} Coins
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{c.description}</p>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                  <span>Progress</span>
                  <span>{c.progress} / {c.target}</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${c.isCompleted ? 'bg-emerald-400' : 'bg-teal-400'}`}
                    style={{ width: `${Math.min(100, (c.progress / c.target) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Action Button */}
              {c.claimed ? (
                <div className="text-[11px] font-bold text-emerald-400 flex items-center space-x-1 justify-center pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Reward Claimed</span>
                </div>
              ) : c.isCompleted ? (
                <button
                  onClick={() => handleClaimChallenge(c.id)}
                  className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-md transition flex items-center justify-center space-x-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Claim +{c.reward} Coins</span>
                </button>
              ) : (
                <div className="text-[10px] text-slate-500 text-center font-medium pt-1">
                  In Progress ({c.target - c.progress} remaining)
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Badges Preview Grid */}
      {(() => {
        const safeBadges = Array.isArray(badges) ? badges : (Array.isArray((badges as any)?.badges) ? (badges as any).badges : []);
        return (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Award className="w-4 h-4 text-emerald-400" />
                <span>Ocular Achievement Badges ({safeBadges.filter((b: any) => b?.is_unlocked).length} / {safeBadges.length})</span>
              </h3>
              <button onClick={() => onNavigate('rewards')} className="text-xs text-emerald-400 hover:underline font-semibold">
                All Rewards & Badges →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {safeBadges.map((b: any) => {
                const Icon = getBadgeIcon(b.badge_icon);
                return (
                  <div
                    key={b.badge_id}
                    className={`p-3 rounded-xl border flex flex-col items-center text-center space-y-1.5 transition ${
                      b.is_unlocked
                        ? 'bg-slate-950 border-emerald-500/30 text-emerald-300'
                        : 'bg-slate-950/40 border-slate-850 text-slate-600 opacity-60'
                    }`}
                  >
                    <div className={`p-2 rounded-xl border ${b.is_unlocked ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-slate-900 border-slate-800 text-slate-600'}`}>
                      {b.is_unlocked ? <Icon className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </div>
                    <span className="text-[11px] font-bold truncate max-w-full">{b.badge_name}</span>
                    <span className="text-[9px] text-slate-400 line-clamp-1">{b.is_unlocked ? 'Unlocked ✓' : 'Locked'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
