// Server-only: invoice settings, seller companies, invoice issue + printable HTML.
// Plan prices are GST-inclusive: a ₹199 payment at 18% = ₹168.64 taxable + ₹30.36 GST.
// Same state as the seller's GSTIN → CGST + SGST, otherwise IGST.
import pool from './db';
import { FOREIGN_POS, isStateCode, stateName } from './indianStates';
import { gatewayDisplayName } from './gateway';

export type InvoiceType = 'gst' | 'non-gst';
export type GstBy = 'kaamaott' | 'zenzworld';
export const GST_BY_OPTIONS: GstBy[] = ['kaamaott', 'zenzworld'];
export const GST_BY_LABEL: Record<GstBy, string> = { kaamaott: 'Kaama OTT', zenzworld: 'Zenz World' };

// ── Settings: set from the admin panel only (app_settings) — defaults until the admin picks ────
const parseOnOff = (v: string | undefined | null): boolean | null => {
  const s = (v ?? '').trim().toLowerCase();
  if (['on', 'true', '1', 'yes'].includes(s)) return true;
  if (['off', 'false', '0', 'no'].includes(s)) return false;
  return null;
};
const parseType = (v: string | undefined | null): InvoiceType | null => {
  const s = (v ?? '').trim().toLowerCase().replace(/[_ ]/g, '-');
  return s === 'gst' ? 'gst' : s === 'non-gst' || s === 'nongst' ? 'non-gst' : null;
};
const parseGstBy = (v: string | undefined | null): GstBy | null => {
  const s = (v ?? '').trim().toLowerCase().replace(/[^a-z]/g, '');
  return s === 'kaamaott' || s === 'zenzworld' ? s : null;
};
// Site code inside the invoice no (KO/UL/26/000001) — keeps numbers unique when several sites bill under one GSTIN
const parseSiteCode = (v: string | undefined | null): string | null => {
  const s = (v ?? '').trim().toUpperCase();
  return /^[A-Z0-9]{2}$/.test(s) ? s : null;
};
// Until set in admin: first 2 letters of the site's domain
const defaultSiteCode = () =>
  parseSiteCode((process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/^https?:\/\/(www\.)?/, '').slice(0, 2)) ?? 'XX';

export interface InvoiceSettings {
  invoiceCus: boolean; // customer can see / download their invoices
  invoiceType: InvoiceType;
  gstBy: GstBy;
  siteCode: string; // 2 letters/digits, e.g. UL
}

// Used until the admin sets a value
const defaults = (): InvoiceSettings => ({ invoiceCus: false, invoiceType: 'gst', gstBy: 'kaamaott', siteCode: defaultSiteCode() });

const SETTING_KEYS = { invoiceCus: 'invoice_cus', invoiceType: 'invoice_type', gstBy: 'gst_by', siteCode: 'invoice_site_code' } as const;

export async function getInvoiceSettings(): Promise<InvoiceSettings> {
  const d = defaults();
  const r = await pool.query(`SELECT key, value FROM app_settings WHERE key = ANY($1)`, [Object.values(SETTING_KEYS)]);
  const db = Object.fromEntries(r.rows.map((x: { key: string; value: string }) => [x.key, x.value]));
  const cus = parseOnOff(db.invoice_cus);
  const type = parseType(db.invoice_type);
  const by = parseGstBy(db.gst_by);
  return {
    invoiceCus: cus ?? d.invoiceCus,
    invoiceType: type ?? d.invoiceType,
    gstBy: by ?? d.gstBy,
    siteCode: parseSiteCode(db.invoice_site_code) ?? d.siteCode,
  };
}

export async function setInvoiceSetting(name: keyof InvoiceSettings, value: string | boolean): Promise<string | null> {
  const key = SETTING_KEYS[name];
  let v: string | null;
  if (name === 'invoiceCus') {
    const on = typeof value === 'boolean' ? value : parseOnOff(String(value));
    v = on === null ? null : on ? 'on' : 'off';
  } else {
    v = name === 'invoiceType' ? parseType(String(value))
      : name === 'siteCode' ? parseSiteCode(String(value))
      : parseGstBy(String(value));
  }
  if (v === null) return name === 'siteCode' ? 'Site code 2 letters/digits ka hona chahiye (e.g. UL)' : `Invalid value for ${name}`;
  await pool.query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, v],
  );
  return null;
}

