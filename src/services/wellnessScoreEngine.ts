/**
 * EyeGuard AI — Authoritative Eye Wellness Score Engine
 * Single Source of Truth for:
 * 1. Screen Duration Score (0 - 30 pts)
 * 2. 20-20-20 Break Adherence Score (0 - 25 pts)
 * 3. Viewing Distance Ergonomics Score (0 - 20 pts)
 * 4. Eye Exercise Routines Score (0 - 15 pts)
 * 5. Blink Frequency Telemetry Score (0 - 10 pts)
 * Total Max = 100 pts.
 */

export interface ScoreBreakdown {
  screenTimeScore: number;
  breaksScore: number;
  distanceScore: number;
  exerciseScore: number;
  blinkScore: number;
}

export interface MetricFactorAnalysis {
  key: keyof ScoreBreakdown;
  name: string;
  shortName: string;
  score: number;
  max: number;
  percentage: number;
  statusLabel: string;
  statusColor: string;
  colorClass: string;
  description: string;
}

export interface WellnessEvaluation {
  overallScore: number;
  breakdown: ScoreBreakdown;
  factors: MetricFactorAnalysis[];
  classification: {
    label: 'Excellent' | 'Good' | 'Fair' | 'Needs Attention';
    badgeClass: string;
    textClass: string;
    tagline: string;
  };
  strongestFactor: MetricFactorAnalysis;
  weakestFactor: MetricFactorAnalysis;
  personalizedNextAction: {
    focusTitle: string;
    description: string;
    actionText: string;
    targetTab: string;
  };
  positiveDrivers: string[];
  improvementAreas: string[];
}

export const SCORE_MAXIMUMS: Record<keyof ScoreBreakdown, number> = {
  screenTimeScore: 30,
  breaksScore: 25,
  distanceScore: 20,
  exerciseScore: 15,
  blinkScore: 10,
};

/**
 * Clamps numeric values to valid range and prevents NaN
 */
export function clamp(val: number | null | undefined, min: number, max: number, defaultVal: number = min): number {
  if (val === null || val === undefined || isNaN(val)) return defaultVal;
  return Math.min(max, Math.max(min, Math.round(val)));
}

/**
 * Evaluates component status label based on percentage
 */
function getFactorStatus(pct: number): { statusLabel: string; statusColor: string } {
  if (pct >= 90) return { statusLabel: 'Excellent', statusColor: 'text-emerald-400' };
  if (pct >= 75) return { statusLabel: 'Good', statusColor: 'text-teal-400' };
  if (pct >= 60) return { statusLabel: 'Fair', statusColor: 'text-amber-400' };
  return { statusLabel: 'Needs Attention', statusColor: 'text-rose-400' };
}

/**
 * Centralized Wellness Classification based on overall score (0 - 100 scale)
 * Scale:
 *   90–100: Excellent
 *   75–89:  Good
 *   60–74:  Fair
 *   0–59:   Needs Attention
 */
export function classifyOverallWellness(score: number): WellnessEvaluation['classification'] {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  if (safeScore >= 90) {
    return {
      label: 'Excellent',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      textClass: 'text-emerald-400',
      tagline: 'Your current eye-care habits and screen ergonomics are optimal.',
    };
  }
  if (safeScore >= 75) {
    return {
      label: 'Good',
      badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
      textClass: 'text-teal-400',
      tagline: 'Your current wellness score is strong, with steady digital habits.',
    };
  }
  if (safeScore >= 60) {
    return {
      label: 'Fair',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      textClass: 'text-amber-400',
      tagline: 'Moderate eye fatigue risk. Taking timely visual breaks is recommended.',
    };
  }
  return {
    label: 'Needs Attention',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    textClass: 'text-rose-400',
    tagline: 'High visual strain indicators detected. Schedule regular relaxation pauses.',
  };
}

/**
 * Evaluates the authoritative 5-metric score breakdown and composite analysis
 */
