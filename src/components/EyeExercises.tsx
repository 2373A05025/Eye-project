import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Clock,
  Award,
  ChevronRight,
  Eye,
  Activity,
  Flame,
  X,
  Volume2,
  VolumeX,
  Target,
  Orbit,
  Infinity as InfinityIcon,
  Rocket,
  Droplets,
  Sun,
  ShieldCheck,
  Trophy,
  Bot,
  Zap,
  TrendingUp,
  BarChart3,
  Calendar,
  Star,
  CheckSquare
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ExerciseLog } from '../types';
import { apiService } from '../services/api';
import { soundService } from '../services/sound';

interface EyeExercisesProps {
  exerciseLogs: ExerciseLog[];
  onCompleteExercise: (exerciseId: string, exerciseName: string, durationSeconds: number) => void;
  currentStreak: number;
}

export interface EyeFitMission {
  id: string;
  name: string;
  subtitle: string;
  category: 'tracking' | 'focus' | 'blink' | 'calm';
  durationSeconds: number;
  difficulty: 'Easy' | 'Medium' | 'Advanced';
  xpReward: number;
  icon: any;
  gradient: string;
  description: string;
  instructions: string[];
}

const ARENA_MISSIONS: EyeFitMission[] = [
  {
    id: 'follow-orb',
    name: 'Follow the Orb',
    subtitle: 'Smooth Pursuit Tracking',
    category: 'tracking',
    durationSeconds: 40,
    difficulty: 'Easy',
    xpReward: 50,
    icon: Target,
    gradient: 'from-emerald-500 to-teal-400',
    description: 'Follow the smooth glowing orb as it glides gently across the canvas.',
    instructions: [
      'Keep your head still and relaxed.',
      'Smoothly track the glowing orb with your eyes.',
      'Breathe naturally and maintain a comfortable posture.'
    ]
  },
  {
    id: 'orbit-eyes',
    name: 'Orbit Eyes',
    subtitle: 'Circular Orbital Stretch',
    category: 'tracking',
    durationSeconds: 45,
    difficulty: 'Medium',
    xpReward: 60,
    icon: Orbit,
    gradient: 'from-cyan-500 to-blue-500',
    description: 'Track the target moving in a continuous circular orbital trajectory.',
    instructions: [
      'Focus gently on the orbiting cyan star.',
      'Follow the full 360° circular motion smoothly.',
      'Avoid jerking movements — keep tracking fluid.'
    ]
  },
  {
    id: 'infinity-flow',
    name: 'Infinity Flow',
    subtitle: 'Figure-8 Ocular Balance',
    category: 'tracking',
    durationSeconds: 45,
    difficulty: 'Medium',
    xpReward: 65,
    icon: InfinityIcon,
    gradient: 'from-indigo-500 to-purple-500',
    description: 'Trace a smooth figure-8 infinity curve to balance extraocular muscle tone.',
    instructions: [
      'Follow the glowing infinity node continuously.',
      'Keep your facial muscles and jaw relaxed.',
      'Maintain smooth, even tracking across the center intersection.'
    ]
  },
  {
    id: 'focus-rocket',
    name: 'Focus Rocket',
    subtitle: 'Near / Far Focal Transitions',
    category: 'focus',
    durationSeconds: 40,
    difficulty: 'Advanced',
    xpReward: 70,
    icon: Rocket,
    gradient: 'from-purple-500 to-pink-500',
    description: 'Alternate focus between expanding near targets and shrinking distant points.',
    instructions: [
      'Focus on the central target as it expands (Near Focus).',
      'Shift focus when the target contracts (Far Focus).',
      'Exercise ciliary muscles with deliberate focal shifts.'
    ]
  },
  {
    id: 'blink-burst',
    name: 'Blink Burst',
    subtitle: 'Tear Film Refresh Cadence',
    category: 'blink',
    durationSeconds: 30,
    difficulty: 'Easy',
    xpReward: 50,
    icon: Droplets,
    gradient: 'from-amber-500 to-orange-500',
    description: 'A gentle rhythmic prompt encouraging natural, complete blinks to restore lipid layer.',
    instructions: [
      'Close eyes gently when the pulse compresses.',
      'Pause briefly for 1 second with soft lid contact.',
      'Open eyes smoothly as the pulse expands.'
    ]
  },
  {
    id: 'focus-hunter',
    name: 'Focus Hunter',
    subtitle: 'Saccadic Grid Shifts',
    category: 'focus',
    durationSeconds: 45,
    difficulty: 'Advanced',
    xpReward: 75,
    icon: Target,
    gradient: 'from-rose-500 to-red-500',
    description: 'Shift focus smoothly between slow-appearing grid targets.',
    instructions: [
      'Locate the newly highlighted target cell.',
      'Shift your gaze directly to the target center.',
      'Hold focus until the target shifts to the next grid position.'
    ]
  },
  {
    id: 'calm-break',
    name: 'Calm Break',
    subtitle: '20-20-20 Optical Infinity Rest',
    category: 'calm',
    durationSeconds: 20,
    difficulty: 'Easy',
    xpReward: 50,
    icon: Sun,
    gradient: 'from-emerald-400 to-cyan-500',
    description: 'Low-brightness visual rest screen encouraging you to look 20 feet away.',
    instructions: [
      'Look away from your computer screen now.',
      'Find an object at least 20 feet (6 meters) away.',
      'Rest your vision until the 20-second chime sounds.'
    ]
  }
];