// ── Seller companies ────────────────────────────────────────────────────────
export interface GstCompany {
  key: GstBy;
  legal_name: string;
  trade_name: string | null;
  gstin: string | null;
  pan: string | null;
  address: string | null;
  state_code: string | null;
  email: string | null;
  phone: string | null;
  sac: string;
  gst_rate: number;
  invoice_prefix: string;
}

const COMPANY_COLS = 'key, legal_name, trade_name, gstin, pan, address, state_code, email, phone, sac, gst_rate::float AS gst_rate, invoice_prefix';

export async function getCompanies(): Promise<GstCompany[]> {
  const r = await pool.query(`SELECT ${COMPANY_COLS} FROM gst_companies WHERE key = ANY($1) ORDER BY key`, [GST_BY_OPTIONS]);
  return r.rows;
}

export async function getCompany(key: GstBy): Promise<GstCompany | null> {
  const r = await pool.query(`SELECT ${COMPANY_COLS} FROM gst_companies WHERE key = $1`, [key]);
  return r.rows[0] ?? null;
}

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export async function updateCompany(key: GstBy, input: Record<string, unknown>): Promise<string | null> {
  const str = (k: string, max: number) => {
    const v = typeof input[k] === 'string' ? (input[k] as string).trim() : '';
    return v ? v.slice(0, max) : null;
  };
  const legal_name = str('legal_name', 200);
  const gstin = str('gstin', 15)?.toUpperCase() ?? null;
  const pan = str('pan', 10)?.toUpperCase() ?? null;
  const state_code = str('state_code', 2);
  const sac = str('sac', 8) ?? '998433';
  const prefix = (str('invoice_prefix', 2) ?? '').toUpperCase();
  const rate = Number(input.gst_rate ?? 18);

  if (!legal_name) return 'Legal name is required';
  if (gstin && !GSTIN_RE.test(gstin)) return 'GSTIN format galat hai (15 characters, e.g. 27ABCDE1234F1Z5)';
  if (pan && !PAN_RE.test(pan)) return 'PAN format galat hai (e.g. ABCDE1234F)';
  if (state_code && !isStateCode(state_code)) return 'State galat hai';
  if (gstin && state_code && gstin.slice(0, 2) !== state_code) return 'GSTIN ke pehle 2 digit state code se match nahi kar rahe';
  if (gstin && pan && gstin.slice(2, 12) !== pan) return 'PAN GSTIN se match nahi kar raha';
  if (!/^[A-Z0-9]{1,2}$/.test(prefix)) return 'Invoice prefix 1–2 letters/digits ka hona chahiye';
  if (!/^\d{4,8}$/.test(sac)) return 'SAC code 4–8 digits ka hona chahiye';
  if (!Number.isFinite(rate) || rate < 0 || rate > 28) return 'GST rate 0–28 ke beech hona chahiye';

  await pool.query(
    `UPDATE gst_companies SET legal_name=$2, trade_name=$3, gstin=$4, pan=$5, address=$6, state_code=$7, email=$8, phone=$9,
            sac=$10, gst_rate=$11, invoice_prefix=$12, updated_at=NOW()
     WHERE key=$1`,
    [key, legal_name, str('trade_name', 200), gstin, pan, str('address', 1000), state_code ?? (gstin ? gstin.slice(0, 2) : null),
     str('email', 150), str('phone', 20), sac, rate, prefix],
  );
  return null;
}

// ── Issue ───────────────────────────────────────────────────────────────────
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