export function evaluateWellnessScore(
  rawBreakdown?: Partial<ScoreBreakdown> | null,
  overrideScore?: number | null
): WellnessEvaluation {
  // 1. Normalize and clamp each component strictly to its maximum
  const screenTimeScore = clamp(rawBreakdown?.screenTimeScore, 0, 30, 28);
  const breaksScore = clamp(rawBreakdown?.breaksScore, 0, 25, 22);
  const distanceScore = clamp(rawBreakdown?.distanceScore, 0, 20, 18);
  const exerciseScore = clamp(rawBreakdown?.exerciseScore, 0, 15, 12);
  const blinkScore = clamp(rawBreakdown?.blinkScore, 0, 10, 8);

  const breakdown: ScoreBreakdown = {
    screenTimeScore,
    breaksScore,
    distanceScore,
    exerciseScore,
    blinkScore,
  };

  // 2. Sum component scores: overallScore = 28 + 22 + 18 + 12 + 8 = 88
  const computedSum = screenTimeScore + breaksScore + distanceScore + exerciseScore + blinkScore;
  const overallScore = Math.max(0, Math.min(100, overrideScore && overrideScore > 0 && overrideScore <= 100 && !rawBreakdown ? overrideScore : computedSum));

  // 3. Build metric factor breakdown analysis with precise percentages
  const factors: MetricFactorAnalysis[] = [
    {
      key: 'screenTimeScore',
      name: 'Screen Duration Budget',
      shortName: 'Screen Time',
      score: screenTimeScore,
      max: 30,
      percentage: Math.round((screenTimeScore / 30) * 1000) / 10, // e.g. 93.3%
      ...getFactorStatus((screenTimeScore / 30) * 100),
      colorClass: 'bg-teal-400',
      description: 'Daily screen time pacing and digital overtime budget compliance.',
    },
    {
      key: 'breaksScore',
      name: '20-20-20 Break Adherence',
      shortName: 'Rest Breaks',
      score: breaksScore,
      max: 25,
      percentage: Math.round((breaksScore / 25) * 1000) / 10, // e.g. 88%
      ...getFactorStatus((breaksScore / 25) * 100),
      colorClass: 'bg-emerald-400',
      description: 'Frequency of looking 20 feet away every 20 minutes to relax ciliary muscles.',
    },
    {
      key: 'distanceScore',
      name: 'Viewing Distance Ergonomics',
      shortName: 'Distance',
      score: distanceScore,
      max: 20,
      percentage: Math.round((distanceScore / 20) * 1000) / 10, // e.g. 90%
      ...getFactorStatus((distanceScore / 20) * 100),
      colorClass: 'bg-indigo-400',
      description: 'Maintaining recommended 50–70 cm monitor separation to prevent near-point convergence stress.',
    },
    {
      key: 'exerciseScore',
      name: 'Eye Exercise Routines',
      shortName: 'Eye Exercises',
      score: exerciseScore,
      max: 15,
      percentage: Math.round((exerciseScore / 15) * 1000) / 10, // e.g. 80%
      ...getFactorStatus((exerciseScore / 15) * 100),
      colorClass: 'bg-amber-400',
      description: 'Completion of active mobility and accommodation flexibility routines.',
    },
    {
      key: 'blinkScore',
      name: 'Blink Frequency Telemetry',
      shortName: 'Blink Rate',
      score: blinkScore,
      max: 10,
      percentage: Math.round((blinkScore / 10) * 1000) / 10, // e.g. 80%
      ...getFactorStatus((blinkScore / 10) * 100),
      colorClass: 'bg-cyan-400',
      description: 'Spontaneous blink frequency supporting healthy corneal tear film hydration.',
    },
  ];

  // 4. Identify Strongest and Weakest Factors based on normalized percentage
  const sortedFactors = [...factors].sort((a, b) => b.percentage - a.percentage);
  const strongestFactor = sortedFactors[0];
  const weakestFactor = sortedFactors[sortedFactors.length - 1];

  // 5. Positive drivers & Improvement areas synthesis
  const positiveDrivers: string[] = [];
  const improvementAreas: string[] = [];

  if (breaksScore >= 20) {
    positiveDrivers.push('Consistent 20-20-20 break adherence relaxes ciliary eye muscles.');
  } else {
    improvementAreas.push('Take more 20-20-20 breaks to reduce near-point accommodation strain.');
  }

  if (distanceScore >= 16) {
    positiveDrivers.push('Maintained comfortable viewing distance (> 50 cm).');
  } else {
    improvementAreas.push('Position display further away (> 45 cm) to reduce eye convergence load.');
  }

  if (blinkScore >= 8) {
    positiveDrivers.push('Healthy blink frequency preserves corneal tear film layer.');
  } else {
    improvementAreas.push('Blink frequency is below 12 bpm; practice conscious blinking during deep focus.');
  }

  if (screenTimeScore >= 25) {
    positiveDrivers.push('Screen time is well within your recommended daily budget.');
  }

  if (exerciseScore < 10) {
    improvementAreas.push('Complete at least one 60-second guided eye exercise routine today.');
  }

  // 6. Actionable Next Action based on weakest metric
  let personalizedNextAction = {
    focusTitle: 'Maintain Healthy Screen Routine',
    description: 'Keep up your balanced routine with regular breaks and proper distance.',
    actionText: 'Take 20-20-20 Break',
    targetTab: 'break',
  };

  if (weakestFactor.key === 'distanceScore' && weakestFactor.percentage < 85) {
    personalizedNextAction = {
      focusTitle: 'Improve Viewing Distance',
      description: 'Push your display back to arm’s length (~50–70 cm) to relieve ciliary convergence stress.',
      actionText: 'Launch Live Distance HUD',
      targetTab: 'monitor',
    };
  } else if (weakestFactor.key === 'blinkScore' && weakestFactor.percentage < 85) {
    personalizedNextAction = {
      focusTitle: 'Hydrate Cornea via Conscious Blinking',
      description: 'Screen focus slows natural blinking by 50%. Practice 1-minute conscious blinking.',
      actionText: 'Start Blink Exercise',
      targetTab: 'exercises',
    };
  } else if (weakestFactor.key === 'breaksScore' && weakestFactor.percentage < 85) {
    personalizedNextAction = {
      focusTitle: 'Take 20-20-20 Visual Breaks',
      description: 'Gaze 20 feet away for 20 seconds to reset near-point optical focus.',
      actionText: 'Start 20-20-20 Break',
      targetTab: 'break',
    };
  } else if (weakestFactor.key === 'exerciseScore' && weakestFactor.percentage < 85) {
    personalizedNextAction = {
      focusTitle: 'Complete Daily Eye Care Routine',
      description: 'Perform a 60-second Palming or Near-Far focus routine to stimulate eye mobility.',
      actionText: 'Start EyeFit Arena',
      targetTab: 'exercises',
    };
  }

  const classification = classifyOverallWellness(overallScore);

  return {
    overallScore,
    breakdown,
    factors,
    classification,
    strongestFactor,
    weakestFactor,
    personalizedNextAction,
    positiveDrivers,
    improvementAreas,
  };
}
