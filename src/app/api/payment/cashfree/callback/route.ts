import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { settleOrder } from '@/lib/paymentWatcher';
import { getCashfreePayments } from '@/lib/cashfree';

export const dynamic = 'force-dynamic';

// Cashfree return_url: the browser comes back with ?order_id=… (no signature, no status).
// Like the other callbacks it only tells us which order — settleOrder re-checks it with GET /pg/orders,
// then the browser lands on the status page, which polls /api/payment/verify.
async function handle(req: NextRequest, params: URLSearchParams) {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin).replace(/\/+$/, '');
  const txnId = params.get('order_id') ?? '';
  if (!txnId) return NextResponse.redirect(`${appUrl}/subscription`, 303);
  let returned = '';

  try {
    const payRes = await pool.query(
      `SELECT txn_id, amount, status, gateway_response->>'gateway' AS gateway FROM payments WHERE txn_id = $1`,
      [txnId],
    );
    const pay = payRes.rows[0];
    if (!pay || pay.gateway !== 'cashfree') {
      console.error('payment callback: unknown Cashfree order', txnId);
      return NextResponse.redirect(`${appUrl}/subscription`, 303);
    }

    if (pay.status === 'success') {
      returned = 'SUCCESS';
    } else {
      const { state } = await settleOrder(pay.txn_id, Number(pay.amount), null);
      returned = state === 'paid' ? 'SUCCESS' : state === 'failed' ? 'FAILED' : 'PENDING';

      if (state === 'pending' && pay.status === 'pending') {
        // Order still ACTIVE: the user left Cashfree's page after a failed / cancelled attempt — close it now
        // instead of waiting for the watcher. A late success still activates (webhook / settleOrder accept 'failed').
        const last = (await getCashfreePayments(txnId))?.[0];
        const s = String(last?.payment_status ?? '').toUpperCase();
        if (s === 'FAILED' || s === 'USER_DROPPED' || s === 'CANCELLED') {
          await pool.query(
            `UPDATE payments SET status='failed', gateway_response=gateway_response || $1::jsonb, updated_at=NOW()
             WHERE txn_id=$2 AND status='pending'`,
            [JSON.stringify({ lastPayment: last, gateway: 'cashfree' }), txnId],
          );
          returned = s === 'FAILED' ? 'FAILED' : 'CANCELLED';
        }
      }
      console.log(`payment callback: ${txnId} → ${returned.toLowerCase()}`);
    }
  } catch (err) {
    console.error('payment callback error:', err);
  }
  // 303 so the browser follows with a GET
  const dest = new URL(`${appUrl}/payment/status`);
  dest.searchParams.set('txnId', txnId);
  if (returned) dest.searchParams.set('status', returned);
  return NextResponse.redirect(dest, 303);
}

export async function GET(req: NextRequest) {
  return handle(req, req.nextUrl.searchParams);
}

export async function POST(req: NextRequest) {
  const params = new URLSearchParams(await req.text());
  for (const [k, v] of req.nextUrl.searchParams) if (!params.has(k)) params.set(k, v);
  return handle(req, params);
}
