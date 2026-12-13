import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { settleOrder } from '@/lib/paymentWatcher';
import { verifyCashfreeWebhook } from '@/lib/cashfree';

export const dynamic = 'force-dynamic';

// Cashfree payment webhook (sent to the notify_url set on each order; can also be added in the Cashfree dashboard).
// Signed over timestamp + raw body. The webhook only says "look at this order" — settleOrder confirms it with
// GET /pg/orders, so a forged or replayed call can't activate anything. Non-2xx makes Cashfree retry.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyCashfreeWebhook(raw, req.headers.get('x-webhook-timestamp') ?? '', req.headers.get('x-webhook-signature') ?? '')) {
    console.error('Cashfree webhook: bad signature');
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let event: { type?: string; data?: { order?: { order_id?: string } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // Only a success can change anything — failed / dropped attempts leave the order open for a retry
  if (event.type !== 'PAYMENT_SUCCESS_WEBHOOK') return NextResponse.json({ ok: true });

  const txnId = String(event.data?.order?.order_id ?? '');
  try {
    const payRes = await pool.query(
      `SELECT txn_id, amount, status, gateway_response->>'gateway' AS gateway FROM payments WHERE txn_id = $1`,
      [txnId],
    );
    const pay = payRes.rows[0];
    if (!pay || pay.gateway !== 'cashfree') {
      console.error('Cashfree webhook: no matching order', txnId);
      return NextResponse.json({ ok: true });
    }
    if (pay.status === 'success') return NextResponse.json({ ok: true });

    const { state } = await settleOrder(txnId, Number(pay.amount), null);
    console.log(`Cashfree webhook: ${txnId} → ${state}`);
    // Still pending right after a success webhook = Cashfree's API lagging — 500 so it retries
    return state === 'pending' ? NextResponse.json({ ok: false }, { status: 500 }) : NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Cashfree webhook error:', txnId, err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
