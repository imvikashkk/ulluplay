import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { gatewayOf } from '@/lib/gateway';
import { settleOrder } from '@/lib/paymentWatcher';
import { FAILED_STATUSES, verifyWebhookSignature } from '@/lib/sabpaisa';

export const dynamic = 'force-dynamic';

// SabPaisa server-to-server webhook (POST, JSON). Events: payment.success / payment.failed / payment.expired / payment.timeout.
// The URL is registered with SabPaisa's integration team (not per request): <NEXT_PUBLIC_APP_URL>/api/payment/sabpaisa/webhook
// Any 2xx stops retries; anything else is retried up to 10 times over ~8.5 min — so return 5xx only for
// errors worth retrying (e.g. DB down), and 200 for everything we've handled or can never handle.
export async function POST(req: NextRequest) {
  // Signature covers the exact raw bytes — read text, never re-serialize
  const raw = await req.text();
  const event = req.headers.get('x-sabpaisa-event') ?? '';
  const deliveryId = req.headers.get('x-sabpaisa-delivery-id') ?? '';

  if (!verifyWebhookSignature(req.headers.get('x-sabpaisa-signature'), raw)) {
    console.error('sabpaisa webhook: bad signature', event, deliveryId);
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    console.error('sabpaisa webhook: invalid JSON', deliveryId);
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  const txnId = String(body.merchant_txn_id ?? '');
  const status = String(body.status ?? '').toUpperCase();
  if (!txnId) return NextResponse.json({ ok: true }, { status: 200 });

  try {
    const payRes = await pool.query(
      `SELECT txn_id, amount, status, gateway_response->>'gateway' AS gateway FROM payments WHERE txn_id = $1`,
      [txnId],
    );
    const pay = payRes.rows[0];
    if (!pay || gatewayOf(pay.gateway) !== 'sabpaisa') {
      console.log('sabpaisa webhook: not our order', txnId, deliveryId);
      return NextResponse.json({ ok: true }, { status: 200 });
    }
    if (pay.status === 'success') return NextResponse.json({ ok: true, state: 'paid' }, { status: 200 });

    if (status === 'SUCCESS') {
      // Webhook is the trigger, the enquiry API stays the source of truth (amount check, activation)
      const { state } = await settleOrder(pay.txn_id, Number(pay.amount), null);
      console.log(`sabpaisa webhook: ${txnId} (${event || status}) → ${state}`);
      // Enquiry may lag behind the webhook — ask SabPaisa to retry; the watcher also keeps polling
      if (state === 'pending') return NextResponse.json({ ok: false, state }, { status: 503 });
      return NextResponse.json({ ok: true, state }, { status: 200 });
    }

    if (FAILED_STATUSES.includes(status)) {
      // Only close a pending order — a later SUCCESS webhook / enquiry can still activate it via settleOrder
      await pool.query(
        `UPDATE payments SET status='failed', gateway_response=$1, updated_at=NOW() WHERE txn_id=$2 AND status='pending'`,
        [JSON.stringify({ ...body, gateway: 'sabpaisa' }), txnId],
      );
      console.log(`sabpaisa webhook: ${txnId} → ${status.toLowerCase()}`);
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error('sabpaisa webhook error:', txnId, deliveryId, err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
