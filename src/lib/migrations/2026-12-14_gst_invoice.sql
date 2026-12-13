-- GST invoices: customer State/UT at checkout, invoice settings (admin panel), seller companies, invoices.
-- Safe to run more than once.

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
