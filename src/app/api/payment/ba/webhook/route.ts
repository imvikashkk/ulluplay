import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { activateSubscription } from '@/lib/activateSubscription';
import { verifyBaWebhook } from '@/lib/bagateway';

export const dynamic = 'force-dynamic';

// BA gateway webhook (register <NEXT_PUBLIC_APP_URL>/api/payment/ba/webhook as the site's webhook URL).
// Signed over the raw body; the same payment may arrive more than once, activateSubscription handles it once.
// Any non-2xx makes the gateway retry, so only answer 500 when trying again could help.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyBaWebhook(raw, req.headers.get('x-ba-timestamp') ?? '', req.headers.get('x-ba-signature') ?? '')) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (event.event !== 'payment.success' || event.status !== 'success') return NextResponse.json({ ok: true });

  const txnId = String(event.ref ?? '');
  try {
    const payRes = await pool.query(
      `SELECT txn_id, amount, status, cf_order_id, gateway_response->>'gateway' AS gateway FROM payments WHERE txn_id = $1`,
      [txnId],
    );
    const pay = payRes.rows[0];
    if (!pay || pay.gateway !== 'ba' || event.session !== pay.cf_order_id) {
      console.error('BA webhook: no matching order', txnId, event.session);
      return NextResponse.json({ ok: true });
    }
    if (pay.status === 'success') return NextResponse.json({ ok: true });

    const paise = Number(event.amount);
    if (!(paise >= Math.round(Number(pay.amount) * 100))) {
      console.error('BA webhook: amount mismatch', txnId, paise, pay.amount);
      return NextResponse.json({ ok: true });
    }

    await activateSubscription(txnId, event.payment_id ? String(event.payment_id) : null, { ...event, gateway: 'ba' }, paise / 100, '', '', null);
    console.log(`BA webhook: ${txnId} → paid`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('BA webhook error:', txnId, err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
