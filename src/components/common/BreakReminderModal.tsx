import React, { useState, useEffect } from 'react';
import { Coffee, CheckCircle2, X, Sparkles, Eye, Play, Volume2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundService } from '../../services/sound';

interface BreakReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleteBreak: () => void;
  breakDurationSecs?: number;
}

export const BreakReminderModal: React.FC<BreakReminderModalProps> = ({
  isOpen,
  onClose,
  onCompleteBreak,
  breakDurationSecs = 20,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(breakDurationSecs);
  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setSecondsLeft(breakDurationSecs);
      setIsBreakActive(false);
      soundService.playBreakStart();
    }
  }, [isOpen, breakDurationSecs]);

  // Break Countdown Timer
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isOpen && isBreakActive) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            handleComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOpen, isBreakActive]);

  // Guided breathing animation cycle
  useEffect(() => {
    if (!isOpen || !isBreakActive) return;
    const breathInterval = setInterval(() => {
      setBreathPhase((prev) => {
        if (prev === 'Inhale') return 'Hold';
        if (prev === 'Hold') return 'Exhale';
        return 'Inhale';
      });
    }, 4000);
    return () => clearInterval(breathInterval);
  }, [isOpen, isBreakActive]);

  const handleStartBreak = () => {
    setIsBreakActive(true);
    setSecondsLeft(breakDurationSecs);
  };

  const handleComplete = () => {
    soundService.playBreakComplete();
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    onCompleteBreak();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 text-center">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Header Badge */}
        <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          <Coffee className="w-4 h-4 text-amber-400" />
          <span>20-20-20 Eye Care Break Due!</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-extrabold text-white">
            20 Minutes Completed!
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
            Relax your ciliary eye muscles by looking at an object approximately <strong className="text-teal-300">20 feet (6 meters) away for 20 seconds</strong>.
          </p>
        </div>

        {/* Breathing Orb & Countdown Display */}
        <div className="flex flex-col items-center justify-center py-2">
          <div className="relative flex items-center justify-center w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-teal-500/10 border-2 border-teal-400/40 shadow-inner">
            <div
              className={`w-32 h-32 rounded-full bg-gradient-to-tr from-teal-500/30 to-emerald-400/30 blur-sm transition-transform duration-1000 ${
                isBreakActive
                  ? breathPhase === 'Inhale'
                    ? 'scale-125'
                    : breathPhase === 'Hold'
                    ? 'scale-110'
                    : 'scale-90'
                  : 'scale-100'
              }`}
            />
            <div className="absolute text-center space-y-1">
              <div className="font-mono text-4xl sm:text-5xl font-extrabold text-white tracking-wider">
                {secondsLeft}s
              </div>
              <div className="text-xs font-semibold text-teal-300 uppercase tracking-widest">
                {isBreakActive ? breathPhase : 'Ready to Rest'}
              </div>
              <div className="text-[10px] text-slate-400 max-w-[130px] mx-auto">
                {isBreakActive ? 'Gaze into distant space' : 'Click start to begin 20s rest'}
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {!isBreakActive ? (
            <button
              onClick={handleStartBreak}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold text-xs sm:text-sm hover:brightness-110 shadow-lg shadow-emerald-500/25 transition flex items-center justify-center space-x-2"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Start 20s Break</span>
            </button>
          ) : (
            <button
              onClick={handleComplete}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-emerald-500 text-slate-950 font-extrabold text-xs sm:text-sm hover:brightness-110 shadow-lg transition flex items-center justify-center space-x-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Complete Break (+10 Coins 🪙)</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 transition"
          >
            Skip / Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
