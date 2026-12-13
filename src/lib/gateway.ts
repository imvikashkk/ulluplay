// Which payment gateway new orders go to: PAYMENT_GATEWAY=sabpaisa (default) | payu | paytm | cashfree — read at boot, restart after changing.
// Existing orders keep the gateway they were created with (payments.gateway_response->>'gateway'),
// so switching never strands an order that is still being paid.
export type Gateway = 'sabpaisa' | 'payu' | 'paytm' | 'cashfree';

export const GATEWAYS: readonly Gateway[] = ['sabpaisa', 'payu', 'paytm', 'cashfree'];

export function activeGateway(): Gateway {
  return gatewayOf((process.env.PAYMENT_GATEWAY ?? '').trim().toLowerCase());
}

export function gatewayOf(v: unknown): Gateway {
  return v === 'payu' || v === 'paytm' || v === 'cashfree' ? v : 'sabpaisa';
}

export const GATEWAY_LABEL: Record<Gateway, string> = { sabpaisa: 'SabPaisa', payu: 'PayU', paytm: 'Paytm', cashfree: 'Cashfree' };

// Display name of the gateway an order was stored with (payments.gateway_response->>'gateway').
// Unlike gatewayOf() it never guesses: retired gateways keep their own name, missing → null.
export function gatewayDisplayName(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null;
  if (v === 'ba') return 'BA';
  return (GATEWAY_LABEL as Record<string, string>)[v] ?? v;
}

// Normalised order status every gateway client returns
export interface GatewayOrderStatus {
  paid: boolean;
  failed: boolean;
  status: string;
  gatewayTxnId: string | null;
  amount: number | null;
  raw: object;
}
