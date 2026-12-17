import React, { useState, useEffect } from 'react';

interface AnimatedEyeGuardLogoProps {
  className?: string;
  showStatusIndicator?: boolean;
  isMonitoringActive?: boolean;
}

export const AnimatedEyeGuardLogo: React.FC<AnimatedEyeGuardLogoProps> = ({
  className = '',
  showStatusIndicator = true,
  isMonitoringActive = false,
}) => {
  const [isBlinking, setIsBlinking] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Check Accessibility Reduced Motion preference
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Natural Randomized Human Blink Loop (3s - 6s interval, ~320ms blink)
  useEffect(() => {
    if (prefersReducedMotion) return;

    let timeoutId: NodeJS.Timeout;

    const scheduleNextBlink = () => {
      const randomDelay = 3000 + Math.random() * 3000; // 3s to 6s random interval
      timeoutId = setTimeout(() => {
        setIsBlinking(true);

        setTimeout(() => {
          setIsBlinking(false);
          scheduleNextBlink();
        }, 320);
      }, randomDelay);
    };

    scheduleNextBlink();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [prefersReducedMotion]);

  return (
    <div className={`flex flex-col items-center justify-center space-y-4 select-none ${className}`}>
      {/* High-Tech Glowing Shield & Eye Container */}
      <div className="relative group flex items-center justify-center p-4">
        {/* Soft Ambient Teal Glow Ring */}
        <div className={`absolute inset-0 rounded-full bg-gradient-to-tr from-emerald-500/25 via-teal-400/15 to-cyan-500/25 blur-2xl transition-opacity duration-300 ${isBlinking ? 'opacity-85 scale-102' : 'opacity-60'}`} />

        {/* Vector SVG Shield & Anatomical Eye */}
        <svg
          viewBox="0 0 240 240"
          className="w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72 drop-shadow-[0_10px_25px_rgba(16,185,129,0.25)] relative z-10 transition-transform duration-300 group-hover:scale-102"
        >
          <defs>
            {/* Metallic Shield Gradients */}
            <linearGradient id="shieldBorder" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="50%" stopColor="#0d9488" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>

            <linearGradient id="shieldBg" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0b1329" />
              <stop offset="100%" stopColor="#040914" />
            </linearGradient>

            <linearGradient id="irisGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="60%" stopColor="#0d9488" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>

            <linearGradient id="leafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>

            {/* Circular Clip for Eyelid Motion */}
            <clipPath id="eyeSocketClip">
              <path d="M 40 120 C 70 80, 170 80, 200 120 C 170 160, 70 160, 40 120 Z" />
            </clipPath>
          </defs>

          {/* Pulse ECG Audio Wave Background */}
          <path
            d="M 10 120 L 35 120 L 42 105 L 50 135 L 58 115 L 65 120 L 175 120 L 182 105 L 190 135 L 198 115 L 205 120 L 230 120"
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeOpacity="0.75"
            strokeLinecap="round"
          />

          {/* Outer Shield Frame */}
          <path
            d="M 120 15 L 205 45 C 205 140, 160 200, 120 225 C 80 200, 35 140, 35 45 Z"
            fill="url(#shieldBg)"
            stroke="url(#shieldBorder)"
            strokeWidth="5.5"
            strokeLinejoin="round"
          />

          {/* Inner Circuit Tech Lines inside Shield */}
          <path
            d="M 55 60 C 90 75, 150 75, 185 60 M 185 180 C 150 170, 90 170, 55 180 M 50 100 L 38 100 M 190 100 L 202 100"
            fill="none"
            stroke="#14b8a6"
            strokeWidth="1.5"
            strokeOpacity="0.4"
            strokeDasharray="4 3"
          />

          {/* Eye Sclera */}
          <path
            d="M 40 120 C 70 80, 170 80, 200 120 C 170 160, 70 160, 40 120 Z"
            fill="#f8fafc"
            opacity="0.95"
          />

          {/* Iris & Pupil */}
          <g clipPath="url(#eyeSocketClip)">
            <circle cx="120" cy="120" r="32" fill="url(#irisGrad)" />
            <circle cx="120" cy="120" r="24" fill="none" stroke="#67e8f9" strokeWidth="1" strokeDasharray="3 2" opacity="0.6" />
            <circle cx="120" cy="120" r="14" fill="#090d16" />
            <circle cx="112" cy="112" r="4.5" fill="#ffffff" opacity="0.9" />
            <circle cx="128" cy="126" r="2" fill="#ffffff" opacity="0.6" />

            {/* Animated Eyelids */}
            <path
              d="M 35 120 Q 120 70 205 120 Q 120 120 35 120 Z"
              fill="#0b1329"
              className="transition-transform duration-300 ease-in-out origin-top"
              style={{
                transform: isBlinking ? 'translateY(36px) scaleY(1.4)' : 'translateY(0px) scaleY(1)',
              }}
            />

            <path
              d="M 35 120 Q 120 170 205 120 Q 120 120 35 120 Z"
              fill="#0b1329"
              className="transition-transform duration-300 ease-in-out origin-bottom"
              style={{
                transform: isBlinking ? 'translateY(-36px) scaleY(1.4)' : 'translateY(0px) scaleY(1)',
              }}
            />
          </g>

          {/* Eye Socket Outline */}
          <path
            d="M 40 120 C 70 80, 170 80, 200 120 C 170 160, 70 160, 40 120 Z"
            fill="none"
            stroke="#0d9488"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Bottom-Right Leaf Accent */}
          <path
            d="M 160 165 C 190 145, 210 175, 185 205 C 155 210, 145 180, 160 165 Z"
            fill="url(#leafGrad)"
            stroke="#22c55e"
            strokeWidth="2"
          />
          <path
            d="M 165 170 Q 178 185 182 200"
            fill="none"
            stroke="#bbf7d0"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Brand Typography Header */}
      <div className="text-center space-y-1 z-10">
        <h3 className="font-brand text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          EyeGuard <span className="text-emerald-400">AI</span>
        </h3>
        <p className="text-xs font-semibold text-slate-400">
          Smart Eyes. Healthy Habits. Better You.
        </p>
      </div>

      {/* Status Badge */}
      {showStatusIndicator && (
        <div className="z-10 pt-1">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 backdrop-blur-md shadow-lg">
            <span className={`w-2 h-2 rounded-full ${isMonitoringActive ? 'bg-emerald-400 animate-pulse' : 'bg-teal-400'}`} />
            <span className="text-[11px] font-bold text-slate-300">
              {isMonitoringActive ? '● AI Monitoring Active' : 'AI Monitoring Ready'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
