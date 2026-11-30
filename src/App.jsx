import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, PlusCircle } from 'lucide-react';
import { FloatingNavbar } from './components/FloatingNavbar.jsx';
import { PhotoScannerCard } from './components/PhotoScannerCard.jsx';
import { IngredientChipsEditor } from './components/IngredientChipsEditor.jsx';
import { RecipeListSection } from './components/RecipeListSection.jsx';
import { SavedCookbookView } from './components/SavedCookbookView.jsx';
import { useHybridStatus } from './hooks/useHybridStatus.js';
import { normalizeImageToJpeg } from './utils/imageNormalizer.js';
import {
  DEFAULT_DIET_FILTERS,
  DEFAULT_REMOTE_CONFIG,
  appCheckStatus,
  ensureAnonymousAuth,
  fetchRemoteConfigSnapshot,
  isFirebaseConfigured,
  missingEnvKeys,
  subscribeAuthUser,
  upgradeToGoogleAuth,
} from './lib/firebase.js';
import {
  generateChefRecipes,
  getQuickSubstitute,
  scanIngredientsFromPhoto,
} from './services/hybridAi.js';
import {
  removeSavedRecipe,
  saveRecipeToCookbook,
  subscribeSavedRecipes,
} from './services/cookbookService.js';

const INITIAL_REMOTE_CONFIG = {
  cloud_model_name: DEFAULT_REMOTE_CONFIG.cloud_model_name,
  diet_filters_json: DEFAULT_REMOTE_CONFIG.diet_filters_json,
  dietFilters: [...DEFAULT_DIET_FILTERS],
  max_image_dimension: DEFAULT_REMOTE_CONFIG.max_image_dimension,
  fetchedFromServer: false,
};

