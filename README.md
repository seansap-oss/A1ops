# A1Ops — OneApp AI Assistant (Multi-Tenant SaaS + Controlled APK)

A1Ops is a multi-tenant Business Operations, Industrial ERP, Field Dispatch, and AI Assistant platform built as a **mobile-first Progressive Web App (PWA)** (iOS Safari & Android Chrome native-feel) paired with a **separated, version-controlled Android APK** for field workers, mechanics, drivers, and branch staff.

## Dual-Admin Architecture
1. **A1Ops Developer Super Admin (`Mission Control`)** — For you (the platform developer):
   - Onboard & manage all client companies.
   - Assign **Weekly / Monthly / Yearly** billing cycles.
   - Metered modular pricing: price scales automatically by **Staff Seats + Branches + Enabled Features**.
   - **Tenant Version Pinning**: Pin each company to a specific release (`v1.0.0-stable`, `v1.1.0-canary`, or `custom-build`) so ongoing development never disrupts live client businesses.
   - **Controlled APK Distribution**: Publish APK builds, enforce minimum versions, trigger in-app update prompts, and approve/revoke APK device logins.
2. **Company Admin (`Business Command Center`)** — For each client company:
   - Add branches/brands, manage staff roles, dispatch calendar (Calendar / List / Staff views), QR stock catalog, Repair-to-POS payment approval gate, GST + Nil/Zero Filing, and Accountant Sync.

---

## Quick Start (Windows PowerShell → `D:\Oneapp Ai assistant`)

### 1. Extract the ZIP from Downloads to `D:\Oneapp Ai assistant`
```powershell
New-Item -ItemType Directory -Force -Path "D:\Oneapp Ai assistant"
Expand-Archive -Path "$env:USERPROFILE\Downloads\a1ops-oneapp-ai-assistant.zip" -DestinationPath "D:\Oneapp Ai assistant" -Force
cd "D:\Oneapp Ai assistant"
```

### 2. Connect to GitHub (`https://github.com/seansap-oss/A1ops`)
```powershell
git init
git branch -M main
git remote add origin https://github.com/seansap-oss/A1ops.git
git add .
git commit -m "chore: initial A1Ops SaaS, PWA, Dual Admin & Controlled APK scaffold"
git push -u origin main
```

### 3. Run Locally (Frontend PWA + Backend API)
```powershell
# Terminal 1 — Backend API
cd "D:\Oneapp Ai assistant\apps\api"
Copy-Item .env.example .env
npm install
npm run dev

# Terminal 2 — Frontend PWA (Developer Super Admin + Company Admin + Mobile PWA)
cd "D:\Oneapp Ai assistant\apps\web"
npm install
npm run dev
```

### 4. Handoff to AntiGravity & Supabase
1. Create a Supabase project and run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor.
2. Paste `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SESSION_SECRET` into `apps/api/.env`.
3. Open `D:\Oneapp Ai assistant` in AntiGravity — `PRODUCT.md`, `PROJECT.md`, `ARCHITECTURE.md`, and `SECURITY.md` provide full context so AntiGravity can wire live Supabase queries, WhatsApp Cloud API webhooks, and Android Capacitor builds seamlessly.
