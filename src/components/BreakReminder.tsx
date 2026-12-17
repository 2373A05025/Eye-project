import React, { useState, useEffect } from 'react';
import {
  Coffee,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Eye,
  Sliders,
  Award,
  Info
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundService } from '../services/sound';
import { screenTimeService } from '../services/screenTimeService';
import { UserSettings } from '../types';

interface BreakReminderProps {
  settings: UserSettings;
  breaksTakenToday: number;
  onTakeBreak: () => void;
  onUpdateSettings: (settings: Partial<UserSettings>) => void;
}

export const BreakReminder: React.FC<BreakReminderProps> = ({
  settings,
  breaksTakenToday,
  onTakeBreak,
  onUpdateSettings,
}) => {
  const [workIntervalMins, setWorkIntervalMins] = useState(settings.breakIntervalMinutes || 20);
  const [breakDurationSecs, setBreakDurationSecs] = useState(settings.breakDurationSeconds || 20);

  // Timer states: 'working' | 'resting' | 'paused'
  const [timerState, setTimerState] = useState<'working' | 'resting' | 'paused'>('working');
  const [secondsLeft, setSecondsLeft] = useState(workIntervalMins * 60);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');

  // Work timer / Break timer countdown
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (timerState === 'working') {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            // Transition to Rest / 20-20-20 Break!
            soundService.playBreakStart();
            setTimerState('resting');
            return breakDurationSecs;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerState === 'resting') {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            // Break completed!
            soundService.playBreakComplete();
            confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
            onTakeBreak();
            setTimerState('working');
            return workIntervalMins * 60;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerState, workIntervalMins, breakDurationSecs, onTakeBreak]);

  // Guided breathing animation cycle during rest
  useEffect(() => {
    if (timerState !== 'resting') return;
    const breathInterval = setInterval(() => {
      setBreathPhase((prev) => {
        if (prev === 'Inhale') return 'Hold';
        if (prev === 'Hold') return 'Exhale';
        return 'Inhale';
      });
    }, 4000);
    return () => clearInterval(breathInterval);
  }, [timerState]);

  const handleStartNow = () => {
    soundService.playBreakStart();
    setTimerState('resting');
    setSecondsLeft(breakDurationSecs);
  };

  const handleTogglePause = () => {
    if (timerState === 'paused') {
      setTimerState('working');
    } else {
      setTimerState('paused');
    }
  };

  const handleReset = () => {
    setTimerState('working');
    setSecondsLeft(workIntervalMins * 60);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const totalTime = timerState === 'resting' ? breakDurationSecs : workIntervalMins * 60;
  const progressPct = Math.round(((totalTime - secondsLeft) / totalTime) * 100);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
            <Coffee className="w-6 h-6 text-amber-400" />
            <span>20-20-20 Digital Break Assistant</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Every 20 minutes, shift focus to an object 20 feet (6 meters) away for at least 20 seconds to relax ciliary muscles.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleStartNow}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:brightness-110 shadow-lg shadow-amber-500/20 transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>Take Break Now</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Timer View */}
      <div
        className={`relative overflow-hidden rounded-2xl transition-all duration-500 ${
          timerState === 'resting'
            ? 'bg-gradient-to-b from-teal-950 via-slate-900 to-slate-950 border border-teal-500/40 shadow-2xl p-8 sm:p-12 text-center'
            : 'bg-slate-900/90 border border-slate-800 p-8 shadow-xl text-center'
        }`}
      >
        {/* Subtle decorative glow */}
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl pointer-events-none transition-all duration-700 ${
            timerState === 'resting' ? 'bg-teal-500/20' : 'bg-amber-500/10'
          }`}
        />

        <div className="relative z-10 max-w-lg mx-auto space-y-6">
          {/* Status Badge */}
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-slate-800/80 border border-slate-700 text-slate-200">
            {timerState === 'resting' ? (
              <>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-500"></span>
                </span>
                <span className="text-teal-300">Relaxing Eyes: Look 20 Feet Away</span>
              </>
            ) : timerState === 'paused' ? (
              <span className="text-amber-400">Timer Paused</span>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                <span className="text-amber-300">Continuous Screen Focus Phase</span>
              </>
            )}
          </div>

          {/* Big Circular / Digital Display */}
          <div className="flex flex-col items-center justify-center my-4">
            {timerState === 'resting' ? (
              /* Guided Breathing Relaxation Circle */
              <div className="relative flex items-center justify-center w-56 h-56 sm:w-64 sm:h-64 rounded-full bg-teal-500/10 border-2 border-teal-400/40 shadow-inner">
                {/* Pulsing breathing orb */}
                <div
                  className={`w-40 h-40 rounded-full bg-gradient-to-tr from-teal-500/30 to-emerald-400/30 blur-sm transition-transform duration-1000 ${
                    breathPhase === 'Inhale'
                      ? 'scale-125'
                      : breathPhase === 'Hold'
                      ? 'scale-110'
                      : 'scale-90'
                  }`}
                />
                <div className="absolute text-center">
                  <div className="font-mono text-4xl sm:text-5xl font-extrabold text-white tracking-wider">
                    {secondsLeft}s
                  </div>
                  <div className="text-xs font-semibold text-teal-300 uppercase tracking-widest mt-1">
                    {breathPhase}...
                  </div>
                  <div className="text-[11px] text-slate-300 mt-2 max-w-[140px] mx-auto">
                    Gaze 20 feet away into the distance
                  </div>
                </div>
              </div>
            ) : (
              /* Standard Work Timer Countdown */
              <div className="relative flex items-center justify-center w-52 h-52 sm:w-60 sm:h-60 rounded-full bg-slate-950/80 border-4 border-slate-800 shadow-2xl">
                <div className="text-center">
                  <div className="font-mono text-4xl sm:text-5xl font-extrabold text-white tracking-widest">
                    {formatTimer(secondsLeft)}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-medium">Until next 20-sec break</p>
                  <div className="text-[10px] text-emerald-400 font-semibold mt-2">
                    {breaksTakenToday} breaks logged today
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-center space-x-3">
            <button
              onClick={handleTogglePause}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-semibold transition"
            >
              {timerState === 'paused' ? (
                <>
                  <Play className="w-4 h-4 fill-slate-200" />
                  <span>Resume Timer</span>
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause Timer</span>
                </>
              )}
            </button>

            <button
              onClick={handleReset}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              title="Reset timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Configuration & Scientific Evidence Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Timer Configuration */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <span>Customize Active Work Intervals</span>
          </h2>

          <div className="space-y-4 pt-1">
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                <span>Screen Work Interval</span>
                <span className="font-bold text-amber-400">{workIntervalMins < 1 ? `${Math.round(workIntervalMins * 60)}s (Dev Test Mode)` : `${workIntervalMins} minutes`}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[0.33, 1, 15, 20].map((mins) => (
                  <button
                    key={mins}
                    onClick={() => {
                      setWorkIntervalMins(mins);
                      const targetSecs = Math.round(mins * 60);
                      setSecondsLeft(targetSecs);
                      screenTimeService.setReminderIntervalSeconds(targetSecs);
                      onUpdateSettings({ breakIntervalMinutes: Math.max(1, Math.round(mins)) });
                    }}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                      workIntervalMins === mins
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {mins === 0.33 ? '20s (Dev Test)' : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                <span>Break Gaze Duration</span>
                <span className="font-bold text-teal-400">{breakDurationSecs} seconds</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[15, 20, 30].map((secs) => (
                  <button
                    key={secs}
                    onClick={() => {
                      setBreakDurationSecs(secs);
                      onUpdateSettings({ breakDurationSeconds: secs });
                    }}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                      breakDurationSecs === secs
                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {secs}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* The Ergonomic Science Behind 20-20-20 */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 shadow-xl space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Eye className="w-4 h-4 text-teal-400" />
              <span>The Science Behind the 20-20-20 Rule</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              When focusing on a nearby monitor screen, the intraocular ciliary muscles contract continuously to curve the crystalline lens (near-point accommodation).
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Gazing at an optical infinity distance (20+ feet) allows the ciliary ring to fully relax, equalizing intraocular muscle fatigue and drastically reducing asthenopia and tension headaches.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Reference: American Academy of Ophthalmology</span>
            <span className="text-emerald-400 font-semibold">Evidence-Based</span>
          </div>
        </div>
      </div>
    </div>
  );
};
