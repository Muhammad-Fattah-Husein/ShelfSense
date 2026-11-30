import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  Camera,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Loader2,
  Trash2,
} from 'lucide-react';
import { InferenceBadge } from './InferenceBadge.jsx';

function formatSavedDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function SavedCookbookView({
  recipes = [],
  isLoading = false,
  error = null,
  isOnline = true,
  isFirebaseConfigured = false,
  onRemoveRecipe,
  removingId = null,
  onSwitchToScan,
}) {
  return (
    <section aria-labelledby="cookbook-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#141518] p-5 sm:p-6 shadow-xl shadow-black/25">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              id="cookbook-heading"
              className="text-lg font-semibold tracking-tight text-zinc-50"
            >
              Saved Cookbook
            </h1>
            <span className="inline-flex items-center rounded-full border border-[#E89B4C]/30 bg-[#E89B4C]/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#FDE68A]">
              {recipes.length} Saved
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Persisted in Cloud Firestore with IndexedDB offline persistence so you can cook anywhere.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Offline Cache Ready</span>
          </span>
        </div>
      </div>

      {!isFirebaseConfigured && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-4 py-3 text-xs text-[#F5B971]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Firebase configuration is not set in environment variables. Recipes saved in this session remain in local browser memory until Firebase is configured.
          </span>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            You are offline. Viewing cached recipes from IndexedDB; any changes will sync automatically when reconnected.
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-4 py-3 text-xs text-[#F5B971]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#141518] py-14 text-sm text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E89B4C]" aria-hidden="true" />
          <span>Loading saved cookbook...</span>
        </div>
      ) : recipes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#141518] px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#1C1E22]">
            <Bookmark className="h-5 w-5 text-[#E89B4C]" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-100">
            Your cookbook is empty
          </h2>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
            Scan a fridge photo to generate an instant Quick Rescue recipe or Cloud Chef Mode recipes, then save your favorites here.
          </p>
          {onSwitchToScan && (
            <button
              type="button"
              onClick={onSwitchToScan}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#E89B4C] px-4 py-2 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#F0AD64] cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Scan Your Fridge</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {recipes.map((recipe) => {
            const isRemoving = removingId === recipe.id;
            const savedDate = formatSavedDate(recipe.createdAt);
            const missingItems = Array.isArray(recipe.missingPantryItems)
              ? recipe.missingPantryItems
              : [];

            return (
              <article
                key={recipe.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#141518] p-5 shadow-xl shadow-black/25"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {recipe.dietTag && (
                        <span className="inline-flex items-center rounded-full border border-indigo-500/25 bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                          {recipe.dietTag}
                        </span>
                      )}
                      {recipe.inferenceSource && (
                        <InferenceBadge
                          telemetry={{ source: recipe.inferenceSource }}
                          compact
                        />
                      )}
                    </div>

                    {savedDate && (
                      <span className="font-mono text-[11px] text-zinc-500">
                        {savedDate}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3 text-base font-semibold tracking-tight text-zinc-50">
                    {recipe.title}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    {recipe.prepTime && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>{recipe.prepTime}</span>
                      </span>
                    )}
                    {recipe.calories && (
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
                        <span>{recipe.calories}</span>
                      </span>
                    )}
                  </div>

                  {Array.isArray(recipe.detectedFrom) && recipe.detectedFrom.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Detected From Scan
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {recipe.detectedFrom.map((item, idx) => (
                          <span
                            key={`${item}-${idx}`}
                            className="rounded-md border border-white/10 bg-[#101114] px-2 py-0.5 text-[11px] text-zinc-300"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {missingItems.length > 0 && (
                    <div className="mt-3 flex items-start gap-1.5 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-3 py-2 text-xs text-[#F5B971]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Missing pantry items: {missingItems.join(', ')}</span>
                    </div>
                  )}

                  {Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0 && (
                    <div className="mt-3.5 border-t border-white/10 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Ingredients
                      </p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {recipe.ingredients.map((item, idx) => (
                          <li
                            key={`${item}-${idx}`}
                            className="rounded-lg border border-white/10 bg-[#1C1E22] px-2.5 py-0.5 text-xs text-zinc-200"
                          >
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {Array.isArray(recipe.steps) && recipe.steps.length > 0 && (
                    <div className="mt-3.5 border-t border-white/10 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Cooking Steps
                      </p>
                      <ol className="mt-2 space-y-1.5">
                        {recipe.steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs leading-relaxed text-zinc-200"
                          >
                            <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E89B4C]/18 font-mono text-[10px] font-semibold text-[#FDE68A]">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                {onRemoveRecipe && (
                  <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={() => onRemoveRecipe(recipe.id)}
                      disabled={isRemoving}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1C1E22] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-[#E89B4C]/40 hover:bg-[#E89B4C]/12 hover:text-[#F5B971] disabled:opacity-50 cursor-pointer"
                    >
                      {isRemoving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isRemoving ? 'Removing...' : 'Remove'}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default SavedCookbookView;
