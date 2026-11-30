import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRightLeft, Loader2, Sparkles, X } from 'lucide-react';
import { InferenceBadge } from './InferenceBadge.jsx';

export function SubstitutePopover({
  ingredient,
  isOpen = false,
  onClose,
  onRequestSubstitute,
  isOnline = true,
  localAiStatus = 'unavailable',
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen || !ingredient || !onRequestSubstitute) {
      return undefined;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setResult(null);

    Promise.resolve(onRequestSubstitute(ingredient))
      .then((data) => {
        if (!cancelled) {
          setResult(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not find ingredient substitutes right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, ingredient, onRequestSubstitute]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={`Substitutes for ${ingredient}`}
      className="mt-2 rounded-xl border border-white/12 bg-[#1C1E22] p-3.5 shadow-xl shadow-black/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
            <ArrowRightLeft className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
            <span>Smart Swap for &ldquo;{ingredient}&rdquo;</span>
          </span>
          {result?.telemetry && <InferenceBadge telemetry={result.telemetry} compact />}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close substitute suggestions"
          className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {isLoading && (
        <div className="mt-2.5 flex items-center gap-2 text-xs text-zinc-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E89B4C]" aria-hidden="true" />
          <span>
            {localAiStatus === 'available'
              ? 'Querying on-device Gemini Nano...'
              : isOnline
                ? 'Finding pantry substitutes...'
                : 'Checking local AI availability...'}
          </span>
        </div>
      )}

      {!isLoading && error && (
        <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-2.5 py-2 text-xs text-[#F5B971]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!isLoading && !error && result && (
        <div className="mt-2.5 space-y-2">
          {Array.isArray(result.substitutes) && result.substitutes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {result.substitutes.map((sub, idx) => (
                <span
                  key={`${sub}-${idx}`}
                  className="inline-flex items-center rounded-lg border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-300"
                >
                  {sub}
                </span>
              ))}
            </div>
          )}

          {result.tip && (
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-zinc-400">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E89B4C]" aria-hidden="true" />
              <span>{result.tip}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default SubstitutePopover;
