import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  badgeText?: string;
  badgeColor?: string;
  progressPercent?: number;
  progressColor?: string;
  description?: string;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subValue,
  icon: Icon,
  iconColor = 'text-emerald-400',
  iconBg = 'bg-emerald-500/10 border-emerald-500/20',
  badgeText,
  badgeColor = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  progressPercent,
  progressColor = 'bg-gradient-to-r from-teal-500 to-emerald-400',
  description,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`group rounded-2xl bg-slate-900/90 border border-slate-800 p-5 shadow-lg transition-all ${
        onClick ? 'cursor-pointer hover:border-slate-700 hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400">{title}</span>
        <div className={`p-2 rounded-xl border ${iconBg} ${iconColor}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between">
        <div className="flex items-baseline space-x-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">{value}</span>
          {subValue && <span className="text-xs text-slate-400">{subValue}</span>}
        </div>
        {badgeText && (
          <span className={`text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-medium border ${badgeColor}`}>
            {badgeText}
          </span>
        )}
      </div>

      {progressPercent !== undefined && (
        <div className="w-full bg-slate-800 h-2 rounded-full mt-3 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
            style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
          />
        </div>
      )}

      {description && <p className="text-[11px] text-slate-400 mt-2 line-clamp-1">{description}</p>}
    </div>
  );
};
