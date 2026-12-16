# ARCHITECTURE.md — Multi-Tenant Versioned SaaS & Controlled APK

## 1. Modular Monolith Backend Pattern
All API endpoints follow strict unidirectional layering:
`HTTP Route (thin) -> Zod Schema Validation -> Pure Service Module -> Parameterized Repository (Supabase/Postgres)`

- **No business logic in routes.**
- **Explicit state machines** for workshop jobs (`intake -> parts_reserved -> completed -> pos_approved_stock_deducted`) and invoices (`draft -> paid -> gst_filed`).
- **Idempotency keys** (`Idempotency-Key` header) required on payment approvals, invoice creation, and outbound WhatsApp dispatches so flaky mobile networks never double-bill or double-deduct stock.

## 2. Tenant Version Pinning Strategy
To allow continuous development without breaking live paying businesses:
1. Every tenant row in `tenants` references `pinned_release_id` (e.g., `v1.0.0-stable`).
2. Frontend assets are deployed to versioned paths or release channels (`/releases/v1.0.0/`, `/releases/v1.1.0-beta/`), and API feature gates read `tenant.enabled_features` and `release_versions` from the database.
3. You can build and test `v1.2.0` on your internal sandbox tenant while existing clients remain safely locked on `v1.0.0-stable` until you click **Promote Version** in Developer Super Admin.

## 3. Controlled Android APK Lifecycle
1. **Separated Build Target**: `apps/mobile-apk` uses Capacitor to package the PWA into a signed Android `.apk`.
2. **Launch Handshake (`POST /api/apk/handshake`)**:
   - Sends `device_id`, `installed_apk_version`, and `tenant_slug`.
   - Server checks:
     - Is the tenant's Weekly/Monthly/Yearly subscription active?
     - Is this device/staff member authorized?
     - Is `installed_apk_version < min_apk_version`? -> If yes, locks the app and displays a direct **Download Latest APK** button pointing to your hosted APK URL.
     - Is `installed_apk_version < latest_apk_version`? -> Shows a non-blocking **Update Available** banner.
3. **Mandatory GPS Lock**:
   - When `gps_lock_fleet` is enabled for the tenant, the APK checks native GPS status before allowing Clock-In or Task Acceptance.
   - Turning off GPS triggers a compliance alert to the Operations Manager and locks active task buttons until restored.

## 4. Offline-First & Hourly Google Drive Backup
- Mobile staff actions (photos, 128kbps Opus audio logs, job ticks) write to **local SQLite** first, then sync to Supabase when online.
- A scheduled cron job runs every hour to export encrypted database snapshots and audio/photo archives to the company's linked Google Drive folder.
