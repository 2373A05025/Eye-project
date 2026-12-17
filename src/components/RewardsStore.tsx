import React, { useState, useEffect } from 'react';
import {
  Coins,
  Award,
  Sparkles,
  Palette,
  Volume2,
  CheckCircle2,
  Lock,
  Gift,
  Flame,
  ShieldCheck,
  ChevronRight,
  Sun,
  Droplets,
  Star,
  Trophy,
  X,
  AlertCircle
} from 'lucide-react';
import { Reward, ScratchCard, Badge, User } from '../types';
import { apiService } from '../services/api';
import { ScratchCardModal } from './ScratchCardModal';
import confetti from 'canvas-confetti';

interface RewardsStoreProps {
  user: User;
  eyeCoins: number;
  onCoinsChange: (newBalance: number) => void;
  onNavigate: (tab: string) => void;
}

export const RewardsStore: React.FC<RewardsStoreProps> = ({
  user,
  eyeCoins,
  onCoinsChange,
  onNavigate,
}) => {
  const [catalog, setCatalog] = useState<any[]>([]);
  const [scratchCards, setScratchCards] = useState<ScratchCard[]>([]);
  const [activeCategory, setActiveCategory] = useState<'all' | 'theme' | 'profile_frame' | 'frame' | 'owned'>('all');
  const [loading, setLoading] = useState(true);
  const [activeScratchCard, setActiveScratchCard] = useState<ScratchCard | null>(null);

  // Modals
  const [confirmReward, setConfirmReward] = useState<any | null>(null);
  const [insufficientModal, setInsufficientModal] = useState<{ required: number; current: number } | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const loadGamificationData = async () => {
    setLoading(true);
    try {
      const [rewardsRes, cardsRes] = await Promise.all([
        apiService.getRewards(),
        apiService.getScratchCards(),
      ]);

      if (rewardsRes) {
        setCatalog(rewardsRes.catalog || []);
        if (rewardsRes.eyeCoins !== undefined) {
          onCoinsChange(rewardsRes.eyeCoins);
        }
      }
      setScratchCards(cardsRes || []);
    } catch (err) {
      console.warn('Error loading rewards shop:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGamificationData();
  }, [user.id]);

  const handleBuyClick = (rewardItem: any) => {
    setErrorToast(null);
    setSuccessToast(null);
    if (eyeCoins < rewardItem.coin_cost) {
      setInsufficientModal({ required: rewardItem.coin_cost, current: eyeCoins });
      return;
    }
    setConfirmReward(rewardItem);
  };

  const confirmPurchase = async () => {
    if (!confirmReward) return;
    const rId = confirmReward.id;
    setConfirmReward(null);

    const res = await apiService.purchaseReward(rId);
    if (res.success) {
      setSuccessToast(res.message || `Unlocked ${confirmReward.title}! 🎉`);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      if (res.eyeCoins !== undefined) onCoinsChange(res.eyeCoins);
      loadGamificationData();
    } else {
      if (res.required && res.current) {
        setInsufficientModal({ required: res.required, current: res.current });
      } else {
        setErrorToast(res.error || 'Could not complete purchase.');
      }
    }
  };

  const handleApply = async (rewardItem: any) => {
    const res = await apiService.applyReward(rewardItem.id);
    if (res.success) {
      setSuccessToast(`Applied '${rewardItem.title}'! ✓`);
      loadGamificationData();
    } else {
      setErrorToast(res.error || 'Could not apply reward.');
    }
  };

  const handleScratchClaim = async (cardId: number) => {
    const res = await apiService.scratchCard(cardId);
    if (res.success) {
      onCoinsChange(res.total_coins);
      loadGamificationData();
    }
  };

  const getRewardIcon = (iconName: string) => {
    switch (iconName) {
      case 'Sparkles': return Sparkles;
      case 'Droplets': return Droplets;
      case 'Sun': return Sun;
      case 'Flame': return Flame;
      case 'Star': return Star;
      case 'ShieldCheck': return ShieldCheck;
      case 'Trophy': return Trophy;
      case 'Award': return Award;
      default: return Sparkles;
    }
  };

  const pendingCards = (Array.isArray(scratchCards) ? scratchCards : []).filter((c) => !c?.is_scratched);

  const filteredCatalog = (Array.isArray(catalog) ? catalog : []).filter((item) => {
    if (activeCategory === 'owned') return item.is_owned;
    if (activeCategory === 'theme') return item.category === 'theme';
    if (activeCategory === 'profile_frame') return item.category === 'profile_frame';
    if (activeCategory === 'frame') return item.category === 'frame' || item.category === 'profile_frame';
    return true;
  });

  return (
    <div className="space-y-8 pb-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-850 to-amber-950/60 border border-slate-800 p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>Cosmetic Customization Shop</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              EyeGuard Rewards Shop
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Spend your earned Eye Coins on cosmetic dashboard themes, avatar profile frames, and golden achievement borders!
            </p>
          </div>

          {/* Eye Coins Balance Card */}
          <div className="flex items-center space-x-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-tr from-amber-500/20 via-slate-900 to-teal-950/60 border border-amber-500/40 shadow-xl shrink-0">
            <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Coins className="w-8 h-8" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Your Coin Balance</span>
              <div className="text-3xl font-extrabold text-white tracking-tight flex items-baseline space-x-1">
                <span>{eyeCoins}</span>
                <span className="text-xs font-normal text-amber-400">coins</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Success / Error Toasts */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-between animate-in fade-in shadow-lg">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorToast && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-between animate-in fade-in shadow-lg">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 text-rose-400" />
            <span>{errorToast}</span>
          </div>
          <button onClick={() => setErrorToast(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending Scratch Cards Section */}
      {pendingCards.length > 0 && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/15 via-slate-900 to-teal-950/40 border border-amber-500/40 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Gift className="w-5 h-5 text-amber-400 animate-bounce" />
              <h2 className="text-base font-bold text-white">Pending Milestone Scratch Cards ({pendingCards.length})</h2>
            </div>
            <span className="text-xs text-amber-300 font-semibold">Streak Milestone Unlocked!</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingCards.map((card) => (
              <div
                key={card.id}
                onClick={() => setActiveScratchCard(card)}
                className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900 border border-amber-500/50 cursor-pointer transition flex items-center justify-between group shadow-lg"
              >
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 group-hover:scale-105 transition">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Bonus Reward Card</h4>
                    <p className="text-[10px] text-amber-300 font-medium">Tap to Scratch & Reveal 🪙</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold shadow-md">
                  Scratch!
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CATEGORY FILTER TABS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div className="flex items-center space-x-2 overflow-x-auto pb-1">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'theme', label: 'Themes' },
            { id: 'profile_frame', label: 'Profile Frames' },
            { id: 'frame', label: 'Badge Frames' },
            { id: 'owned', label: 'Owned Items' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveCategory(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition whitespace-nowrap ${
                activeCategory === tab.id
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs font-semibold text-slate-400">
          Showing {filteredCatalog.length} rewards
        </span>
      </div>

      {/* REWARDS CATALOG GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {filteredCatalog.map((reward) => {
          const IconComponent = getRewardIcon(reward.icon);
          const isOwned = reward.is_owned;
          const isApplied = reward.is_applied;
          const canAfford = eyeCoins >= reward.coin_cost;

          return (
            <div
              key={reward.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition shadow-xl ${
                isApplied
                  ? 'bg-gradient-to-b from-amber-500/10 to-slate-900 border-amber-500/50'
                  : isOwned
                  ? 'bg-slate-900/90 border-emerald-500/40'
                  : 'bg-slate-900/90 border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <IconComponent className="w-6 h-6" />
                  </div>
                  {isApplied ? (
                    <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      ✓ Currently Applied
                    </span>
                  ) : isOwned ? (
                    <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>Owned ✓</span>
                    </span>
                  ) : (
                    <span className="text-xs font-extrabold text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 flex items-center space-x-1">
                      <span>🪙 {reward.coin_cost}</span>
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-extrabold text-white">{reward.title}</h3>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block mt-0.5">
                    {reward.category.replace('_', ' ')}
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{reward.description}</p>
              </div>

              <div className="pt-4 mt-3 border-t border-slate-800">
                {isApplied ? (
                  <button
                    disabled
                    className="w-full py-2 rounded-xl bg-amber-500/20 text-amber-300 text-xs font-extrabold border border-amber-500/30 cursor-default"
                  >
                    Applied Active ✓
                  </button>
                ) : isOwned ? (
                  <button
                    onClick={() => handleApply(reward)}
                    className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition shadow-md"
                  >
                    Apply Now
                  </button>
                ) : (
                  <button
                    onClick={() => handleBuyClick(reward)}
                    className={`w-full py-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center space-x-1.5 ${
                      canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                        : 'bg-slate-800 text-slate-500 border border-slate-700'
                    }`}
                  >
                    <span>Unlock</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* CONFIRMATION PURCHASE MODAL */}
      {confirmReward && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative animate-in fade-in zoom-in duration-200">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 mx-auto flex items-center justify-center">
              <Coins className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Confirm Purchase</span>
              <h3 className="text-xl font-extrabold text-white">Unlock {confirmReward.title}?</h3>
              <p className="text-xs text-slate-400">{confirmReward.description}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs flex justify-between items-center font-bold">
              <span className="text-slate-400">Cost: <strong className="text-amber-300">{confirmReward.coin_cost} 🪙</strong></span>
              <span className="text-slate-400">Balance: <strong className="text-white">{eyeCoins} 🪙</strong></span>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => setConfirmReward(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmPurchase}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 transition"
              >
                Unlock Reward
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSUFFICIENT COINS MODAL */}
      {insufficientModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative animate-in fade-in zoom-in duration-200">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 mx-auto flex items-center justify-center">
              <Coins className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-rose-400 uppercase tracking-wider">Insufficient Coins</span>
              <h3 className="text-xl font-extrabold text-white">Not Enough Eye Coins</h3>
              <p className="text-xs text-slate-300">
                You need <strong className="text-amber-300">{insufficientModal.required} 🪙</strong> for this item, but you currently have <strong className="text-rose-400">{insufficientModal.current} 🪙</strong>.
              </p>
            </div>

            <div className="flex space-x-3 pt-2">
              <button
                onClick={() => setInsufficientModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
              >
                Close
              </button>
              <button
                onClick={() => { setInsufficientModal(null); onNavigate('exercises'); }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/20 transition"
              >
                Earn More Coins
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scratch Card Modal */}
      {activeScratchCard && (
        <ScratchCardModal
          isOpen={true}
          card={activeScratchCard}
          cardId={activeScratchCard.id}
          coinsWon={activeScratchCard.coins_won}
          onClose={() => setActiveScratchCard(null)}
          onClaim={handleScratchClaim}
        />
      )}
    </div>
  );
};
