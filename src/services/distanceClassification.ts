/**
 * EyeGuard AI — Centralized Distance Classification & Threshold Configuration
 * Single source of truth for all distance statuses, colors, labels, and descriptions.
 * Recommended Wellness Thresholds:
 *   < 45 cm:   TOO CLOSE (Unsafe proximity)
 *   45–50 cm:  CAUTION (Borderline close)
 *   50–70 cm:  IDEAL (Optimal ergonomic distance)
 *   70–85 cm:  ACCEPTABLE / FAR (Comfortable viewing)
 *   > 85 cm:   TOO FAR (Risk of squinting / neck craning)
 */

export type DistanceZone = 'too_close' | 'caution' | 'ideal' | 'far' | 'too_far' | 'no_face';

export interface DistanceClassification {
  zone: DistanceZone;
  statusLabel: string;
  badgeTitle: string;
  badgeDescription: string;
  hudText: string;
  colorHex: string;
  badgeBgClass: string;
  borderClass: string;
  textClass: string;
  isWarning: boolean;
  isUnsafe: boolean;
}

export const DISTANCE_THRESHOLDS = {
  TOO_CLOSE_MAX: 45,
  CAUTION_MAX: 50,
  IDEAL_MIN: 50,
  IDEAL_MAX: 70,
  FAR_MAX: 85,
  HYSTERESIS_CM: 1.5, // Hysteresis band to prevent flickering on boundary values
} as const;

/**
 * Classifies a distance value (in cm) into a unified DistanceClassification object.
 * Supports optional previous zone for hysteresis stability.
 */