export function App() {
  const { isOnline, localAiStatus, localAiDetail, refreshLocalAiStatus } = useHybridStatus();

  const [activeTab, setActiveTab] = useState('scan');
  const [user, setUser] = useState(null);
  const [isUpgradingAuth, setIsUpgradingAuth] = useState(false);
  const [authError, setAuthError] = useState(null);

  const [remoteConfig, setRemoteConfig] = useState(INITIAL_REMOTE_CONFIG);
  const [isRefreshingConfig, setIsRefreshingConfig] = useState(false);

  const [normalizedImage, setNormalizedImage] = useState(null);
  const [selectedSampleId, setSelectedSampleId] = useState(null);
  const [isNormalizing, setIsNormalizing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState(null);

  const [hasScanned, setHasScanned] = useState(false);
  const [showManualEditor, setShowManualEditor] = useState(false);
  const [ingredients, setIngredients] = useState([]);
  const [quickRecipe, setQuickRecipe] = useState(null);
  const [scanTelemetry, setScanTelemetry] = useState(null);
  const [noIngredientsMessage, setNoIngredientsMessage] = useState(null);

  const [selectedDiet, setSelectedDiet] = useState('Any');
  const [isGeneratingChef, setIsGeneratingChef] = useState(false);
  const [chefError, setChefError] = useState(null);
  const [chefRecipes, setChefRecipes] = useState([]);
  const [chefTelemetry, setChefTelemetry] = useState(null);

  const [savedRecipes, setSavedRecipes] = useState([]);
  const [isCookbookLoading, setIsCookbookLoading] = useState(isFirebaseConfigured);
  const [cookbookError, setCookbookError] = useState(null);
  const [savingRecipeTitle, setSavingRecipeTitle] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    const unsubscribe = subscribeAuthUser((nextUser) => {
      setUser(nextUser);
    });

    if (isFirebaseConfigured) {
      ensureAnonymousAuth().catch((err) => {
        console.warn('[ShelfSense] Anonymous sign-in warning:', err);
      });

      fetchRemoteConfigSnapshot()
        .then((snapshot) => {
          setRemoteConfig(snapshot);
        })
        .catch((err) => {
          console.warn('[ShelfSense] Remote Config initial load warning:', err);
        });
    }

    return () => {
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setIsCookbookLoading(false);
      return undefined;
    }

    if (!user?.uid) {
      return undefined;
    }

    setIsCookbookLoading(true);
    setCookbookError(null);

    const unsubscribe = subscribeSavedRecipes(
      user.uid,
      (recipes) => {
        setSavedRecipes(recipes);
        setIsCookbookLoading(false);
      },
      (err) => {
        setCookbookError(
          err instanceof Error ? err.message : 'Could not load saved cookbook recipes.'
        );
        setIsCookbookLoading(false);
      }
    );

    return () => {
      unsubscribe?.();
    };
  }, [user?.uid]);

  const savedTitlesSet = useMemo(() => {
    return new Set(
      savedRecipes
        .map((recipe) => (typeof recipe.title === 'string' ? recipe.title.trim().toLowerCase() : ''))
        .filter(Boolean)
    );
  }, [savedRecipes]);

  const isRecipeSaved = useCallback(
    (title) => {
      if (!title) return false;
      return savedTitlesSet.has(title.trim().toLowerCase());
    },
    [savedTitlesSet]
  );

  const handleRefreshConfig = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    setIsRefreshingConfig(true);
    try {
      const snapshot = await fetchRemoteConfigSnapshot();
      setRemoteConfig(snapshot);
      if (!snapshot.dietFilters.includes(selectedDiet)) {
        setSelectedDiet(snapshot.dietFilters[0] || 'Any');
      }
    } finally {
      setIsRefreshingConfig(false);
    }
  }, [selectedDiet]);

  const handleUpgradeToGoogle = useCallback(async () => {
    setAuthError(null);
    setIsUpgradingAuth(true);
    try {
      await upgradeToGoogleAuth();
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in popup was closed before completion.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by the browser. Allow popups for this site and try again.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to link Google account right now.'
        );
      }
    } finally {
      setIsUpgradingAuth(false);
    }
  }, []);

  const handleSelectFile = useCallback(
    async (fileOrBlob) => {
      setSelectedSampleId(null);
      setScanError(null);
      setIsNormalizing(true);
      try {
        const result = await normalizeImageToJpeg(fileOrBlob, {
          maxDimension: remoteConfig.max_image_dimension,
        });
        setNormalizedImage(result);
      } catch (err) {
        setScanError(
          err instanceof Error ? err.message : 'Failed to process the selected image.'
        );
      } finally {
        setIsNormalizing(false);
      }
    },
    [remoteConfig.max_image_dimension]
  );

  const handleSelectSample = useCallback(
    async (sample) => {
      if (!sample?.src) return;
      setSelectedSampleId(sample.id);
      setScanError(null);
      setIsNormalizing(true);
      try {
        const response = await fetch(sample.src);
        if (!response.ok) {
          throw new Error(`Could not load sample photo (${sample.title}).`);
        }
        const blob = await response.blob();
        const result = await normalizeImageToJpeg(blob, {
          maxDimension: remoteConfig.max_image_dimension,
        });
        setNormalizedImage(result);
      } catch (err) {
        setSelectedSampleId(null);
        setScanError(
          err instanceof Error ? err.message : 'Failed to load sample photo.'
        );
      } finally {
        setIsNormalizing(false);
      }
    },
    [remoteConfig.max_image_dimension]
  );

  const handleClearPhoto = useCallback(() => {
    setNormalizedImage(null);
    setSelectedSampleId(null);
    setScanError(null);
  }, []);

  const handleScan = useCallback(async () => {
    if (!normalizedImage?.base64Data) return;
    setIsScanning(true);
    setScanError(null);
    setNoIngredientsMessage(null);
    setChefError(null);

    try {
      const result = await scanIngredientsFromPhoto(
        normalizedImage.base64Data,
        normalizedImage.mimeType,
        remoteConfig
      );

      setHasScanned(true);
      setScanTelemetry(result.telemetry);

      if (result.noIngredientsFound) {
        setIngredients([]);
        setQuickRecipe(null);
        setNoIngredientsMessage(result.message);
      } else {
        setIngredients(result.ingredients);
        setQuickRecipe(result.quickRecipe);
        setNoIngredientsMessage(null);
      }
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Could not scan ingredients from this photo. Please try again.'
      );
    } finally {
      setIsScanning(false);
    }
  }, [normalizedImage, remoteConfig]);

  const handleAddIngredient = useCallback((name) => {
    const cleaned = String(name || '').trim();
    if (!cleaned) return;
    setIngredients((prev) => {
      const exists = prev.some((item) => item.toLowerCase() === cleaned.toLowerCase());
      return exists ? prev : [...prev, cleaned];
    });
  }, []);

  const handleRemoveIngredient = useCallback((index) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleGenerateChefRecipes = useCallback(async () => {
    if (ingredients.length === 0) return;
    setIsGeneratingChef(true);
    setChefError(null);

    try {
      const result = await generateChefRecipes(ingredients, selectedDiet, remoteConfig);
      setChefRecipes(result.recipes);
      setChefTelemetry(result.telemetry);
    } catch (err) {
      setChefError(
        err instanceof Error
          ? err.message
          : 'Could not generate Chef Mode recipes. Please try again.'
      );
    } finally {
      setIsGeneratingChef(false);
    }
  }, [ingredients, selectedDiet, remoteConfig]);

  const handleRequestSubstitute = useCallback(
    async (ingredient) => {
      return getQuickSubstitute(ingredient, ingredients, remoteConfig);
    },
    [ingredients, remoteConfig]
  );

  const handleSaveRecipe = useCallback(
    async (recipe, inferenceSource = 'cloud') => {
      if (!recipe?.title) return;
      setSavingRecipeTitle(recipe.title);
      setCookbookError(null);

      try {
        if (isFirebaseConfigured) {
          let activeUser = user;
          if (!activeUser?.uid) {
            activeUser = await ensureAnonymousAuth();
          }
          if (!activeUser?.uid) {
            throw new Error('Authentication session is not ready yet. Please try again.');
          }
          await saveRecipeToCookbook(activeUser.uid, recipe, ingredients, inferenceSource);
        } else {
          const localDoc = {
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: String(recipe.title).trim(),
            prepTime: String(recipe.prepTime || '').trim(),
            calories: String(recipe.calories || '').trim(),
            dietTag: String(recipe.dietTag || 'Quick Meal').trim(),
            ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
            missingPantryItems: Array.isArray(recipe.missingPantryItems)
              ? recipe.missingPantryItems
              : [],
            steps: Array.isArray(recipe.steps) ? recipe.steps : [],
            detectedFrom: [...ingredients],
            inferenceSource,
            createdAt: new Date().toISOString(),
          };
          setSavedRecipes((prev) => [localDoc, ...prev]);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to save recipe to cookbook.';
        setCookbookError(msg);
        setChefError(msg);
      } finally {
        setSavingRecipeTitle(null);
      }
    },
    [ingredients, user]
  );

  const handleRemoveRecipe = useCallback(
    async (recipeId) => {
      if (!recipeId) return;
      setRemovingId(recipeId);
      setCookbookError(null);

      try {
        if (isFirebaseConfigured && user?.uid) {
          await removeSavedRecipe(user.uid, recipeId);
        } else {
          setSavedRecipes((prev) => prev.filter((item) => item.id !== recipeId));
        }
      } catch (err) {
        setCookbookError(
          err instanceof Error ? err.message : 'Unable to remove saved recipe.'
        );
      } finally {
        setRemovingId(null);
      }
    },
    [user?.uid]
  );

  const showEditor = hasScanned || showManualEditor || ingredients.length > 0;

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-zinc-100">
      <FloatingNavbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        savedCount={savedRecipes.length}
        isOnline={isOnline}
        localAiStatus={localAiStatus}
        localAiDetail={localAiDetail}
        onRefreshLocalAi={refreshLocalAiStatus}
        appCheckStatus={appCheckStatus}
        remoteConfig={remoteConfig}
        isFirebaseConfigured={isFirebaseConfigured}
        onRefreshConfig={handleRefreshConfig}
        isRefreshingConfig={isRefreshingConfig}
        user={user}
        onUpgradeToGoogle={handleUpgradeToGoogle}
        isUpgradingAuth={isUpgradingAuth}
        authError={authError}
      />

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
        {!isFirebaseConfigured && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#E89B4C]/30 bg-[#E89B4C]/10 px-4 py-3 text-xs text-[#F5B971]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#FDE68A]">Firebase environment keys not configured</p>
              <p className="mt-0.5">
                Missing: <span className="font-mono">{missingEnvKeys.join(', ')}</span>. Copy{' '}
                <span className="font-mono">.env.example</span> to{' '}
                <span className="font-mono">.env</span> to enable Hybrid AI, Remote Config, and Cloud Firestore sync.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'scan' ? (
          <div className="space-y-6">
            <PhotoScannerCard
              normalizedImage={normalizedImage}
              selectedSampleId={selectedSampleId}
              isNormalizing={isNormalizing}
              isScanning={isScanning}
              scanError={scanError}
              localAiStatus={localAiStatus}
              isOnline={isOnline}
              maxImageDimension={remoteConfig.max_image_dimension}
              onSelectFile={handleSelectFile}
              onSelectSample={handleSelectSample}
              onScan={handleScan}
              onClear={handleClearPhoto}
            />

            {!showEditor && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowManualEditor(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141518] px-4 py-2 text-xs font-medium text-zinc-300 shadow-lg shadow-black/20 transition-colors hover:border-[#E89B4C]/40 hover:text-[#FDE68A] cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5 text-[#E89B4C]" aria-hidden="true" />
                  <span>Or enter pantry ingredients manually</span>
                </button>
              </div>
            )}

            {showEditor && (
              <IngredientChipsEditor
                ingredients={ingredients}
                onRemoveIngredient={handleRemoveIngredient}
                onAddIngredient={handleAddIngredient}
                quickRecipe={quickRecipe}
                scanTelemetry={scanTelemetry}
                noIngredientsMessage={noIngredientsMessage}
                dietFilters={remoteConfig.dietFilters}
                selectedDiet={selectedDiet}
                onSelectDiet={setSelectedDiet}
                onGenerateChefRecipes={handleGenerateChefRecipes}
                isGeneratingChef={isGeneratingChef}
                isOnline={isOnline}
                chefError={chefError}
                onSaveRecipe={handleSaveRecipe}
                isRecipeSaved={isRecipeSaved}
                savingRecipeTitle={savingRecipeTitle}
              />
            )}

            <RecipeListSection
              recipes={chefRecipes}
              telemetry={chefTelemetry}
              isGenerating={isGeneratingChef}
              onRequestSubstitute={handleRequestSubstitute}
              onSaveRecipe={handleSaveRecipe}
              isRecipeSaved={isRecipeSaved}
              savingRecipeTitle={savingRecipeTitle}
              isOnline={isOnline}
              localAiStatus={localAiStatus}
            />
          </div>
        ) : (
          <SavedCookbookView
            recipes={savedRecipes}
            isLoading={isCookbookLoading}
            error={cookbookError}
            isOnline={isOnline}
            isFirebaseConfigured={isFirebaseConfigured}
            onRemoveRecipe={handleRemoveRecipe}
            removingId={removingId}
            onSwitchToScan={() => setActiveTab('scan')}
          />
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#0B0B0D]/90 py-5 text-center text-xs text-zinc-400">
        <p>
          ShelfSense · Hybrid AI Kitchen Copilot powered by Chrome Gemini Nano &amp; Firebase AI Logic
        </p>
      </footer>
    </div>
  );
}

export default App;
