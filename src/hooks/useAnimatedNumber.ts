import { useState, useEffect } from 'react';

/**
 * Smoothly animates a numeric value from its previous value (or 0) to target value.
 * Uses requestAnimationFrame with ease-out cubic interpolation.
 */
export function useAnimatedNumber(targetValue: number, durationMs: number = 800): number {
  const [currentValue, setCurrentValue] = useState<number>(0);

  useEffect(() => {
    // Respect reduced motion preference
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurrentValue(targetValue);
      return;
    }

    let startTimestamp: number | null = null;
    const startValue = currentValue;
    const diff = targetValue - startValue;

    if (diff === 0) return;

    let frameId: number;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progress = Math.min(1, elapsed / durationMs);

      // Ease-out cubic: 1 - (1 - t)^3
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startValue + diff * easeOut);

      setCurrentValue(nextVal);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setCurrentValue(targetValue);
      }
    };

    frameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [targetValue, durationMs]);

  return currentValue;
}
