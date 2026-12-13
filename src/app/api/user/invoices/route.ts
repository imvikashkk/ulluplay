import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyUserToken } from '@/lib/userAuth';
import { getInvoiceSettings } from '@/lib/invoice';

// The customer's own invoices — empty while the admin keeps customer invoices off (then only admin sees them)
export async function GET(req: NextRequest) {
  const userId = verifyUserToken(req.cookies.get('mr_token')?.value);
  if (!userId) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  try {
    const { invoiceCus } = await getInvoiceSettings();
    if (!invoiceCus) return NextResponse.json({ success: true, enabled: false, data: [] });

    const r = await pool.query(
      `SELECT i.invoice_no, i.invoice_date, i.total, i.data->'item'->>'plan' AS plan_name
       FROM invoices i JOIN payments p ON p.id = i.payment_id
       WHERE p.user_id = $1
       ORDER BY i.invoice_date DESC
       LIMIT 50`,
      [userId],
    );
    return NextResponse.json({ success: true, enabled: true, data: r.rows });
  } catch (err) {
    console.error('user invoices error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}
