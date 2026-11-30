import {
  InferenceMode,
  InferenceSource,
  Schema,
  getGenerativeModel,
} from 'firebase/ai';
import { DEFAULT_REMOTE_CONFIG, ai } from '../lib/firebase.js';

const NO_FOOD_MESSAGE =
  'No clear food ingredients were detected in this photo. Try a closer, well-lit shot of your fridge shelf or countertop ingredients.';

function requireAi() {
  if (!ai) {
    throw new Error(
      'Firebase AI is not configured. Add your VITE_FIREBASE_* keys to .env to scan photos and generate recipes.'
    );
  }
  return ai;
}

function resolveCloudModelName(remoteConfig) {
  const candidate = remoteConfig?.cloud_model_name;
  return typeof candidate === 'string' && candidate.trim()
    ? candidate.trim()
    : DEFAULT_REMOTE_CONFIG.cloud_model_name;
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function buildHybridTelemetry(result, startTime, cloudModelName) {
  const latencyMs = Math.max(1, Math.round(nowMs() - startTime));
  const isOnDevice = result?.response?.inferenceSource === InferenceSource.ON_DEVICE;
  return {
    source: isOnDevice ? 'on-device' : 'cloud-fallback',
    latencyMs,
    fallbackTriggered: !isOnDevice,
    modelName: isOnDevice ? 'gemini-nano' : cloudModelName,
  };
}

function stripBase64Prefix(base64Input) {
  if (typeof base64Input !== 'string') {
    return '';
  }
  const trimmed = base64Input.trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1);
  }
  return trimmed;
}

