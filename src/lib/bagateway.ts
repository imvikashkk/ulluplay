// Server-only client for our own BA payment gateway (the one hosted on bhaktiamrit.org). Site ID and secret come
// from env and never reach the browser. Integration guide: docs/payment-gateway.md in the bhaktiamrit.org repo.
// Flow: initiate opens a session (ref = our txn id, amount fixed server-side) → browser goes to the gateway's
// /pay/gs_… page → comes back to /api/payment/ba/callback with a signed result. The gateway also POSTs a signed
// webhook to /api/payment/ba/webhook, and the watcher asks the session status API, so a payment is activated
// even if the buyer never makes it back.
import crypto from 'crypto';
import { isTestEnv } from './appEnv';
import type { GatewayOrderStatus } from './gateway';

const cfg = () => ({
  baseUrl: (process.env.BA_GATEWAY_URL ?? '').trim().replace(/\/+$/, ''),
  siteId: (process.env.BA_SITE_ID ?? '').trim(),
  secret: (process.env.BA_SECRET ?? '').trim(),
});

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/+$/, '');
const basicAuth = (c: ReturnType<typeof cfg>) => 'Basic ' + Buffer.from(`${c.siteId}:${c.secret}`).toString('base64');
const hmacHex = (secret: string, text: string) => crypto.createHmac('sha256', secret).update(text).digest('hex');

function sameHex(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given.toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface BaOrder {
  orderId: string;
  // The gateway's session id (gs_…) — stored in payments.cf_order_id, the status API needs it
  paymentId: string;
  amount: number;
  // The gateway's hosted payment page — the browser is sent here
  redirectUrl: string;
  expiresAt: string;
}

export async function createBaOrder(
  amount: number,
  customer: { userId: number; mobile: string },
): Promise<BaOrder | { error: string }> {
  const c = cfg();
  if (!c.baseUrl || !c.siteId || !c.secret) {
    console.error('BA gateway env missing (BA_GATEWAY_URL / BA_SITE_ID / BA_SECRET)');
    return { error: 'Payment init failed' };
  }

  // Doubles as our txn_id and the gateway's ref — same KS/KT format as the other gateways
  const txnid = `${isTestEnv ? 'KT' : 'KS'}${customer.userId}T${Date.now()}${crypto.randomInt(100, 999)}`;
  const mobile = customer.mobile.replace(/\D/g, '').slice(-10);
  const callback = `${appUrl()}/api/payment/ba/callback`;

  try {
    const res = await fetch(`${c.baseUrl}/api/gateway/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: basicAuth(c) },
      body: JSON.stringify({
        ref: txnid,
        amount: Math.round(amount * 100),
        return_url: callback,
        cancel_url: callback,
        ...(mobile && { customer: { phone: mobile } }),
        metadata: { userId: customer.userId },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || typeof data?.url !== 'string' || typeof data?.session !== 'string') {
      console.error('BA gateway session failed:', res.status, data?.error ?? '');
      return { error: 'Payment init failed' };
    }
    return {
      orderId: txnid,
      paymentId: data.session,
      amount,
      redirectUrl: data.url,
      // Same 30-min window as the other gateways — the watcher gives up on the order a little after this.
      // The gateway link itself lives 24h; a later payment still arrives by webhook / signed return.
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };
  } catch (err) {
    console.error('BA gateway session error:', err);
    return { error: 'Payment init failed' };
  }
}

// GET /api/gateway/sessions/:id — status is only ever pending or success; an unpaid link just expires
export async function getBaOrderStatus(txnId: string, sessionId: string | null): Promise<GatewayOrderStatus | null> {
  const c = cfg();
  if (!c.baseUrl || !c.siteId || !c.secret || !sessionId) return null;
  try {
    const res = await fetch(`${c.baseUrl}/api/gateway/sessions/${encodeURIComponent(sessionId)}`, {
      headers: { Authorization: basicAuth(c) },
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.ref !== txnId) {
      console.error('BA gateway status failed:', res.status, data?.error ?? '');
      return null;
    }
    const amt = Number(data.amount);
    return {
      paid: data.status === 'success',
      failed: false,
      status: String(data.status ?? '').toUpperCase(),
      gatewayTxnId: data.payment_id ? String(data.payment_id) : null,
      amount: Number.isFinite(amt) && amt > 0 ? amt / 100 : null,
      raw: data,
    };
  } catch (err) {
    console.error('BA gateway status error:', err);
    return null;
  }
}

// Return to the site: ba_signature = HMAC-SHA256(secret, "ba_session|ba_ref|ba_status|ba_amount|ba_payment_id|ba_ts")
export function verifyBaReturn(params: URLSearchParams): boolean {
  const { secret } = cfg();
  const got = params.get('ba_signature') ?? '';
  if (!secret || !got) return false;
  const p = (k: string) => params.get(k) ?? '';
  const text = [p('ba_session'), p('ba_ref'), p('ba_status'), p('ba_amount'), p('ba_payment_id'), p('ba_ts')].join('|');
  return sameHex(hmacHex(secret, text), got);
}

// Webhook: X-BA-Signature = HMAC-SHA256(secret, X-BA-Timestamp + "." + raw body), timestamp within 5 minutes
export function verifyBaWebhook(rawBody: string, ts: string, signature: string): boolean {
  const { secret } = cfg();
  if (!secret || !ts || !signature) return false;
  if (!/^\d+$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  return sameHex(hmacHex(secret, `${ts}.${rawBody}`), signature);
}