// Indian financial year (Apr–Mar) of a date, in IST: 2026-12-14 → '2627'
function fyOf(d: Date): string {
  const ist = new Date(d.getTime() + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const start = ist.getUTCMonth() >= 3 ? y : y - 1;
  return `${String(start % 100).padStart(2, '0')}${String((start + 1) % 100).padStart(2, '0')}`;
}

export interface TaxSplit { taxable: number; cgst: number; sgst: number; igst: number; total: number; rate: number }

export function splitTax(total: number, rate: number, intraState: boolean): TaxSplit {
  const taxable = round2((total * 100) / (100 + rate));
  const tax = round2(total - taxable);
  if (intraState) {
    // CGST = SGST exactly; the odd paisa goes to the taxable value so the total stays the price paid
    const half = round2(tax / 2);
    return { taxable: round2(total - half * 2), cgst: half, sgst: half, igst: 0, total, rate };
  }
  return { taxable, cgst: 0, sgst: 0, igst: tax, total, rate };
}

export type IssueResult = { ok: true; invoiceNo: string; created: boolean } | { ok: false; error: string };

// Issues the invoice for a successful payment (idempotent — returns the existing one).
// Uses the settings in force now; the seller / buyer details are frozen into the invoice.
export async function issueInvoice(paymentId: number): Promise<IssueResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Row lock: a webhook and the watcher activating the same payment can't both number it
    const payRes = await client.query(
      `SELECT p.id, p.txn_id, p.gateway_txn_id, p.amount, p.status, p.updated_at, p.bill_state, p.bill_country, p.gateway_response->>'gateway' AS gateway,
              u.mobile, pl.name AS plan_name, pl.duration_days
       FROM payments p JOIN users u ON u.id = p.user_id JOIN plans pl ON pl.id = p.plan_id
       WHERE p.id = $1 FOR UPDATE OF p`,
      [paymentId],
    );
    const pay = payRes.rows[0];
    if (!pay) { await client.query('ROLLBACK'); return { ok: false, error: 'Payment not found' }; }
    if (pay.status !== 'success') { await client.query('ROLLBACK'); return { ok: false, error: 'Payment is not successful' }; }

    const existing = await client.query(`SELECT invoice_no FROM invoices WHERE payment_id = $1`, [paymentId]);
    if (existing.rows[0]) { await client.query('ROLLBACK'); return { ok: true, invoiceNo: existing.rows[0].invoice_no, created: false }; }

    const settings = await getInvoiceSettings();
    const company = await getCompany(settings.gstBy);
    if (!company) { await client.query('ROLLBACK'); return { ok: false, error: `Company ${settings.gstBy} not set up` }; }
    const isGst = settings.invoiceType === 'gst';
    if (isGst && (!company.gstin || !company.state_code)) {
      await client.query('ROLLBACK');
      return { ok: false, error: `${GST_BY_LABEL[settings.gstBy]} ka GSTIN / state admin panel mein nahi bhara hai` };
    }

    // Place of supply: customer's state; outside India → 96; unknown → seller's state (B2C rule)
    const pos =
      isStateCode(pay.bill_state) ? pay.bill_state
      : pay.bill_country && pay.bill_country !== 'IN' ? FOREIGN_POS.code
      : company.state_code;

    const total = round2(Number(pay.amount));
    const tax = isGst
      ? splitTax(total, Number(company.gst_rate), pos === company.state_code)
      : { taxable: total, cgst: 0, sgst: 0, igst: 0, total, rate: 0 };

    const invoiceDate = new Date(pay.updated_at);
    const fy = fyOf(invoiceDate);
    const series = settings.invoiceType;
    const seqRes = await client.query(
      `INSERT INTO invoice_counters (company_key, series, fy, last_seq) VALUES ($1, $2, $3, 1)
       ON CONFLICT (company_key, series, fy) DO UPDATE SET last_seq = invoice_counters.last_seq + 1
       RETURNING last_seq`,
      [company.key, series, fy],
    );
    const seq: number = seqRes.rows[0].last_seq;
    // PREFIX[N]/SITE/YY/000001 — YY = FY start (26 = FY 2026-27); GST caps it at 16 chars (longest: KON/UL/26/000001)
    const invoiceNo = `${company.invoice_prefix}${isGst ? '' : 'N'}/${settings.siteCode}/${fy.slice(0, 2)}/${String(seq).padStart(6, '0')}`;

    const site = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const data = {
      seller: company,
      buyer: { mobile: pay.mobile, state: pay.bill_state, country: pay.bill_country },
      item: { site, plan: pay.plan_name, durationDays: pay.duration_days, sac: company.sac },
      payment: { txnId: pay.txn_id, gatewayTxnId: pay.gateway_txn_id, gateway: gatewayDisplayName(pay.gateway) ?? undefined },
    };

    await client.query(
      `INSERT INTO invoices (payment_id, invoice_no, invoice_type, company_key, fy, seq, invoice_date, place_of_supply,
                             gst_rate, taxable, cgst, sgst, igst, total, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [paymentId, invoiceNo, settings.invoiceType, company.key, fy, seq, invoiceDate, pos,
       tax.rate, tax.taxable, tax.cgst, tax.sgst, tax.igst, tax.total, JSON.stringify(data)],
    );
    await client.query('COMMIT');
    return { ok: true, invoiceNo, created: true };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('issueInvoice error:', paymentId, err);
    return { ok: false, error: 'Server error' };
  } finally {
    client.release();
  }
}

// ── Render ──────────────────────────────────────────────────────────────────
export interface InvoiceRow {
  invoice_no: string;
  invoice_type: InvoiceType;
  invoice_date: string | Date;
  place_of_supply: string | null;
  gst_rate: string | number;
  taxable: string | number;
  cgst: string | number;
  sgst: string | number;
  igst: string | number;
  total: string | number;
  data: {
    seller: GstCompany;
    buyer: { mobile: string; state: string | null; country: string | null };
    item: { site: string; plan: string; durationDays: number; sac: string };
    payment: { txnId: string; gatewayTxnId: string | null; gateway?: string };
  };
}

export const INVOICE_SELECT =
  'i.invoice_no, i.invoice_type, i.invoice_date, i.place_of_supply, i.gst_rate, i.taxable, i.cgst, i.sgst, i.igst, i.total, i.data';

const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
  'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${words(n % 100)}` : ''}`;
  if (n < 100000) return `${words(Math.floor(n / 1000))} Thousand${n % 1000 ? ` ${words(n % 1000)}` : ''}`;
  if (n < 10000000) return `${words(Math.floor(n / 100000))} Lakh${n % 100000 ? ` ${words(n % 100000)}` : ''}`;
  return `${words(Math.floor(n / 10000000))} Crore${n % 10000000 ? ` ${words(n % 10000000)}` : ''}`;
}
function amountInWords(n: number): string {
  const rupees = Math.floor(n);
  const paise = Math.round((n - rupees) * 100);
  return `Rupees ${rupees ? words(rupees) : 'Zero'}${paise ? ` and ${words(paise)} Paise` : ''} Only`;
}

function durationText(days: number): string {
  if (days >= 36500) return 'Lifetime';
  if (days >= 365) return `${Math.round(days / 365)} Year`;
  if (days >= 30) return `${Math.round(days / 30)} Month`;
  return `${days} Day${days > 1 ? 's' : ''}`;
}

export function renderInvoiceHtml(inv: InvoiceRow): string {
  const { seller, buyer, item, payment } = inv.data;
  const isGst = inv.invoice_type === 'gst';
  const n = (v: string | number) => Number(v);
  const date = new Date(inv.invoice_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const pos = inv.place_of_supply ? `${stateName(inv.place_of_supply)} (${inv.place_of_supply})` : '—';
  const sellerState = seller.state_code ? `${stateName(seller.state_code)} (${seller.state_code})` : '';
  const rate = n(inv.gst_rate);
  const desc = `${item.site ? `${item.site} — ` : ''}Streaming subscription: ${item.plan} (${durationText(item.durationDays)})`;

  const taxRows = !isGst ? '' : n(inv.igst) > 0
    ? `<tr><td>IGST @ ${rate}%</td><td class="r">${inr(n(inv.igst))}</td></tr>`
    : `<tr><td>CGST @ ${rate / 2}%</td><td class="r">${inr(n(inv.cgst))}</td></tr>
       <tr><td>SGST / UTGST @ ${rate / 2}%</td><td class="r">${inr(n(inv.sgst))}</td></tr>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Invoice ${esc(inv.invoice_no)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f1ed;color:#1c1917;font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.page{max-width:800px;margin:24px auto;background:#fff;padding:32px;border:1px solid #e7e5e4}
h1{margin:0;font-size:22px;letter-spacing:.04em}h2{margin:0 0 6px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#78716c}
.top{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;border-bottom:2px solid #1c1917;padding-bottom:16px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:20px 0}
.muted{color:#78716c}.b{font-weight:700}.r{text-align:right}.mono{font-family:ui-monospace,Menlo,monospace}
table{width:100%;border-collapse:collapse}th,td{padding:8px 10px;border-bottom:1px solid #e7e5e4;vertical-align:top}
th{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#78716c;text-align:left;background:#fafaf9}
.tot{margin-left:auto;width:min(100%,340px);margin-top:12px}.tot td{border:0;padding:4px 10px}.grand td{border-top:2px solid #1c1917;font-weight:800;font-size:16px;padding-top:8px}
.foot{margin-top:28px;font-size:12px;color:#78716c;border-top:1px solid #e7e5e4;padding-top:12px}
.btn{position:fixed;right:16px;bottom:16px;padding:12px 18px;border:0;border-radius:8px;background:#1c1917;color:#fff;font-weight:700;cursor:pointer}
@media(max-width:600px){.page{margin:0;padding:18px;border:0}.grid{grid-template-columns:1fr}}
@media print{body{background:#fff}.page{margin:0;border:0;padding:0}.btn{display:none}}
</style></head><body>
<div class="page">
  <div class="top">
    <div>
      <h1>${isGst ? 'TAX INVOICE' : 'INVOICE'}</h1>
      <div class="muted">Original for recipient</div>
    </div>
    <div class="r">
      <div><span class="muted">Invoice no.</span> <span class="b mono">${esc(inv.invoice_no)}</span></div>
      <div><span class="muted">Date</span> <span class="b">${esc(date)}</span></div>
      ${isGst ? `<div><span class="muted">Place of supply</span> <span class="b">${esc(pos)}</span></div>` : ''}
    </div>
  </div>

  <div class="grid">
    <div>
      <h2>Sold by</h2>
      <div class="b">${esc(seller.legal_name)}</div>
      ${seller.trade_name ? `<div>${esc(seller.trade_name)}</div>` : ''}
      ${seller.address ? `<div>${esc(seller.address).replace(/\n/g, '<br>')}</div>` : ''}
      ${sellerState ? `<div>State: ${esc(sellerState)}</div>` : ''}
      ${isGst && seller.gstin ? `<div>GSTIN: <span class="b mono">${esc(seller.gstin)}</span></div>` : ''}
      ${seller.pan ? `<div>PAN: <span class="mono">${esc(seller.pan)}</span></div>` : ''}
      ${seller.email ? `<div>${esc(seller.email)}</div>` : ''}
      ${seller.phone ? `<div>${esc(seller.phone)}</div>` : ''}
    </div>
    <div>
      <h2>Billed to</h2>
      <div class="b">Customer (unregistered)</div>
      <div>Mobile: +91 ${esc(buyer.mobile)}</div>
      ${buyer.state ? `<div>State: ${esc(stateName(buyer.state))} (${esc(buyer.state)})</div>` : buyer.country && buyer.country !== 'IN' ? `<div>Country: ${esc(buyer.country)}</div>` : ''}
    </div>
  </div>

  <table>
    <thead><tr><th>#</th><th>Description</th>${isGst ? '<th>SAC</th>' : ''}<th class="r">Qty</th><th class="r">${isGst ? 'Taxable value' : 'Amount'}</th></tr></thead>
    <tbody><tr><td>1</td><td>${esc(desc)}</td>${isGst ? `<td class="mono">${esc(item.sac)}</td>` : ''}<td class="r">1</td><td class="r">${inr(n(inv.taxable))}</td></tr></tbody>
  </table>

  <table class="tot">
    ${isGst ? `<tr><td>Taxable value</td><td class="r">${inr(n(inv.taxable))}</td></tr>${taxRows}` : ''}
    <tr class="grand"><td>Total</td><td class="r">${inr(n(inv.total))}</td></tr>
  </table>
  <p class="muted" style="margin:8px 0 0">${esc(amountInWords(n(inv.total)))}</p>
  ${isGst ? `<p class="muted" style="margin:4px 0 0">Amount is inclusive of GST. Tax payable on reverse charge: No.</p>` : ''}

  <div class="foot">
    ${payment.gateway ? `Paid via: <b>${esc(payment.gateway)}</b> · ` : ''}Payment ref: <span class="mono">${esc(payment.txnId)}</span>${payment.gatewayTxnId ? ` · Gateway ref: <span class="mono">${esc(payment.gatewayTxnId)}</span>` : ''}<br>
    This is a computer-generated invoice and does not need a signature.
  </div>
</div>
<button class="btn" onclick="window.print()">Download / Print</button>
</body></html>`;
}

export const htmlResponseHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex',
};
