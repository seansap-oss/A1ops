-- A1Ops Forward-Only Migration 0001: Multi-Tenant SaaS, Version Pinning, Controlled APK & Industrial ERP
-- Run in Supabase SQL Editor

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Release Versions (Web PWA + Controlled Android APK)
CREATE TABLE release_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_tag TEXT NOT NULL UNIQUE,           -- e.g., 'v1.0.0-stable', 'v1.1.0-beta'
  channel TEXT NOT NULL DEFAULT 'stable' CHECK (channel IN ('stable', 'beta', 'custom')),
  min_apk_version TEXT NOT NULL DEFAULT '1.0.0',
  latest_apk_version TEXT NOT NULL DEFAULT '1.0.0',
  apk_download_url TEXT,
  apk_sha256 TEXT,
  force_apk_update BOOLEAN NOT NULL DEFAULT FALSE,
  release_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tenants (Client Companies)
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  company_name TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  pinned_release_id UUID REFERENCES release_versions(id),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('weekly', 'monthly', 'yearly')),
  plan_status TEXT NOT NULL DEFAULT 'active' CHECK (plan_status IN ('trial', 'active', 'past_due', 'suspended')),
  subscription_expires_at TIMESTAMPTZ,
  max_staff INT NOT NULL DEFAULT 10,
  max_branches INT NOT NULL DEFAULT 2,
  enabled_features JSONB NOT NULL DEFAULT '{"gps_lock_fleet": true, "walkie_talkie_audio": true, "whatsapp_cloud_api": false, "ai_voice_assistant": false, "gst_nil_filing": true}'::jsonb,
  computed_price_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  custom_build_requested BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Unified 3-Way Auth Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE, -- NULL for developer_super_admin
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT,
  oauth_provider TEXT,
  oauth_subject TEXT,
  role TEXT NOT NULL CHECK (role IN (
    'developer_super_admin',
    'company_owner',
    'ops_manager',
    'branch_lead',
    'mechanic',
    'driver',
    'pos_cashier',
    'stock_tech',
    'accountant'
  )),
  apk_login_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Hashed OTP & Session Tables
CREATE TABLE otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_id TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Controlled APK Device Registry
CREATE TABLE apk_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  device_uuid TEXT NOT NULL UNIQUE,
  installed_version TEXT NOT NULL,
  gps_compliance_ok BOOLEAN NOT NULL DEFAULT FALSE,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Branches / Brands inside a Tenant
CREATE TABLE branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  branch_number INT NOT NULL,
  branch_name TEXT NOT NULL,
  gstin TEXT,
  chime_tone TEXT NOT NULL DEFAULT 'tone_a',
  theme_accent TEXT NOT NULL DEFAULT '#FFB300',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, branch_number)
);

-- 7. Parts Catalog & Multi-Branch Inventory
CREATE TABLE parts_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  sku_code TEXT NOT NULL,
  part_name TEXT NOT NULL,
  hsn_code TEXT,
  unit_price_inr NUMERIC(12,2) NOT NULL,
  gst_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 18.00,
  qr_payload TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, sku_code)
);

CREATE TABLE branch_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  part_id UUID NOT NULL REFERENCES parts_catalog(id) ON DELETE CASCADE,
  bin_location TEXT,
  qty_on_hand INT NOT NULL DEFAULT 0,
  qty_reserved INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (branch_id, part_id)
);

-- 8. Workshop Jobs & Immutable Walkie-Talkie Audio Logs
CREATE TABLE workshop_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  job_code TEXT NOT NULL,
  assigned_user_id UUID REFERENCES users(id),
  customer_name TEXT NOT NULL,
  machine_model TEXT,
  status TEXT NOT NULL DEFAULT 'intake' CHECK (status IN ('intake', 'in_progress', 'completed_pending_pos', 'paid_stock_deducted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_media_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES workshop_jobs(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES users(id),
  media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video_10s', 'opus_audio_128k')),
  storage_key TEXT NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT TRUE, -- Cannot be deleted by field staff
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. POS Invoices & Monthly GST / Nil Filing Ledger
CREATE TABLE pos_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  workshop_job_id UUID REFERENCES workshop_jobs(id),
  idempotency_key TEXT NOT NULL UNIQUE,
  taxable_amount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  cgst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  sgst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  igst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_payable_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT CHECK (payment_method IN ('cash', 'upi', 'credit')),
  approved_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE gst_monthly_filings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  filing_month TEXT NOT NULL, -- YYYY-MM
  is_nil_filing BOOLEAN NOT NULL DEFAULT FALSE,
  total_taxable_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_gst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  sent_to_accountant_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, filing_month)
);

-- 10. Mandatory GPS Telemetry & Dispatch Tasks
CREATE TABLE gps_telemetry_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  speed_kmh NUMERIC(6,2),
  battery_pct INT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security (RLS) on tenant-scoped tables
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE parts_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE branch_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_media_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE pos_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE gst_monthly_filings ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_telemetry_logs ENABLE ROW LEVEL SECURITY;

-- Seed default stable release
INSERT INTO release_versions (version_tag, channel, min_apk_version, latest_apk_version, apk_download_url, release_notes)
VALUES ('v1.0.0-stable', 'stable', '1.0.0', '1.0.0', 'https://a1ops.yourdomain.com/downloads/a1ops-v1.0.0.apk', 'Initial stable multi-tenant release');
