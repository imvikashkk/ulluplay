import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyAdminToken } from '@/lib/adminAuth';
import { INVOICE_SELECT, htmlResponseHeaders, issueInvoice, renderInvoiceHtml } from '@/lib/invoice';

// Admin always sees invoices, whatever the customer-visibility setting says.
// GET ?paymentId=… → printable invoice page
export async function GET(req: NextRequest) {
  if (!verifyAdminToken(req.cookies.get('mr_admin')?.value)) {
    return new NextResponse('Unauthorized', { status: 401 });
  }
  const paymentId = Number(req.nextUrl.searchParams.get('paymentId'));
  if (!Number.isInteger(paymentId) || paymentId <= 0) return new NextResponse('paymentId required', { status: 400 });

  const r = await pool.query(`SELECT ${INVOICE_SELECT} FROM invoices i WHERE i.payment_id = $1`, [paymentId]);
  if (!r.rows[0]) return new NextResponse('Invoice not found', { status: 404 });
  return new NextResponse(renderInvoiceHtml(r.rows[0]), { headers: htmlResponseHeaders });
}

// POST { paymentId } → issue the invoice for a successful payment that has none
// (e.g. paid before invoicing was set up, or GST details were missing then)
export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req.cookies.get('mr_admin')?.value)) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }
  try {
    const { paymentId } = await req.json();
    const id = Number(paymentId);
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ success: false, message: 'paymentId required' }, { status: 400 });
    const res = await issueInvoice(id);
    if (!res.ok) return NextResponse.json({ success: false, message: res.error }, { status: 400 });
    return NextResponse.json({ success: true, invoiceNo: res.invoiceNo });
  } catch (err) {
    console.error('admin invoice POST error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}
