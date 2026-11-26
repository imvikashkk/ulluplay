import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { activateSubscription } from '@/lib/activateSubscription';
import { settleOrder } from '@/lib/paymentWatcher';
import { verifyBaReturn } from '@/lib/bagateway';

// BA gateway return_url / cancel_url: a GET with ba_session, ba_ref, ba_status (success | cancelled), ba_amount (paise),
// ba_payment_id, ba_ts, ba_signature. A correctly signed success for our own session and amount is the gateway's word,
// so it activates right away; anything else is re-checked with the status API. The browser then lands on the status page.
async function handle(req: NextRequest, params: URLSearchParams) {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin).replace(/\/+$/, '');
  const txnId = params.get('ba_ref') ?? '';
  if (!txnId) return NextResponse.redirect(`${appUrl}/subscription`, 303);

  let returned = '';
  try {
    const payRes = await pool.query(
      `SELECT txn_id, amount, status, cf_order_id, gateway_response->>'gateway' AS gateway FROM payments WHERE txn_id = $1`,
      [txnId],
    );
    const pay = payRes.rows[0];
    if (!pay || pay.gateway !== 'ba') {
      console.error('payment callback: unknown BA txn', txnId);
      return NextResponse.redirect(`${appUrl}/subscription`, 303);
    }

    const signed = verifyBaReturn(params) && params.get('ba_session') === pay.cf_order_id;
    if (!signed) console.error('payment callback: BA signature mismatch', txnId);
    const status = params.get('ba_status');
    const paise = Number(params.get('ba_amount'));
    const expectedPaise = Math.round(Number(pay.amount) * 100);

    if (signed && status === 'success' && paise >= expectedPaise) {
      returned = 'SUCCESS';
      if (pay.status !== 'success') {
        const raw = Object.fromEntries([...params].filter(([k]) => k !== 'ba_signature'));
        await activateSubscription(txnId, params.get('ba_payment_id') || null, { ...raw, gateway: 'ba' }, paise / 100, '', '', req);
        console.log(`payment callback: ${txnId} → paid (signed return)`);
      }
    } else {
      // The order stays pending on a cancel: the same gateway link can still be paid until the order expires,
      // and the watcher / webhook pick that up. The status page shows the cancel straight away.
      if (signed && status === 'cancelled') returned = 'CANCELLED';
      if (pay.status !== 'success') {
        const { state } = await settleOrder(txnId, Number(pay.amount), req);
        if (state === 'paid') returned = 'SUCCESS';
        console.log(`payment callback: ${txnId} (${status ?? '-'}) → ${state}`);
      }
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
