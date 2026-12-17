import React, { useState, useEffect, useRef } from 'react';
import { Eye } from 'lucide-react';
import { cvEngine, CVMetrics } from '../../services/cvEngine';
import { WebcamPreview } from './WebcamPreview';

export type EyeState = 'open' | 'closed' | 'blinking' | 'unknown';

export interface BlinkDetectionResult {
  eyeState: EyeState;
  leftEAR: number;
  rightEAR: number;
  avgEAR: number;
  blinkCount: number;
  blinksPerMinute: number;
  isBlinking: boolean;
  prolongedClosure: boolean;
  faceDetected: boolean;
}

interface BlinkDetectorProps {
  onBlinkResult?: (result: BlinkDetectionResult) => void;
  showVisualOverlay?: boolean;
  showTelemetryPanel?: boolean;
  className?: string;
  autoStart?: boolean;
}

export const BlinkDetector: React.FC<BlinkDetectorProps> = ({
  onBlinkResult,
  showVisualOverlay = true,
  showTelemetryPanel = true,
  className = '',
  autoStart = false,
}) => {
  const [metrics, setMetrics] = useState<CVMetrics | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [eyeState, setEyeState] = useState<EyeState>('unknown');

  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const onBlinkResultRef = useRef(onBlinkResult);
  onBlinkResultRef.current = onBlinkResult;

  const showVisualOverlayRef = useRef(showVisualOverlay);
  showVisualOverlayRef.current = showVisualOverlay;

  const handleStreamReady = (_stream: MediaStream, videoEl: HTMLVideoElement) => {
    videoElementRef.current = videoEl;
    setIsCameraActive(true);
  };

  const handleStreamStopped = () => {
    videoElementRef.current = null;
    setIsCameraActive(false);
    setMetrics(null);
    setEyeState('unknown');
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  // Continuous frame blink detection loop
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

        // Run EAR & Blink detection algorithm
        const currentMetrics = cvEngine.analyzeFrame(video, canvas);
        setMetrics(currentMetrics);

        // Evaluate Eye State
        let currentEyeState: EyeState = 'unknown';
        if (!currentMetrics.faceDetected) {
          currentEyeState = 'unknown';
        } else if (currentMetrics.isBlinking) {
          currentEyeState = 'blinking';
        } else if (currentMetrics.eyeState === 'closed') {
          currentEyeState = 'closed';
        } else {
          currentEyeState = 'open';
        }
        setEyeState(currentEyeState);

        // Draw Eye Landmark Highlights on Overlay
        if (overlayCanvas) {
          overlayCanvas.width = video.videoWidth || 640;
          overlayCanvas.height = video.videoHeight || 480;
          const ctx = overlayCanvas.getContext('2d');

          if (ctx) {
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

            if (showVisualOverlayRef.current && currentMetrics.faceDetected && currentMetrics.landmarks) {
              const w = overlayCanvas.width;
              const h = overlayCanvas.height;
              const lm = currentMetrics.landmarks;

              // Mirror X coordinates for eye dots to align with -scale-x-100 video
              const leftPt = lm[159] ? { x: (1 - lm[159].x) * w, y: lm[159].y * h } : { x: w * 0.62, y: h * 0.38 };
              const rightPt = lm[386] ? { x: (1 - lm[386].x) * w, y: lm[386].y * h } : { x: w * 0.38, y: h * 0.38 };

              const eyeColor = currentMetrics.isBlinking ? '#f59e0b' : currentEyeState === 'closed' ? '#ef4444' : '#10b981';

              [leftPt, rightPt].forEach((pt) => {
                ctx.fillStyle = eyeColor;
                ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fill();

                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2); ctx.stroke();
              });
            }
          }
        }

        // Emit structured result to parent
        if (onBlinkResultRef.current) {
          onBlinkResultRef.current({
            eyeState: currentEyeState,
            leftEAR: currentMetrics.leftEAR,
            rightEAR: currentMetrics.rightEAR,
            avgEAR: currentMetrics.eyeAspectRatio,
            blinkCount: currentMetrics.blinkCount,
            blinksPerMinute: currentMetrics.blinksPerMinute,
            isBlinking: currentMetrics.isBlinking,
            prolongedClosure: currentMetrics.eyeState === 'closed',
            faceDetected: currentMetrics.faceDetected,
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

  const getEyeStateMeta = () => {
    if (!isCameraActive) return { label: 'CAMERA INACTIVE', bg: 'bg-slate-800 text-slate-400 border-slate-700' };
    if (!metrics?.faceDetected) return { label: 'NO FACE IN VIEW', bg: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
    if (eyeState === 'blinking') return { label: '✨ BLINK DETECTED (+1)', bg: 'bg-amber-500 text-slate-950 font-bold animate-bounce' };
    if (eyeState === 'closed') return { label: '🙈 EYES CLOSED', bg: 'bg-rose-500/20 text-rose-300 border-rose-500/30' };
    return { label: '👀 EYES OPEN & TRACKING', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
  };

  const stateMeta = getEyeStateMeta();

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

      {/* Top Left Eye State Badge */}
      <div className="absolute top-3 left-3 z-20">
        <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold flex items-center space-x-1.5 shadow-md border ${stateMeta.bg}`}>
          <Eye className="w-3.5 h-3.5" />
          <span>{stateMeta.label}</span>
        </span>
      </div>

      {/* Real-time Telemetry Panel */}
      {showTelemetryPanel && metrics && isCameraActive && (
        <div className="absolute bottom-3 left-3 right-3 z-20 bg-slate-900/85 backdrop-blur-md border border-slate-800 p-3 rounded-xl shadow-xl flex items-center justify-between text-xs">
          <div className="flex items-center space-x-4">
            <div>
              <span className="text-[10px] text-slate-400 font-medium block">Total Blinks</span>
              <span className="text-lg font-extrabold text-amber-400">{metrics.blinkCount}</span>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div>
              <span className="text-[10px] text-slate-400 font-medium block">Rolling BPM</span>
              <span className="text-lg font-extrabold text-white">{metrics.blinksPerMinute} <span className="text-[10px] font-normal text-slate-400">/ min</span></span>
            </div>
            <div className="h-6 w-px bg-slate-800 hidden sm:block" />
            <div className="hidden sm:block">
              <span className="text-[10px] text-slate-400 font-medium block">Eye Aspect Ratio (EAR)</span>
              <span className="text-xs font-bold text-teal-300">{metrics.eyeAspectRatio}</span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-slate-400 font-medium block">Dry Eye Risk</span>
            <span className={`text-[11px] font-bold ${metrics.blinksPerMinute < 10 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {metrics.blinksPerMinute < 10 ? 'Low Blink Rate' : 'Normal (12-18)'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
