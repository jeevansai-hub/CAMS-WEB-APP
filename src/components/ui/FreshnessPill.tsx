import React from 'react';
import { RefreshCw, Pause, Play, WifiOff, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

export type FreshnessStatus = 'live' | 'delayed' | 'stale' | 'partial' | 'disconnected';

interface FreshnessPillProps {
  status: FreshnessStatus;
  lastUpdatedLabel: string;
  paused?: boolean;
  onRefresh?: () => void;
  onTogglePause?: () => void;
}

const STATUS_CONFIG: Record<
  FreshnessStatus,
  { label: string; bg: string; text: string; border: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  live: {
    label: 'Live',
    bg: 'bg-success-container',
    text: 'text-success',
    border: 'border-success/35',
    Icon: CheckCircle2,
  },
  delayed: {
    label: 'Delayed',
    bg: 'bg-warning-container',
    text: 'text-warning',
    border: 'border-warning/35',
    Icon: Clock,
  },
  stale: {
    label: 'Stale · Approvals Disabled',
    bg: 'bg-error-container',
    text: 'text-error',
    border: 'border-error/35',
    Icon: AlertTriangle,
  },
  partial: {
    label: 'Partial Scope',
    bg: 'bg-warning-container',
    text: 'text-warning',
    border: 'border-warning/35',
    Icon: AlertTriangle,
  },
  disconnected: {
    label: 'Disconnected',
    bg: 'bg-error-container',
    text: 'text-error',
    border: 'border-error/35',
    Icon: WifiOff,
  },
};

export const FreshnessPill: React.FC<FreshnessPillProps> = ({
  status,
  lastUpdatedLabel,
  paused = false,
  onRefresh,
  onTogglePause,
}) => {
  const cfg = STATUS_CONFIG[status];
  const StatusIcon = cfg.Icon;

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[12px] font-label font-semibold ${cfg.bg} ${cfg.text} ${cfg.border}`}
      >
        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
        <span>{cfg.label}</span>
        <span className="font-mono text-[11px] opacity-80 tabular-nums">
          · {lastUpdatedLabel}
        </span>
      </span>

      {onTogglePause && (
        <button
          type="button"
          onClick={onTogglePause}
          aria-label={paused ? 'Resume live updates' : 'Pause live updates'}
          className="min-h-[36px] px-2.5 rounded-lg border border-outline bg-surface hover:bg-surface-variant text-on-surface-variant font-label text-[11px] inline-flex items-center gap-1 transition-colors"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{paused ? 'Resume' : 'Pause'}</span>
        </button>
      )}

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh department data"
          className="min-h-[36px] px-2.5 rounded-lg border border-outline bg-surface hover:bg-primary-container text-primary font-label text-[11px] inline-flex items-center gap-1 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      )}
    </div>
  );
};
