import React from 'react';
import { CheckCircle2, AlertTriangle, Droplets, Coffee, Sparkles, X } from 'lucide-react';
import { InAppNotification } from '../types';

interface NotificationToastProps {
  notification: InAppNotification | null;
  onClose: () => void;
  onNavigate?: (tab: string) => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({
  notification,
  onClose,
  onNavigate,
}) => {
  if (!notification) return null;

  const getIcon = () => {
    switch (notification.type) {
      case 'water': return <Droplets className="w-5 h-5 text-cyan-400" />;
      case 'break': return <Coffee className="w-5 h-5 text-amber-400" />;
      case 'distance': return <AlertTriangle className="w-5 h-5 text-rose-400" />;
      case 'streak': return <Sparkles className="w-5 h-5 text-amber-400" />;
      default: return <CheckCircle2 className="w-5 h-5 text-emerald-400" />;
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-5 fade-in duration-300">
      <div className="flex items-start space-x-3">
        <div className="p-2 rounded-xl bg-slate-800 border border-slate-700">
          {getIcon()}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-xs font-bold text-white tracking-tight">{notification.title}</h4>
          <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{notification.message}</p>
          {notification.actionTab && onNavigate && (
            <button
              onClick={() => {
                onNavigate(notification.actionTab!);
                onClose();
              }}
              className="text-[10px] text-emerald-400 font-semibold hover:underline mt-1.5 inline-block"
            >
              {notification.actionLabel || 'View Now'} →
            </button>
          )}
        </div>
        <button
          onClick={onClose}
          className="text-slate-500 hover:text-slate-300 p-1 rounded-lg transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
