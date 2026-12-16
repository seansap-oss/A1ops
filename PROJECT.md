# Engineering runbook

Node 24, TypeScript, Express, Zod, pg and PGlite power apps/api. React, Tailwind and Vite power apps/web. apps/mobile-apk contains the Capacitor 6 wrapper, Gradle project and build guide. The database lives under supabase/migrations. Apply 0001 and 0002 in order on a fresh Supabase database. Existing 0001 installations should apply only 0002.

## Environment

Copy apps/api/.env.example once. PORT defaults to 4000. CORS_ORIGIN is a comma-separated list of exact origins, with the web origin first for OAuth. API_PROXY overrides the Vite upstream. AUTH_ENFORCE=true enables login. NODE_ENV=production forces enforcement. DATABASE_URL selects PostgreSQL, LOCAL_DB overrides the embedded directory. SUPABASE_URL and SUPABASE_ANON_KEY configure managed identity. VITE_API_ORIGIN is the native API base and must never contain secrets.

Optional integration variables belong only on the server. WA_APP_SECRET and WA_VERIFY_TOKEN protect Meta callbacks. CALL_SECRET signs companion callbacks. WA_ACCOUNTS and CALL_ACCOUNTS contain JSON maps from provider account IDs to workspace slugs. WORKER=true enables scheduled jobs in one enforced API process. ENABLE_SENDS=true additionally enables approved delivery. OUTBOUND_ACCOUNTS maps workspace slugs to gmailToken, whatsappToken, phoneId and version. DRIVE_FOLDER, DRIVE_TOKEN and BACKUP_KEY configure encrypted snapshots. Provide a random 32-byte key as 64 hexadecimal characters. Rotate provider tokens outside the app.

## Verify

```powershell
npm.cmd --prefix apps/api run typecheck
npm.cmd --prefix apps/web run typecheck
npm.cmd --prefix apps/api test
npm.cmd --prefix apps/api run build
npm.cmd --prefix apps/web run build
npm.cmd ci --prefix tests
npm.cmd --prefix tests test
curl.exe -i http://localhost:5173/health
```

Browser checks require Chrome and free ports 4176 and 4177. Tests start isolated in-memory databases. Expect status 200, CSP, HSTS, nosniff and Referrer-Policy. Open all four routes at 360 px and desktop sizes, toggle every theme, refresh, inspect a tenant and test microphone permission. Reserve a part under QR Catalog, complete the repair, approve at POS and inspect the invoice and stock. Test production service worker behavior over HTTPS or localhost with a same-origin API proxy and SPA navigation fallback.

## Release gaps

Validate Supabase and provider credentials, role coverage and tenant isolation in staging. Test real Android and iOS hardware, especially permissions, audio formats, cookie handling, offline recovery and background tracking. Native release signing, server-controlled web artifact selection, strong device attestation, full offline media, verified video duration, live traffic, embedded fleet map, two-way Gmail and Calendar sync, general AI and automated transcription remain open. The landing preview illustrates intended behavior. No paid service or filing is connected by default.
