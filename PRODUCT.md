# PRODUCT.md — A1Ops (OneApp AI Assistant)

## 1. Product Vision
A1Ops is a modular, multi-tenant Business Operations & AI Assistant SaaS designed for multi-branch businesses (such as heavy equipment spare parts, repair workshops, retail counters, and field service fleets). It works identically on **iOS Safari / Android Chrome as an installable PWA** and as a **controlled Android APK** for staff who need mandatory background GPS and offline-first walkie-talkie audio logging.

## 2. Core User Roles & Hierarchy
1. **Developer Super Admin (`A1Ops Mission Control`)**
   - Full visibility across all client tenants, active subscriptions, revenue, feature usage, and APK versions.
   - Controls tenant feature flags, staff/branch seat caps, version pinning, billing cycles (`weekly`, `monthly`, `yearly`), and APK access keys.
2. **Company Owner / Company Admin (`Business Command Center`)**
   - Manages their own isolated company, multiple branches/brands, staff accounts, pricing, GST/Nil filing, and AI voice/approval assistant.
3. **Operations Manager**
   - Controls the master dispatch calendar (Calendar View, List View, Staff View), assigns tasks timed by distance & live traffic, and monitors live GPS compliance.
4. **Branch Lead / POS Cashier**
   - Runs counter checkout (Cash / UPI / Credit), approves completed workshop repair tickets so stock only deducts after payment is confirmed.
5. **Workshop Mechanic & On-Site Technician**
   - Uses rugged mobile interface: intake photos/10s video, **no-delete Opus 128kbps Push-to-Talk walkie-talkie audio**, QR part scanning, and one-tap `TASK DONE • RETURNING TO BASE`.
6. **Delivery Driver**
   - Lightweight mobile view: route destination, parts manifest, mandatory GPS lock, arrival photo/video proof, and customer signature/audio receipt.
7. **Stock Tech & Accountant**
   - Stock Tech runs QR barcode stock takes and inter-branch transfers; Accountant receives one-click monthly GST / Zero-Nil filing packets.

## 3. Modular Metered Pricing Model
Clients only pay for what they use. All pricing is computed **server-side**:
- **Base Platform Fee**: Core ERP + Web Admin + 1 Branch.
- **Per-Staff Seat Fee**: Added per active worker/driver/mechanic account.
- **Per-Branch Fee**: Added per additional store, warehouse, or brand.
- **Modular Feature Add-Ons**:
  - `gps_lock_fleet`: Mandatory GPS compliance lock & live fleet map
  - `walkie_talkie_audio`: Immutable 128kbps Opus audio logs + local SQLite sync
  - `whatsapp_cloud_api`: Automated WhatsApp group & customer receipt sync
  - `ai_voice_assistant`: Owner voice queries, branch chime tones & approval queue
  - `gst_nil_filing`: Automated CGST/SGST/IGST & monthly Nil/Zero return exports
- **Billing Cycles**: Weekly, Monthly, or Yearly (with configurable discount).
- **Custom Software Upgrade**: Every Company Admin profile includes a `Request Custom Software Build` option to commission a private dedicated instance.

## 4. Tenant Version Pinning & Controlled APK
- Every company is pinned to a `release_channel` / `web_version` (e.g., `v1.0.0-stable`). New development ships to `canary` or `v1.1.0` without breaking existing paying clients until the Developer Super Admin promotes them.
- The Android APK is built in a separate `apps/mobile-apk` package, hosted on your web portal, and checks `/api/apk/handshake` on launch to verify license status, tenant subscription validity, and whether an APK update is available or required.

## 5. V1 Non-Goals
- No automated bank-account money transfers (all financial/outbound actions require explicit human approval).
- No unofficial WhatsApp personal-account scraping (uses official WhatsApp Business Cloud API).
- No AI transcription dependency for regional languages without reliable ASR (raw Opus audio is stored directly as immutable evidence).
