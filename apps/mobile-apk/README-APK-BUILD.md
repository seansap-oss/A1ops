# Separated Controlled Android APK Build Guide

This folder is intentionally separated from `apps/web` and `apps/api` so you can build, sign, and versionize Android APKs independently.

## Build Steps
1. Build the web PWA first:
   ```powershell
   cd "..\web"
   npm install
   npm run build
   ```
2. Initialize and sync the Android project:
   ```powershell
   cd "..\mobile-apk"
   npm install
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
3. In Android Studio, generate a signed `.apk` (e.g., `a1ops-field-v1.0.2.apk`).
4. Upload the `.apk` to your web portal `/downloads/` storage and register its version + SHA-256 hash inside **A1Ops Developer Super Admin** so connected field phones automatically receive update prompts.
