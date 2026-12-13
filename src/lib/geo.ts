// Server-only: customer's country / Indian state for the invoice's place of supply (shown, never asked, at checkout).
// Uses geoip-lite's bundled offline database: the IP never leaves this server.
import type { NextRequest } from 'next/server';
import geoip from 'geoip-lite';
import { DEFAULT_BILL_STATE, stateFromIso } from './indianStates';
import { stateFromMobile } from './mobileCircle';

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    ''
  );
}

export interface DetectedLocation {
  country: string | null; // ISO 3166-1 alpha-2, e.g. IN
  state: string | null; // GST state code when the IP is in India
}

export function detectLocation(req: NextRequest): DetectedLocation {
  const ip = clientIp(req);
  let hit: geoip.Lookup | null = null;
  try {
    hit = ip ? geoip.lookup(ip) : null;
  } catch {
    hit = null;
  }
  // Behind Cloudflare the edge already knows the country — use it when the local DB has nothing
  const cfCountry = (req.headers.get('cf-ipcountry') ?? '').toUpperCase();
  const country = hit?.country || (/^[A-Z]{2}$/.test(cfCountry) && cfCountry !== 'XX' ? cfCountry : null);
  const state = country === 'IN' ? stateFromIso(hit?.region) : null;
  return { country, state };
}

export interface BillLocation {
  billState: string | null; // GST state code; null only for a foreign IP
  billCountry: string | null;
  stateSource: 'ip' | 'mobile' | 'default' | null;
}

// State for the invoice: IP → mobile number's home circle → Chhattisgarh. A foreign IP means no Indian state.
// (Gateways send no customer state — SabPaisa's customerAddress is always empty — so they are not a source.)
// Used by /api/payment/initiate (stored on the order) and /api/payment/bill-state (shown in the checkout sheet).
export function resolveBillLocation(req: NextRequest, mobile: string | null | undefined): BillLocation {
  const geo = detectLocation(req);
  const foreign = !!geo.country && geo.country !== 'IN';
  const mobileState = geo.state || foreign ? null : stateFromMobile(mobile);
  const billState = geo.state ?? mobileState ?? (foreign ? null : DEFAULT_BILL_STATE);
  return {
    billState,
    billCountry: billState ? 'IN' : geo.country,
    stateSource: geo.state ? 'ip' : mobileState ? 'mobile' : billState ? 'default' : null,
  };
}
