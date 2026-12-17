import React, { useState, useEffect, useRef } from 'react';
import { Eye, AlertTriangle, RefreshCw, UserCheck, UserX } from 'lucide-react';
import { cvEngine, CVMetrics } from '../../services/cvEngine';
import { WebcamPreview } from './WebcamPreview';

export type FaceDetectionStatus = 'face_detected' | 'no_face' | 'camera_inactive' | 'loading' | 'error';

export interface FaceBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FaceDetectionResult {
  faceDetected: boolean;
  boundingBox: FaceBoundingBox | null;
  status: FaceDetectionStatus;
  estimatedDistanceCm: number;
  coverageRatio: number;
  brightnessLevel: number;
  headTiltAngleDeg: number;
}

interface FaceDetectorProps {
  onDetectionResult?: (result: FaceDetectionResult) => void;
  showBoundingBox?: boolean;
  showHUDStats?: boolean;
  className?: string;
  autoStart?: boolean;
}

export const FaceDetector: React.FC<FaceDetectorProps> = ({
  onDetectionResult,
  showBoundingBox = true,
  showHUDStats = true,
  className = '',
  autoStart = false,
}) => {
  const [detectionStatus, setDetectionStatus] = useState<FaceDetectionStatus>('camera_inactive');
  const [metrics, setMetrics] = useState<CVMetrics | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);

  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const onDetectionResultRef = useRef(onDetectionResult);
  onDetectionResultRef.current = onDetectionResult;

  const showBoundingBoxRef = useRef(showBoundingBox);
  showBoundingBoxRef.current = showBoundingBox;

  const handleStreamReady = (_stream: MediaStream, videoEl: HTMLVideoElement) => {
    videoElementRef.current = videoEl;
    setIsCameraActive(true);
    setDetectionStatus('loading');
  };

  const handleStreamStopped = () => {
    videoElementRef.current = null;
    setIsCameraActive(false);
    setDetectionStatus('camera_inactive');
    setMetrics(null);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  // Continuous frame detection loop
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

        // Run MediaPipe FaceMesh detection
        const currentMetrics = cvEngine.analyzeFrame(video, canvas);
        setMetrics(currentMetrics);

        const newStatus: FaceDetectionStatus = currentMetrics.faceDetected ? 'face_detected' : 'no_face';
        setDetectionStatus(newStatus);

        // Draw bounding box on overlay canvas
        if (overlayCanvas) {
          overlayCanvas.width = video.videoWidth || 640;
          overlayCanvas.height = video.videoHeight || 480;
          const ctx = overlayCanvas.getContext('2d');

          if (ctx) {
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

            if (showBoundingBoxRef.current && currentMetrics.faceDetected && currentMetrics.landmarks) {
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

              const isTooClose = currentMetrics.distanceStatus === 'too_close';
              const strokeColor = isTooClose ? '#ef4444' : '#10b981';

              // Bounding box rectangle
              ctx.strokeStyle = strokeColor;
              ctx.lineWidth = 3;
              ctx.roundRect(boxX, boxY, boxW, boxH, 16);
              ctx.stroke();

              // Banner tag on top of face
              ctx.fillStyle = isTooClose ? 'rgba(239, 68, 68, 0.9)' : 'rgba(16, 185, 129, 0.9)';
              ctx.roundRect(boxX, boxY - 30, boxW, 24, 6);
              ctx.fill();

              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 11px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(
                isTooClose ? '⚠️ TOO CLOSE (< 45cm)' : `FACE DETECTED (~${currentMetrics.estimatedDistanceCm}cm)`,
                boxX + boxW / 2,
                boxY - 13
              );
            }
          }
        }

        // Output structured result
        if (onDetectionResultRef.current) {
          onDetectionResultRef.current({
            faceDetected: currentMetrics.faceDetected,
            boundingBox: currentMetrics.faceDetected
              ? { x: 120, y: 80, width: 320, height: 320 }
              : null,
            status: newStatus,
            estimatedDistanceCm: currentMetrics.estimatedDistanceCm,
            coverageRatio: currentMetrics.faceCoverageRatio,
            brightnessLevel: currentMetrics.brightnessLevel,
            headTiltAngleDeg: currentMetrics.headTiltAngleDeg,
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

  const getStatusBadge = () => {
    switch (detectionStatus) {
      case 'face_detected':
        return { label: 'FACE DETECTED', icon: UserCheck, color: 'bg-emerald-500/90 text-slate-950' };
      case 'no_face':
        return { label: 'NO FACE DETECTED', icon: UserX, color: 'bg-amber-500/90 text-slate-950' };
      case 'loading':
        return { label: 'LOADING VISION MODEL...', icon: RefreshCw, color: 'bg-teal-500/90 text-slate-950' };
      case 'error':
        return { label: 'DETECTION ERROR', icon: AlertTriangle, color: 'bg-rose-500/90 text-white' };
      default:
        return { label: 'CAMERA INACTIVE', icon: Eye, color: 'bg-slate-800 text-slate-400 border border-slate-700' };
    }
  };

  const statusBadge = getStatusBadge();
  const StatusIcon = statusBadge.icon;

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

      {/* Detection Status Indicator Overlay */}
      <div className="absolute top-3 left-3 z-20">
        <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold flex items-center space-x-1.5 shadow-md ${statusBadge.color}`}>
          <StatusIcon className={`w-3.5 h-3.5 ${detectionStatus === 'loading' ? 'animate-spin' : ''}`} />
          <span>{statusBadge.label}</span>
        </span>
      </div>

      {/* Real-time Telemetry HUD Panel */}
      {showHUDStats && metrics && isCameraActive && (
        <div className="absolute bottom-3 left-3 z-20 bg-slate-900/85 backdrop-blur-md border border-slate-800 p-2.5 rounded-xl text-[10px] text-slate-300 space-y-1 shadow-lg">
          <div className="flex items-center justify-between space-x-4">
            <span className="text-slate-400">Estimated Distance:</span>
            <span className="font-bold text-emerald-400">~{metrics.estimatedDistanceCm} cm</span>
          </div>
          <div className="flex items-center justify-between space-x-4">
            <span className="text-slate-400">Face Coverage:</span>
            <span className="font-bold text-white">{(metrics.faceCoverageRatio * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between space-x-4">
            <span className="text-slate-400">Ambient Lighting:</span>
            <span className="font-bold text-teal-300">{metrics.brightnessLevel} / 255</span>
          </div>
        </div>
      )}
    </div>
  );
};
