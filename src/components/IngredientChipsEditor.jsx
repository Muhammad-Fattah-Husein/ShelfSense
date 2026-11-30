import { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Gauge,
  Loader2,
  Plus,
  Sparkles,
  Users,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import { InferenceBadge } from './InferenceBadge.jsx';

const PANTRY_STAPLES = ['salt', 'olive oil', 'garlic', 'black pepper'];

function getStepIcon(stepText = '', index = 0, total = 1) {
  const lower = String(stepText).toLowerCase();
  if (index === total - 1 && total > 1) return CheckCircle2;
  if (/(heat|cook|saut|fry|simmer|boil|roast|bake|sear|toast)/.test(lower)) return Flame;
  if (/(minute|min|rest|marinate|chill|wait|cool)/.test(lower)) return Clock;
  const fallbackIcons = [Utensils, Flame, Clock, CheckCircle2];
  return fallbackIcons[index % fallbackIcons.length];
}

export function IngredientChipsEditor({
  ingredients = [],
  onRemoveIngredient,
  onAddIngredient,
  quickRecipe = null,
  scanTelemetry = null,
  noIngredientsMessage = null,
  dietFilters = ['Any', 'Under 15 Min', 'High-Protein', 'Vegetarian', 'Budget'],
  selectedDiet = 'Any',
  onSelectDiet,
  onGenerateChefRecipes,
  isGeneratingChef = false,
  isOnline = true,
  chefError = null,
  onSaveRecipe,
  isRecipeSaved,
  savingRecipeTitle = null,
}) {
  const [draftIngredient, setDraftIngredient] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleaned = draftIngredient.trim();
    if (!cleaned) return;
    onAddIngredient?.(cleaned);
    setDraftIngredient('');
  };

  const normalizedSet = new Set(ingredients.map((item) => item.toLowerCase().trim()));
  const quickRecipeSaved = quickRecipe ? Boolean(isRecipeSaved?.(quickRecipe.title)) : false;
  const isSavingQuick = Boolean(quickRecipe && savingRecipeTitle === quickRecipe.title);

  return (
    <section
      aria-labelledby="ingredients-heading"
      className="space-y-5"
    >
      <div className="rounded-2xl border border-white/10 bg-[#141518] p-5 sm:p-6 shadow-xl shadow-black/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="ingredients-heading"
              className="text-base font-semibold tracking-tight text-zinc-100"
            >
              Detected Ingredients &amp; Pantry Staples
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Remove false detections or add pantry basics before generating Chef Mode recipes.
            </p>
          </div>
          {scanTelemetry && <InferenceBadge telemetry={scanTelemetry} />}
        </div>

        {noIngredientsMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-3.5 py-2.5 text-xs text-[#F5B971]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{noIngredientsMessage}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {ingredients.length > 0 ? (
            ingredients.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#1C1E22] py-1.5 pl-3 pr-2 text-xs font-medium text-zinc-100"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E89B4C]" aria-hidden="true" />
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => onRemoveIngredient?.(idx)}
                  aria-label={`Remove ${item}`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100 cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))
          ) : (
            <p className="text-xs italic text-zinc-400">
              No ingredients listed yet. Scan a photo above or add ingredients below.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={draftIngredient}
            onChange={(event) => setDraftIngredient(event.target.value)}
            placeholder="Add pantry staple (e.g., salt, olive oil, garlic)"
            aria-label="Add pantry staple ingredient"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#E89B4C] focus:bg-[#141518] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draftIngredient.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#1C1E22] px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/20 hover:bg-[#252830] disabled:opacity-45 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
            <span>Add</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-zinc-500">Quick add:</span>
          {PANTRY_STAPLES.map((staple) => {
            const alreadyAdded = normalizedSet.has(staple);
            return (
              <button
                key={staple}
                type="button"
                disabled={alreadyAdded}
                onClick={() => onAddIngredient?.(staple)}
                className="rounded-lg border border-white/10 bg-[#101114] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-[#E89B4C]/40 hover:text-[#FDE68A] disabled:cursor-default disabled:opacity-35 cursor-pointer"
              >
                + {staple}
              </button>
            );
          })}
        </div>
      </div>

      {quickRecipe && (
        <article
          aria-labelledby="quick-rescue-heading"
          className="rounded-2xl border border-emerald-500/25 bg-[#141518] p-5 sm:p-6 shadow-xl shadow-black/25"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Instant Quick Rescue Recipe
              </span>
              <h3
                id="quick-rescue-heading"
                className="mt-2.5 text-lg font-semibold tracking-tight text-zinc-50 sm:text-xl"
              >
                {quickRecipe.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scanTelemetry && <InferenceBadge telemetry={scanTelemetry} />}
              {onSaveRecipe && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveRecipe(
                      { ...quickRecipe, dietTag: 'Quick Rescue', missingPantryItems: [] },
                      scanTelemetry?.source || 'on-device'
                    )
                  }
                  disabled={quickRecipeSaved || isSavingQuick}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    quickRecipeSaved
                      ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300'
                      : 'border-white/12 bg-[#1C1E22] text-zinc-100 hover:border-[#E89B4C]/50 hover:text-[#FDE68A]'
                  }`}
                >
                  {quickRecipeSaved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
                      <span>{isSavingQuick ? 'Saving...' : 'Save to Cookbook'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-white/8 bg-[#101114] p-3 sm:grid-cols-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Prep Time</p>
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {quickRecipe.prepTime || '15 min'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 shrink-0 text-[#E89B4C]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Difficulty</p>
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {quickRecipe.difficulty || 'Easy'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Servings</p>
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {quickRecipe.servings || '2 servings'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 shrink-0 text-[#E89B4C]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">Calories</p>
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {quickRecipe.calories || '~380 kcal'}
                </p>
              </div>
            </div>
          </div>

          {Array.isArray(quickRecipe.ingredients) && quickRecipe.ingredients.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Ingredients Used
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {quickRecipe.ingredients.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="rounded-lg border border-white/10 bg-[#1C1E22] px-2.5 py-1 text-xs text-zinc-200"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(quickRecipe.steps) && quickRecipe.steps.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Steps Flow
              </p>
              <ol className="mt-3 flex flex-col gap-2.5 md:flex-row md:items-stretch">
                {quickRecipe.steps.map((step, idx) => {
                  const StepIcon = getStepIcon(step, idx, quickRecipe.steps.length);
                  const hasNext = idx < quickRecipe.steps.length - 1;
                  return (
                    <li
                      key={idx}
                      className="flex flex-1 flex-col gap-2 md:flex-row md:items-center"
                    >
                      <div className="flex flex-1 flex-col justify-between rounded-xl border border-white/10 bg-[#1C1E22] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex h-6 items-center rounded-md bg-[#E89B4C]/15 px-2 font-mono text-[11px] font-semibold text-[#FDE68A]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <StepIcon className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-zinc-200">{step}</p>
                      </div>

                      {hasNext && (
                        <div
                          aria-hidden="true"
                          className="flex items-center justify-center text-zinc-500"
                        >
                          <ArrowDown className="h-3.5 w-3.5 md:hidden" />
                          <ArrowRight className="hidden h-3.5 w-3.5 md:block" />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </article>
      )}

      <div className="rounded-2xl border border-indigo-500/25 bg-[#141518] p-5 sm:p-6 shadow-xl shadow-black/25">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" aria-hidden="true" />
              Stage 2 · Cloud Gemini Chef Mode
            </span>
            <h3 className="mt-2 text-base font-semibold tracking-tight text-zinc-50">
              Expand Into 3 Structured Chef Recipes
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Uses Cloud Gemini with structured JSON schemas and Remote Config dietary filters.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Diet &amp; Meal Filter
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Dietary filter">
            {(dietFilters.length > 0
              ? dietFilters
              : ['Any', 'Under 15 Min', 'High-Protein', 'Vegetarian', 'Budget']
            ).map((filter) => {
              const active = selectedDiet === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectDiet?.(filter)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#E89B4C] bg-[#E89B4C] font-semibold text-[#0B0B0D] shadow-sm shadow-[#E89B4C]/20'
                      : 'border-white/10 bg-[#1C1E22] text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>
        </div>

        {!isOnline && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-3.5 py-2.5 text-xs text-[#F5B971]"
          >
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You are currently offline. Reconnect to the internet to run Cloud Chef Mode recipe generation.
            </span>
          </div>
        )}

        {chefError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-3.5 py-2.5 text-xs text-[#F5B971]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{chefError}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-xs text-zinc-400">
            Sending {ingredients.length} ingredient{ingredients.length === 1 ? '' : 's'} with{' '}
            <strong className="font-semibold text-[#FDE68A]">{selectedDiet}</strong> preference
          </span>

          <button
            type="button"
            onClick={onGenerateChefRecipes}
            disabled={!isOnline || ingredients.length === 0 || isGeneratingChef}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#E89B4C] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/15 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none cursor-pointer"
          >
            {isGeneratingChef ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Generating Chef Recipes...</span>
              </>
            ) : (
              <>
                <ChefHat className="h-4 w-4" aria-hidden="true" />
                <span>Generate Chef Recipes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

export default IngredientChipsEditor;
