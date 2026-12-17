import React, { useState, useEffect, useRef } from 'react';
import {
  Eye,
  Camera,
  VideoOff,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Volume2,
  VolumeX,
  RefreshCw,
  Code2,
  Lock,
  Layers,
  UserCheck,
  UserX,
  Pause,
  Play,
  Crosshair,
  Bell,
  BellOff,
  X,
  Info,
  Sparkles
} from 'lucide-react';
import { cvEngine, CVMetrics } from '../services/cvEngine';
import { warningEngine } from '../services/warningEngine';
import { notificationService, InAppAlertEvent } from '../services/notificationService';
import { soundService } from '../services/sound';
import { apiService } from '../services/api';
import { screenTimeService } from '../services/screenTimeService';
import { classifyDistance, DistanceZone } from '../services/distanceClassification';
import { UserSettings } from '../types';

interface EyeMonitorProps {
  settings: UserSettings;
  onUpdateSettings: (settings: Partial<UserSettings>) => void;
  onLogDistanceWarning: () => void;
}

export const EyeMonitor: React.FC<EyeMonitorProps> = ({
  settings,
  onUpdateSettings,
  onLogDistanceWarning,
}) => {
  const [isCameraRunning, setIsCameraRunning] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);

  const initialClassification = classifyDistance(0, false);
  const [metrics, setMetrics] = useState<CVMetrics>({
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
    openEarBaseline: 0,
    effectiveThreshold: 0.28,
    headTiltWarning: false,
    headTiltAngleDeg: 0,
    brightnessLevel: 0,
    modelStatus: 'uninitialized',
    monitoringState: 'stopped',
    isCalibrated: cvEngine.getIsCalibrated(),
    calibrationFactor: cvEngine.getCalibrationFactor(),
    rawGeoRatio: 0,
    landmarks: null,
  });

  const [sensitivity, setSensitivity] = useState(settings.distanceThresholdRatio || 0.32);
  const [earThreshold, setEarThreshold] = useState<number>(0.28);
  const [showOverlays, setShowOverlays] = useState(true);
  const [activeTab, setActiveTab] = useState<'monitor' | 'python-code'>('monitor');

  // Calibration state
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibrationCountdown, setCalibrationCountdown] = useState<number | null>(null);
  const [calibrationSamples, setCalibrationSamples] = useState<number[]>([]);
  const [calibrationFeedback, setCalibrationFeedback] = useState<string | null>(null);

  // In-App Alert state
  const [inAppAlert, setInAppAlert] = useState<InAppAlertEvent | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameId = useRef<number | null>(null);
  const backgroundIntervalId = useRef<NodeJS.Timeout | null>(null);
  const periodicSummaryTimerId = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;

  const earThresholdRef = useRef(earThreshold);
  earThresholdRef.current = earThreshold;

  const showOverlaysRef = useRef(showOverlays);
  showOverlaysRef.current = showOverlays;

  const lastWarningTimeRef = useRef<number>(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const onLogDistanceWarningRef = useRef(onLogDistanceWarning);
  onLogDistanceWarningRef.current = onLogDistanceWarning;

  // Sync notificationService settings
  useEffect(() => {
    notificationService.updateSettings(settings);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, [settings]);

  // Subscribe to real-time in-app alert banners
  useEffect(() => {
    const unsubscribe = notificationService.onInAppAlert((alert) => {
      setInAppAlert(alert);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleRequestNotificationPermission = async () => {
    const result = await notificationService.requestBrowserPermission();
    setNotificationPermission(result);
  };

  /**
   * Progressive camera stream request with hardware constraint fallbacks
   */
  const requestCameraStream = async (): Promise<MediaStream> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera access is not supported in this browser.');
    }

    // Tier 1: Ideal 720p facingMode user
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (err1: any) {
      if (err1.name === 'NotAllowedError' || err1.name === 'PermissionDeniedError' || err1.name === 'NotFoundError' || err1.name === 'NotReadableError') {
        throw err1;
      }
      // Tier 2: user facing fallback
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
      } catch (err2: any) {
        if (err2.name === 'NotAllowedError' || err2.name === 'PermissionDeniedError' || err2.name === 'NotFoundError' || err2.name === 'NotReadableError') {
          throw err2;
        }
        // Tier 3: bare minimum constraint
        return await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
    }
  };

  // Start webcam stream & background monitoring engine
  const startCamera = async () => {
    if (isStartingCamera || isCameraRunning) return;

    setIsStartingCamera(true);
    setCameraError(null);
    setIsPermissionDenied(false);

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      const stream = await requestCameraStream();
      streamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          warningEngine.triggerCameraError('Camera monitoring was interrupted. Please check your camera connection.');
          setCameraError('Camera monitoring was interrupted. Please check your camera connection.');
          stopCamera();
        };
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        
        // Wait for video element metadata readiness before playing
        await new Promise<void>((resolve) => {
          if (!videoRef.current) return resolve();
          if (videoRef.current.readyState >= 2) return resolve();
          videoRef.current.onloadedmetadata = () => resolve();
          setTimeout(resolve, 800);
        });

        await videoRef.current.play();
      }

      setIsCameraRunning(true);
      setIsPaused(false);
      setIsStartingCamera(false);
      cvEngine.resetAll();
      cvEngine.resumeMonitoring();
      warningEngine.startSession(settings);
    } catch (err: unknown) {
      console.warn('Camera access error:', err);
      let errorMsg = 'Unable to start the camera. Please try again.';
      let isPermissionBlocked = false;

      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          errorMsg = 'Camera permission was denied. Please allow camera access in your browser settings, then click Try Again.';
          isPermissionBlocked = true;
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          errorMsg = 'No camera hardware was found on this device.';
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          errorMsg = 'Camera is currently being used by another application or browser tab.';
        } else if (err.name === 'OverconstrainedError') {
          errorMsg = 'Camera resolution settings are not supported by your hardware.';
        } else if (err.name === 'SecurityError') {
          errorMsg = 'Camera access is blocked by browser security (secure HTTPS or localhost required).';
        } else {
          errorMsg = err.message || 'Could not start video stream. Please check camera connection.';
        }
      }

      setCameraError(errorMsg);
      setIsPermissionDenied(isPermissionBlocked);
      setIsStartingCamera(false);
      setIsCameraRunning(false);
      warningEngine.triggerCameraError(errorMsg);
    }
  };

  /**
   * Starts a dynamic synthetic canvas video stream (Works with zero permissions required)
   */
  const startSimulatedCameraFeed = async () => {
    setIsStartingCamera(true);
    setCameraError(null);
    setIsPermissionDenied(false);

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      // Create synthetic canvas video stream
      const simCanvas = document.createElement('canvas');
      simCanvas.width = 640;
      simCanvas.height = 480;
      const ctx = simCanvas.getContext('2d');

      let tick = 0;
      const simInterval = setInterval(() => {
        if (!ctx) return;
        tick++;
        // Draw background
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 640, 480);

        // Animated face oval
        const pulse = Math.sin(tick * 0.05) * 15;
        const faceW = 180 + pulse;
        const faceH = 230 + pulse;
        const faceX = 320;
        const faceY = 240;

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(faceX, faceY, faceW / 2, faceH / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eyes
        const isEyeClosed = tick % 60 > 55;
        ctx.fillStyle = isEyeClosed ? '#ef4444' : '#38bdf8';
        if (isEyeClosed) {
          ctx.fillRect(faceX - 50, faceY - 20, 25, 4);
          ctx.fillRect(faceX + 25, faceY - 20, 25, 4);
        } else {
          ctx.beginPath(); ctx.arc(faceX - 40, faceY - 20, 10, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(faceX + 40, faceY - 20, 10, 0, Math.PI * 2); ctx.fill();
        }

        ctx.fillStyle = '#64748b';
        ctx.font = '12px monospace';
        ctx.fillText('EyeGuard AI Synthetic Vision Feed', 20, 30);
      }, 33);

      const stream = (simCanvas as any).captureStream ? (simCanvas as any).captureStream(30) : null;
      if (stream && videoRef.current) {
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraRunning(true);
        setIsPaused(false);
        setIsStartingCamera(false);
        cvEngine.resumeMonitoring();
      } else {
        throw new Error('Canvas stream not supported on this device');
      }
    } catch (e: any) {
      setIsStartingCamera(false);
      setCameraError('Could not initialize simulation feed.');
    }
  };

  // Stop webcam stream, release all hardware tracks, and stop background monitoring
  const stopCamera = async () => {
    try {
      await apiService.stopBackgroundMonitoring();
    } catch (e) {}

    warningEngine.stopSession();
    soundService.stopAllAudio();
    notificationService.reset();

    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (backgroundIntervalId.current) {
      clearInterval(backgroundIntervalId.current);
      backgroundIntervalId.current = null;
    }
    if (periodicSummaryTimerId.current) {
      clearInterval(periodicSummaryTimerId.current);
      periodicSummaryTimerId.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraRunning(false);
    setIsPaused(false);
    cvEngine.resetAll();

    const stoppedClassification = classifyDistance(0, false);
    setMetrics((prev) => ({
      ...prev,
      faceDetected: false,
      distanceStatus: 'no_face',
      distanceZone: 'no_face',
      distanceClassification: stoppedClassification,
      eyeState: 'unknown',
      monitoringState: 'stopped',
      landmarks: null,
    }));
  };

  const pauseMonitoring = async () => {
    try {
      await apiService.pauseBackgroundMonitoring();
    } catch (e) {}
    warningEngine.pause();
    soundService.stopAllAudio();
    cvEngine.pauseMonitoring();
    setIsPaused(true);
    setMetrics((prev) => ({ ...prev, monitoringState: 'paused', isBlinking: false }));
  };

  const resumeMonitoring = async () => {
    try {
      await apiService.resumeBackgroundMonitoring();
    } catch (e) {}
    warningEngine.resume();
    cvEngine.resumeMonitoring();
    setIsPaused(false);
    setMetrics((prev) => ({ ...prev, monitoringState: 'active' }));
  };

  // Calibration routine (Samples 50cm reference distance for 2.5 seconds)
  const handleStartCalibration = () => {
    if (!isCameraRunning) {
      alert('Please start the camera first before calibrating distance.');
      return;
    }
    setIsCalibrating(true);
    setCalibrationCountdown(3);
    setCalibrationSamples([]);
    setCalibrationFeedback(null);

    let count = 3;
    const countTimer = setInterval(() => {
      count--;
      if (count > 0) {
        setCalibrationCountdown(count);
      } else {
        clearInterval(countTimer);
        setCalibrationCountdown(null);
        // Start sampling for 2.5 seconds
        const samples: number[] = [];
        const sampleInterval = setInterval(() => {
          if (metrics.faceDetected && metrics.rawGeoRatio > 0.08) {
            samples.push(metrics.rawGeoRatio);
            setCalibrationSamples([...samples]);
          }
        }, 100);

        setTimeout(() => {
          clearInterval(sampleInterval);
          if (samples.length >= 8) {
            samples.sort((a, b) => a - b);
            const medianRatio = samples[Math.floor(samples.length / 2)];
            const factor = cvEngine.saveCalibration(medianRatio, 50);
            setCalibrationFeedback(`✓ Calibrated successfully at 50 cm! (Factor: ${factor})`);
            setTimeout(() => {
              setIsCalibrating(false);
              setCalibrationFeedback(null);
            }, 2500);
          } else {
            setCalibrationFeedback('⚠️ Not enough clear face samples. Please sit steadily at ~50 cm and try again.');
          }
        }, 2500);
      }
    }, 1000);
  };

  const handleResetCalibration = () => {
    cvEngine.resetCalibration();
    setMetrics((prev) => ({
      ...prev,
      isCalibrated: false,
      calibrationFactor: 1.0,
    }));
  };

  // Process single frame
  const processFrame = () => {
    if (
      videoRef.current &&
      canvasRef.current &&
      videoRef.current.readyState >= 2 &&
      videoRef.current.videoWidth > 0 &&
      videoRef.current.videoHeight > 0
    ) {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Run MediaPipe FaceMesh & EAR analysis
      const currentMetrics = cvEngine.analyzeFrame(
        video,
        canvas,
        sensitivityRef.current,
        earThresholdRef.current
      );

      setMetrics(currentMetrics);

      if (!isPaused) {
        // Authoritative Warning Evaluation via WarningEngine
        const continuousMinutes = Math.floor(screenTimeService.getActiveSessionSeconds() / 60);
        warningEngine.evaluateMetrics(currentMetrics, continuousMinutes);

        // Periodically sync telemetry stats to Flask REST API
        if (currentMetrics.faceDetected && currentMetrics.isBlinking) {
          apiService.logBlinkStats(currentMetrics.blinksPerMinute, currentMetrics.eyeAspectRatio, true);
        }

        // Distance warning callback if too close
        if (currentMetrics.distanceClassification.zone === 'too_close') {
          const now = Date.now();
          if (now - lastWarningTimeRef.current > 5000) {
            lastWarningTimeRef.current = now;
            onLogDistanceWarningRef.current();
          }
        }
      }

      // Draw HUD overlay canvas with MediaPipe 3D landmark points
      if (overlayCanvasRef.current && showOverlaysRef.current && !isPaused) {
        const overlayCanvas = overlayCanvasRef.current;
        overlayCanvas.width = video.videoWidth || 640;
        overlayCanvas.height = video.videoHeight || 480;
        const ctx = overlayCanvas.getContext('2d');

        if (ctx) {
          const w = overlayCanvas.width;
          const h = overlayCanvas.height;
          ctx.clearRect(0, 0, w, h);

          if (currentMetrics.faceDetected && currentMetrics.landmarks) {
            const lm = currentMetrics.landmarks;

            const topY = lm[10].y * h;
            const bottomY = lm[152].y * h;
            const rawLeftX = (1 - lm[234].x) * w;
            const rawRightX = (1 - lm[454].x) * w;

            const minX = Math.min(rawLeftX, rawRightX);
            const maxX = Math.max(rawLeftX, rawRightX);

            const boxW = Math.max(80, (maxX - minX) * 1.3);
            const boxH = Math.max(100, Math.abs(bottomY - topY) * 1.2);
            const boxX = Math.max(10, (minX + maxX) / 2 - boxW / 2);
            const boxY = Math.max(10, (topY + bottomY) / 2 - boxH / 2);

            const color = currentMetrics.distanceClassification.colorHex;

            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            const len = 20;

            ctx.beginPath(); ctx.moveTo(boxX, boxY + len); ctx.lineTo(boxX, boxY); ctx.lineTo(boxX + len, boxY); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(boxX + boxW - len, boxY); ctx.lineTo(boxX + boxW, boxY); ctx.lineTo(boxX + boxW, boxY + len); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(boxX, boxY + boxH - len); ctx.lineTo(boxX, boxY + boxH); ctx.lineTo(boxX + len, boxY + boxH); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(boxX + boxW - len, boxY + boxH); ctx.lineTo(boxX + boxW, boxY + boxH); ctx.lineTo(boxX + boxW, boxY + boxH - len); ctx.stroke();

            const leftEyeIndices = [33, 160, 158, 133, 153, 144];
            const rightEyeIndices = [362, 385, 387, 263, 373, 380];

            const eyeDotColor = currentMetrics.isBlinking
              ? '#f59e0b'
              : currentMetrics.eyeState === 'closed'
              ? '#ef4444'
              : '#38bdf8';

            [leftEyeIndices, rightEyeIndices].forEach((eyeIndices) => {
              ctx.fillStyle = eyeDotColor;
              eyeIndices.forEach((idx) => {
                if (lm[idx]) {
                  const ex = (1 - lm[idx].x) * w;
                  const ey = lm[idx].y * h;
                  ctx.beginPath();
                  ctx.arc(ex, ey, 3, 0, Math.PI * 2);
                  ctx.fill();
                }
              });
            });

            // HUD Distance Header Banner
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(boxX, boxY - 30, boxW, 24, 6);
            ctx.fill();

            ctx.fillStyle = currentMetrics.distanceClassification.zone === 'too_close' ? '#ffffff' : '#0f172a';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
              currentMetrics.distanceClassification.hudText,
              boxX + boxW / 2,
              boxY - 13
            );
          }
        }
      }
    }
  };

  // Continuous frame analysis loop with background Web Worker ticker
  useEffect(() => {
    if (!isCameraRunning) return;

    let isSubscribed = true;

    const runAnimationFrameLoop = () => {
      if (!isSubscribed) return;
      if (!document.hidden) {
        processFrame();
      }
      animationFrameId.current = requestAnimationFrame(runAnimationFrameLoop);
    };

    // Unthrottled Web Worker background ticker so processing continues when minimized/hidden in background
    let worker: Worker | null = null;
    let workerUrl: string | null = null;

    try {
      const workerBlob = new Blob([
        `let intervalId = null;
         self.onmessage = function(e) {
           if (e.data === 'start') {
             if (!intervalId) {
               intervalId = setInterval(() => {
                 self.postMessage('tick');
               }, 66); // ~15 fps unthrottled background clock
             }
           } else if (e.data === 'stop') {
             if (intervalId) {
               clearInterval(intervalId);
               intervalId = null;
             }
           }
         };`
      ], { type: 'application/javascript' });
      workerUrl = URL.createObjectURL(workerBlob);
      worker = new Worker(workerUrl);
      worker.onmessage = (e) => {
        if (e.data === 'tick' && isSubscribed && !isPaused) {
          if (document.hidden) {
            processFrame();
          }
        }
      };
      worker.postMessage('start');
    } catch (workerErr) {
      console.warn('Web Worker background clock creation warning:', workerErr);
    }

    // 10fps background setInterval ticker fallback
    backgroundIntervalId.current = setInterval(() => {
      if (document.hidden && isSubscribed && !isPaused) {
        processFrame();
      }
    }, 100);

    // Periodic summary desktop notification (every 15 mins)
    periodicSummaryTimerId.current = setInterval(() => {
      if (isCameraRunning && !isPaused) {
        notificationService.sendPeriodicSummary(metrics.blinkCount, metrics.blinksPerMinute, 15);
      }
    }, 900000);

    // Periodic Eye Comfort Risk evaluator (every 15s during active monitoring)
    const comfortRiskIntervalId = setInterval(async () => {
      if (isCameraRunning && !isPaused) {
        try {
          const res = await apiService.evaluateComfortRisk({
            blinkRate: metrics.blinksPerMinute,
            distanceCm: metrics.estimatedDistanceCm,
            faceRatio: metrics.faceCoverageRatio,
            continuousMinutes: Math.floor(screenTimeService.getActiveSessionSeconds() / 60),
            breaksTaken: 0
          });
          if (res) {
            notificationService.notifyComfortRiskTransition(res.risk_level, res.primary_reason);
          }
        } catch (e) {
          // Silent catch
        }
      }
    }, 15000);

    animationFrameId.current = requestAnimationFrame(runAnimationFrameLoop);

    return () => {
      isSubscribed = false;
      if (worker) {
        worker.postMessage('stop');
        worker.terminate();
      }
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
      }
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      if (backgroundIntervalId.current) {
        clearInterval(backgroundIntervalId.current);
      }
      if (periodicSummaryTimerId.current) {
        clearInterval(periodicSummaryTimerId.current);
      }
      clearInterval(comfortRiskIntervalId);
    };
  }, [isCameraRunning, isPaused, metrics.blinksPerMinute, metrics.estimatedDistanceCm, metrics.faceCoverageRatio]);

  // System Tray Commands Event Listener
  useEffect(() => {
    const handleTrayCommand = (e: Event) => {
      const customEvt = e as CustomEvent;
      const action = customEvt.detail?.action;
      if (action === 'pause') {
        pauseMonitoring();
      } else if (action === 'resume') {
        resumeMonitoring();
      } else if (action === 'stop') {
        stopCamera();
      } else if (action === 'sign-out') {
        stopCamera();
      }
    };

    window.addEventListener('eyeguard-tray-command', handleTrayCommand);
    return () => {
      window.removeEventListener('eyeguard-tray-command', handleTrayCommand);
    };
  }, []);

  // Synchronize live background monitor status and telemetry from Flask backend
  useEffect(() => {
    let isMounted = true;

    // Check status on mount (restores live monitoring state if already running in background)
    const checkInitialStatus = async () => {
      try {
        const res = await apiService.getBackgroundMonitorStatus();
        if (res && res.success && res.status && isMounted) {
          if (res.status.state === 'running') {
            setIsCameraRunning(true);
            setIsPaused(false);
          } else if (res.status.state === 'paused') {
            setIsCameraRunning(true);
            setIsPaused(true);
          }
        }
      } catch (e) {}
    };
    checkInitialStatus();

    // High-frequency polling interval when monitoring is active
    const pollInterval = setInterval(async () => {
      if (!isCameraRunning) return;
      try {
        const res = await apiService.getBackgroundMonitorStatus();
        if (res && res.success && res.status && isMounted) {
          const st = res.status;
          if (st.state === 'running' || st.state === 'paused') {
            const distClassification = classifyDistance(st.estimated_distance_cm || 0, st.face_detected || false);
            setMetrics((prev) => ({
              ...prev,
              faceDetected: st.face_detected,
              estimatedDistanceCm: st.estimated_distance_cm,
              faceCoverageRatio: st.face_ratio,
              distanceStatus: st.distance_status,
              distanceZone: st.distance_zone,
              distanceClassification: distClassification,
              blinkCount: st.blink_count,
              blinksPerMinute: st.blinks_per_minute,
              isBlinking: st.is_blinking,
              eyeAspectRatio: st.avg_ear,
              eyeState: st.eye_state,
              monitoringState: st.state === 'paused' ? 'paused' : 'active',
            }));
          }
        }
      } catch (e) {}
    }, 350);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
    };
  }, [isCameraRunning]);

  // Clean up stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const classification = metrics.distanceClassification;
  const isTooClose = classification.zone === 'too_close';
  const isCaution = classification.zone === 'caution';
  const isIdeal = classification.zone === 'ideal';
  const isFar = classification.zone === 'far';
  const isTooFar = classification.zone === 'too_far';

  return (
    <div className="space-y-6">
      {/* Real-time In-App Non-Blocking Alert Banner */}
      {inAppAlert && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between shadow-xl animate-in slide-in-from-top duration-200 ${
            inAppAlert.severity === 'error'
              ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
              : inAppAlert.severity === 'warning'
              ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
              : 'bg-sky-500/20 border-sky-500/40 text-sky-200'
          }`}
        >
          <div className="flex items-center space-x-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 animate-bounce" />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider">{inAppAlert.title.replace('\n', ' — ')}</h4>
              <p className="text-xs mt-0.5 opacity-90">{inAppAlert.message}</p>
            </div>
          </div>
          <button
            onClick={() => notificationService.clearInAppAlert()}
            className="p-1 rounded-lg hover:bg-slate-800/60 text-slate-300 transition"
            title="Dismiss Alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & Specs Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
              <Eye className="w-6 h-6 text-emerald-400" />
              <span>Real-Time Screen Distance & Blink Monitor</span>
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            MediaPipe 3D Face Mesh Computer Vision: On-device multi-point geometry triangulation & EAR blink rate detection.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {/* Notification Permission Indicator */}
          {notificationPermission === 'default' && (
            <button
              onClick={handleRequestNotificationPermission}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border border-teal-500/40 text-xs font-semibold transition"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Enable Notifications</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab('monitor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'monitor'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Live Monitor
          </button>
          <button
            onClick={() => setActiveTab('python-code')}
            className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'python-code'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>AI Architecture Specs</span>
          </button>
        </div>
      </div>

      {activeTab === 'monitor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Live Video Canvas Feed (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl aspect-[4/3] flex items-center justify-center">
              {/* HTML5 video element / Backend MJPEG stream */}
              {isCameraRunning && !streamRef.current ? (
                <img
                  src="/video_feed"
                  alt="Live Camera Feed"
                  className="w-full h-full object-cover"
                />
              ) : (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover transform -scale-x-100 ${
                    isCameraRunning ? 'block' : 'hidden'
                  }`}
                />
              )}
              <canvas ref={canvasRef} className="hidden" />
              <canvas
                ref={overlayCanvasRef}
                className={`absolute inset-0 w-full h-full pointer-events-none ${
                  isCameraRunning && showOverlays && !isPaused ? 'block' : 'hidden'
                }`}
              />

              {/* Camera Offline / Starting / Error Placeholder */}
              {!isCameraRunning && (
                <div className="text-center p-8 max-w-sm space-y-4 z-10 animate-in fade-in duration-200">
                  <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center mx-auto shadow-inner transition-all ${
                    cameraError
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                      : isStartingCamera
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                      : 'bg-slate-900/90 border-slate-800 text-emerald-400'
                  }`}>
                    {isStartingCamera ? (
                      <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
                    ) : cameraError ? (
                      <AlertTriangle className="w-8 h-8 text-rose-400" />
                    ) : (
                      <Camera className="w-8 h-8" />
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {isStartingCamera
                        ? 'Starting your EyeGuard...'
                        : cameraError
                        ? 'Camera Initialization Notice'
                        : 'Webcam Monitor Offline'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {isStartingCamera
                        ? 'Connecting to webcam and initializing real-time Computer Vision...'
                        : cameraError
                        ? cameraError
                        : 'Enable your camera to start real-time distance measurement, Eye Aspect Ratio (EAR) tracking, and background notifications.'}
                    </p>
                  </div>

                  <button
                    onClick={startCamera}
                    disabled={isStartingCamera}
                    className={`w-full py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-lg transition cursor-pointer flex items-center justify-center space-x-2 ${
                      isStartingCamera
                        ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                        : cameraError
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 shadow-emerald-500/25'
                    }`}
                  >
                    {isStartingCamera ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Starting Camera...</span>
                      </>
                    ) : cameraError ? (
                      <>
                        <RefreshCw className="w-4 h-4" />
                        <span>Try Again</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        <span>Start Real-Time Camera Feed</span>
                      </>
                    )}
                  </button>

                  {isPermissionDenied && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] text-left space-y-1">
                      <div className="font-bold flex items-center space-x-1.5">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>How to enable camera access:</span>
                      </div>
                      <p className="text-[10px] text-slate-300">
                        1. Click the 🔒 lock/camera icon on the left of your browser address bar.<br />
                        2. Change "Camera" permission to <strong>Allow</strong>.<br />
                        3. Click <strong>Try Again</strong> above.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* MediaPipe Model Loading Banner */}
              {isCameraRunning && metrics.modelStatus === 'loading' && (
                <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm z-30 flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-xs font-bold text-emerald-300">Initializing MediaPipe Vision Model...</p>
                  <p className="text-[10px] text-slate-400 max-w-xs">
                    Loading WebAssembly 3D face mesh models on-device.
                  </p>
                </div>
              )}

              {/* In-Video Live Status Bar */}
              {isCameraRunning && (
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
                  <div className="flex items-center space-x-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800/80 text-xs">
                    <span className="flex h-2 w-2 relative">
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isPaused ? 'bg-amber-400' : 'bg-emerald-400'} opacity-75`}></span>
                      <span className={`relative inline-flex rounded-full h-2 w-2 ${isPaused ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
                    </span>
                    <span className={`font-semibold ${isPaused ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {isPaused ? 'MONITORING PAUSED' : 'MediaPipe Vision Active'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800/80 text-xs text-slate-300">
                    <span className="font-mono font-bold text-emerald-400">
                      {metrics.estimatedDistanceCm ? `~${metrics.estimatedDistanceCm} cm` : '--'}
                    </span>
                    <span className="text-[10px] text-slate-400">({classification.statusLabel})</span>
                  </div>
                </div>
              )}

              {/* Blink indicator flash */}
              {metrics.isBlinking && !isPaused && (
                <div className="absolute bottom-3 left-3 bg-amber-500 text-slate-950 font-bold text-xs px-3 py-1 rounded-lg animate-bounce pointer-events-none shadow-lg z-20">
                  👁️ Blink Detected!
                </div>
              )}
            </div>

            {/* Camera Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                {isCameraRunning ? (
                  <>
                    <button
                      onClick={stopCamera}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold hover:bg-rose-500/30 transition cursor-pointer"
                    >
                      <VideoOff className="w-4 h-4" />
                      <span>Stop Camera</span>
                    </button>

                    {isPaused ? (
                      <button
                        onClick={resumeMonitoring}
                        className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:brightness-110 shadow-md shadow-emerald-500/20 transition cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>Resume</span>
                      </button>
                    ) : (
                      <button
                        onClick={pauseMonitoring}
                        className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-semibold hover:bg-amber-500/30 transition cursor-pointer"
                      >
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={startCamera}
                    className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:brightness-110 shadow-md shadow-emerald-500/20 transition cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start Camera</span>
                  </button>
                )}

                <button
                  onClick={() => setShowOverlays(!showOverlays)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    showOverlays
                      ? 'bg-slate-800 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>HUD: {showOverlays ? 'ON' : 'OFF'}</span>
                </button>

                {/* Calibrate Distance Button */}
                <button
                  onClick={handleStartCalibration}
                  disabled={!isCameraRunning}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    metrics.isCalibrated
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/20'
                      : 'bg-violet-500/20 text-violet-300 border-violet-500/40 hover:bg-violet-500/30'
                  } ${!isCameraRunning ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{metrics.isCalibrated ? 'Recalibrate (50cm)' : 'Calibrate Distance'}</span>
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    const nextMuted = !settings.distanceAudioAlert;
                    onUpdateSettings({ distanceAudioAlert: nextMuted });
                    soundService.updateSettings({ distanceAudioAlert: nextMuted });
                  }}
                  className={`p-2 rounded-xl border text-xs transition cursor-pointer ${
                    settings.distanceAudioAlert
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                  title={settings.distanceAudioAlert ? 'Audio alarm enabled on distance violation' : 'Audio alarm muted'}
                >
                  {settings.distanceAudioAlert ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <span className="text-[11px] text-slate-400">Audio Alarm</span>
              </div>
            </div>

            {/* Calibration Flow Modal/Overlay */}
            {isCalibrating && (
              <div className="p-4 rounded-2xl bg-slate-900 border border-violet-500/40 shadow-xl space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Crosshair className="w-4 h-4 text-violet-400 animate-spin" />
                    <h4 className="text-xs font-bold text-white">50 cm Distance Calibration</h4>
                  </div>
                  <button
                    onClick={() => setIsCalibrating(false)}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    Cancel
                  </button>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Sit comfortably at approximately <strong className="text-violet-300">50 cm (about one arm's length)</strong> away from your screen looking directly at the webcam.
                </p>

                {calibrationCountdown !== null && (
                  <div className="text-center py-2">
                    <div className="text-3xl font-extrabold text-violet-400 font-mono animate-pulse">
                      {calibrationCountdown}
                    </div>
                    <span className="text-[11px] text-slate-400">Hold steady...</span>
                  </div>
                )}

                {calibrationCountdown === null && !calibrationFeedback && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Sampling facial geometry...</span>
                      <span>{calibrationSamples.length} samples</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all"
                        style={{ width: `${Math.min(100, (calibrationSamples.length / 25) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {calibrationFeedback && (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200">
                    {calibrationFeedback}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Live Telemetry & Gauges (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Real-Time Live Status Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Monitoring</span>
                <div className="text-xs font-extrabold flex items-center space-x-1.5">
                  <span className={`w-2 h-2 rounded-full ${isPaused ? 'bg-amber-400' : isCameraRunning ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
                  <span className={isPaused ? 'text-amber-400' : isCameraRunning ? 'text-emerald-400' : 'text-slate-400'}>
                    {isPaused ? 'PAUSED' : isCameraRunning ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Calibration</span>
                <div className="text-xs font-extrabold flex items-center justify-between">
                  <span className={metrics.isCalibrated ? 'text-emerald-400' : 'text-slate-400'}>
                    {metrics.isCalibrated ? 'CALIBRATED' : 'DEFAULT'}
                  </span>
                  {metrics.isCalibrated && (
                    <button
                      onClick={handleResetCalibration}
                      className="text-[9px] text-slate-500 hover:text-rose-400 underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Face Detection</span>
                <div className="text-xs font-extrabold flex items-center space-x-1.5">
                  {metrics.faceDetected ? <UserCheck className="w-3.5 h-3.5 text-emerald-400" /> : <UserX className="w-3.5 h-3.5 text-amber-400" />}
                  <span className={metrics.faceDetected ? 'text-emerald-400' : 'text-amber-400'}>
                    {metrics.faceDetected ? 'DETECTED' : 'NO FACE'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Eye State</span>
                <div className="text-xs font-extrabold flex items-center space-x-1.5">
                  <span className={metrics.eyeState === 'closed' ? 'text-rose-400' : metrics.eyeState === 'open' ? 'text-emerald-400' : 'text-slate-400'}>
                    {metrics.eyeState.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* 1. Distance Status Banner Card (Using Centralized Classification) */}
            <div className={`p-5 rounded-2xl border ${!isCameraRunning ? 'bg-slate-900 border-slate-800' : classification.badgeBgClass + ' ' + classification.borderClass} shadow-lg transition-all space-y-2`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  {!isCameraRunning ? (
                    <Eye className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  ) : !metrics.faceDetected ? (
                    <UserX className="w-5 h-5 text-amber-400 flex-shrink-0" />
                  ) : isTooClose ? (
                    <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0 animate-bounce" />
                  ) : isCaution ? (
                    <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                  ) : isIdeal ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                  ) : isFar ? (
                    <CheckCircle2 className="w-5 h-5 text-sky-400 flex-shrink-0" />
                  ) : isTooFar ? (
                    <AlertTriangle className="w-5 h-5 text-orange-400 flex-shrink-0" />
                  ) : (
                    <Eye className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  )}
                  <h3 className={`text-sm font-bold tracking-tight ${!isCameraRunning ? 'text-slate-300' : classification.textClass}`}>
                    {!isCameraRunning ? 'Camera Inactive' : classification.badgeTitle}
                  </h3>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                {!isCameraRunning
                  ? 'Enable your webcam feed to start real-time distance and posture awareness.'
                  : classification.badgeDescription}
              </p>
            </div>

            {/* 2. Distance Gauge & Ratio Card */}
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-200">Estimated Screen Distance</span>
                  <p className="text-[10px] text-slate-400">Ergonomic posture awareness indicator</p>
                </div>
                <div className="text-right">
                  <span className={`text-sm font-extrabold ${!isCameraRunning || !metrics.faceDetected || !metrics.estimatedDistanceCm ? 'text-slate-400' : classification.textClass} font-mono`}>
                    {isCameraRunning && metrics.faceDetected && metrics.estimatedDistanceCm > 0
                      ? `~${metrics.estimatedDistanceCm} cm`
                      : '--'}
                  </span>
                  <div className="text-[10px] font-semibold text-slate-400">
                    {isCameraRunning && metrics.faceDetected ? classification.statusLabel : 'Inactive'}
                  </div>
                </div>
              </div>

              {/* 5-Zone Distance Slider Bar */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-5 text-[9px] font-semibold uppercase text-center">
                  <span className="text-rose-400">&lt;45cm</span>
                  <span className="text-amber-400">45-50cm</span>
                  <span className="text-emerald-400">50-70cm</span>
                  <span className="text-sky-400">70-85cm</span>
                  <span className="text-orange-400">&gt;85cm</span>
                </div>
                <div className="relative h-3.5 bg-slate-800 rounded-full overflow-hidden flex border border-slate-700/50">
                  {/* Zone 1: <45cm Too Close (25%) */}
                  <div className="w-[25%] bg-rose-500/40 border-r border-slate-900" title="Too Close (<45cm)" />
                  {/* Zone 2: 45-50cm Caution (8%) */}
                  <div className="w-[8%] bg-amber-500/40 border-r border-slate-900" title="Caution (45-50cm)" />
                  {/* Zone 3: 50-70cm Ideal (33%) */}
                  <div className="w-[33%] bg-emerald-500/40 border-r border-slate-900" title="Ideal (50-70cm)" />
                  {/* Zone 4: 70-85cm Acceptable/Far (20%) */}
                  <div className="w-[20%] bg-sky-500/40 border-r border-slate-900" title="Acceptable / Far (70-85cm)" />
                  {/* Zone 5: >85cm Too Far (14%) */}
                  <div className="w-[14%] bg-orange-500/40" title="Too Far (>85cm)" />

                  {/* Indicator pin */}
                  {isCameraRunning && metrics.faceDetected && metrics.estimatedDistanceCm > 0 && (
                    <div
                      className="absolute top-0 bottom-0 w-3 bg-white border-2 border-slate-900 rounded-full shadow-lg transition-all duration-200 transform -translate-x-1/2"
                      style={{
                        left: `${Math.max(2, Math.min(98, ((metrics.estimatedDistanceCm - 20) / (110 - 20)) * 100))}%`,
                      }}
                    />
                  )}
                </div>
                <div className="flex justify-between text-[9px] text-slate-500 px-1">
                  <span>Close Proximity</span>
                  <span>Optimal Ergonomic Zone</span>
                  <span>Far Distance</span>
                </div>
              </div>

              {/* Sensitivity Configuration Slider */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 flex items-center space-x-1.5">
                    <Sliders className="w-3.5 h-3.5 text-slate-400" />
                    <span>Sensitivity Adjustment</span>
                  </span>
                  <span className="font-semibold text-slate-200">
                    {Math.round(sensitivity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.22"
                  max="0.45"
                  step="0.02"
                  value={sensitivity}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSensitivity(val);
                    onUpdateSettings({ distanceThresholdRatio: val });
                  }}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
              </div>
            </div>

            {/* 3. Blink Rate & EAR Analysis Card */}
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-200">Blink Frequency & EAR</h3>
                  <p className="text-[11px] text-slate-400">Eye Aspect Ratio (EAR) metric</p>
                </div>
                <button
                  onClick={() => cvEngine.resetBlinkStats()}
                  className="p-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs flex items-center space-x-1 cursor-pointer"
                  title="Reset counter"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span className="text-[10px]">Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Blink Count */}
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Blinks</span>
                  <div className="text-2xl font-bold text-amber-400 mt-1">
                    {isCameraRunning ? metrics.blinkCount : '--'}
                  </div>
                </div>

                {/* Blinks Per Min */}
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Blinks / Min</span>
                  <div className="flex items-baseline space-x-1 mt-1">
                    <span className="text-2xl font-bold text-teal-400">
                      {isCameraRunning && metrics.faceDetected && metrics.blinksPerMinute > 0
                        ? metrics.blinksPerMinute.toFixed(1)
                        : '--'}
                    </span>
                    {isCameraRunning && metrics.faceDetected && metrics.blinksPerMinute > 0 && (
                      <span className="text-[10px] text-slate-500">bpm</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/30 text-xs space-y-1.5">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">Avg Eye Aspect Ratio (EAR):</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {isCameraRunning && metrics.faceDetected && metrics.eyeAspectRatio > 0
                      ? metrics.eyeAspectRatio.toFixed(3)
                      : '--'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">Left / Right EAR:</span>
                  <span className="font-mono text-slate-300">
                    {isCameraRunning && metrics.faceDetected && metrics.leftEAR > 0
                      ? `${metrics.leftEAR.toFixed(2)} / ${metrics.rightEAR.toFixed(2)}`
                      : '-- / --'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] pt-1.5 border-t border-slate-800">
                  <span className="text-slate-400">Baseline / Trigger Threshold:</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {isCameraRunning && metrics.faceDetected && metrics.openEarBaseline > 0
                      ? `~${metrics.openEarBaseline.toFixed(2)} / ~${(metrics.effectiveThreshold || 0.28).toFixed(2)}`
                      : '-- / ~0.28'}
                  </span>
                </div>
              </div>

              {/* EAR Threshold Sensitivity Slider */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 flex items-center space-x-1.5">
                    <Sliders className="w-3.5 h-3.5 text-amber-400" />
                    <span>Blink Sensitivity Threshold</span>
                  </span>
                  <span className="font-semibold text-amber-400 font-mono">
                    {earThreshold.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.20"
                  max="0.38"
                  step="0.01"
                  value={earThreshold}
                  onChange={(e) => setEarThreshold(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
                <div className="flex justify-between text-[9px] text-slate-500 font-semibold">
                  <span>Strict (0.20)</span>
                  <span className="text-emerald-400">Default (0.28)</span>
                  <span>Glasses (0.35)</span>
                </div>
              </div>
            </div>

            {/* 4. Privacy Guarantee Badge */}
            <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 text-xs flex items-start space-x-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Lock className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h4 className="font-bold text-emerald-300 text-xs">100% On-Device Privacy Guaranteed</h4>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Webcam frames are analyzed instantaneously in volatile RAM using client-side facial landmark geometry. No photos or video frames are ever recorded or uploaded.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* OpenCV / MediaPipe Engine Specs Tab */
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h2 className="text-base font-bold text-white flex items-center space-x-2">
                <Code2 className="w-5 h-5 text-emerald-400" />
                <span>Computer Vision & Landmark Engine Architecture</span>
              </h2>
              <p className="text-xs text-slate-400">MediaPipe 3D Face Mesh and Eye Aspect Ratio (EAR) blink detection algorithms.</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-mono">
              cvEngine.ts
            </span>
          </div>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 font-mono text-xs text-slate-300 overflow-x-auto leading-relaxed">
            <pre>{`// MediaPipe FaceMesh Multi-Point Distance & EAR Formulas (src/services/cvEngine.ts)
// Face landmarks: Top Forehead(10), Chin(152), Left Cheek(234), Right Cheek(454), Eyes(33, 263)
// Distance formula: (Base_Focal_Constant * Calibration_Factor) / Composite_Geo_Metric
// Classification Zones:
//   < 45 cm:   TOO CLOSE
//   45-50 cm:  CAUTION
//   50-70 cm:  IDEAL
//   70-85 cm:  ACCEPTABLE / FAR
//   > 85 cm:   TOO FAR

function calculateEAR(eyeLandmarks) {
    const v1 = dist3D(p2, p6);
    const v2 = dist3D(p3, p5);
    const horiz = dist3D(p1, p4);

    return (v1 + v2) / (2.0 * horiz);
}`}</pre>
          </div>
        </div>
      )}
    </div>
  );
};
