# ShelfSense

**Privacy-First Photo-to-Recipe Hybrid AI** built for the **Google #BuildHybridAI 2026 Hackathon**.

ShelfSense turns a photo of your refrigerator shelf, countertop produce, or pantry staples into editable ingredient tags, a fast single-pan rescue recipe, diet-filtered chef recipes, and instant ingredient substitutions. Kitchen photos are processed on-device whenever Chrome's multimodal Gemini Nano model is available, while saved recipes remain accessible offline in IndexedDB.

---

## Table of Contents

1. [Problem Statement and Overview](#problem-statement-and-overview)
2. [3-Stage Hybrid Multimodal Architecture](#3-stage-hybrid-multimodal-architecture)
3. [Firebase Ecosystem and Runtime Integrations](#firebase-ecosystem-and-runtime-integrations)
4. [Chrome On-Device Multimodal Testing Setup](#chrome-on-device-multimodal-testing-setup)
5. [Local Setup, Verification, and Deployment](#local-setup-verification-and-deployment)
6. [Project Structure](#project-structure)
7. [License](#license)

---

## Problem Statement and Overview

Deciding what to cook from leftover ingredients creates daily friction, yet uploading raw kitchen and home-interior photos to cloud APIs raises privacy, latency, and bandwidth concerns. At the same time, recipe apps often break in low-connectivity kitchens or lock users out before they can save a meal.

ShelfSense addresses this with a hybrid-first architecture powered by Firebase AI Logic (`firebase/ai`), Chrome's built-in Gemini Nano multimodal model, and offline-first Cloud Firestore:

- **Privacy-First Image Scanning**: When on-device multimodal Gemini Nano is available in Chrome, kitchen photos never leave the browser.
- **Universal Compatibility**: On browsers or devices without local Gemini Nano support, `InferenceMode.PREFER_ON_DEVICE` automatically falls back to cloud inference with transparent latency and execution-source telemetry.
- **Offline-Ready Cookbook**: Saved recipes persist locally in IndexedDB via Cloud Firestore's persistent local cache (`persistentLocalCache` + `persistentMultipleTabManager`), remaining readable and writable offline.
- **Frictionless Identity**: Users start immediately with anonymous Firebase Authentication (`signInAnonymously`) and can upgrade to a Google account (`linkWithPopup`) without losing their saved cookbook.

---

## 3-Stage Hybrid Multimodal Architecture

ShelfSense splits AI inference into three distinct stages based on privacy sensitivity, latency requirements, and structured output complexity.

```mermaid
flowchart TD
    A["Kitchen Photo (Upload / Camera / Sample)"] --> B["Canvas JPEG Normalization<br/>utils/imageNormalizer.js: normalizeImageToJpeg<br/>Max 1024px, white backdrop, <= 300 KB JPEG"]
    B --> C["Stage 1: Photo Ingredient Scan<br/>services/hybridAi.js: scanIngredientsFromPhoto<br/>InferenceMode.PREFER_ON_DEVICE"]

    C --> D{"Gemini Nano Multimodal<br/>Available on Device?"}
    D -- "Yes (InferenceSource.ON_DEVICE)" --> E["Local Gemini Nano Inference<br/>Photo stays on device"]
    D -- "No (Automatic Fallback)" --> F["Cloud Gemini Fallback<br/>inCloudParams.model via Remote Config"]

    E --> G["Editable Ingredient Chips + 1 Quick Rescue Recipe<br/>(with no-food detection guard)"]
    F --> G

    G --> H["Stage 2: Chef Mode<br/>services/hybridAi.js: generateChefRecipes<br/>InferenceMode.ONLY_IN_CLOUD + Schema JSON"]
    H --> I["3 Diet-Filtered Recipes<br/>(Any, Under 15 Min, High-Protein, Vegetarian, Budget)"]

    I --> J["Stage 3: Instant Ingredient Swap ('Missing this?')<br/>services/hybridAi.js: getQuickSubstitute<br/>InferenceMode.PREFER_ON_DEVICE"]
    J --> K["2-3 Substitutes + Cooking Tip<br/>(On-Device Offline or Cloud Fallback)"]

    G --> L["Save to Cookbook<br/>services/cookbookService.js -> Firestore IndexedDB Cache<br/>users/{uid}/savedRecipes/{id}"]
    I --> L
```

### Stage 1: On-Device Multimodal Photo Scan (`InferenceMode.PREFER_ON_DEVICE`)

- **Client-Side Image Normalization** (`src/utils/imageNormalizer.js` -> `normalizeImageToJpeg`):
  - Decodes uploaded `File` or `Blob` images using `createImageBitmap` with an `HTMLImageElement` fallback.
  - Scales images proportionally so `Math.max(width, height) <= maxDimension` (default `1024px`, configurable via Firebase Remote Config `max_image_dimension`).
  - Composites transparent PNG or WebP images onto a solid `#FFFFFF` canvas background before encoding as `image/jpeg`.
  - Starts at quality `0.85` and steps down through `[0.72, 0.6, 0.48, 0.36]` if needed to keep the payload under `307200` bytes (`300 KB`) for fast multimodal `inlineData` inference.
- **Ingredient Detection & Quick Rescue Recipe** (`src/services/hybridAi.js` -> `scanIngredientsFromPhoto`):
  - Sends the base64 JPEG `inlineData` and structured JSON prompt to `getGenerativeModel` configured with `InferenceMode.PREFER_ON_DEVICE` and `inCloudParams: { model: modelName }`.
  - Handles JSON payloads as well as loose text fallback parsing (`extractJsonPayload`, `extractLooseIngredientsFromText`).
  - Returns `noIngredientsFound: true` with a user-facing prompt when non-food photos are scanned, or returns normalized editable ingredient chips plus one practical `quickRecipe` (`title`, `prepTime`, `calories`, `ingredients`, `steps`).

### Stage 2: Chef Mode (`InferenceMode.ONLY_IN_CLOUD` with `Schema`)

- **Structured Multi-Recipe Generation** (`src/services/hybridAi.js` -> `generateChefRecipes`):
  - Uses `InferenceMode.ONLY_IN_CLOUD` with `responseMimeType: 'application/json'` and a strict `Schema.object` / `Schema.array` definition via `firebase/ai` `Schema`.
  - Accepts the user's edited ingredient list and selected dietary filter (hydrated from Remote Config `diet_filters_json`).
  - Produces 3 structured recipes, each containing `title`, `prepTime`, `calories`, `dietTag`, `ingredients`, `missingPantryItems`, and numbered `steps`.

### Stage 3: On-Device Quick Substitute (`InferenceMode.PREFER_ON_DEVICE`)

- **Instant "Missing this?" Kitchen Swaps** (`src/services/hybridAi.js` -> `getQuickSubstitute`, `src/components/RecipeListSection.jsx`, `src/components/SubstitutePopover.jsx`):
  - Triggered inline next to recipe ingredients via the `"Missing this?"` button.
  - Runs with `InferenceMode.PREFER_ON_DEVICE`, checking `availableIngredients` already on hand and returning 2 to 3 practical substitutes plus a brief cooking adjustment `tip`.
  - Works offline when on-device Gemini Nano is available, with automatic cloud fallback when online without local model support.

### Hybrid Telemetry

Every Stage 1, Stage 2, and Stage 3 call computes timing and execution source (`buildHybridTelemetry` in `src/services/hybridAi.js`) by inspecting `result?.response?.inferenceSource === InferenceSource.ON_DEVICE`. The UI displays `On-Device`, `Cloud Fallback`, or `Cloud` along with response latency in milliseconds via `InferenceBadge` (`src/components/InferenceBadge.jsx`).

---

## Firebase Ecosystem and Runtime Integrations

All Firebase SDK initialization and runtime helpers are centralized in `src/lib/firebase.js`, with AI and cookbook domain services in `src/services/hybridAi.js` and `src/services/cookbookService.js`.

| Firebase Service | Module | Key Symbols Used | Purpose in ShelfSense |
| :--- | :--- | :--- | :--- |
| **Firebase AI Logic** | `firebase/ai` | `getAI`, `GoogleAIBackend`, `getGenerativeModel`, `InferenceMode.PREFER_ON_DEVICE`, `InferenceMode.ONLY_IN_CLOUD`, `InferenceSource`, `Schema` | Hybrid on-device/cloud multimodal photo scanning, schema-enforced Chef Mode recipe generation, and quick ingredient substitutions (`src/lib/firebase.js`, `src/services/hybridAi.js`). |
| **Firebase App Check** | `firebase/app-check` | `initializeAppCheck`, `ReCaptchaV3Provider`, `ReCaptchaEnterpriseProvider`, `FIREBASE_APPCHECK_DEBUG_TOKEN` | Protects Firebase AI and backend resources from abuse. Supports reCAPTCHA v3 (default) or reCAPTCHA Enterprise via `VITE_FIREBASE_RECAPTCHA_PROVIDER`, plus local debug tokens via `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` (`src/lib/firebase.js`). |
| **Cloud Firestore** | `firebase/firestore` | `initializeFirestore`, `persistentLocalCache`, `persistentMultipleTabManager`, `persistentSingleTabManager`, `getFirestore`, `collection`, `doc`, `addDoc`, `deleteDoc`, `onSnapshot`, `query`, `orderBy` | Offline-first IndexedDB persistence with multi-tab synchronization (and single-tab/default fallbacks). Stores user cookbooks at `users/{uid}/savedRecipes/{id}` (`src/lib/firebase.js`, `src/services/cookbookService.js`). |
| **Firebase Auth** | `firebase/auth` | `getAuth`, `signInAnonymously`, `GoogleAuthProvider`, `linkWithPopup`, `signInWithPopup`, `onAuthStateChanged` | Zero-friction anonymous session creation (`ensureAnonymousAuth`) and seamless Google account upgrade (`upgradeToGoogleAuth`), handling `auth/credential-already-in-use` (`src/lib/firebase.js`). |
| **Firebase Remote Config** | `firebase/remote-config` | `getRemoteConfig`, `fetchAndActivate`, `getString`, `getNumber` | Dynamically configures `cloud_model_name` (default `'gemini-2.5-flash'`), `diet_filters_json` (default `["Any","Under 15 Min","High-Protein","Vegetarian","Budget"]`), and `max_image_dimension` (default `1024`) with `minimumFetchIntervalMillis = 60000` (`src/lib/firebase.js`). |
| **Firebase Hosting** | `firebase.json` | `hosting.public`, `hosting.rewrites` | Serves the Vite production build (`dist/`) with SPA history fallback (`**` -> `/index.html`). |

---

## Chrome On-Device Multimodal Testing Setup

To test **Stage 1** and **Stage 3** on-device with Chrome's built-in Gemini Nano multimodal model:

1. **Use a supported desktop Chrome version** (Chrome Canary, Dev, or Stable supporting the Prompt API with multimodal input on eligible hardware).
2. **Enable the multimodal Prompt API flag**:
   - Open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`
   - Set it to **Enabled** and relaunch Chrome.
3. **Verify model availability in Chrome DevTools Console**:
   ```js
   await LanguageModel.availability()
   // Expected when ready: "available" (or "readily")

   // Multimodal capability check (matches src/hooks/useHybridStatus.js):
   await LanguageModel.availability({
     expectedInputs: [{ type: 'image' }, { type: 'text' }],
   })
   ```
   - `useHybridStatus` (`src/hooks/useHybridStatus.js`) runs `probeLocalAiAvailability()` on mount and exposes `localAiStatus` (`'available' | 'downloadable' | 'downloading' | 'unavailable'`), `localAiDetail`, `isOnline`, and `refreshLocalAiStatus`.
   - If the status is `'downloadable'`, Chrome will download the on-device Gemini Nano weights on first prompt invocation or via `chrome://components` ("Optimization Guide On Device Model").

### Automatic Cloud Fallback Behavior

When running ShelfSense in browsers or devices where `LanguageModel` is absent or returns `'unavailable'` (for example, Safari, Firefox, mobile browsers, or desktops without Gemini Nano weights downloaded):

- Stage 1 (`scanIngredientsFromPhoto`) and Stage 3 (`getQuickSubstitute`) still call `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE`.
- The Firebase AI Logic SDK automatically routes the request to the configured cloud model (`inCloudParams: { model: modelName }`, resolved from Remote Config `cloud_model_name`, defaulting to `'gemini-2.5-flash'`).
- `InferenceBadge` reports **`Cloud Fallback`** (when `InferenceSource.ON_DEVICE` is not returned by `PREFER_ON_DEVICE`), so judges and users can verify the exact runtime inference path and latency on every request.

---

## Local Setup, Verification, and Deployment

### Prerequisites

- Node.js 20+ and npm
- A Firebase project with:
  - **Firebase AI Logic** enabled (Gemini Developer API / Google AI backend)
  - **Authentication** enabled (Anonymous and Google providers)
  - **Cloud Firestore** created
  - **Remote Config** parameters (optional; safe defaults are bundled in `DEFAULT_REMOTE_CONFIG` in `src/lib/firebase.js`)
  - **App Check** site key (reCAPTCHA v3 or Enterprise; optional for local development, recommended for production)
- Firebase CLI (`npm install -g firebase-tools`) for Hosting deployment

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your Firebase web app configuration:

```bash
cp .env.example .env
```

Environment variables defined in `.env.example` and read in `src/lib/firebase.js`:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Yes | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | Firebase Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Yes | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Firebase Cloud Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase Web App ID |
| `VITE_FIREBASE_RECAPTCHA_SITE_KEY` | Optional | reCAPTCHA v3 or Enterprise site key for App Check |
| `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` | Optional | Set to `true` or a registered debug token UUID for localhost App Check testing |
| `VITE_FIREBASE_RECAPTCHA_PROVIDER` | Optional | Set to `enterprise` to use `ReCaptchaEnterpriseProvider` (defaults to `ReCaptchaV3Provider`) |

### 3. Run Local Development Server

```bash
npm run dev
```

### 4. Build and Preview Production Bundle

```bash
npm run build
npm run preview
```

### 5. Deploy to Firebase Hosting

`firebase.json` is preconfigured to deploy `dist` with SPA rewrites (`**` -> `/index.html`):

```bash
firebase login
firebase use <your-project-id>
npm run build
firebase deploy --only hosting
```

---

## Project Structure

```text
.
├── .env.example
├── LICENSE
├── firebase.json
├── index.html
├── package.json
├── public/
├── src/
│   ├── components/
│   │   ├── FloatingNavbar.jsx
│   │   ├── InferenceBadge.jsx
│   │   ├── IngredientChipsEditor.jsx
│   │   ├── PhotoScannerCard.jsx
│   │   ├── RecipeListSection.jsx
│   │   ├── SavedCookbookView.jsx
│   │   └── SubstitutePopover.jsx
│   ├── hooks/
│   │   └── useHybridStatus.js
│   ├── lib/
│   │   └── firebase.js
│   ├── services/
│   │   ├── cookbookService.js
│   │   └── hybridAi.js
│   ├── utils/
│   │   └── imageNormalizer.js
│   ├── index.css
│   └── main.jsx
└── vite.config.js
```

---

## License

Licensed under the [Apache-2.0](LICENSE) License.
