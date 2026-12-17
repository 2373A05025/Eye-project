import React, { useState, useRef, useEffect } from 'react';
import { Camera, ZoomIn, ZoomOut, RotateCcw, Check, X, AlertTriangle, RefreshCw } from 'lucide-react';

interface AvatarCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  onClose: () => void;
  onSave: (croppedBase64: string) => Promise<void>;
}

export const AvatarCropModal: React.FC<AvatarCropModalProps> = ({
  isOpen,
  imageSrc,
  onClose,
  onSave,
}) => {
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    setZoom(1);
    setErrorMsg(null);
    setSaving(false);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageSrc;
    img.onload = () => {
      imgRef.current = img;
      drawCanvas(1);
    };
  }, [isOpen, imageSrc]);

  const drawCanvas = (zoomVal: number) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 280;
    canvas.width = size;
    canvas.height = size;

    ctx.clearRect(0, 0, size, size);

    // Draw circular clip path
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();

    // Fill background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    // Center & scale image
    const minDim = Math.min(img.width, img.height);
    const aspect = img.width / img.height;

    let drawW = size * zoomVal;
    let drawH = size * zoomVal;

    if (aspect > 1) {
      drawW = size * aspect * zoomVal;
    } else {
      drawH = (size / aspect) * zoomVal;
    }

    const drawX = (size - drawW) / 2;
    const drawY = (size - drawH) / 2;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
  };

  const handleZoomChange = (newZoom: number) => {
    const z = Math.max(1, Math.min(3, newZoom));
    setZoom(z);
    drawCanvas(z);
  };

  const handleConfirmSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setSaving(true);
    setErrorMsg(null);

    try {
      const base64Data = canvas.toDataURL('image/png', 0.92);
      await onSave(base64Data);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update profile picture');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-8 text-center space-y-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-1">
            <Camera className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-white">Adjust Profile Picture</h2>
          <p className="text-xs text-slate-400">Position and zoom your photo to fit the circular profile frame.</p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Circular Canvas Preview */}
        <div className="flex flex-col items-center justify-center py-2">
          <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-full border-4 border-emerald-500/40 p-1 bg-slate-950 shadow-xl shadow-emerald-500/10 overflow-hidden flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </div>

        {/* Zoom Controls Slider */}
        <div className="space-y-2 px-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center space-x-1">
              <ZoomOut className="w-3.5 h-3.5" />
              <span>Zoom Out</span>
            </span>
            <span className="font-semibold text-emerald-400">{zoom.toFixed(1)}x</span>
            <span className="flex items-center space-x-1">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Zoom In</span>
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end space-x-3 pt-2">
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmSave}
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/20 hover:brightness-110 transition flex items-center space-x-2 disabled:opacity-50"
          >
            {saving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save Profile Picture</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