function stripCodeFences(rawText) {
  if (typeof rawText !== 'string') {
    return '';
  }
  return rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function extractJsonPayload(rawText) {
  const cleaned = stripCodeFences(rawText);
  if (!cleaned) {
    return null;
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeStringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set();
  const result = [];
  for (const item of value) {
    const text = typeof item === 'string' ? item.trim() : String(item ?? '').trim();
    if (!text) {
      continue;
    }
    const key = text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(text);
    }
  }
  return result;
}

function buildFallbackQuickRecipe(ingredients) {
  const featured = ingredients.slice(0, 3);
  const titleBase =
    featured.length >= 2
      ? `${featured[0]} & ${featured[1]} Quick Skillet`
      : `${featured[0] || 'Pantry'} Express Bowl`;

  return {
    title: titleBase.replace(/\b\w/g, (ch) => ch.toUpperCase()),
    prepTime: '15 min',
    calories: '~380 kcal',
    ingredients: [...ingredients],
    steps: [
      `Prep and chop ${ingredients.slice(0, 4).join(', ')} into bite-sized pieces.`,
      'Saute aromatics and firmer ingredients in a lightly oiled skillet over medium heat for 5-7 minutes.',
      'Combine the remaining ingredients, season with salt and pepper to taste, and serve warm.',
    ],
  };
}

function normalizeQuickRecipe(rawRecipe, fallbackIngredients) {
  if (!rawRecipe || typeof rawRecipe !== 'object') {
    return buildFallbackQuickRecipe(fallbackIngredients);
  }

  const recipeIngredients = normalizeStringArray(rawRecipe.ingredients);
  const steps = normalizeStringArray(rawRecipe.steps);
  const title =
    typeof rawRecipe.title === 'string' && rawRecipe.title.trim()
      ? rawRecipe.title.trim()
      : buildFallbackQuickRecipe(fallbackIngredients).title;

  return {
    title,
    prepTime:
      typeof rawRecipe.prepTime === 'string' && rawRecipe.prepTime.trim()
        ? rawRecipe.prepTime.trim()
        : '15 min',
    calories:
      typeof rawRecipe.calories === 'string' && rawRecipe.calories.trim()
        ? rawRecipe.calories.trim()
        : '~380 kcal',
    ingredients: recipeIngredients.length > 0 ? recipeIngredients : [...fallbackIngredients],
    steps:
      steps.length > 0 ? steps : buildFallbackQuickRecipe(fallbackIngredients).steps,
  };
}

function extractLooseIngredientsFromText(rawText) {
  const cleaned = stripCodeFences(rawText);
  if (!cleaned) {
    return { noFoodDetected: true, ingredients: [] };
  }

  const lower = cleaned.toLowerCase();
  const explicitlyEmpty =
    /\b(no (?:food|edible|cooking )?ingredients?(?: found| detected| visible)?|not a food|cannot (?:identify|see) any (?:food|ingredients))\b/i.test(
      lower
    );

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const candidates = [];
  for (const line of lines) {
    if (/^(?:quick\s*recipe|recipe|title|steps|instructions|prep\s*time|calories|message)\s*:/i.test(line)) {
      continue;
    }
    const strippedHeader = line.replace(/^ingredients?\s*:\s*/i, '');
    const parts = strippedHeader.includes(',') ? strippedHeader.split(',') : [strippedHeader];
    for (const part of parts) {
      const token = part
        .replace(/^[-*•\u2022\d.)\s]+/, '')
        .replace(/["'`]/g, '')
        .trim();
      if (
        token.length >= 2 &&
        token.length <= 42 &&
        !/^(?:none|n\/a|unknown|ingredients?|here are|detected)$/i.test(token) &&
        token.split(/\s+/).length <= 5
      ) {
        candidates.push(token);
      }
    }
  }

  const ingredients = normalizeStringArray(candidates).slice(0, 15);
  return {
    noFoodDetected: explicitlyEmpty && ingredients.length === 0,
    ingredients,
  };
}

function normalizeChefRecipe(rawRecipe, dietFilter) {
  const ingredients = normalizeStringArray(rawRecipe?.ingredients);
  const missingPantryItems = normalizeStringArray(rawRecipe?.missingPantryItems);
  const steps = normalizeStringArray(rawRecipe?.steps);

  return {
    title:
      typeof rawRecipe?.title === 'string' && rawRecipe.title.trim()
        ? rawRecipe.title.trim()
        : 'Chef Kitchen Creation',
    prepTime:
      typeof rawRecipe?.prepTime === 'string' && rawRecipe.prepTime.trim()
        ? rawRecipe.prepTime.trim()
        : '20 min',
    calories:
      typeof rawRecipe?.calories === 'string' && rawRecipe.calories.trim()
        ? rawRecipe.calories.trim()
        : '~420 kcal',
    dietTag:
      typeof rawRecipe?.dietTag === 'string' && rawRecipe.dietTag.trim()
        ? rawRecipe.dietTag.trim()
        : dietFilter || 'Balanced',
    ingredients,
    missingPantryItems,
    steps,
  };
}

/**
 * Scans a normalized JPEG image for edible ingredients and a fast single-recipe idea
 * using Hybrid AI (on-device Gemini Nano preferred, automatic cloud fallback).
 *
 * @param {string} base64Jpeg
 * @param {string} [mimeType='image/jpeg']
 * @param {Record<string, any>} [remoteConfig]
 */
export async function scanIngredientsFromPhoto(
  base64Jpeg,
  mimeType = 'image/jpeg',
  remoteConfig
) {
  const aiClient = requireAi();
  const cleanBase64 = stripBase64Prefix(base64Jpeg);
  if (!cleanBase64) {
    throw new Error('No image data provided to scan.');
  }

  const modelName = resolveCloudModelName(remoteConfig);
  const model = getGenerativeModel(aiClient, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    inCloudParams: { model: modelName },
  });

  const prompt = [
    'Analyze this kitchen, fridge, or pantry photo and identify visible edible ingredients.',
    'Respond with ONLY valid JSON matching this exact shape (no markdown fences):',
    '{"noIngredientsFound":boolean,"message":string,"ingredients":string[],"quickRecipe":{"title":string,"prepTime":string,"calories":string,"ingredients":string[],"steps":string[]}}',
    'Rules:',
    '- If no edible ingredients are clearly visible, set "noIngredientsFound": true, "ingredients": [], "quickRecipe": null, and explain concisely in "message".',
    '- Otherwise set "noIngredientsFound": false, list short ingredient names in "ingredients", and include one practical "quickRecipe" using mostly those ingredients.',
  ].join('\n');

  const startTime = nowMs();
  const result = await model.generateContent([
    { inlineData: { data: cleanBase64, mimeType: mimeType || 'image/jpeg' } },
    prompt,
  ]);
  const telemetry = buildHybridTelemetry(result, startTime, modelName);

  const rawText = typeof result?.response?.text === 'function' ? result.response.text() : '';
  const parsed = extractJsonPayload(rawText);

  if (parsed && typeof parsed === 'object') {
    const ingredients = normalizeStringArray(parsed.ingredients);
    if (parsed.noIngredientsFound === true || ingredients.length === 0) {
      return {
        noIngredientsFound: true,
        message:
          typeof parsed.message === 'string' && parsed.message.trim()
            ? parsed.message.trim()
            : NO_FOOD_MESSAGE,
        ingredients: [],
        quickRecipe: null,
        telemetry,
      };
    }

    return {
      noIngredientsFound: false,
      message:
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim()
          : `Detected ${ingredients.length} ingredients.`,
      ingredients,
      quickRecipe: normalizeQuickRecipe(parsed.quickRecipe, ingredients),
      telemetry,
    };
  }

  const loose = extractLooseIngredientsFromText(rawText);
  if (loose.noFoodDetected || loose.ingredients.length === 0) {
    return {
      noIngredientsFound: true,
      message: NO_FOOD_MESSAGE,
      ingredients: [],
      quickRecipe: null,
      telemetry,
    };
  }

  return {
    noIngredientsFound: false,
    message: `Detected ${loose.ingredients.length} ingredients.`,
    ingredients: loose.ingredients,
    quickRecipe: buildFallbackQuickRecipe(loose.ingredients),
    telemetry,
  };
}

/**
 * Generates 3 structured chef recipes in the cloud from detected ingredients and a diet filter.
 *
 * @param {string[]} ingredients
 * @param {string} [dietFilter='Any']
 * @param {Record<string, any>} [remoteConfig]
 */
export async function generateChefRecipes(
  ingredients,
  dietFilter = 'Any',
  remoteConfig
) {
  const aiClient = requireAi();
  const cleanIngredients = normalizeStringArray(ingredients);
  if (cleanIngredients.length === 0) {
    throw new Error('Add at least one ingredient before generating Chef recipes.');
  }

  const modelName = resolveCloudModelName(remoteConfig);
  const activeDietFilter =
    typeof dietFilter === 'string' && dietFilter.trim() ? dietFilter.trim() : 'Any';

  const model = getGenerativeModel(aiClient, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: Schema.object({
          properties: {
            recipes: Schema.array({
              items: Schema.object({
                properties: {
                  title: Schema.string(),
                  prepTime: Schema.string(),
                  calories: Schema.string(),
                  dietTag: Schema.string(),
                  ingredients: Schema.array({ items: Schema.string() }),
                  missingPantryItems: Schema.array({ items: Schema.string() }),
                  steps: Schema.array({ items: Schema.string() }),
                },
              }),
            }),
          },
        }),
      },
    },
  });

  const prompt = [
    `Create 3 distinct, practical home-cooked recipes using these available ingredients: ${cleanIngredients.join(', ')}.`,
    `Dietary / style preference: ${activeDietFilter}.`,
    'For each recipe:',
    '- List full measured ingredients in "ingredients".',
    '- List any small pantry extras not in the user list under "missingPantryItems" (empty array if none).',
    '- Provide clear, concise numbered cooking instructions in "steps".',
    '- Include realistic "prepTime" (e.g. "20 min"), "calories" (e.g. "420 kcal"), and "dietTag".',
  ].join('\n');

  const startTime = nowMs();
  const result = await model.generateContent(prompt);
  const latencyMs = Math.max(1, Math.round(nowMs() - startTime));

  const rawText = typeof result?.response?.text === 'function' ? result.response.text() : '';
  const parsed = extractJsonPayload(rawText);
  const rawRecipes = Array.isArray(parsed?.recipes) ? parsed.recipes : [];

  if (rawRecipes.length === 0) {
    throw new Error('Cloud Chef returned an empty recipe list. Please try again.');
  }

  return {
    recipes: rawRecipes.map((recipe) => normalizeChefRecipe(recipe, activeDietFilter)),
    telemetry: {
      source: 'cloud',
      latencyMs,
      fallbackTriggered: false,
      modelName,
    },
  };
}

