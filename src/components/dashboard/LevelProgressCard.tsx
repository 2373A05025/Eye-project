import React, { useState, useEffect } from 'react';
import { Star, Trophy, Sparkles, TrendingUp, ChevronRight } from 'lucide-react';
import { apiService } from '../../services/api';

interface LevelProgressCardProps {
  onNavigate?: (tab: string) => void;
}

export const LevelProgressCard: React.FC<LevelProgressCardProps> = ({ onNavigate }) => {
  const [levelData, setLevelData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchProgress = async () => {
    setLoading(true);
    try {
      const data = await apiService.getUserProgress();
      if (data) {
        setLevelData(data);
      }
    } catch (err) {
      console.warn('Could not fetch user progress:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, []);

  const currentLevel = levelData?.level || 1;
  const levelTitle = levelData?.title || 'Eye Care Beginner';
  const currentXP = levelData?.currentXP || 0;
  const nextLevelXP = levelData?.nextLevelXP || 100;
  const xpNeeded = levelData?.xpNeeded || (nextLevelXP - currentXP);
  const progressPercent = levelData?.progressPercent || 0;

  return (
    <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 shadow-xl space-y-3.5 relative overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Star className="w-5 h-5 fill-amber-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-extrabold text-amber-400 uppercase tracking-wider">
                LEVEL {currentLevel}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 font-bold border border-amber-500/20">
                Level Progression
              </span>
            </div>
            <h3 className="text-base font-extrabold text-white tracking-tight">{levelTitle}</h3>
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs font-extrabold text-amber-300">
            {currentXP.toLocaleString()} / {nextLevelXP.toLocaleString()} XP
          </span>
          <span className="block text-[10px] text-slate-400 font-semibold pt-0.5">
            {currentLevel >= 10 ? 'Max Level Champion' : `${xpNeeded.toLocaleString()} XP needed for Level ${currentLevel + 1}`}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden border border-slate-800 p-0.5">
          <div
            className="bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-400 h-full rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold px-0.5">
          <span>Level {currentLevel}</span>
          <span>{progressPercent}% Completed</span>
          <span>Level {Math.min(10, currentLevel + 1)}</span>
        </div>
      </div>
    </div>
  );
};
