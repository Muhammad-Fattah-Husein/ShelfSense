import { useId, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRightLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import { InferenceBadge } from './InferenceBadge.jsx';
import { SubstitutePopover } from './SubstitutePopover.jsx';

function isMissingIngredient(ingredient, missingList = []) {
  if (!Array.isArray(missingList) || missingList.length === 0) return false;
  const normalized = ingredient.toLowerCase();
  return missingList.some((missing) => {
    const m = String(missing).toLowerCase().trim();
    return m && (normalized.includes(m) || m.includes(normalized));
  });
}

function getStepIcon(stepText = '', index = 0, total = 1) {
  const lower = String(stepText).toLowerCase();
  if (index === total - 1 && total > 1) return CheckCircle2;
  if (/(heat|cook|saut|fry|simmer|boil|roast|bake|sear|toast)/.test(lower)) return Flame;
  if (/(minute|min|rest|marinate|chill|wait|cool)/.test(lower)) return Clock;
  const fallbackIcons = [Utensils, Flame, Clock, CheckCircle2];
  return fallbackIcons[index % fallbackIcons.length];
}

function RecipeCard({
  recipe,
  recipeIdx,
  telemetry,
  saved,
  isSaving,
  activeSwapKey,
  onToggleSwapKey,
  onCloseSwap,
  onRequestSubstitute,
  onSaveRecipe,
  isOnline,
  localAiStatus,
}) {
  const [activeTab, setActiveTab] = useState('ingredients');
  const baseId = useId();

  const missingItems = Array.isArray(recipe.missingPantryItems)
    ? recipe.missingPantryItems
    : [];
  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  const steps = Array.isArray(recipe.steps) ? recipe.steps : [];

  const tabs = [
    { id: 'ingredients', label: 'Ingredients', badge: missingItems.length },
    { id: 'steps', label: 'Steps', badge: 0 },
    { id: 'notes', label: 'Notes & Pantry', badge: 0 },
  ];

  const handleTabKeyDown = (event, currentIndex) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = tabs[(currentIndex + 1) % tabs.length];
      setActiveTab(next.id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = tabs[(currentIndex - 1 + tabs.length) % tabs.length];
      setActiveTab(prev.id);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveTab(tabs[0].id);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveTab(tabs[tabs.length - 1].id);
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#141518] p-5 shadow-xl shadow-black/25 transition-colors hover:border-white/16">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-indigo-500/25 bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
              {recipe.dietTag || 'Chef Choice'}
            </span>
            {telemetry && <InferenceBadge telemetry={telemetry} compact />}
          </div>

          {onSaveRecipe && (
            <button
              type="button"
              onClick={() => onSaveRecipe(recipe, telemetry?.source || 'cloud')}
              disabled={saved || isSaving}
              aria-label={saved ? `${recipe.title} saved in cookbook` : `Save ${recipe.title} to cookbook`}
              title={saved ? 'Saved in Cookbook' : 'Save to Cookbook'}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                saved
                  ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300'
                  : 'border-white/10 bg-[#1C1E22] text-zinc-300 hover:border-[#E89B4C]/50 hover:text-[#E89B4C]'
              }`}
            >
              {saved ? (
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <h3 className="mt-3 text-base font-semibold leading-snug tracking-tight text-zinc-50">
          {recipe.title}
        </h3>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-white/8 bg-[#101114] p-2.5 sm:grid-cols-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
              <Clock className="h-3 w-3 text-indigo-400" aria-hidden="true" />
              <span>Prep</span>
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-zinc-100">
              {recipe.prepTime || '20 min'}
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
              <Gauge className="h-3 w-3 text-[#E89B4C]" aria-hidden="true" />
              <span>Level</span>
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-zinc-100">
              {recipe.difficulty || 'Easy'}
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
              <Users className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              <span>Serves</span>
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-zinc-100">
              {recipe.servings || '2'}
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
              <Flame className="h-3 w-3 text-[#E89B4C]" aria-hidden="true" />
              <span>Energy</span>
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-zinc-100">
              {recipe.calories || '~420 kcal'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={`Recipe details for ${recipe.title}`}
          className="mt-4 flex items-center gap-4 border-b border-white/10"
        >
          {tabs.map((tab, tabIdx) => {
            const isSelected = activeTab === tab.id;
            const tabId = `${baseId}-tab-${tab.id}`;
            const panelId = `${baseId}-panel-${tab.id}`;

            return (
              <button
                key={tab.id}
                id={tabId}
                type="button"
                role="tab"
                data-tab-variant="underline"
                aria-selected={isSelected}
                aria-controls={panelId}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, tabIdx)}
                className={`inline-flex items-center gap-1.5 pb-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-[#FDE68A]'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="inline-flex min-w-4 items-center justify-center rounded-full border border-[#E89B4C]/30 bg-[#E89B4C]/15 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-[#F5B971]">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          id={`${baseId}-panel-ingredients`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-ingredients`}
          hidden={activeTab !== 'ingredients'}
          className="pt-3.5"
        >
          <ul className="space-y-2">
            {ingredients.map((ingredient, ingIdx) => {
              const missing = isMissingIngredient(ingredient, missingItems);
              const swapKey = `${recipeIdx}-${ingIdx}`;
              const isSwapOpen = activeSwapKey === swapKey;

              return (
                <li key={swapKey} className="text-xs">
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                      missing
                        ? 'border-[#E89B4C]/25 bg-[#E89B4C]/8'
                        : 'border-white/8 bg-[#1C1E22]/75'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {missing ? (
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border-2 border-[#E89B4C]/70"
                          aria-label="Missing pantry item"
                        />
                      ) : (
                        <span
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E89B4C] text-[#0B0B0D]"
                          aria-label="Ingredient on hand"
                        >
                          <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}

                      <span
                        className={`truncate ${
                          missing ? 'font-medium text-[#F5B971]' : 'text-zinc-100'
                        }`}
                      >
                        {ingredient}
                      </span>
                    </div>

                    {onRequestSubstitute && (
                      <button
                        type="button"
                        onClick={() => onToggleSwapKey(swapKey)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#141518] px-2 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-[#E89B4C]/40 hover:text-[#FDE68A] cursor-pointer"
                      >
                        <ArrowRightLeft className="h-2.5 w-2.5 text-[#E89B4C]" aria-hidden="true" />
                        <span>Missing this?</span>
                      </button>
                    )}
                  </div>

                  <SubstitutePopover
                    ingredient={ingredient}
                    isOpen={isSwapOpen}
                    onClose={onCloseSwap}
                    onRequestSubstitute={onRequestSubstitute}
                    isOnline={isOnline}
                    localAiStatus={localAiStatus}
                  />
                </li>
              );
            })}
          </ul>
        </div>

        <div
          id={`${baseId}-panel-steps`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-steps`}
          hidden={activeTab !== 'steps'}
          className="pt-3.5"
        >
          {steps.length > 0 ? (
            <ol className="space-y-2">
              {steps.map((step, stepIdx) => {
                const StepIcon = getStepIcon(step, stepIdx, steps.length);
                const hasNext = stepIdx < steps.length - 1;
                return (
                  <li key={stepIdx} className="space-y-1.5">
                    <div className="rounded-xl border border-white/8 bg-[#1C1E22] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-md bg-[#E89B4C]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FDE68A]">
                          {String(stepIdx + 1).padStart(2, '0')}
                        </span>
                        <StepIcon className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-200">{step}</p>
                    </div>
                    {hasNext && (
                      <div className="flex justify-center text-zinc-600" aria-hidden="true">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-xs text-zinc-400">No step-by-step instructions provided.</p>
          )}
        </div>

        <div
          id={`${baseId}-panel-notes`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-notes`}
          hidden={activeTab !== 'notes'}
          className="space-y-3 pt-3.5"
        >
          {missingItems.length > 0 ? (
            <div className="rounded-xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F5B971]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Missing Pantry Items ({missingItems.length})</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-200">
                {missingItems.join(', ')}
              </p>
              <p className="mt-2 text-[11px] text-zinc-400">
                Switch to the Ingredients tab and click &ldquo;Missing this?&rdquo; for instant on-device or cloud swaps.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              All core ingredients for this recipe are already in your detected pantry list.
            </div>
          )}

          <div className="rounded-xl border border-white/8 bg-[#101114] p-3 text-xs text-zinc-400">
            <p className="font-medium text-zinc-200">Chef Profile</p>
            <p className="mt-1">
              Styled for <span className="text-[#FDE68A]">{recipe.dietTag || 'Chef Choice'}</span> ·{' '}
              {ingredients.length} total ingredients · {steps.length} guided steps.
            </p>
          </div>
        </div>
      </div>

      {onSaveRecipe && (
        <div className="mt-5 border-t border-white/10 pt-3.5">
          <button
            type="button"
            onClick={() => onSaveRecipe(recipe, telemetry?.source || 'cloud')}
            disabled={saved || isSaving}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              saved
                ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300'
                : 'border-white/12 bg-[#1C1E22] text-zinc-100 hover:border-[#E89B4C]/50 hover:text-[#FDE68A]'
            }`}
          >
            {saved ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved in Cookbook</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
                <span>{isSaving ? 'Saving...' : 'Save to Cookbook'}</span>
              </>
            )}
          </button>
        </div>
      )}
    </article>
  );
}

export function RecipeListSection({
  recipes = [],
  telemetry = null,
  isGenerating = false,
  onRequestSubstitute,
  onSaveRecipe,
  isRecipeSaved,
  savingRecipeTitle = null,
  isOnline = true,
  localAiStatus = 'unavailable',
}) {
  const [activeSwapKey, setActiveSwapKey] = useState(null);

  if (isGenerating) {
    return (
      <section aria-label="Generating Chef Mode recipes" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="animate-pulse space-y-3 rounded-2xl border border-white/10 bg-[#141518] p-5"
            >
              <div className="h-4 w-24 rounded-full bg-[#1C1E22]" />
              <div className="h-6 w-3/4 rounded-lg bg-[#1C1E22]" />
              <div className="h-12 w-full rounded-xl bg-[#101114]" />
              <div className="space-y-2 pt-2">
                <div className="h-8 w-full rounded-lg bg-[#1C1E22]" />
                <div className="h-8 w-5/6 rounded-lg bg-[#1C1E22]" />
                <div className="h-8 w-4/6 rounded-lg bg-[#1C1E22]" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!Array.isArray(recipes) || recipes.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="chef-recipes-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
            <Sparkles className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
            <span>Cloud Chef Mode Output</span>
          </span>
          <h2
            id="chef-recipes-heading"
            className="mt-1 text-lg font-semibold tracking-tight text-zinc-50"
          >
            3 Tailored Recipes From Your Kitchen
          </h2>
        </div>

        {telemetry && <InferenceBadge telemetry={telemetry} />}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {recipes.map((recipe, recipeIdx) => {
          const saved = Boolean(isRecipeSaved?.(recipe.title));
          const isSaving = savingRecipeTitle === recipe.title;

          return (
            <RecipeCard
              key={`${recipe.title}-${recipeIdx}`}
              recipe={recipe}
              recipeIdx={recipeIdx}
              telemetry={telemetry}
              saved={saved}
              isSaving={isSaving}
              activeSwapKey={activeSwapKey}
              onToggleSwapKey={(key) =>
                setActiveSwapKey((prev) => (prev === key ? null : key))
              }
              onCloseSwap={() => setActiveSwapKey(null)}
              onRequestSubstitute={onRequestSubstitute}
              onSaveRecipe={onSaveRecipe}
              isOnline={isOnline}
              localAiStatus={localAiStatus}
            />
          );
        })}
      </div>
    </section>
  );
}

export default RecipeListSection;