export function classifyDistance(
  distanceCm: number,
  faceDetected: boolean = true,
  previousZone?: DistanceZone
): DistanceClassification {
  if (!faceDetected || distanceCm <= 0) {
    return {
      zone: 'no_face',
      statusLabel: 'No Face Detected',
      badgeTitle: 'Looking for Face...',
      badgeDescription: 'Position yourself in front of the webcam in a well-lit room.',
      hudText: 'NO FACE DETECTED',
      colorHex: '#94a3b8', // slate-400
      badgeBgClass: 'bg-slate-800/80',
      borderClass: 'border-slate-700',
      textClass: 'text-slate-400',
      isWarning: false,
      isUnsafe: false,
    };
  }

  const h = DISTANCE_THRESHOLDS.HYSTERESIS_CM;
  let zone: DistanceZone = 'ideal';

  // Apply hysteresis if transitioning from a specific previous zone
  if (previousZone === 'too_close') {
    if (distanceCm < DISTANCE_THRESHOLDS.TOO_CLOSE_MAX + h) {
      zone = 'too_close';
    } else if (distanceCm < DISTANCE_THRESHOLDS.CAUTION_MAX) {
      zone = 'caution';
    } else if (distanceCm <= DISTANCE_THRESHOLDS.IDEAL_MAX) {
      zone = 'ideal';
    } else if (distanceCm <= DISTANCE_THRESHOLDS.FAR_MAX) {
      zone = 'far';
    } else {
      zone = 'too_far';
    }
  } else if (previousZone === 'caution') {
    if (distanceCm < DISTANCE_THRESHOLDS.TOO_CLOSE_MAX - h) {
      zone = 'too_close';
    } else if (distanceCm < DISTANCE_THRESHOLDS.CAUTION_MAX + h) {
      zone = 'caution';
    } else if (distanceCm <= DISTANCE_THRESHOLDS.IDEAL_MAX) {
      zone = 'ideal';
    } else if (distanceCm <= DISTANCE_THRESHOLDS.FAR_MAX) {
      zone = 'far';
    } else {
      zone = 'too_far';
    }
  } else if (previousZone === 'too_far') {
    if (distanceCm > DISTANCE_THRESHOLDS.FAR_MAX - h) {
      zone = 'too_far';
    } else if (distanceCm > DISTANCE_THRESHOLDS.IDEAL_MAX) {
      zone = 'far';
    } else if (distanceCm >= DISTANCE_THRESHOLDS.CAUTION_MAX) {
      zone = 'ideal';
    } else if (distanceCm >= DISTANCE_THRESHOLDS.TOO_CLOSE_MAX) {
      zone = 'caution';
    } else {
      zone = 'too_close';
    }
  } else {
    // Standard classification without boundary bias
    if (distanceCm < DISTANCE_THRESHOLDS.TOO_CLOSE_MAX) {
      zone = 'too_close';
    } else if (distanceCm < DISTANCE_THRESHOLDS.CAUTION_MAX) {
      zone = 'caution';
    } else if (distanceCm <= DISTANCE_THRESHOLDS.IDEAL_MAX) {
      zone = 'ideal';
    } else if (distanceCm <= DISTANCE_THRESHOLDS.FAR_MAX) {
      zone = 'far';
    } else {
      zone = 'too_far';
    }
  }

  switch (zone) {
    case 'too_close':
      return {
        zone: 'too_close',
        statusLabel: 'TOO CLOSE',
        badgeTitle: 'Move Back! Too Close (< 45 cm)',
        badgeDescription: 'High ciliary muscle convergence tension. Please push monitor back or sit upright.',
        hudText: `⚠️ TOO CLOSE (~${distanceCm}cm)`,
        colorHex: '#ef4444', // Red
        badgeBgClass: 'bg-rose-500/15',
        borderClass: 'border-rose-500/40',
        textClass: 'text-rose-400',
        isWarning: true,
        isUnsafe: true,
      };

    case 'caution':
      return {
        zone: 'caution',
        statusLabel: 'CAUTION',
        badgeTitle: 'Caution: Approaching Close Limit (45 - 50 cm)',
        badgeDescription: 'Slightly closer than recommended. Maintain an arm’s length distance.',
        hudText: `⚡ CAUTION (~${distanceCm}cm)`,
        colorHex: '#f59e0b', // Amber
        badgeBgClass: 'bg-amber-500/15',
        borderClass: 'border-amber-500/40',
        textClass: 'text-amber-400',
        isWarning: true,
        isUnsafe: false,
      };

    case 'ideal':
      return {
        zone: 'ideal',
        statusLabel: 'IDEAL',
        badgeTitle: 'Ideal Distance (50 - 70 cm)',
        badgeDescription: 'Optimal viewing distance maintained. Ciliary eye muscles relaxed.',
        hudText: `✅ IDEAL (~${distanceCm}cm)`,
        colorHex: '#10b981', // Emerald
        badgeBgClass: 'bg-emerald-500/15',
        borderClass: 'border-emerald-500/40',
        textClass: 'text-emerald-400',
        isWarning: false,
        isUnsafe: false,
      };

    case 'far':
      return {
        zone: 'far',
        statusLabel: 'ACCEPTABLE / FAR',
        badgeTitle: 'Acceptable / Far Distance (70 - 85 cm)',
        badgeDescription: 'Good relaxed distance. Ensure font size is comfortable to avoid eye squinting.',
        hudText: `🔍 FAR (~${distanceCm}cm)`,
        colorHex: '#38bdf8', // Sky blue
        badgeBgClass: 'bg-sky-500/15',
        borderClass: 'border-sky-500/40',
        textClass: 'text-sky-400',
        isWarning: false,
        isUnsafe: false,
      };

    case 'too_far':
      return {
        zone: 'too_far',
        statusLabel: 'TOO FAR',
        badgeTitle: 'Too Far Distance (> 85 cm)',
        badgeDescription: 'Excessive distance. You may lean forward or squint to read fine text.',
        hudText: `⚠️ TOO FAR (~${distanceCm}cm)`,
        colorHex: '#f97316', // Orange
        badgeBgClass: 'bg-orange-500/15',
        borderClass: 'border-orange-500/40',
        textClass: 'text-orange-400',
        isWarning: true,
        isUnsafe: true,
      };
  }
}