/**
 * Suggests quick ingredient substitutions using Hybrid AI (on-device preferred).
 *
 * @param {string} ingredient
 * @param {string[]} [availableIngredients=[]]
 * @param {Record<string, any>} [remoteConfig]
 */
export async function getQuickSubstitute(
  ingredient,
  availableIngredients = [],
  remoteConfig
) {
  const aiClient = requireAi();
  const target = typeof ingredient === 'string' ? ingredient.trim() : '';
  if (!target) {
    throw new Error('Specify an ingredient to find substitutes.');
  }

  const cleanAvailable = normalizeStringArray(availableIngredients);
  const modelName = resolveCloudModelName(remoteConfig);
  const model = getGenerativeModel(aiClient, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    inCloudParams: { model: modelName },
  });

  const contextLine =
    cleanAvailable.length > 0
      ? `Ingredients already on hand: ${cleanAvailable.join(', ')}.`
      : 'No extra pantry inventory provided.';

  const prompt = [
    `Suggest 2 to 3 practical cooking substitutes for "${target}".`,
    contextLine,
    'Respond with ONLY valid JSON (no markdown fences):',
    '{"substitutes":string[],"tip":string}',
  ].join('\n');

  const startTime = nowMs();
  const result = await model.generateContent(prompt);
  const telemetry = buildHybridTelemetry(result, startTime, modelName);

  const rawText = typeof result?.response?.text === 'function' ? result.response.text() : '';
  const parsed = extractJsonPayload(rawText);

  if (parsed && typeof parsed === 'object') {
    const substitutes = normalizeStringArray(parsed.substitutes);
    const tip =
      typeof parsed.tip === 'string' && parsed.tip.trim()
        ? parsed.tip.trim()
        : 'Adjust seasoning and cooking time slightly when swapping ingredients.';

    if (substitutes.length > 0) {
      return { substitutes, tip, telemetry };
    }
  }

  const lines = stripCodeFences(rawText)
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\u2022\d.)\s]+/, '').trim())
    .filter(Boolean);

  const substitutes = [];
  let tip = '';

  for (const line of lines) {
    if (/^tip\s*:/i.test(line)) {
      tip = line.replace(/^tip\s*:/i, '').trim();
    } else if (substitutes.length < 3 && line.length <= 80) {
      substitutes.push(line);
    } else if (!tip) {
      tip = line;
    }
  }

  return {
    substitutes:
      substitutes.length > 0
        ? substitutes
        : ['Check pantry staples with a similar flavor or texture'],
    tip:
      tip ||
      stripCodeFences(rawText) ||
      `Use a similar pantry staple in equal proportion for ${target}.`,
    telemetry,
  };
}
