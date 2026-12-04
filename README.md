# PhotoCull Pro

Professional photo culling and batch export tool.

## Web (Vite)

```bash
npm install
npm run dev
```

## Android (Capacitor)

```bash
npm run build
npx cap sync android
npx cap open android
```

Notes:
- Folder export uses native Storage Access Framework in the Android wrapper.
- Folder import uses native picker and reads files into the web layer (first version, may be memory-heavy for huge folders).
