# PROJECT.md — Engineering Runbook & Structure

## 1. Tech Stack
- **Frontend PWA**: React 18, TypeScript, Vite, Tailwind CSS, Web App Manifest + Service Worker (iOS Safari & Android Chrome standalone PWA).
- **Backend API**: Node.js, Express, TypeScript, Zod (edge validation), Helmet (security headers), Cookie-based 3-way Auth.
- **Database & Auth Storage**: PostgreSQL / Supabase with forward-only SQL migrations and Row-Level Security (RLS).
- **Controlled Android APK**: Capacitor 6 (`apps/mobile-apk`) wrapping the PWA with native Android plugins (Foreground/Background GPS Lock, Audio Recording, Camera QR Scanner, Local SQLite).

## 2. Folder Structure
```text
D:\Oneapp Ai assistant\
├── README.md
├── PRODUCT.md
├── PROJECT.md
├── ARCHITECTURE.md
├── SECURITY.md
├── setup-a1ops.ps1
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql
├── apps/
│   ├── api/                        # Modular monolith backend
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env.example
│   │   └── src/
│   │       ├── index.ts
│   │       ├── middleware/
│   │       │   └── auth.ts
│   │       ├── schemas/
│   │       │   └── validation.ts
│   │       ├── services/
│   │       │   ├── pricingService.ts
│   │       │   ├── apkControlService.ts
│   │       │   └── gstService.ts
│   │       └── routes/
│   │           ├── auth.routes.ts
│   │           ├── devAdmin.routes.ts
│   │           ├── companyAdmin.routes.ts
│   │           └── apk.routes.ts
│   ├── web/                        # Installable PWA + Dual Admin Consoles
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vite.config.ts
│   │   ├── index.html
│   │   ├── public/
│   │   │   ├── manifest.json
│   │   │   └── sw.js
│   │   └── src/
│   │       ├── main.tsx
│   │       ├── index.css
│   │       ├── types/
│   │       │   └── domain.ts
│   │       ├── data/
│   │       │   └── mockSeed.ts
│   │       ├── components/
│   │       │   ├── DevSuperAdmin.tsx
│   │       │   ├── CompanyAdmin.tsx
│   │       │   └── MobilePwaPreview.tsx
│   │       └── App.tsx
│   └── mobile-apk/                 # Separated Controlled Android APK project
│       ├── package.json
│       ├── capacitor.config.ts
│       └── README-APK-BUILD.md
```

## 3. Environment Variables (`apps/api/.env`)
```env
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
SESSION_SECRET=replace_with_64_char_random_hex
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
WHATSAPP_API_TOKEN=optional_meta_cloud_api_token
WHATSAPP_WEBHOOK_SECRET=optional_webhook_hmac_secret
GOOGLE_DRIVE_BACKUP_FOLDER_ID=optional_drive_folder_id
```

## 4. Verification Checklist Before Deployment
1. `npm run typecheck` in both `apps/api` and `apps/web`.
2. Verify `/health` returns `200 OK` without leaking env config.
3. Confirm security headers (`CSP`, `X-Content-Type-Options`, `Referrer-Policy`, `HSTS`) are active.
4. Test 360px mobile viewport and iOS Safari "Add to Home Screen" standalone mode.
