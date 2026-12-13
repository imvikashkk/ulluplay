// Server-only: customer's country / Indian state from their IP — for the checkout State/UT picker and the invoice's place of supply.
// Uses geoip-lite's bundled offline database: the IP never leaves this server. City-level IP data is approximate,
// so the checkout only pre-fills the state; the customer can change it.
import type { NextRequest } from 'next/server';
import geoip from 'geoip-lite';
import { stateFromIso } from './indianStates';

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
