import { getApps, initializeApp } from 'firebase/app';
import {
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  initializeAppCheck,
} from 'firebase/app-check';
import { getAI, GoogleAIBackend } from 'firebase/ai';
import {
  GoogleAuthProvider,
  getAuth,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
} from 'firebase/firestore';
import {
  fetchAndActivate,
  getNumber,
  getRemoteConfig,
  getString,
} from 'firebase/remote-config';

const REQUIRED_ENV_MAPPING = [
  ['VITE_FIREBASE_API_KEY', 'apiKey'],
  ['VITE_FIREBASE_AUTH_DOMAIN', 'authDomain'],
  ['VITE_FIREBASE_PROJECT_ID', 'projectId'],
  ['VITE_FIREBASE_STORAGE_BUCKET', 'storageBucket'],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'messagingSenderId'],
  ['VITE_FIREBASE_APP_ID', 'appId'],
];

const env = import.meta.env ?? {};

function readEnvValue(key) {
  const value = env[key];
  return typeof value === 'string' ? value.trim() : '';
}

export const missingEnvKeys = REQUIRED_ENV_MAPPING
  .filter(([envKey]) => !readEnvValue(envKey))
  .map(([envKey]) => envKey);

export const isFirebaseConfigured = missingEnvKeys.length === 0;

const firebaseConfig = isFirebaseConfigured
  ? Object.fromEntries(
      REQUIRED_ENV_MAPPING.map(([envKey, configKey]) => [configKey, readEnvValue(envKey)])
    )
  : null;

export const app = isFirebaseConfigured
  ? getApps().length > 0
    ? getApps()[0]
    : initializeApp(firebaseConfig)
  : null;

function initAppCheck(firebaseApp) {
  if (!firebaseApp) {
    return { instance: null, status: 'unconfigured' };
  }

  const debugToken = readEnvValue('VITE_FIREBASE_APPCHECK_DEBUG_TOKEN');
  if (debugToken && typeof self !== 'undefined') {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  }

  const siteKey = readEnvValue('VITE_FIREBASE_RECAPTCHA_SITE_KEY');
  if (!siteKey) {
    return { instance: null, status: 'unconfigured' };
  }

  try {
    const providerType = readEnvValue('VITE_FIREBASE_RECAPTCHA_PROVIDER').toLowerCase();
    const provider =
      providerType === 'enterprise'
        ? new ReCaptchaEnterpriseProvider(siteKey)
        : new ReCaptchaV3Provider(siteKey);

    const instance = initializeAppCheck(firebaseApp, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });

    return {
      instance,
      status: debugToken ? 'debug' : 'active',
    };
  } catch (error) {
    console.warn('[ShelfSense] Failed to initialize Firebase App Check:', error);
    return { instance: null, status: 'error' };
  }
}

const appCheckInit = initAppCheck(app);
export const appCheck = appCheckInit.instance;
export const appCheckStatus = appCheckInit.status;

function initFirestoreWithOfflineCache(firebaseApp) {
  if (!firebaseApp) {
    return null;
  }

  try {
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch (multiTabError) {
    console.warn(
      '[ShelfSense] Multi-tab Firestore persistence unavailable, trying single-tab cache:',
      multiTabError
    );
    try {
      return initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentSingleTabManager(undefined),
        }),
      });
    } catch (singleTabError) {
      console.warn(
        '[ShelfSense] Persistent Firestore cache unavailable, falling back to default Firestore:',
        singleTabError
      );
      return getFirestore(firebaseApp);
    }
  }
}

export const db = initFirestoreWithOfflineCache(app);
export const auth = app ? getAuth(app) : null;

export const DEFAULT_DIET_FILTERS = [
  'Any',
  'Under 15 Min',
  'High-Protein',
  'Vegetarian',
  'Budget',
];

export const DEFAULT_REMOTE_CONFIG = {
  cloud_model_name: 'gemini-2.5-flash',
  diet_filters_json: JSON.stringify(DEFAULT_DIET_FILTERS),
  max_image_dimension: 1024,
};

function initRemoteConfig(firebaseApp) {
  if (!firebaseApp) {
    return null;
  }

  try {
    const rc = getRemoteConfig(firebaseApp);
    rc.settings.minimumFetchIntervalMillis = 60000;
    rc.defaultConfig = DEFAULT_REMOTE_CONFIG;
    return rc;
  } catch (error) {
    console.warn('[ShelfSense] Failed to initialize Remote Config:', error);
    return null;
  }
}

