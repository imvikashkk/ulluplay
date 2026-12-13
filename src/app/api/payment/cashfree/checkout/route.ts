import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { cashfreeMode } from '@/lib/cashfree';

export const dynamic = 'force-dynamic';

// Opens Cashfree's hosted checkout with the payment_session_id initiate got from POST /pg/orders.
// The secret key stays on the server — only the session id goes to the browser.
const SDK = 'https://sdk.cashfree.com/js/v3/cashfree.js';

export async function GET(req: NextRequest) {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin).replace(/\/+$/, '');
  const txnId = req.nextUrl.searchParams.get('txnId') ?? '';

  const r = txnId
    ? await pool.query(
        `SELECT txn_id, status, gateway_response->>'gateway' AS gateway, gateway_response->>'txnToken' AS session_id
         FROM payments WHERE txn_id = $1`,
        [txnId],
      )
    : { rows: [] };
  const pay = r.rows[0];

  // Already settled (Back button / reload) → status page; unknown or not a Cashfree order → plans
  if (pay && pay.gateway === 'cashfree' && pay.status !== 'pending') {
    return NextResponse.redirect(`${appUrl}/payment/status?txnId=${encodeURIComponent(txnId)}`, 303);
  }
  if (!pay || pay.gateway !== 'cashfree' || !pay.session_id) return NextResponse.redirect(`${appUrl}/subscription`, 303);

  const statusUrl = `${appUrl}/payment/status?txnId=${encodeURIComponent(txnId)}`;
  // JSON.stringify + escaping '<' keeps the values safe inside the inline script
  const js = (v: string) => JSON.stringify(v).replace(/</g, '\\u003c');

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Redirecting to payment…</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0C0809;color:#F5EFE6;font-family:system-ui,sans-serif;text-align:center}
a{display:inline-block;margin-top:16px;padding:12px 20px;border-radius:8px;background:#FACC15;color:#0C0809;font-weight:800;font-size:15px;text-decoration:none}</style>
</head><body><div><p id="m">Redirecting to secure payment…</p></div>
<script src="${SDK}"></script>
<script>
(function(){
  try {
    var cf = Cashfree({ mode: ${js(cashfreeMode())} });
    cf.checkout({ paymentSessionId: ${js(pay.session_id)}, redirectTarget: "_self" });
  } catch (e) {
    document.getElementById('m').innerHTML = 'Payment page could not open.<br><a href=' + ${js(JSON.stringify(statusUrl))} + '>Check payment status</a>';
  }
})();
</script></body></html>`;

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
