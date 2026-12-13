// Server-only client for Cashfree Payment Gateway (PG API v2023-08-01, hosted checkout) — secret key never reaches the browser.
// Flow: initiate → POST /pg/orders (server gets a payment_session_id) → /api/payment/cashfree/checkout (Cashfree JS SDK
// opens the hosted checkout) → Cashfree redirects to /api/payment/cashfree/callback → status page.
// GET /pg/orders/{order_id} is the source of truth; /api/payment/cashfree/webhook activates even if the user never comes back.
// Docs: https://www.cashfree.com/docs/api-reference/payments/latest/orders/create
import crypto from 'crypto';
import { isTestEnv } from './appEnv';
import type { GatewayOrderStatus } from './gateway';

const API_VERSION = '2023-08-01';
// CASHFREE_HOST overrides the default (sandbox in APP_ENV=test, live otherwise)
const HOSTS = { test: 'https://sandbox.cashfree.com/pg', production: 'https://api.cashfree.com/pg' };

const cfg = () => ({
  host: ((process.env.CASHFREE_HOST ?? '').trim() || (isTestEnv ? HOSTS.test : HOSTS.production)).replace(/\/+$/, ''),
  appId: (process.env.CASHFREE_APP_ID ?? '').trim(),
  secret: (process.env.CASHFREE_SECRET_KEY ?? '').trim(),
});

// JS SDK mode for the checkout page
export const cashfreeMode = () => (isTestEnv ? 'sandbox' : 'production');

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/+$/, '');

const headers = (c: ReturnType<typeof cfg>) => ({
  'Content-Type': 'application/json',
  'x-api-version': API_VERSION,
  'x-client-id': c.appId,
  'x-client-secret': c.secret,
});

// order_id: alphanumeric / _ / -, max 45 chars — same KS/KT format as the other gateways
function newOrderId(userId: number): string {
  const prefix = isTestEnv ? 'KT' : 'KS';
  return `${prefix}${userId}T${Date.now()}${crypto.randomInt(100, 999)}`;
}

export interface CashfreeOrder {
  orderId: string;
  // Cashfree's cf_order_id — saved in payments.cf_order_id
  paymentId: string;
  amount: number;
  // Our own page that opens Cashfree's checkout — the browser is sent here
  redirectUrl: string;
  expiresAt: string;
  // payment_session_id (not a secret — the browser hands it to the SDK); stored on the order for the checkout page
  txnToken: string;
}

export async function createCashfreeOrder(
  amount: number,
  customer: { userId: number; mobile: string },
): Promise<CashfreeOrder | { error: string }> {
  const c = cfg();
  if (!c.appId || !c.secret) {
    console.error('Cashfree env missing (CASHFREE_APP_ID / CASHFREE_SECRET_KEY)');
    return { error: 'Payment init failed' };
  }
  const orderId = newOrderId(customer.userId);
  // customer_phone is mandatory — 10-digit Indian mobile
  const mobile = customer.mobile.replace(/\D/g, '').slice(-10) || '9999999999';
  // Same 30-min window as the other gateways (Cashfree needs at least 15 min) — the watcher gives up a little after this
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  try {
    const res = await fetch(`${c.host}/orders`, {
      method: 'POST',
      headers: headers(c),
      body: JSON.stringify({
        order_id: orderId,
        order_amount: Number(Number(amount).toFixed(2)),
        order_currency: 'INR',
        customer_details: { customer_id: `CUST${customer.userId}`, customer_phone: mobile },
        order_meta: {
          return_url: `${appUrl()}/api/payment/cashfree/callback?order_id={order_id}`,
          notify_url: `${appUrl()}/api/payment/cashfree/webhook`,
        },
        order_expiry_time: expiresAt,
      }),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.payment_session_id) {
      console.error('Cashfree create order failed:', res.status, data?.code ?? '', data?.message ?? '');
      return { error: 'Payment init failed' };
    }
    return {
      orderId,
      paymentId: data.cf_order_id ? String(data.cf_order_id) : '',
      amount,
      redirectUrl: `${appUrl()}/api/payment/cashfree/checkout?txnId=${encodeURIComponent(orderId)}`,
      expiresAt,
      txnToken: String(data.payment_session_id),
    };
  } catch (err) {
    console.error('Cashfree create order error:', err);
    return { error: 'Payment init failed' };
  }
}

type CfPayment = { cf_payment_id?: number | string; payment_status?: string; payment_amount?: number; payment_time?: string };

// All payment attempts on an order, newest first
export async function getCashfreePayments(orderId: string): Promise<CfPayment[] | null> {
  const c = cfg();
  if (!c.appId || !c.secret) return null;
  try {
    const res = await fetch(`${c.host}/orders/${encodeURIComponent(orderId)}/payments`, { headers: headers(c), cache: 'no-store' });
    const data = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(data)) return null;
    return (data as CfPayment[]).sort((a, b) => String(b.payment_time ?? '').localeCompare(String(a.payment_time ?? '')));
  } catch {
    return null;
  }
}

// order_status: ACTIVE (not paid yet — Cashfree lets the user retry) | PAID | EXPIRED | TERMINATED | TERMINATION_REQUESTED
export async function getCashfreeOrderStatus(orderId: string): Promise<GatewayOrderStatus | null> {
  const c = cfg();
  if (!c.appId || !c.secret) return null;
  try {
    const res = await fetch(`${c.host}/orders/${encodeURIComponent(orderId)}`, { headers: headers(c), cache: 'no-store' });
    const d = await res.json().catch(() => null);
    if (!res.ok || !d?.order_status) {
      console.error('Cashfree status failed:', res.status, d?.code ?? '', d?.message ?? '');
      return null;
    }
    const status = String(d.order_status).toUpperCase();
    const paid = status === 'PAID';

    let gatewayTxnId: string | null = d.cf_order_id ? String(d.cf_order_id) : null;
    let amount: number | null = null;
    let payment: CfPayment | undefined;
    if (paid) {
      // The successful attempt carries the payment id and the amount actually charged
      payment = (await getCashfreePayments(orderId))?.find((p) => String(p.payment_status).toUpperCase() === 'SUCCESS');
      if (payment?.cf_payment_id) gatewayTxnId = String(payment.cf_payment_id);
      const amt = Number(payment?.payment_amount ?? d.order_amount);
      amount = Number.isFinite(amt) && amt > 0 ? amt : null;
    }
    return {
      paid,
      failed: status === 'EXPIRED' || status === 'TERMINATED',
      status: paid ? 'SUCCESS' : status === 'ACTIVE' ? 'PENDING' : 'FAILED',
      gatewayTxnId,
      amount,
      raw: payment ? { ...d, payment } : d,
    };
  } catch (err) {
    console.error('Cashfree status error:', err);
    return null;
  }
}

// Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secret key))
export function verifyCashfreeWebhook(raw: string, timestamp: string, signature: string): boolean {
  const { secret } = cfg();
  if (!secret || !timestamp || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(timestamp + raw).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
