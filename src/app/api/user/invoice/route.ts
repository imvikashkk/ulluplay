import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyUserToken } from '@/lib/userAuth';
import { INVOICE_SELECT, getInvoiceSettings, htmlResponseHeaders, renderInvoiceHtml } from '@/lib/invoice';

// GET ?no=<invoice no> → printable invoice page, only the paying customer's own, only while "customer ko invoice dikhe" is on in admin
export async function GET(req: NextRequest) {
  const userId = verifyUserToken(req.cookies.get('mr_token')?.value);
  if (!userId) return NextResponse.redirect(new URL('/auth', req.url), 303);

  const no = req.nextUrl.searchParams.get('no') ?? '';
  try {
    const { invoiceCus } = await getInvoiceSettings();
    if (!invoiceCus || !no) return new NextResponse('Invoice not found', { status: 404 });

    const r = await pool.query(
      `SELECT ${INVOICE_SELECT} FROM invoices i JOIN payments p ON p.id = i.payment_id
       WHERE i.invoice_no = $1 AND p.user_id = $2`,
      [no, userId],
    );
    if (!r.rows[0]) return new NextResponse('Invoice not found', { status: 404 });
    return new NextResponse(renderInvoiceHtml(r.rows[0]), { headers: htmlResponseHeaders });
  } catch (err) {
    console.error('user invoice error:', err);
    return new NextResponse('Server error', { status: 500 });
  }
}
