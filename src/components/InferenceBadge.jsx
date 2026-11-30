import { Cpu, Cloud, RefreshCw } from 'lucide-react';

/**
 * Normalizes telemetry source values across firebase/ai and service responses.
 * @param {string | undefined} rawSource
 * @returns {'on-device' | 'cloud-fallback' | 'cloud'}
 */
function normalizeSource(rawSource) {
  if (rawSource === 'on-device' || rawSource === 'on_device') {
    return 'on-device';
  }
  if (rawSource === 'cloud-fallback') {
    return 'cloud-fallback';
  }
  return 'cloud';
}

const BADGE_VARIANTS = {
  'on-device': {
    label: 'On-Device',
    container: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
    dot: 'bg-emerald-400',
    Icon: Cpu,
  },
  'cloud-fallback': {
    label: 'Cloud Fallback',
    container: 'bg-indigo-500/12 text-indigo-300 border-indigo-500/25',
    dot: 'bg-indigo-400',
    Icon: RefreshCw,
  },
  cloud: {
    label: 'Cloud',
    container: 'bg-indigo-500/12 text-indigo-300 border-indigo-500/25',
    dot: 'bg-indigo-400',
    Icon: Cloud,
  },
};

export function InferenceBadge({ telemetry, compact = false, className = '' }) {
  if (!telemetry) {
    return null;
  }

  const source = normalizeSource(telemetry.source);
  const variant = BADGE_VARIANTS[source];
  const { Icon } = variant;
  const hasLatency = Number.isFinite(telemetry.latencyMs);
  const tooltip = telemetry.modelName ? `Model: ${telemetry.modelName}` : variant.label;

  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium tracking-tight ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${variant.container} ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${variant.dot}`} aria-hidden="true" />
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" />
      <span>{variant.label}</span>
      {hasLatency && (
        <span className="font-mono text-[11px] opacity-80 tabular-nums">
          {Math.round(telemetry.latencyMs)} ms
        </span>
      )}
    </span>
  );
}

export default InferenceBadge;
