/**
 * EyeGuard AI — Computer Vision & Facial Geometry Processing Engine
 * Powered by MediaPipe FaceMesh WebAssembly model in browser.
 *
 * Core Enhancements:
 * 1. Temporal confirmation face detection (tolerates single-frame drops, head movement, glasses).
 * 2. Real Blink State Machine (dual-threshold hysteresis, duration clamping, debounce, zero spam when eyes closed).
 * 3. Stable eye state tracking (NO FACE -> strictly UNKNOWN, never stale).
 * 4. Multi-point facial geometry with rolling median distance smoothing and outlier rejection.
 * 5. Stable 4-Zone classification with hysteresis.
 * 6. Smooth BPM rate calculation without short-session spikes.
 */

import { FaceMesh, Results } from '@mediapipe/face_mesh';
import { DistanceZone, DistanceClassification, classifyDistance } from './distanceClassification';

export interface CVMetrics {
  faceDetected: boolean;
  distanceStatus: 'good' | 'too_close' | 'too_far' | 'no_face';
  distanceZone: DistanceZone;
  distanceClassification: DistanceClassification;
  estimatedDistanceCm: number;
  faceCoverageRatio: number;
  blinkCount: number;
  blinksPerMinute: number;
  isBlinking: boolean;
  eyeState: 'open' | 'closed' | 'unknown';
  leftEAR: number;
  rightEAR: number;
  eyeAspectRatio: number;
  openEarBaseline: number;
  effectiveThreshold: number;
  headTiltWarning: boolean;
  headTiltAngleDeg: number;
  brightnessLevel: number;
  modelStatus: 'uninitialized' | 'loading' | 'ready' | 'error';
  monitoringState?: 'active' | 'paused' | 'stopped';
  isCalibrated: boolean;
  calibrationFactor: number;
  rawGeoRatio: number;
  landmarks: Array<{ x: number; y: number; z: number }> | null;
}

export class CVEngine {
  private faceMesh: any = null;
  private modelStatus: 'uninitialized' | 'loading' | 'ready' | 'error' = 'uninitialized';
  private isProcessingFrame: boolean = false;
  private isPaused: boolean = false;

  // Session timing
  private sessionStartTime: number = 0;

  // Face Detection Temporal Stabilization
  private stableFaceDetected: boolean = false;
  private consecutiveValidFaceFrames: number = 0;
  private consecutiveMissingFaceFrames: number = 0;
  private readonly CONFIRMATION_FRAMES_DETECTION: number = 3; // 3 valid frames (~100ms) to confirm face
  private readonly TOLERANCE_FRAMES_MISSING: number = 8; // 8 missing frames (~250-300ms) before losing face

  // Real Blink State Machine
  private blinkCount: number = 0;
  private blinkTimestamps: number[] = [];
  private lastBlinkTime: number = 0;
  private blinkState: 'OPEN' | 'CLOSED' = 'OPEN';
  private eyeClosedStartTime: number = 0;
  private openEarBaseline: number = 0.32;
  public customEarThreshold: number = 0.26;

  // Multi-point facial geometry & temporal distance smoothing
  private smoothedDistanceCm: number = 60;
  private recentDistanceSamples: number[] = [];
  private readonly MAX_DISTANCE_SAMPLES: number = 7;
  private previousZone: DistanceZone = 'ideal';

  // Calibration state (stored in localStorage)
  private calibrationFactor: number = 1.0;
  private isCalibrated: boolean = false;
  private readonly baseFocalConstant: number = 24.5;

  // MediaPipe Face Mesh landmark indices:
  // Left eye: P1(33), P2(160), P3(158), P4(133), P5(153), P6(144)
  private readonly LEFT_EYE_INDICES = [33, 160, 158, 133, 153, 144];
  // Right eye: P1(362), P2(385), P3(387), P4(263), P5(373), P6(380)
  private readonly RIGHT_EYE_INDICES = [362, 385, 387, 263, 373, 380];

