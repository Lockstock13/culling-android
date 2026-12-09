# PhotoCull Pro

Professional photo culling and batch export tool. React 18 + Vite + TypeScript,
wrapped with Capacitor 8 for Android.

## Web (Vite)

```bash
npm install
npm run dev      # dev server
npm test         # unit tests (Vitest)
npm run build    # typecheck + production build
```

## Android (Capacitor)

Requires JDK 21, Android SDK Platform 36 and Build-Tools 36.

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug   # debug APK
cd android && ./gradlew assembleRelease # release APK (needs signing, see below)
```

Outputs land in `android/app/build/outputs/apk/`.

### Release signing

`android/app/build.gradle` reads `android/keystore.properties` when it exists
and signs the release build with it. Both the properties file and the keystore
are git-ignored:

```properties
# android/keystore.properties
storeFile=../keystore/photocull-release.jks
storePassword=...
keyAlias=photocull
keyPassword=...
```

Without that file, `assembleRelease` still builds but produces an unsigned APK.

## Android storage model

All photo access goes through the Storage Access Framework:
`ACTION_OPEN_DOCUMENT_TREE` plus persistable `content://` URIs. Consequences:

- No `MANAGE_EXTERNAL_STORAGE` and no `requestLegacyExternalStorage`; those are
  unnecessary here and `MANAGE_EXTERNAL_STORAGE` triggers a Play policy review.
- Folder import walks subdirectories recursively (depth-limited).
- Export copies untouched originals straight from their `content://` URI
  (`FolderAccessPlugin.copyFile`), so the bytes never cross the JS bridge as
  base64. Only resized/re-encoded files are transferred.
- Sharing originals copies them to the app cache natively before handing them
  to `FileProvider`.
