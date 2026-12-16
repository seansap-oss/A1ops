# SECURITY.md — A1Ops Security Baseline

## 1. Authentication & Session Management (3-Way Auth)
- Unified `users` model supporting:
  1. **Username / Email + Password** (hashed with Argon2id or bcrypt; never stored plaintext).
  2. **Email / Mobile OTP** (6-digit code, 5-minute TTL, hashed at rest, strictly rate-limited).
  3. **OAuth (Google Sign-In)**.
- All three flows issue **`HttpOnly`, `Secure`, `SameSite=Lax`** session cookies. Long-lived tokens are never stored in `localStorage`.

## 2. Strict Role & Tenant Isolation
- **Developer Super Admin (`developer_super_admin`)** routes live under `/api/dev-admin/*` and require server-side role verification.
- **Company Admin & Staff** routes enforce `tenant_id` scoping on every SQL query and via PostgreSQL Row-Level Security (RLS). A user in Company A can never read or mutate Company B's stock, invoices, or GPS logs.
- Client-side hidden buttons or disabled UI tabs are never trusted as access control.

## 3. Financial & Inventory Integrity
- **Server-Side Math Only**: Metered SaaS subscription prices, POS invoice totals, and CGST/SGST/IGST calculations are computed strictly on the server from database unit prices. Client-submitted totals are ignored.
- **POS Approval Gate**: Mechanics can reserve parts on a job card, but inventory deduction only executes inside a database transaction when a `branch_lead` or `company_owner` approves payment.
- **Immutable Audio Logs**: Walkie-talkie audio rows have `is_locked = true` enforced at the database policy level (no `DELETE` permission for field staff roles).

## 4. HTTP, Upload & Webhook Hardening
- **Security Headers**: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`.
- **Strict CORS**: Explicit origin allowlist only (never `*` with credentials).
- **Rate Limiting**: Applied to `/api/auth/login`, `/api/auth/otp`, and `/api/apk/handshake`.
- **Upload Validation**: Photos, videos, and Opus audio files are checked by magic bytes and size caps, saved with random UUID storage keys, and served non-executably.
- **Webhook Verification**: WhatsApp Cloud API webhooks verify HMAC-SHA256 signatures against the raw request body before JSON parsing.
- **PII Scrubbing**: Passwords, OTPs, session cookies, and tokens are scrubbed from all server logs.
