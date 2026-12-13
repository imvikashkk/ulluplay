import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminToken } from '@/lib/adminAuth';
import {
  GST_BY_OPTIONS, getCompanies, getInvoiceSettings, setInvoiceSetting, updateCompany,
  type GstBy, type InvoiceSettings,
} from '@/lib/invoice';

const unauthorized = () => NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

export async function GET(req: NextRequest) {
  if (!verifyAdminToken(req.cookies.get('mr_admin')?.value)) return unauthorized();
  try {
    const [settings, companies] = await Promise.all([getInvoiceSettings(), getCompanies()]);
    return NextResponse.json({ success: true, settings, companies });
  } catch (err) {
    console.error('invoice-settings GET error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}

// Body: { setting: 'invoiceCus' | 'invoiceType' | 'gstBy' | 'siteCode', value: <value> }
//    or { company: 'kaamaott' | 'zenzworld', data: { legal_name, gstin, … } }
export async function PUT(req: NextRequest) {
  if (!verifyAdminToken(req.cookies.get('mr_admin')?.value)) return unauthorized();
  try {
    const body = await req.json();
    let error: string | null = null;
    if (typeof body.setting === 'string') {
      if (!['invoiceCus', 'invoiceType', 'gstBy', 'siteCode'].includes(body.setting)) error = 'Unknown setting';
      else if (body.value === undefined || body.value === null) error = 'value required';
      else error = await setInvoiceSetting(body.setting as keyof InvoiceSettings, body.value);
    } else if (GST_BY_OPTIONS.includes(body.company)) {
      error = await updateCompany(body.company as GstBy, body.data ?? {});
    } else {
      error = 'Nothing to update';
    }
    if (error) return NextResponse.json({ success: false, message: error }, { status: 400 });

    const [settings, companies] = await Promise.all([getInvoiceSettings(), getCompanies()]);
    return NextResponse.json({ success: true, settings, companies });
  } catch (err) {
    console.error('invoice-settings PUT error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}
