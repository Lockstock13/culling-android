<p align="center">
  <img src="public/pwa-192x192.png" width="112" alt="PhotoCull Pro" />
</p>

<h1 align="center">PhotoCull Pro</h1>

<p align="center">
  <strong>Cull thousands of photos at the speed of thought.</strong><br />
  A keyboard-first culling and batch export studio for photographers — on the web and on Android.
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white" />
  <img alt="Capacitor" src="https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-15%20passing-3FB950" />
  <img alt="Version" src="https://img.shields.io/badge/version-1.1.0-3B82F6" />
</p>

<p align="center">
  <img src="docs/screenshots/desktop-grid.jpg" alt="PhotoCull Pro photo grid with star ratings and Bridge colour labels" />
</p>

---

## Why PhotoCull Pro?

Culling a 2 000-photo wedding on a laptop usually means waiting for thumbnails, juggling folders, and losing your ratings between sessions. PhotoCull Pro is built around three ideas:

- **Instant feedback** — files are registered in the first frame, then metadata and thumbnails stream in on background workers.
- **Camera-native metadata** — reads and writes EXIF/XMP star ratings and Adobe Bridge colour labels, straight to the original file on Android.
- **No ecosystem lock-in** — a plain folder in, a plain folder out. No catalogue, no import database, no subscription.

## Features

| | |
|---|---|
| ⚡ **Fast import** | Two-phase import: the grid appears immediately, EXIF and thumbnails fill in behind it. |
| 📁 **Recursive folder import** | Walks nested folders (depth-limited) and keys photos by relative path, so `Day1/IMG_0001` and `Day2/IMG_0001` stay separate. |
| ⭐ **Ratings & colour labels** | 1–5 stars plus Adobe Bridge labels (Select, Second, Approved, Review, To Do), with minimum-star filtering. |
| 🏷️ **EXIF / XMP sync** | Reads existing camera ratings on import and writes new ones back to the original file on Android. |
| 🔍 **Metadata inspector** | Histogram, camera/lens, exposure, file properties, and quick rating controls in one panel. |
| 🖼️ **RAW aware** | JPEG previews for RAW files are extracted from the embedded preview when the browser cannot decode RAW. |
| 💾 **Crash-safe ratings** | Ratings persist in `localStorage` (debounced) and are restored when the same folder is re-imported. |
| 📦 **Batch export** | Rename by camera number, sequence, date, or camera model; resize and re-encode; optional sidecar captions. |
| 📱 **Mobile-first** | Thumb-friendly rating bar, gesture navigation, and a dedicated bottom nav. |
| 🔐 **SAF-only storage** | Android access goes through the Storage Access Framework — no broad storage permission required. |
| 🧩 **Offline PWA** | Installable, works offline after the first load. |

## Screenshots

### Viewer & inspector

<p align="center">
  <img src="docs/screenshots/desktop-viewer.jpg" width="49%" alt="Viewer with filmstrip and rating controls" />
  <img src="docs/screenshots/desktop-inspector.jpg" width="49%" alt="Adobe Bridge style metadata inspector" />
</p>

### Export workflow

<p align="center">
  <img src="docs/screenshots/desktop-export.jpg" width="72%" alt="Export sheet with rename, resolution and quality options" />
</p>

### On a phone

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" width="31%" alt="Mobile landing screen" />
  <img src="docs/screenshots/mobile-grid.jpg" width="31%" alt="Mobile two-column photo grid" />
  <img src="docs/screenshots/mobile-viewer.jpg" width="31%" alt="Mobile viewer with thumb-friendly rating bar" />
</p>

## Quick start

### Web

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (Vitest)
npm run build    # typecheck + production build
```

Requires Node 18+. The web build is a PWA and can be installed from the browser.

### Android

Requires **JDK 21**, Android SDK **Platform 36**, and **Build-Tools 36**.

```bash
npm run build
npx cap sync android

cd android
./gradlew assembleDebug     # debug APK
./gradlew assembleRelease   # release APK
```

APKs land in `android/app/build/outputs/apk/`.

#### Release signing

`android/app/build.gradle` signs release builds with `android/keystore.properties` when it exists. Both the properties file and the keystore are git-ignored — back them up, or you will not be able to update an installed app.

```properties
# android/keystore.properties
storeFile=../keystore/photocull-release.jks
storePassword=********
keyAlias=photocull
keyPassword=********
```

Without that file, `assembleRelease` produces an unsigned APK.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `←` / `→` | Previous / next photo |
| `1` – `5` | Star rating |
| `6` – `9` | Bridge colour labels: red, yellow, green, blue |
| `0` | Clear rating and label |
| `X` | Mark as rejected |
| `I` | Toggle metadata inspector |
| `G` / `Esc` | Back to grid |
| `F` | Toggle fullscreen |
| `Space` | Quick zoom |
| `?` | Shortcut help |

### Mobile gestures

| Gesture | Action |
|---|---|
| Swipe | Fluid photo carousel |
| Long press | Select a photo in the grid |
| Flick up | Assign 5 stars |
| Flick down | Dismiss viewer |
| Double tap | Zoom to tap point |
| Pinch | Continuous zoom |
| Tap centre | Toggle immersive mode |

## Architecture

```
src/
├── components/     React UI (grid, viewer, inspector, export sheet)
├── services/
│   ├── imageService.ts      import pipeline + background queues
│   ├── exportService.ts     batch export orchestration
│   ├── nativeFolder.ts      Capacitor bridge to the SAF plugin
│   ├── ratingCache.ts       debounced rating persistence
│   ├── nativeRatingQueue.ts per-file EXIF write queue
│   ├── filename.ts          pure export naming rules
│   └── photoFilters.ts      pure filter/sort pipeline
├── store/          Zustand store
└── workers/        metadata, thumbnail and export Web Workers
```

**Rendering** — a virtualised grid (`@tanstack/react-virtual`) keeps 2 000+ photos smooth; thumbnails are generated in workers with `OffscreenCanvas` and cached in IndexedDB.

**Android bridge** — `FolderAccessPlugin.java` wraps SAF tree picking, recursive listing, streaming copy, sharing and EXIF rating writes. Untouched originals are copied natively (`content://` → `content://`), so full-size files never cross the JS bridge as base64.

## Android storage model

Photo access uses `ACTION_OPEN_DOCUMENT_TREE` with persistable `content://` URIs. Consequently:

- Only `INTERNET` and `VIBRATE` are declared.
- `MANAGE_EXTERNAL_STORAGE` is intentionally **not** requested — it triggers a Google Play policy review and is unnecessary with SAF.
- `requestLegacyExternalStorage` is not used; it only applied to Android 10 and is ignored on Android 11+.

## Roadmap

- [x] Recursive SAF import with per-path photo identity
- [x] Native copy export (no base64 round trip)
- [x] RAW embedded-preview fallback
- [x] Debounced, serialised rating writes
- [x] Release signing configuration
- [ ] Play Store release track
- [ ] Light theme

---

<p align="center">
  Built with React, TypeScript, Vite and Capacitor.
</p>
