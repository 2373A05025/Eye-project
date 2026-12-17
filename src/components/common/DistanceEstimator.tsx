import React, { useState, useEffect, useRef } from 'react';
import { Compass, Info } from 'lucide-react';
import { cvEngine, CVMetrics } from '../../services/cvEngine';
import { WebcamPreview } from './WebcamPreview';

export type DistanceStatus = 'optimal' | 'too_close' | 'too_far' | 'unable_to_estimate';

export interface DistanceEstimationResult {
  distanceStatus: DistanceStatus;
  estimatedDistanceCm: number;
  faceCoverageRatio: number;
  faceDetected: boolean;
  warningActive: boolean;
  statusMessage: string;
}

interface DistanceEstimatorProps {
  onDistanceResult?: (result: DistanceEstimationResult) => void;
  onDistanceWarning?: () => void;
  sensitivityRatio?: number;
  showMeterGauge?: boolean;
  showHUDOverlay?: boolean;
  className?: string;
  autoStart?: boolean;
}

export const DistanceEstimator: React.FC<DistanceEstimatorProps> = ({
  onDistanceResult,
  onDistanceWarning,
  sensitivityRatio = 0.32,
  showMeterGauge = true,
  showHUDOverlay = true,
  className = '',
  autoStart = false,
}) => {
  const [metrics, setMetrics] = useState<CVMetrics | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [smoothedDistance, setSmoothedDistance] = useState<number>(60);

  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const onDistanceResultRef = useRef(onDistanceResult);
  onDistanceResultRef.current = onDistanceResult;

  const onDistanceWarningRef = useRef(onDistanceWarning);
  onDistanceWarningRef.current = onDistanceWarning;

  const sensitivityRatioRef = useRef(sensitivityRatio);
  sensitivityRatioRef.current = sensitivityRatio;

  const showHUDOverlayRef = useRef(showHUDOverlay);
  showHUDOverlayRef.current = showHUDOverlay;

  const lastWarningTimeRef = useRef<number>(0);

  const handleStreamReady = (_stream: MediaStream, videoEl: HTMLVideoElement) => {
    videoElementRef.current = videoEl;
    setIsCameraActive(true);
  };

  const handleStreamStopped = () => {
    videoElementRef.current = null;
    setIsCameraActive(false);
    setMetrics(null);
    setSmoothedDistance(60);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  // Continuous distance estimation loop
  useEffect(() => {
    if (!isCameraActive) return;

    let isSubscribed = true;

    const processFrameLoop = () => {
      if (!isSubscribed) return;

      const video = videoElementRef.current;
      const canvas = analysisCanvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;

      if (video && video.readyState >= 2) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;

        // Run frame analysis
        const currentMetrics = cvEngine.analyzeFrame(video, canvas, sensitivityRatioRef.current);
        setMetrics(currentMetrics);

        if (currentMetrics.faceDetected) {
          setSmoothedDistance(currentMetrics.estimatedDistanceCm);
        }

        // Determine status
        let distStatus: DistanceStatus = 'unable_to_estimate';
        let statusMsg = 'No face detected in camera view.';
        let warning = false;

        if (!currentMetrics.faceDetected) {
          distStatus = 'unable_to_estimate';
          statusMsg = 'Position your face in the camera view for distance tracking.';
        } else if (currentMetrics.estimatedDistanceCm < 45) {
          distStatus = 'too_close';
          statusMsg = 'Too Close (< 45cm)! Move back to prevent ocular strain.';
          warning = true;

          // Trigger warning callback (debounced to once every 10s)
          const now = Date.now();
          if (now - lastWarningTimeRef.current > 10000) {
            lastWarningTimeRef.current = now;
            if (onDistanceWarningRef.current) {
              onDistanceWarningRef.current();
            }
          }
        } else if (currentMetrics.estimatedDistanceCm > 85) {
          distStatus = 'too_far';
          statusMsg = 'Far Viewing Distance (> 85cm). Ensure comfortable text size.';
        } else {
          distStatus = 'optimal';
          statusMsg = 'Optimal Ergonomic Distance (50 - 70 cm).';
        }

        // Draw Canvas Overlay
        if (overlayCanvas) {
          overlayCanvas.width = video.videoWidth || 640;
          overlayCanvas.height = video.videoHeight || 480;
          const ctx = overlayCanvas.getContext('2d');

          if (ctx) {
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

            if (showHUDOverlayRef.current && currentMetrics.faceDetected && currentMetrics.landmarks) {
              const w = overlayCanvas.width;
              const h = overlayCanvas.height;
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

              const boxColor = distStatus === 'too_close' ? '#ef4444' : distStatus === 'too_far' ? '#f59e0b' : '#10b981';

              ctx.strokeStyle = boxColor;
              ctx.lineWidth = 3;
              ctx.roundRect(boxX, boxY, boxW, boxH, 16);
              ctx.stroke();

              ctx.fillStyle = boxColor;
              ctx.roundRect(boxX, boxY - 30, boxW, 24, 6);
              ctx.fill();

              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 11px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(
                `~${currentMetrics.estimatedDistanceCm} cm | ${distStatus === 'too_close' ? 'MOVE BACK!' : distStatus === 'too_far' ? 'TOO FAR' : 'OPTIMAL'}`,
                boxX + boxW / 2,
                boxY - 13
              );
            }
          }
        }

        // Emit structured result to parent
        if (onDistanceResultRef.current) {
          onDistanceResultRef.current({
            distanceStatus: distStatus,
            estimatedDistanceCm: currentMetrics.estimatedDistanceCm,
            faceCoverageRatio: currentMetrics.faceCoverageRatio,
            faceDetected: currentMetrics.faceDetected,
            warningActive: warning,
            statusMessage: statusMsg,
          });
        }
      }

      animationFrameRef.current = requestAnimationFrame(processFrameLoop);
    };

    animationFrameRef.current = requestAnimationFrame(processFrameLoop);

    return () => {
      isSubscribed = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [isCameraActive]);

  const getStatusMeta = () => {
    if (!isCameraActive) return { label: 'CAMERA INACTIVE', bg: 'bg-slate-800 text-slate-400 border-slate-700' };
    if (!metrics?.faceDetected) return { label: 'UNABLE TO ESTIMATE (NO FACE)', bg: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
    if (smoothedDistance < 45) return { label: 'TOO CLOSE (< 45cm) ⚠️', bg: 'bg-rose-500 text-white font-extrabold shadow-lg shadow-rose-500/30 animate-pulse' };
    if (smoothedDistance > 85) return { label: 'TOO FAR (> 85cm)', bg: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
    return { label: 'OPTIMAL DISTANCE (50 - 70cm) ✅', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 font-bold' };
  };

  const statusMeta = getStatusMeta();

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 shadow-xl ${className}`}>
      <WebcamPreview
        autoStart={autoStart}
        onStreamReady={handleStreamReady}
        onStreamStopped={handleStreamStopped}
        className="w-full h-full min-h-[300px]"
        showControls={true}
        overlayContent={
          <canvas
            ref={overlayCanvasRef}
            className="w-full h-full object-cover pointer-events-none"
          />
        }
      />

      {/* Top Left Status Badge */}
      <div className="absolute top-3 left-3 z-20">
        <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold flex items-center space-x-1.5 shadow-md border ${statusMeta.bg}`}>
          <Compass className="w-3.5 h-3.5" />
          <span>{statusMeta.label}</span>
        </span>
      </div>

      {/* Distance Meter Gauge & Non-Medical Disclaimer */}
      {showMeterGauge && metrics && isCameraActive && (
        <div className="absolute bottom-3 left-3 right-3 z-20 bg-slate-900/90 backdrop-blur-md border border-slate-800 p-3.5 rounded-xl shadow-xl space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2">
              <span className="text-slate-400 font-medium">Estimated Viewing Distance:</span>
              <span className="text-base font-extrabold text-white">~{smoothedDistance} cm</span>
            </div>

            <div className="flex items-center space-x-1 text-[10px] text-slate-400">
              <Info className="w-3 h-3 text-teal-400 shrink-0" />
              <span>Approximate Ergonomic Estimate (Non-Medical)</span>
            </div>
          </div>

          {/* Visual Meter Bar (0 - 120 cm) */}
          <div className="space-y-1">
            <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden border border-slate-800 relative">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  smoothedDistance < 45
                    ? 'bg-rose-500'
                    : smoothedDistance > 85
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                }`}
                style={{ width: `${Math.min(100, (smoothedDistance / 120) * 100)}%` }}
              />
              <div className="absolute top-0 bottom-0 left-[41.6%] width-[16.6%] bg-emerald-500/20 border-x border-emerald-500/40 pointer-events-none" />
            </div>

            <div className="flex justify-between text-[9px] text-slate-500 font-semibold px-0.5">
              <span>0 cm (Too Close)</span>
              <span className="text-emerald-400">Optimal Zone (50 - 70 cm)</span>
              <span>120 cm (Far)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
