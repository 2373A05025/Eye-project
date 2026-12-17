import React, { useState, useEffect, useRef } from 'react';
import { Camera, VideoOff, AlertTriangle, ShieldCheck, RefreshCw, Lock } from 'lucide-react';

export type CameraStatus = 'inactive' | 'requesting' | 'active' | 'permission_denied' | 'unavailable' | 'error';

interface WebcamPreviewProps {
  onStreamReady?: (stream: MediaStream, videoElement: HTMLVideoElement) => void;
  onStreamStopped?: () => void;
  className?: string;
  showControls?: boolean;
  autoStart?: boolean;
  overlayContent?: React.ReactNode;
}

export const WebcamPreview: React.FC<WebcamPreviewProps> = ({
  onStreamReady,
  onStreamStopped,
  className = '',
  showControls = true,
  autoStart = false,
  overlayContent,
}) => {
  const [status, setStatus] = useState<CameraStatus>('inactive');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('inactive');
    setErrorMessage(null);
    if (onStreamStopped) {
      onStreamStopped();
    }
  };

  const startCamera = async () => {
    stopCamera();
    setStatus('requesting');
    setErrorMessage(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser mediaDevices API not supported on this browser/environment.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setStatus('active');
      if (onStreamReady && videoRef.current) {
        onStreamReady(stream, videoRef.current);
      }
    } catch (err: any) {
      console.warn('Webcam permission / hardware error:', err);
      let userFriendlyMsg = 'Could not initialize camera.';

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setStatus('permission_denied');
        userFriendlyMsg = 'Camera permission was denied. Please enable camera access in your browser settings.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setStatus('unavailable');
        userFriendlyMsg = 'No camera hardware detected on this device.';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setStatus('error');
        userFriendlyMsg = 'Camera is currently in use by another application.';
      } else {
        setStatus('error');
        userFriendlyMsg = err.message || 'Camera initialization error.';
      }

      setErrorMessage(userFriendlyMsg);
    }
  };

  useEffect(() => {
    if (autoStart) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center ${className}`}>
      {/* Video Stream */}
      <video
        ref={videoRef}
        playsInline
        muted
        className={`w-full h-full object-cover transform -scale-x-100 ${status === 'active' ? 'block' : 'hidden'}`}
      />

      {/* Overlay Content */}
      {status === 'active' && overlayContent && (
        <div className="absolute inset-0 pointer-events-none">{overlayContent}</div>
      )}

      {/* Inactive State Placeholder */}
      {status === 'inactive' && (
        <div className="p-8 text-center space-y-3">
          <div className="p-4 rounded-full bg-slate-900 border border-slate-800 text-slate-500 inline-block">
            <Camera className="w-8 h-8" />
          </div>
          <h4 className="text-sm font-bold text-white">Camera Offline</h4>
          <p className="text-xs text-slate-400 max-w-xs">
            Start the camera to enable live vision analytics and 100% on-device posture monitoring.
          </p>
        </div>
      )}

      {/* Requesting Permission State */}
      {status === 'requesting' && (
        <div className="p-8 text-center space-y-3 animate-pulse">
          <div className="p-4 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 inline-block animate-spin">
            <RefreshCw className="w-8 h-8" />
          </div>
          <h4 className="text-sm font-bold text-white">Requesting Camera Access...</h4>
          <p className="text-xs text-slate-400 max-w-xs">
            Please click "Allow" in your browser popup to enable local webcam preview.
          </p>
        </div>
      )}

      {/* Error / Permission Denied States */}
      {(status === 'permission_denied' || status === 'unavailable' || status === 'error') && (
        <div className="p-6 text-center space-y-3 max-w-sm">
          <div className="p-3.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 inline-block">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-bold text-rose-300">
            {status === 'permission_denied' ? 'Camera Permission Denied' : 'Camera Unavailable'}
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">{errorMessage}</p>
          <button
            onClick={startCamera}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 transition inline-flex items-center space-x-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Status Badge Indicator */}
      <div className="absolute top-3 left-3 z-10">
        {status === 'active' && (
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-slate-950 text-[10px] font-extrabold flex items-center space-x-1.5 shadow-md">
            <span className="w-2 h-2 rounded-full bg-slate-950 animate-ping inline-block" />
            <span>LIVE CAMERA ACTIVE</span>
          </span>
        )}
        {status === 'requesting' && (
          <span className="px-2.5 py-1 rounded-full bg-amber-500/90 text-slate-950 text-[10px] font-extrabold flex items-center space-x-1.5">
            <span>REQUESTING PERMISSION...</span>
          </span>
        )}
        {status === 'inactive' && (
          <span className="px-2.5 py-1 rounded-full bg-slate-800/90 text-slate-300 text-[10px] font-semibold border border-slate-700">
            CAMERA INACTIVE
          </span>
        )}
      </div>

      {/* Controls Bar */}
      {showControls && (
        <div className="absolute bottom-3 right-3 z-10 flex items-center space-x-2">
          {status === 'active' ? (
            <button
              onClick={stopCamera}
              className="px-3 py-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-600 text-white text-xs font-bold shadow-lg transition flex items-center space-x-1.5"
            >
              <VideoOff className="w-3.5 h-3.5" />
              <span>Stop Camera</span>
            </button>
          ) : (
            <button
              onClick={startCamera}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shadow-lg transition flex items-center space-x-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Start Camera</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