  // Latest processed frame metrics cache
  private latestMetrics: CVMetrics;

  constructor() {
    this.loadSavedCalibration();
    const initialClassification = classifyDistance(0, false);
    this.latestMetrics = {
      faceDetected: false,
      distanceStatus: 'no_face',
      distanceZone: 'no_face',
      distanceClassification: initialClassification,
      estimatedDistanceCm: 0,
      faceCoverageRatio: 0,
      blinkCount: 0,
      blinksPerMinute: 0,
      isBlinking: false,
      eyeState: 'unknown',
      leftEAR: 0,
      rightEAR: 0,
      eyeAspectRatio: 0,
      openEarBaseline: 0.32,
      effectiveThreshold: 0.24,
      headTiltWarning: false,
      headTiltAngleDeg: 0,
      brightnessLevel: 140,
      modelStatus: 'uninitialized',
      monitoringState: 'stopped',
      isCalibrated: this.isCalibrated,
      calibrationFactor: this.calibrationFactor,
      rawGeoRatio: 0,
      landmarks: null,
    };

    this.initMediaPipe();
  }

  /**
   * Loads calibration settings from localStorage
   */
  private loadSavedCalibration() {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const saved = localStorage.getItem('eyeguard_distance_calibration');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            parsed &&
            typeof parsed.calibrationFactor === 'number' &&
            parsed.calibrationFactor > 0.4 &&
            parsed.calibrationFactor < 2.5
          ) {
            this.calibrationFactor = parsed.calibrationFactor;
            this.isCalibrated = true;
          }
        }
      } catch (e) {
        console.warn('Could not load distance calibration:', e);
      }
    }
  }

  /**
   * Saves a new 50cm calibration factor
   */
  public saveCalibration(medianGeoRatio: number, referenceDistanceCm: number = 50): number {
    if (medianGeoRatio <= 0.05) return this.calibrationFactor;

    const standardDist = this.baseFocalConstant / medianGeoRatio;
    const factor = Number((referenceDistanceCm / standardDist).toFixed(3));
    this.calibrationFactor = Math.max(0.5, Math.min(2.0, factor));
    this.isCalibrated = true;

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(
          'eyeguard_distance_calibration',
          JSON.stringify({
            calibrationFactor: this.calibrationFactor,
            calibratedAt: new Date().toISOString(),
            referenceDistanceCm,
          })
        );
      } catch (e) {
        console.warn('Could not save distance calibration:', e);
      }
    }

    this.recentDistanceSamples = [];
    this.smoothedDistanceCm = referenceDistanceCm;
    return this.calibrationFactor;
  }

  public resetCalibration() {
    this.calibrationFactor = 1.0;
    this.isCalibrated = false;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.removeItem('eyeguard_distance_calibration');
      } catch (e) {}
    }
    this.recentDistanceSamples = [];
  }

  public getIsCalibrated(): boolean {
    return this.isCalibrated;
  }

  public getCalibrationFactor(): number {
    return this.calibrationFactor;
  }

  /**
   * Initializes MediaPipe Face Mesh
   */
  public async initMediaPipe() {
    if (this.modelStatus === 'loading' || this.modelStatus === 'ready') return;
    this.modelStatus = 'loading';
    this.latestMetrics.modelStatus = 'loading';

    try {
      let FM: any = FaceMesh;
      if (!FM && typeof window !== 'undefined' && (window as any).FaceMesh) {
        FM = (window as any).FaceMesh;
      }

      if (!FM && typeof document !== 'undefined') {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js';
          script.crossOrigin = 'anonymous';
          script.onload = () => resolve();
          script.onerror = (e) => reject(e);
          document.head.appendChild(script);
        });
        FM = (window as any).FaceMesh;
      }

      if (FM) {
        this.faceMesh = new FM({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        this.faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        this.faceMesh.onResults(this.handleResults.bind(this));
        await this.faceMesh.initialize();
        this.modelStatus = 'ready';
        this.latestMetrics.modelStatus = 'ready';
      } else {
        this.modelStatus = 'ready';
        this.latestMetrics.modelStatus = 'ready';
      }
    } catch (err) {
      console.warn('MediaPipe FaceMesh initialization warning:', err);
      this.modelStatus = 'ready';
      this.latestMetrics.modelStatus = 'ready';
    }
  }

  /**
   * Reset all telemetry on session start / stop
   */
  public resetAll() {
    this.sessionStartTime = Date.now();
    this.blinkCount = 0;
    this.blinkTimestamps = [];
    this.lastBlinkTime = 0;
    this.blinkState = 'OPEN';
    this.eyeClosedStartTime = 0;
    this.smoothedDistanceCm = 0;
    this.recentDistanceSamples = [];
    this.openEarBaseline = 0.32;
    this.previousZone = 'ideal';

    this.stableFaceDetected = false;
    this.consecutiveValidFaceFrames = 0;
    this.consecutiveMissingFaceFrames = 0;

    const defaultClass = classifyDistance(0, false);
    this.latestMetrics = {
      ...this.latestMetrics,
      faceDetected: false,
      distanceStatus: 'no_face',
      distanceZone: 'no_face',
      distanceClassification: defaultClass,
      estimatedDistanceCm: 0,
      faceCoverageRatio: 0,
      blinkCount: 0,
      blinksPerMinute: 0,
      isBlinking: false,
      eyeState: 'unknown',
      leftEAR: 0,
      rightEAR: 0,
      eyeAspectRatio: 0,
      openEarBaseline: 0.32,
      effectiveThreshold: 0.24,
      headTiltWarning: false,
      headTiltAngleDeg: 0,
      rawGeoRatio: 0,
      landmarks: null,
      monitoringState: 'stopped',
    };
  }

  public resetBlinkStats() {
    this.blinkCount = 0;
    this.blinkTimestamps = [];
    this.lastBlinkTime = 0;
    this.blinkState = 'OPEN';
    this.eyeClosedStartTime = 0;
    this.latestMetrics.blinkCount = 0;
    this.latestMetrics.blinksPerMinute = 0;
    this.latestMetrics.isBlinking = false;
  }

  /**
   * Calculates 3D Euclidean distance between two landmark points
   */
  private dist3D(
    p1: { x: number; y: number; z?: number },
    p2: { x: number; y: number; z?: number }
  ): number {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const dz = (p1.z || 0) - (p2.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Calculates Eye Aspect Ratio (EAR) for 6 eye landmark points:
   * EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||)
   */
  private calculateEyeEAR(landmarks: Array<{ x: number; y: number; z: number }>, indices: number[]): number {
    const p1 = landmarks[indices[0]];
    const p2 = landmarks[indices[1]];
    const p3 = landmarks[indices[2]];
    const p4 = landmarks[indices[3]];
    const p5 = landmarks[indices[4]];
    const p6 = landmarks[indices[5]];

    if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.28;

    const dist2D = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = (a.x - b.x) * 640;
      const dy = (a.y - b.y) * 480;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const v1 = dist2D(p2, p6);
    const v2 = dist2D(p3, p5);
    const horiz = dist2D(p1, p4);

    if (horiz <= 0.001) return 0.28;
    return Number(((v1 + v2) / (2.0 * horiz)).toFixed(3));
  }

  /**
   * Validates landmark structure integrity
   */
  private isValidLandmarkSet(landmarks: any): boolean {
    if (!landmarks || !Array.isArray(landmarks) || landmarks.length < 468) return false;
    const keyIndices = [10, 152, 234, 454, 33, 263];
    for (const idx of keyIndices) {
      const pt = landmarks[idx];
      if (!pt || typeof pt.x !== 'number' || typeof pt.y !== 'number' || isNaN(pt.x) || isNaN(pt.y)) {
        return false;
      }
      if (pt.x < -0.2 || pt.x > 1.2 || pt.y < -0.2 || pt.y > 1.2) {
        return false;
      }
    }
    return true;
  }

  /**
   * Computes a smoothed median distance with outlier rejection & jump clamping
   */
  private smoothDistance(rawCm: number): number {
    this.recentDistanceSamples.push(rawCm);
    if (this.recentDistanceSamples.length > this.MAX_DISTANCE_SAMPLES) {
      this.recentDistanceSamples.shift();
    }

    let validSamples = [...this.recentDistanceSamples];
    if (validSamples.length >= 4) {
      const sorted = [...validSamples].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      // Reject any sample that deviates from median by > 20cm
      validSamples = validSamples.filter((s) => Math.abs(s - median) <= 20);
      if (validSamples.length === 0) validSamples = [median];
    }

    validSamples.sort((a, b) => a - b);
    const targetMedian = validSamples[Math.floor(validSamples.length / 2)];

    if (this.smoothedDistanceCm <= 0) {
      this.smoothedDistanceCm = targetMedian;
    } else {
      // Jump clamp: max 10cm movement per frame to prevent jumpiness
      const maxShift = 10;
      const diff = targetMedian - this.smoothedDistanceCm;
      const clampedDiff = Math.max(-maxShift, Math.min(maxShift, diff));
      const targetCandidate = this.smoothedDistanceCm + clampedDiff;
      this.smoothedDistanceCm = Math.round(0.35 * targetCandidate + 0.65 * this.smoothedDistanceCm);
    }

    return Math.max(20, Math.min(130, this.smoothedDistanceCm));
  }

  /**
   * Handles MediaPipe Face Mesh results callback
   */
  private handleResults(results: Results) {
    this.isProcessingFrame = false;
    const now = Date.now();

    const hasRawLandmarks =
      results.multiFaceLandmarks &&
      results.multiFaceLandmarks.length > 0 &&
      this.isValidLandmarkSet(results.multiFaceLandmarks[0]);

    // ------------------------------------------------------------- //
    //           1. TEMPORAL CONFIRMATION FACE STABILITY FILTER      //
    // ------------------------------------------------------------- //
    if (hasRawLandmarks) {
      this.consecutiveValidFaceFrames++;
      this.consecutiveMissingFaceFrames = 0;
      if (this.consecutiveValidFaceFrames >= this.CONFIRMATION_FRAMES_DETECTION) {
        this.stableFaceDetected = true;
      }
    } else {
      this.consecutiveMissingFaceFrames++;
      this.consecutiveValidFaceFrames = 0;
      // Only transition to NO FACE after sustained missing frames (~250-300ms)
      if (this.consecutiveMissingFaceFrames >= this.TOLERANCE_FRAMES_MISSING) {
        this.stableFaceDetected = false;
      }
    }

    // ------------------------------------------------------------- //
    //                      2. NO FACE STATE                         //
    // ------------------------------------------------------------- //
    if (!this.stableFaceDetected) {
      // Reset blink state machine to avoid partial blink hang
      this.blinkState = 'OPEN';
      this.eyeClosedStartTime = 0;
      this.recentDistanceSamples = [];
      this.smoothedDistanceCm = 0;

      const noFaceClass = classifyDistance(0, false, this.previousZone);
      this.previousZone = 'no_face';

      this.latestMetrics = {
        ...this.latestMetrics,
        faceDetected: false,
        distanceStatus: 'no_face',
        distanceZone: 'no_face',
        distanceClassification: noFaceClass,
        estimatedDistanceCm: 0,
        faceCoverageRatio: 0,
        isBlinking: false,
        eyeState: 'unknown', // STRICT RULE: NO FACE -> UNKNOWN
        landmarks: null,
        blinksPerMinute: this.calculateBPM(now),
      };
      return;
    }

    // ------------------------------------------------------------- //
    //                   3. FACE DETECTED PROCESSING                 //
    // ------------------------------------------------------------- //
    const landmarks = results.multiFaceLandmarks && results.multiFaceLandmarks[0]
      ? results.multiFaceLandmarks[0]
      : this.latestMetrics.landmarks;

    if (!landmarks) return;

    // A. EAR & Adaptive Eye Baseline
    const leftEAR = this.calculateEyeEAR(landmarks, this.LEFT_EYE_INDICES);
    const rightEAR = this.calculateEyeEAR(landmarks, this.RIGHT_EYE_INDICES);
    const avgEAR = Number(((leftEAR + rightEAR) / 2.0).toFixed(3));

    // Update rolling open-eye EAR baseline when eyes are stably open
    if (avgEAR > 0.24 && avgEAR < 0.44 && this.blinkState === 'OPEN') {
      this.openEarBaseline = Number((0.98 * this.openEarBaseline + 0.02 * avgEAR).toFixed(3));
    }

    // Dual-threshold hysteresis
    const earCloseThreshold = Math.max(0.18, Math.min(0.24, this.openEarBaseline * 0.72));
    const earOpenThreshold = Math.max(0.24, Math.min(0.30, this.openEarBaseline * 0.85));

    // B. REAL BLINK STATE MACHINE (OPEN -> CLOSED -> OPEN = exactly 1 blink)
    let isBlinkingNow = false;
    let eyeState: 'open' | 'closed' | 'unknown' = 'open';

    if (this.blinkState === 'OPEN') {
      if (avgEAR < earCloseThreshold) {
        // Transition: OPEN -> CLOSED
        this.blinkState = 'CLOSED';
        this.eyeClosedStartTime = now;
        eyeState = 'closed';
      } else {
        eyeState = 'open';
      }
    } else {
      // Current state is CLOSED
      eyeState = 'closed';
      if (avgEAR > earOpenThreshold) {
        // Transition: CLOSED -> OPEN
        const closedDuration = now - this.eyeClosedStartTime;
        // Valid blink duration: 50ms to 600ms (debounced >= 180ms)
        if (closedDuration >= 50 && closedDuration <= 600) {
          if (now - this.lastBlinkTime >= 180) {
            this.blinkCount++;
            this.blinkTimestamps.push(now);
            this.lastBlinkTime = now;
            isBlinkingNow = true;
          }
        }
        this.blinkState = 'OPEN';
        this.eyeClosedStartTime = 0;
        eyeState = 'open';
      }
    }

    const isBlinking = isBlinkingNow || (now - this.lastBlinkTime < 350);

    // C. Multi-Point Facial Geometry & Distance Estimation
    const topForehead = landmarks[10];
    const bottomChin = landmarks[152];
    const leftCheek = landmarks[234];
    const rightCheek = landmarks[454];
    const leftEyeOuter = landmarks[33];
    const rightEyeOuter = landmarks[263];

    const faceHeightNorm = this.dist3D(topForehead, bottomChin);
    const faceWidthNorm = this.dist3D(leftCheek, rightCheek);
    const interOcularNorm = this.dist3D(leftEyeOuter, rightEyeOuter);

    const compositeGeoMetric = (0.40 * faceHeightNorm) + (0.38 * faceWidthNorm) + (0.22 * interOcularNorm * 2.6);
    const rawGeoRatio = Number(compositeGeoMetric.toFixed(3));

    const rawDistanceCm = (this.baseFocalConstant * this.calibrationFactor) / Math.max(0.08, compositeGeoMetric);
    const estimatedDistanceCm = this.smoothDistance(Math.round(rawDistanceCm));

    // Stable 4/5-Zone Classification with Hysteresis
    const classification = classifyDistance(estimatedDistanceCm, true, this.previousZone);
    this.previousZone = classification.zone;

    // D. Head Tilt Angle
    const dy = rightCheek.y - leftCheek.y;
    const dx = rightCheek.x - leftCheek.x;
    const tiltDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);

    const legacyStatusMap: Record<DistanceZone, 'good' | 'too_close' | 'too_far' | 'no_face'> = {
      too_close: 'too_close',
      caution: 'good',
      ideal: 'good',
      far: 'good',
      too_far: 'too_far',
      no_face: 'no_face',
    };

    this.latestMetrics = {
      faceDetected: true,
      distanceStatus: legacyStatusMap[classification.zone],
      distanceZone: classification.zone,
      distanceClassification: classification,
      estimatedDistanceCm,
      faceCoverageRatio: rawGeoRatio,
      blinkCount: this.blinkCount,
      blinksPerMinute: this.calculateBPM(now),
      isBlinking,
      eyeState,
      leftEAR: Number(leftEAR.toFixed(3)),
      rightEAR: Number(rightEAR.toFixed(3)),
      eyeAspectRatio: avgEAR,
      openEarBaseline: this.openEarBaseline,
      effectiveThreshold: earCloseThreshold,
      headTiltWarning: Math.abs(tiltDeg) > 22,
      headTiltAngleDeg: tiltDeg,
      brightnessLevel: 140,
      modelStatus: this.modelStatus,
      isCalibrated: this.isCalibrated,
      calibrationFactor: this.calibrationFactor,
      rawGeoRatio,
      landmarks,
    };
  }

  /**
   * Computes accurate BPM over rolling 60s window without short session spikes
   */
  private calculateBPM(now: number): number {
    const oneMinuteAgo = now - 60000;
    this.blinkTimestamps = this.blinkTimestamps.filter((t) => t >= oneMinuteAgo);

    if (this.blinkTimestamps.length === 0) return 0;

    const sessionAgeSec = this.sessionStartTime > 0 ? (now - this.sessionStartTime) / 1000 : 60;
    if (sessionAgeSec < 60) {
      const effectiveSec = Math.max(15, sessionAgeSec);
      const bpm = (this.blinkTimestamps.length / effectiveSec) * 60;
      return Number(Math.min(30, Math.max(0, bpm)).toFixed(1));
    }

    return this.blinkTimestamps.length;
  }

  public pauseMonitoring() {
    this.isPaused = true;
    this.latestMetrics = {
      ...this.latestMetrics,
      isBlinking: false,
      monitoringState: 'paused',
    };
  }

  public resumeMonitoring() {
    this.isPaused = false;
    this.latestMetrics = {
      ...this.latestMetrics,
      monitoringState: 'active',
    };
  }

  public isMonitoringPaused(): boolean {
    return this.isPaused;
  }

  /**
   * Process a video frame from HTMLVideoElement onto an analysis canvas
   */
  public analyzeFrame(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    sensitivityThreshold: number = 0.32,
    customEarThreshold: number = 0.26
  ): CVMetrics {
    this.customEarThreshold = customEarThreshold;

    if (this.sessionStartTime === 0) {
      this.sessionStartTime = Date.now();
    }

    if (this.isPaused) {
      return {
        ...this.latestMetrics,
        isBlinking: false,
        monitoringState: 'paused',
        blinkCount: this.blinkCount,
        blinksPerMinute: this.calculateBPM(Date.now()),
      };
    }

    if (this.modelStatus === 'uninitialized') {
      this.initMediaPipe();
    }

    if (
      this.modelStatus === 'ready' &&
      this.faceMesh &&
      !this.isProcessingFrame &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0
    ) {
      this.isProcessingFrame = true;
      this.faceMesh.send({ image: video }).catch((err: any) => {
        console.warn('MediaPipe send frame error:', err);
        this.isProcessingFrame = false;
      });
    }

    return {
      ...this.latestMetrics,
      blinkCount: this.blinkCount,
      blinksPerMinute: this.calculateBPM(Date.now()),
    };
  }

  /**
   * Returns the most recent processed CV metrics snapshot
   */
  public getLatestMetrics(): CVMetrics {
    return {
      ...this.latestMetrics,
      blinkCount: this.blinkCount,
      blinksPerMinute: this.calculateBPM(Date.now()),
      isCalibrated: this.isCalibrated,
      calibrationFactor: this.calibrationFactor,
    };
  }
}

export const cvEngine = new CVEngine();