export const remoteConfig = initRemoteConfig(app);
export const ai = app ? getAI(app, { backend: new GoogleAIBackend() }) : null;

let pendingAnonymousSignIn = null;

/**
 * Ensures there is an active Firebase Auth user, signing in anonymously if needed.
 * @returns {Promise<import('firebase/auth').User | null>}
 */
export async function ensureAnonymousAuth() {
  if (!auth) {
    return null;
  }
  if (auth.currentUser) {
    return auth.currentUser;
  }
  if (!pendingAnonymousSignIn) {
    pendingAnonymousSignIn = signInAnonymously(auth)
      .then((credential) => credential.user)
      .finally(() => {
        pendingAnonymousSignIn = null;
      });
  }
  return pendingAnonymousSignIn;
}

/**
 * Upgrades an anonymous user to Google Auth via linkWithPopup, falling back to
 * signInWithPopup if the Google credential is already linked to another account.
 * @returns {Promise<import('firebase/auth').User>}
 */
export async function upgradeToGoogleAuth() {
  if (!auth) {
    throw new Error('Firebase is not configured. Check your environment variables.');
  }

  const provider = new GoogleAuthProvider();

  if (auth.currentUser?.isAnonymous) {
    try {
      const credential = await linkWithPopup(auth.currentUser, provider);
      return credential.user;
    } catch (error) {
      if (error?.code === 'auth/credential-already-in-use') {
        const credential = await signInWithPopup(auth, provider);
        return credential.user;
      }
      throw error;
    }
  }

  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

/**
 * Subscribes to Firebase Auth user changes.
 * @param {(user: import('firebase/auth').User | null) => void} callback
 * @returns {() => void}
 */
export function subscribeAuthUser(callback) {
  if (typeof callback !== 'function') {
    return () => {};
  }
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

function parseDietFilters(rawJson) {
  try {
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean);
      if (cleaned.length > 0) {
        return cleaned;
      }
    }
  } catch {
    // Fall back to default diet filters when Remote Config JSON is malformed.
  }
  return [...DEFAULT_DIET_FILTERS];
}

/**
 * Fetches and activates Firebase Remote Config values with safe defaults.
 * @returns {Promise<{
 *   cloud_model_name: string,
 *   diet_filters_json: string,
 *   dietFilters: string[],
 *   max_image_dimension: number,
 *   fetchedFromServer: boolean
 * }>}
 */
export async function fetchRemoteConfigSnapshot() {
  const fallbackSnapshot = {
    cloud_model_name: DEFAULT_REMOTE_CONFIG.cloud_model_name,
    diet_filters_json: DEFAULT_REMOTE_CONFIG.diet_filters_json,
    dietFilters: [...DEFAULT_DIET_FILTERS],
    max_image_dimension: DEFAULT_REMOTE_CONFIG.max_image_dimension,
    fetchedFromServer: false,
  };

  if (!remoteConfig) {
    return fallbackSnapshot;
  }

  let fetchedFromServer = false;
  try {
    fetchedFromServer = await fetchAndActivate(remoteConfig);
  } catch (error) {
    console.warn('[ShelfSense] Remote Config fetch failed, using cached/default values:', error);
  }

  const rawModelName = getString(remoteConfig, 'cloud_model_name').trim();
  const rawDietFiltersJson = getString(remoteConfig, 'diet_filters_json').trim();
  const rawMaxDimension = getNumber(remoteConfig, 'max_image_dimension');

  const dietFilters = parseDietFilters(
    rawDietFiltersJson || DEFAULT_REMOTE_CONFIG.diet_filters_json
  );
  const maxDimension =
    Number.isFinite(rawMaxDimension) && rawMaxDimension >= 256
      ? Math.round(rawMaxDimension)
      : DEFAULT_REMOTE_CONFIG.max_image_dimension;

  return {
    cloud_model_name: rawModelName || DEFAULT_REMOTE_CONFIG.cloud_model_name,
    diet_filters_json: JSON.stringify(dietFilters),
    dietFilters,
    max_image_dimension: maxDimension,
    fetchedFromServer,
  };
}
