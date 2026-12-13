-- Run this once to set up the DB schema

CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  mobile      VARCHAR(15) NOT NULL UNIQUE,
  country_code VARCHAR(5) NOT NULL DEFAULT '91',
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otps (
  id         SERIAL PRIMARY KEY,
  mobile     VARCHAR(15) NOT NULL,
  otp        VARCHAR(6) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  is_used    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_otps_mobile ON otps(mobile);

CREATE TABLE IF NOT EXISTS plans (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  original_price INTEGER NOT NULL,
  price          INTEGER NOT NULL,
  duration_days  INTEGER NOT NULL,
  description    TEXT,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO plans (name, original_price, price, duration_days, description)
SELECT v.* FROM (VALUES
  ('2 Days',   299,  169, 2,   'Do din ka full access'),
  ('7 Days',   499,  199, 7,   'Poore hafte ka mazza'),
  ('1 Month',  699,  299, 30,  'Poora mahine ka mazza'),
  ('1 Year',   1499, 399, 365, 'Poore saal ka unlimited mazza'),
  ('Lifetime', 2999, 599, 36500, 'Ek baar lo, hamesha ka mazza')
) AS v(name, original_price, price, duration_days, description)
WHERE NOT EXISTS (SELECT 1 FROM plans);

CREATE TABLE IF NOT EXISTS subscriptions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  plan_id     INTEGER NOT NULL REFERENCES plans(id),
  start_date  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date    TIMESTAMPTZ NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'active',  -- active | expired | cancelled
  payment_id  INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sub_user ON subscriptions(user_id);

CREATE TABLE IF NOT EXISTS payments (
  id                SERIAL PRIMARY KEY,
  user_id           INTEGER NOT NULL REFERENCES users(id),
  plan_id           INTEGER NOT NULL REFERENCES plans(id),
  txn_id            VARCHAR(100) NOT NULL UNIQUE,
  amount            INTEGER NOT NULL,
  status            VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | success | failed
  gateway_txn_id   VARCHAR(200),
  gateway_response JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pay_txn ON payments(txn_id);
CREATE INDEX IF NOT EXISTS idx_pay_user ON payments(user_id);

-- ── Marketing / Pixel tracking ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS pixels (
  id            SERIAL PRIMARY KEY,
  slug          VARCHAR(50)  NOT NULL UNIQUE,
  label         VARCHAR(100) NOT NULL,
  pixel_id      VARCHAR(20)  NOT NULL,
  access_token  TEXT         NOT NULL,
  ad_account_id VARCHAR(30),
  is_default    BOOLEAN      NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
-- Only one pixel can be default at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_pixels_one_default ON pixels(is_default) WHERE is_default = true;
CREATE INDEX IF NOT EXISTS idx_pixels_slug ON pixels(slug);

ALTER TABLE payments ADD COLUMN IF NOT EXISTS campaign_slug       VARCHAR(50);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS capi_sent           BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS capi_error          TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS meta_campaign_id    VARCHAR(50);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS meta_campaign_name  VARCHAR(200);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS fbp                 VARCHAR(200);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS fbc                 VARCHAR(200);
-- Legacy rename (Postgres has no RENAME COLUMN IF EXISTS)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'easebuzz_txn_id') THEN
    ALTER TABLE payments RENAME COLUMN easebuzz_txn_id TO gateway_txn_id;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'easebuzz_response') THEN
    ALTER TABLE payments RENAME COLUMN easebuzz_response TO gateway_response;
  END IF;
END $$;

-- ── Media buyers (clients) & first-touch attribution ────────────────

CREATE TABLE IF NOT EXISTS clients (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  username      VARCHAR(50),
  email         VARCHAR(150) UNIQUE,
  phone         VARCHAR(20),
  password_hash TEXT,
  is_active     BOOLEAN     NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE pixels ADD COLUMN IF NOT EXISTS client_id INTEGER REFERENCES clients(id);
CREATE INDEX IF NOT EXISTS idx_pixels_client ON pixels(client_id);

CREATE TABLE IF NOT EXISTS phone_attributions (
  mobile             VARCHAR(15) PRIMARY KEY,
  campaign_slug      VARCHAR(50),
  meta_campaign_id   VARCHAR(50),
  meta_campaign_name VARCHAR(200),
  fbp                VARCHAR(200),
  fbc                VARCHAR(200),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Gateway order id (UPI gateway) ──────────────────────────────

ALTER TABLE payments ADD COLUMN IF NOT EXISTS cf_order_id VARCHAR(100);

-- ── UPI gateway: background status watcher ──────────────────────────
-- Client IP/UA saved at initiate so Meta CAPI works when the watcher (no request) activates

ALTER TABLE payments ADD COLUMN IF NOT EXISTS client_ip  VARCHAR(64);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS user_agent TEXT;
CREATE INDEX IF NOT EXISTS idx_pay_pending ON payments(created_at) WHERE status = 'pending';

-- ── OTP brute-force guard ────────────────────────────────────────────

ALTER TABLE otps ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;

-- ── Admin-granted subscriptions ──────────────────────────────────────

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'payment'; -- payment | admin
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS note   TEXT;

-- ── MeraOTP (provider generates + verifies the OTP) ──────────────────

ALTER TABLE otps ADD COLUMN IF NOT EXISTS message_id VARCHAR(64);
ALTER TABLE otps ALTER COLUMN otp DROP NOT NULL;

-- ── fbc/fbp can exceed 200 chars ─────────────────────────────────
-- fbc = "fb.1.<ms>.<fbclid>" — Meta's fbclid regularly pushes it past 200 chars,
-- which made the payments INSERT fail with "value too long". varchar → text is metadata-only (no rewrite).
ALTER TABLE payments           ALTER COLUMN fbc TYPE TEXT, ALTER COLUMN fbp TYPE TEXT;
ALTER TABLE phone_attributions ALTER COLUMN fbc TYPE TEXT, ALTER COLUMN fbp TYPE TEXT;

-- ── Ad Mapping (ads without ?c=) ───────────────────────────────
-- Ads whose URL is missing ?c=<slug>: Meta ad / adset / campaign id → pixel slug.
-- Managed from the admin panel (bakchod_ad → Ad Mapping). The most specific id filled in is matched.
CREATE TABLE IF NOT EXISTS ad_slug_mappings (
  id            SERIAL PRIMARY KEY,
  ad_id         VARCHAR(40),
  adset_id      VARCHAR(40),
  campaign_id   VARCHAR(40),
  slug          VARCHAR(50)  NOT NULL REFERENCES pixels(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  campaign_name VARCHAR(200),
  adset_name    VARCHAR(200),
  ad_name       VARCHAR(200),
  note          TEXT,
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ad_slug_mappings_any_id CHECK (ad_id IS NOT NULL OR adset_id IS NOT NULL OR campaign_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ad_slug_mappings_ids_key
  ON ad_slug_mappings (COALESCE(ad_id, ''), COALESCE(adset_id, ''), COALESCE(campaign_id, ''));

-- ── Meta adset / ad ─────────────────────────────────────────────
-- Meta adset / ad tracking (URL params meta_adset_* / meta_ad_*, or Meta's utm_term / utm_content)
ALTER TABLE payments ADD COLUMN IF NOT EXISTS meta_adset_id   VARCHAR(50);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS meta_adset_name VARCHAR(200);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS meta_ad_id      VARCHAR(50);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS meta_ad_name    VARCHAR(200);
ALTER TABLE phone_attributions ADD COLUMN IF NOT EXISTS meta_adset_id   VARCHAR(50);
ALTER TABLE phone_attributions ADD COLUMN IF NOT EXISTS meta_adset_name VARCHAR(200);
ALTER TABLE phone_attributions ADD COLUMN IF NOT EXISTS meta_ad_id      VARCHAR(50);
ALTER TABLE phone_attributions ADD COLUMN IF NOT EXISTS meta_ad_name    VARCHAR(200);

-- ── Attribution source ───────────────────────────────────────────
-- Where a lead / payment got its pixel from: url (?c=) | mapping (Ad Mapping row) | history | default | manual
ALTER TABLE payments           ADD COLUMN IF NOT EXISTS attribution_via VARCHAR(10);
ALTER TABLE payments           ADD COLUMN IF NOT EXISTS ad_mapping_id   INTEGER;
ALTER TABLE phone_attributions ADD COLUMN IF NOT EXISTS attribution_via VARCHAR(10);
ALTER TABLE phone_attributions ADD COLUMN IF NOT EXISTS ad_mapping_id   INTEGER;
CREATE INDEX IF NOT EXISTS idx_payments_ad_mapping ON payments(ad_mapping_id) WHERE ad_mapping_id IS NOT NULL;

-- ── GST invoices (see migrations/2026-12-14_gst_invoice.sql) ─────────────
-- Customer location from the checkout IP (place of supply) — the customer is never asked
ALTER TABLE payments ADD COLUMN IF NOT EXISTS bill_state   VARCHAR(2);  -- GST state code, e.g. 27 = Maharashtra
ALTER TABLE payments ADD COLUMN IF NOT EXISTS bill_country VARCHAR(2);  -- ISO country from IP, e.g. IN
ALTER TABLE payments ADD COLUMN IF NOT EXISTS state_source VARCHAR(8);  -- ip (from IP) | mobile (mobile number's telecom circle) | default (neither → Chhattisgarh) | user (changed in checkout)

-- Invoice settings set from the admin panel: invoice_cus (on|off), invoice_type (gst|non-gst), gst_by (kaamaott|zenzworld),
-- invoice_site_code (2 chars, e.g. UL) — defaults off / gst / kaamaott / first 2 letters of the domain until set
CREATE TABLE IF NOT EXISTS app_settings (
  key        VARCHAR(50) PRIMARY KEY,
  value      TEXT        NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seller companies the invoice can be issued by (GST_BY)
CREATE TABLE IF NOT EXISTS gst_companies (
  key            VARCHAR(20)  PRIMARY KEY,           -- kaamaott | zenzworld
  legal_name     VARCHAR(200) NOT NULL,
  trade_name     VARCHAR(200),
  gstin          VARCHAR(15),
  pan            VARCHAR(10),
  address        TEXT,
  state_code     VARCHAR(2),                          -- GST state code of the GSTIN's state
  email          VARCHAR(150),
  phone          VARCHAR(20),
  sac            VARCHAR(8)   NOT NULL DEFAULT '998433', -- on-line video content
  gst_rate       NUMERIC(5,2) NOT NULL DEFAULT 18,
  invoice_prefix VARCHAR(3)   NOT NULL,               -- 1–2 chars; invoice no = PREFIX[N]/SITE/YY/000001 (max 16 chars)
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
INSERT INTO gst_companies (key, legal_name, invoice_prefix) VALUES
  ('kaamaott',  'Kaama OTT',  'KO'),
  ('zenzworld', 'Zenz World', 'ZW')
ON CONFLICT (key) DO NOTHING;

-- Consecutive numbering per company / series (gst | non-gst) / financial year
CREATE TABLE IF NOT EXISTS invoice_counters (
  company_key VARCHAR(20) NOT NULL,
  series      VARCHAR(8)  NOT NULL,
  fy          VARCHAR(4)  NOT NULL,  -- 2627 = FY 2026-27
  last_seq    INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (company_key, series, fy)
);

-- One invoice per successful payment; seller / buyer details are a snapshot taken at issue time
CREATE TABLE IF NOT EXISTS invoices (
  id              SERIAL PRIMARY KEY,
  payment_id      INTEGER      NOT NULL UNIQUE REFERENCES payments(id),
  invoice_no      VARCHAR(16)  NOT NULL UNIQUE,
  invoice_type    VARCHAR(8)   NOT NULL,             -- gst | non-gst
  company_key     VARCHAR(20)  NOT NULL,
  fy              VARCHAR(4)   NOT NULL,
  seq             INTEGER      NOT NULL,
  invoice_date    TIMESTAMPTZ  NOT NULL,
  place_of_supply VARCHAR(2),                        -- GST state code, 96 = outside India
  gst_rate        NUMERIC(5,2) NOT NULL DEFAULT 0,
  taxable         NUMERIC(12,2) NOT NULL,
  cgst            NUMERIC(12,2) NOT NULL DEFAULT 0,
  sgst            NUMERIC(12,2) NOT NULL DEFAULT 0,
  igst            NUMERIC(12,2) NOT NULL DEFAULT 0,
  total           NUMERIC(12,2) NOT NULL,
  data            JSONB        NOT NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(invoice_date);

-- ── Meta names can exceed 200 chars (same as fbc/fbp) ─────────────────────
ALTER TABLE payments           ALTER COLUMN meta_campaign_name TYPE TEXT, ALTER COLUMN meta_adset_name TYPE TEXT, ALTER COLUMN meta_ad_name TYPE TEXT;
ALTER TABLE phone_attributions ALTER COLUMN meta_campaign_name TYPE TEXT, ALTER COLUMN meta_adset_name TYPE TEXT, ALTER COLUMN meta_ad_name TYPE TEXT;
