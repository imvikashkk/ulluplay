// GET → the State/UT the checkout sheet pre-selects (the customer may change it there).
// Same resolver /api/payment/initiate falls back to when no state is sent.
import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyUserToken } from '@/lib/userAuth';
import { resolveBillLocation } from '@/lib/geo';
import { stateName } from '@/lib/indianStates';

export async function GET(req: NextRequest) {
  const userId = verifyUserToken(req.cookies.get('mr_token')?.value);
  if (!userId) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  try {
    const r = await pool.query(`SELECT mobile FROM users WHERE id = $1`, [userId]);
    const loc = resolveBillLocation(req, r.rows[0]?.mobile);
    return NextResponse.json(
      { success: true, data: { state: loc.billState, name: loc.billState ? stateName(loc.billState) : null, country: loc.billCountry } },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    console.error('[bill-state]', e);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}
