import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../lib/firebase.js';

function normalizeArray(value) {
  return Array.isArray(value)
    ? value.map((item) => String(item ?? '').trim()).filter(Boolean)
    : [];
}

/**
 * Subscribes in real time to a user's saved recipes ordered newest first.
 * Works offline-first via Firestore persistent cache.
 *
 * @param {string} uid
 * @param {(recipes: Array<Record<string, any>>) => void} onData
 * @param {(error: Error) => void} [onError]
 * @returns {() => void}
 */
export function subscribeSavedRecipes(uid, onData, onError) {
  if (!db || !uid) {
    onData?.([]);
    return () => {};
  }

  const recipesCollection = collection(db, 'users', uid, 'savedRecipes');
  const recipesQuery = query(recipesCollection, orderBy('createdAt', 'desc'));

  return onSnapshot(
    recipesQuery,
    (snapshot) => {
      const recipes = snapshot.docs.map((snapshotDoc) => ({
        id: snapshotDoc.id,
        ...snapshotDoc.data(),
      }));
      onData?.(recipes);
    },
    (error) => {
      onError?.(error);
    }
  );
}

/**
 * Saves a recipe document to `users/${uid}/savedRecipes`.
 *
 * @param {string} uid
 * @param {Record<string, any>} recipe
 * @param {string[]} [detectedFrom=[]]
 * @param {string} [inferenceSource='cloud']
 */
export async function saveRecipeToCookbook(
  uid,
  recipe,
  detectedFrom = [],
  inferenceSource = 'cloud'
) {
  if (!db) {
    throw new Error('Firestore is not configured.');
  }
  if (!uid) {
    throw new Error('Sign-in session is not ready yet. Please try again in a moment.');
  }
  if (!recipe || typeof recipe !== 'object' || !recipe.title) {
    throw new Error('Recipe details are incomplete and cannot be saved.');
  }

  const payload = {
    title: String(recipe.title).trim(),
    prepTime: String(recipe.prepTime || '').trim(),
    calories: String(recipe.calories || '').trim(),
    dietTag: String(recipe.dietTag || 'Quick Meal').trim(),
    ingredients: normalizeArray(recipe.ingredients),
    missingPantryItems: normalizeArray(recipe.missingPantryItems),
    steps: normalizeArray(recipe.steps),
    detectedFrom: normalizeArray(detectedFrom),
    inferenceSource: String(inferenceSource || 'cloud').trim(),
    createdAt: new Date().toISOString(),
  };

  const recipesCollection = collection(db, 'users', uid, 'savedRecipes');
  const docRef = await addDoc(recipesCollection, payload);
  return {
    id: docRef.id,
    ...payload,
  };
}

/**
 * Deletes a saved recipe document from `users/${uid}/savedRecipes/${recipeId}`.
 *
 * @param {string} uid
 * @param {string} recipeId
 */
export async function removeSavedRecipe(uid, recipeId) {
  if (!db) {
    throw new Error('Firestore is not configured.');
  }
  if (!uid || !recipeId) {
    throw new Error('Missing user or recipe identifier.');
  }

  const recipeDoc = doc(db, 'users', uid, 'savedRecipes', recipeId);
  await deleteDoc(recipeDoc);
}