export const EyeExercises: React.FC<EyeExercisesProps> = ({
  exerciseLogs,
  onCompleteExercise,
  currentStreak: propStreak,
}) => {
  const [eyefitData, setEyefitData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeMission, setActiveMission] = useState<EyeFitMission | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Completion modal state
  const [completionResult, setCompletionResult] = useState<any>(null);
  const [showCompletionModal, setShowCompletionModal] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load summary data from API
  const loadEyeFitSummary = async () => {
    setIsLoading(true);
    const data = await apiService.getEyeFitSummary();
    if (data) {
      setEyefitData(data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadEyeFitSummary();
  }, []);

  // Launch mission with 3... 2... 1... countdown
  const startMission = (mission: EyeFitMission) => {
    setActiveMission(mission);
    setSecondsRemaining(mission.durationSeconds);
    setCurrentStepIndex(0);
    setCountdown(3);

    if (!isMuted) soundService.playBreakStart();
  };

  // 3-2-1 Countdown Timer
  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    } else {
      setCountdown(null);
      setIsPlaying(true);
    }
  }, [countdown]);

  // Main Exercise Countdown Loop
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying && activeMission) {
      interval = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            // Mission Completed!
            handleMissionFinish();
            return 0;
          }
          const total = activeMission.durationSeconds;
          const steps = activeMission.instructions.length;
          const timePerStep = total / steps;
          const elapsed = total - prev + 1;
          setCurrentStepIndex(Math.min(steps - 1, Math.floor(elapsed / timePerStep)));
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, activeMission]);

  // Canvas Animation Render Loop
  useEffect(() => {
    if (!isPlaying || !activeMission || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let startTime = performance.now();

    const render = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;

      ctx.clearRect(0, 0, width, height);

      // Render dark grid background
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      if (activeMission.id === 'follow-orb') {
        // Sine wave path
        const speed = 1.2;
        const x = ((elapsedSec * speed * 120) % (width - 80)) + 40;
        const y = centerY + Math.sin(elapsedSec * 2.5) * 70;

        // Glow trail
        ctx.shadowBlur = 25;
        ctx.shadowColor = '#10b981';
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeMission.id === 'orbit-eyes') {
        // Circular orbit
        const radius = Math.min(centerX, centerY) - 50;
        const angle = elapsedSec * 1.5;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;

        // Orbit ring line
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Orbiting star
        ctx.shadowBlur = 25;
        ctx.shadowColor = '#38bdf8';
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeMission.id === 'infinity-flow') {
        // Figure-8 infinity curve
        const scaleX = centerX - 60;
        const scaleY = centerY - 50;
        const t = elapsedSec * 1.4;
        const x = centerX + scaleX * Math.sin(t);
        const y = centerY + scaleY * Math.sin(t) * Math.cos(t);

        // Target orb
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#818cf8';
        ctx.fillStyle = '#818cf8';
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeMission.id === 'focus-rocket') {
        // Near/far focal pulse
        const pulse = (Math.sin(elapsedSec * 2) + 1) / 2; // 0 to 1
        const orbRadius = 15 + pulse * 45; // 15px to 60px

        ctx.shadowBlur = 35;
        ctx.shadowColor = '#c084fc';
        ctx.fillStyle = pulse > 0.5 ? '#a855f7' : '#e879f9';
        ctx.beginPath();
        ctx.arc(centerX, centerY, orbRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pulse > 0.5 ? 'NEAR FOCUS' : 'FAR FOCUS', centerX, centerY + 4);
      } else if (activeMission.id === 'blink-burst') {
        // Rhythmic blink expansion
        const blinkCycle = Math.sin(elapsedSec * 2.2);
        const r = 25 + Math.abs(blinkCycle) * 35;

        ctx.shadowBlur = 30;
        ctx.shadowColor = '#f59e0b';
        ctx.fillStyle = blinkCycle > 0 ? '#fbbf24' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'extrabold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(blinkCycle < -0.3 ? 'SOFT BLINK' : 'OPEN EYES', centerX, centerY + 4);
      } else if (activeMission.id === 'focus-hunter') {
        // 9-Grid position shift
        const gridPos = Math.floor(elapsedSec / 1.8) % 9;
        const col = gridPos % 3;
        const row = Math.floor(gridPos / 3);
        const gx = (centerX - 100) + col * 100;
        const gy = (centerY - 80) + row * 80;

        ctx.shadowBlur = 25;
        ctx.shadowColor = '#f43f5e';
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(gx, gy, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx, gy, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeMission.id === 'calm-break') {
        // Minimalist optical infinity rest screen
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, width, height);

        const pulse = (Math.sin(elapsedSec * 1.5) + 1) / 2;
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#059669';
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(centerX, centerY, 30 + pulse * 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LOOK AWAY FROM THE SCREEN (20 FEET DISTANT)', centerX, centerY + 70);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
    };
  }, [isPlaying, activeMission]);

  // Handle Finish Mission
  const handleMissionFinish = async () => {
    setIsPlaying(false);
    if (!isMuted) soundService.playBreakComplete();

    confetti({
      particleCount: 90,
      spread: 90,
      origin: { y: 0.6 },
    });

    if (activeMission) {
      onCompleteExercise(activeMission.id, activeMission.name, activeMission.durationSeconds);
      const res = await apiService.completeEyeFitMission(
        activeMission.id,
        activeMission.name,
        activeMission.durationSeconds,
        95
      );
      if (res) {
        setCompletionResult(res);
        setShowCompletionModal(true);
      }
    }
    loadEyeFitSummary();
  };

  const currentLevel = eyefitData?.levelInfo?.level || 1;
  const levelTitle = eyefitData?.levelInfo?.title || 'Eye Explorer';
  const currentXP = eyefitData?.levelInfo?.currentXP || 0;
  const nextXP = eyefitData?.levelInfo?.nextLevelXP || 300;
  const progressPercent = eyefitData?.levelInfo?.progressPercent || 0;
  const streakDays = eyefitData?.currentStreak || propStreak || 0;
  const adaptiveCoach = eyefitData?.adaptiveCoach || null;
  const dailyQuests = eyefitData?.dailyQuests || [];
  const weeklyActivity = eyefitData?.weeklyActivity || [];
  const badges = eyefitData?.badges || [];

  // Recommended mission object
  const recommendedMission = ARENA_MISSIONS.find(
    (m) => m.id === (adaptiveCoach?.recommendedExerciseId || 'follow-orb')
  ) || ARENA_MISSIONS[0];

  return (
    <div className="space-y-6">
      {/* ARENA HERO HEADER */}
      <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>EYEFiT ARENA</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Turn healthy eye breaks into a habit.
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
                Interactive mini-missions designed to stretch extraocular muscles, restore tear film, and prevent digital eye strain.
              </p>
            </div>

            {/* Streak & Level Pits */}
            <div className="flex items-center space-x-3">
              <div className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center space-x-2 shadow-inner">
                <Flame className="w-4 h-4 text-amber-400 fill-amber-400" />
                <div>
                  <span className="block text-[10px] text-slate-400 uppercase font-semibold">Active Streak</span>
                  <span className="text-sm font-extrabold text-amber-300">{streakDays} Days</span>
                </div>
              </div>

              <div className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center space-x-2 shadow-inner">
                <Trophy className="w-4 h-4 text-emerald-400" />
                <div>
                  <span className="block text-[10px] text-slate-400 uppercase font-semibold">Level {currentLevel}</span>
                  <span className="text-sm font-extrabold text-white">{levelTitle}</span>
                </div>
              </div>
            </div>
          </div>

          {/* XP Progress Bar */}
          <div className="space-y-1.5 pt-2">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-300">Level {currentLevel} Progress</span>
              <span className="text-emerald-400">{currentXP.toLocaleString()} / {nextXP.toLocaleString()} XP</span>
            </div>
            <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* AI ADAPTIVE COACH CARD */}
      {adaptiveCoach && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-500/30 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center flex-shrink-0">
              <Bot className="w-6 h-6 text-indigo-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-extrabold text-indigo-300 uppercase tracking-wider">AI Adaptive Coach</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">Live Analysis</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed font-medium">
                "{adaptiveCoach.message}"
              </p>
            </div>
          </div>

          <button
            onClick={() => startMission(recommendedMission)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 hover:brightness-110 text-white font-extrabold text-xs shadow-lg shadow-indigo-500/20 transition flex items-center justify-center space-x-2 flex-shrink-0"
          >
            <span>Start Recommended ({recommendedMission.name})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TODAY'S QUESTS BANNER */}
      <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckSquare className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">Today's Eye Quests</h2>
          </div>
          <span className="text-xs text-slate-400 font-semibold">Resets Daily</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {dailyQuests.map((q: any) => (
            <div
              key={q.id}
              className={`p-3.5 rounded-xl border transition ${
                q.isCompleted ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-white truncate">{q.title}</span>
                <span className="text-[10px] font-extrabold text-emerald-400">+{q.rewardXP} XP</span>
              </div>
              <p className="text-[11px] text-slate-400 line-clamp-1 mb-2">{q.description}</p>
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                <span>Progress: {q.progress} / {q.target}</span>
                {q.isCompleted ? (
                  <span className="text-emerald-400 font-bold flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Done</span>
                  </span>
                ) : (
                  <span className="text-slate-500">In Progress</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MISSIONS CATALOG GRID */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center space-x-2">
            <Zap className="w-4 h-4 text-emerald-400" />
            <span>Interactive Mini-Missions</span>
          </h2>
          <span className="text-xs text-slate-400">{ARENA_MISSIONS.length} Routines Available</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ARENA_MISSIONS.map((mission) => {
            const IconComponent = mission.icon;
            return (
              <div
                key={mission.id}
                className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 transition-all duration-200 flex flex-col justify-between space-y-4 group shadow-lg"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${mission.gradient} p-0.5 shadow-md`}>
                      <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                        <IconComponent className="w-5 h-5 text-emerald-400" />
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-emerald-400">
                      +{mission.xpReward} XP
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-white group-hover:text-emerald-400 transition">
                      {mission.name}
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-400">{mission.subtitle}</span>
                    <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                      {mission.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs text-slate-400 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{mission.durationSeconds}s</span>
                    <span>•</span>
                    <span className="text-slate-300">{mission.difficulty}</span>
                  </div>

                  <button
                    onClick={() => startMission(mission)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-extrabold text-xs shadow-md shadow-emerald-500/10 transition flex items-center space-x-1"
                  >
                    <span>Start</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* WEEKLY ACTIVITY GRAPH & BADGES */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        {/* Weekly Activity Bar Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">Weekly Mission Activity</h3>
            </div>
            <span className="text-xs text-slate-400 font-semibold">Past 7 Days</span>
          </div>

          <div className="h-40 flex items-end justify-between gap-2 pt-4 px-2">
            {weeklyActivity.map((dayItem: any, idx: number) => {
              const maxXP = Math.max(150, ...weeklyActivity.map((d: any) => d.xp || 0));
              const heightPct = Math.max(12, intPercent((dayItem.xp || 0) / maxXP * 100));

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 group">
                  <div className="w-full bg-slate-950 rounded-xl h-28 flex items-end p-1 relative">
                    <div
                      className="w-full bg-gradient-to-t from-emerald-600 to-teal-400 rounded-lg transition-all duration-500 group-hover:brightness-125"
                      style={{ height: `${heightPct}%` }}
                    />
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-950 border border-slate-800 text-[10px] font-bold text-emerald-300 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition">
                      {dayItem.xp} XP
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400 group-hover:text-white">{dayItem.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Badges Showcase */}
        {(() => {
          const safeBadges = Array.isArray(badges) ? badges : (Array.isArray((badges as any)?.badges) ? (badges as any).badges : []);
          return (
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">Achievements</h3>
                </div>
                <span className="text-xs text-slate-400 font-semibold">
                  {safeBadges.filter((b: any) => b?.is_unlocked).length} / {safeBadges.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {safeBadges.map((b: any) => (
                  <div
                    key={b.badge_id}
                    className={`p-2.5 rounded-xl border text-center transition ${
                      b.is_unlocked
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-600 opacity-60'
                    }`}
                  >
                    <Award className={`w-5 h-5 mx-auto mb-1 ${b.is_unlocked ? 'text-amber-400' : 'text-slate-600'}`} />
                    <span className="text-[10px] font-bold block truncate">{b.badge_name}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* ACTIVE MISSION CANVAS OVERLAY MODAL */}
      {activeMission && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 relative">
            {/* Header Controls */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  Mission In Progress
                </span>
                <h2 className="text-xl font-extrabold text-white">{activeMission.name}</h2>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition"
                  title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => { setIsPlaying(false); setActiveMission(null); }}
                  className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Countdown Screen or Live Canvas */}
            {countdown !== null ? (
              <div className="h-72 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col items-center justify-center space-y-3">
                <span className="text-6xl font-extrabold text-emerald-400 animate-bounce">
                  {countdown}
                </span>
                <p className="text-xs font-bold text-slate-400 tracking-wider">PREPARE YOUR EYES...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={300}
                    className="w-full h-72 block object-contain"
                  />

                  {/* Timer & Step Badge */}
                  <div className="absolute top-3 left-3 bg-slate-950/80 border border-slate-800 px-3 py-1.5 rounded-xl text-xs font-extrabold text-emerald-400 flex items-center space-x-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{secondsRemaining}s remaining</span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 bg-slate-950/90 border border-slate-800 p-3 rounded-xl text-xs text-slate-200 text-center font-bold">
                    "{activeMission.instructions[currentStepIndex]}"
                  </div>
                </div>

                {/* Control Buttons */}
                <div className="flex items-center justify-center space-x-4">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs transition flex items-center space-x-2"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? 'Pause' : 'Resume'}</span>
                  </button>

                  <button
                    onClick={() => { setSecondsRemaining(activeMission.durationSeconds); setCurrentStepIndex(0); }}
                    className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs transition flex items-center space-x-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Restart</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* POST-MISSION CELEBRATION MODAL */}
      {showCompletionModal && completionResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-center relative animate-in fade-in zoom-in duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center">
              <Trophy className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-widest">Mission Complete</span>
              <h2 className="text-2xl font-extrabold text-white">Awesome Job! 🎉</h2>
              <p className="text-xs text-slate-400">You successfully completed your eye wellness routine.</p>
            </div>

            {/* Rewards Breakdown */}
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="text-center space-y-0.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase">XP Earned</span>
                <span className="text-lg font-extrabold text-emerald-400">+{completionResult.xpEarned} XP</span>
              </div>
              <div className="text-center space-y-0.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Active Streak</span>
                <span className="text-lg font-extrabold text-amber-400">{completionResult.currentStreak} Days</span>
              </div>
            </div>

            {/* Next Recommended Mission */}
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-left space-y-2">
              <div className="flex items-center space-x-2">
                <Bot className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-indigo-300">Next Recommended Mission</span>
              </div>
              <p className="text-xs text-slate-300">
                Ready for another quick stretch? We recommend trying <strong className="text-white">Orbit Eyes</strong> next.
              </p>
            </div>

            <button
              onClick={() => setShowCompletionModal(false)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition"
            >
              Back to EyeFit Arena
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function intPercent(val: number): number {
  if (isNaN(val)) return 0;
  return Math.min(100, Math.max(0, Math.round(val)));
}
