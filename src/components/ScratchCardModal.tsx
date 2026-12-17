import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Coins, X, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundService } from '../services/sound';

import { ScratchCard } from '../types';

interface ScratchCardModalProps {
  isOpen?: boolean;
  card?: ScratchCard | null;
  coinsWon?: number;
  cardId?: number;
  onClose: () => void;
  onClaim: (cardId: number) => Promise<void>;
}

export const ScratchCardModal: React.FC<ScratchCardModalProps> = ({
  isOpen,
  card,
  coinsWon,
  cardId,
  onClose,
  onClaim,
}) => {
  const effectiveIsOpen = isOpen ?? !!card;
  const effectiveCoinsWon = coinsWon ?? card?.coins_won ?? 50;
  const effectiveCardId = cardId ?? card?.id ?? 0;

  const [isRevealed, setIsRevealed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (effectiveIsOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [effectiveIsOpen, onClose]);

  useEffect(() => {
    if (!effectiveIsOpen) {
      setIsRevealed(false);
      setClaiming(false);
      setErrorMsg(null);
      return;
    }

    // Initialize metallic foil canvas overlay
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#1e293b'; // Slate-800 metallic foil
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Texture / instructions on foil
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✨ SCRATCH HERE ✨', canvas.width / 2, canvas.height / 2 + 6);
      }
    }
  }, [effectiveIsOpen]);

  if (!effectiveIsOpen) return null;

  const handleReveal = async () => {
    if (isRevealed || claiming) return;
    setClaiming(true);
    setErrorMsg(null);

    try {
      // Confirm claim on backend FIRST before revealing reward
      await onClaim(effectiveCardId);
      setIsRevealed(true);
      soundService.playBreakComplete();
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.5 },
      });
    } catch (err: any) {
      console.warn('Scratch card claim error:', err);
      setErrorMsg(err.message || 'Card has already been claimed or is invalid');
    } finally {
      setClaiming(false);
    }
  };

  const handleScratch = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || isRevealed || claiming) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = ('touches' in e ? e.touches[0].clientY : e.clientY) - rect.top;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    // Check scratched percentage
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    let cleared = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] === 0) cleared++;
    }
    if (cleared / (pixels.length / 4) > 0.35) {
      handleReveal();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm rounded-3xl bg-slate-900 border border-amber-500/40 p-6 sm:p-8 text-center space-y-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mb-1">
            <Coins className="w-8 h-8 animate-bounce" />
          </div>
          <h2 className="text-xl font-extrabold text-white">Daily Reward Scratch Card</h2>
          <p className="text-xs text-slate-400">Scratch the silver metallic foil to claim your bonus Eye Coins!</p>
        </div>

        {errorMsg ? (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs space-y-2">
            <AlertTriangle className="w-5 h-5 text-rose-400 mx-auto" />
            <p className="font-semibold">{errorMsg}</p>
          </div>
        ) : (
          /* Scratch Canvas Card Box */
          <div className="relative w-full h-44 rounded-2xl bg-gradient-to-tr from-amber-500/20 via-teal-500/20 to-emerald-500/20 border-2 border-amber-400/60 overflow-hidden flex flex-col items-center justify-center shadow-inner">
            {/* Revealed Prize Content */}
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300">You Won!</span>
              <div className="text-4xl font-extrabold text-white tracking-tight flex items-center justify-center space-x-1.5">
                <span>+{effectiveCoinsWon}</span>
                <span className="text-amber-400 text-2xl">🪙</span>
              </div>
              <span className="text-[11px] text-emerald-300 font-semibold block">Eye Coins Added to Balance!</span>
            </div>

            {/* Canvas Overlay Foil */}
            {!isRevealed && (
              <canvas
                ref={canvasRef}
                width={300}
                height={180}
                onMouseMove={handleScratch}
                onTouchMove={handleScratch}
                onClick={handleReveal}
                className="absolute inset-0 w-full h-full cursor-pointer touch-none"
              />
            )}
          </div>
        )}

        {!isRevealed ? (
          <button
            onClick={handleReveal}
            disabled={claiming}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/25 transition flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            {claiming ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Claiming from Server...</span>
              </>
            ) : (
              <span>Instant Reveal 🎉</span>
            )}
          </button>
        ) : (
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 transition flex items-center justify-center space-x-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Collect Rewards</span>
          </button>
        )}
      </div>
    </div>
  );
};
