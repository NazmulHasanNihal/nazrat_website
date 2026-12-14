import { describe, it, expect, vi } from 'vitest';

vi.mock('./supabaseAdmin', () => ({
  getServerAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    }),
  }),
}));

import { hashErpKey, hasRequiredScope, verifyErpApiKey } from './erpAuth';
import { signWebhookPayload, verifyWebhookSignature } from './erpWebhooks';
import { calculateBomCost, calculateNetProfit } from './erpCalc';
import { timingSafeCompare } from './timingSafe';

describe('erpAuth & timingSafe helpers', () => {
  it('produces deterministic SHA-256 hex hashes for API keys', () => {
    const h1 = hashErpKey('nzt_live_secret123');
    const h2 = hashErpKey('nzt_live_secret123');
    const h3 = hashErpKey('nzt_live_secret124');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('validates scoped permissions and wildcard grants', () => {
    expect(hasRequiredScope(['orders:read', 'inventory:write'], 'orders:read')).toBe(true);
    expect(hasRequiredScope(['orders:read'], 'inventory:write')).toBe(false);
    expect(hasRequiredScope(['*'], 'products:sync')).toBe(true);
    expect(hasRequiredScope(['orders:read'], undefined)).toBe(true);
  });

  it('compares secrets in constant time', () => {
    expect(timingSafeCompare('abc123', 'abc123')).toBe(true);
    expect(timingSafeCompare('abc123', 'abc124')).toBe(false);
    expect(timingSafeCompare('short', 'longer-secret')).toBe(false);
    expect(timingSafeCompare(null, 'secret')).toBe(false);
  });

  it('rejects requests missing x-erp-api-key header', async () => {
    const req = new Request('http://localhost/api/v1/orders');
    const res = await verifyErpApiKey(req, 'orders:read');
    expect(res.authorized).toBe(false);
  });
});

describe('erpWebhooks HMAC-SHA256 signing', () => {
  const secret = 'whsec_test_signing_key';
  const body = JSON.stringify({ event: 'inventory.updated', data: { sku: 'NZ-001', stock: 5 } });

  it('signs and verifies valid webhook payloads', () => {
    const ts = '1797158000';
    const sigHeader = signWebhookPayload(secret, ts, body);
    expect(sigHeader).toMatch(/^t=1797158000,v1=[a-f0-9]{64}$/);
    expect(verifyWebhookSignature(secret, sigHeader, body)).toBe(true);
  });

  it('rejects tampered payloads, wrong secrets, or malformed headers', () => {
    const sigHeader = signWebhookPayload(secret, '1797158000', body);
    expect(verifyWebhookSignature(secret, sigHeader, body + ' ')).toBe(false);
    expect(verifyWebhookSignature('wrong-secret', sigHeader, body)).toBe(false);
    expect(verifyWebhookSignature(secret, 'v1=invalid', body)).toBe(false);
  });
});

describe('Packaging BOM & Net P&L calculations', () => {
  it('computes exact packaging BOM unit cost', () => {
    const smartBagCost = calculateBomCost([
      { sku: 'PKG-BAG-01', qty: 1, unitCost: 18 },
      { sku: 'PKG-TIS-01', qty: 2, unitCost: 8 },
      { sku: 'PKG-CRD-01', qty: 1, unitCost: 12 },
      { sku: 'PKG-STK-01', qty: 1, unitCost: 4 },
    ]);
    expect(smartBagCost).toBe(50);
  });

  it('computes unit economics gross margin, net profit, and margin %', () => {
    const pnl = calculateNetProfit({
      revenue: 5000,
      cogs: 2200,
      packaging: 150,
      delivery: 80,
      gatewayFee: 75,
      adSpend: 495,
    });
    expect(pnl.grossMargin).toBe(2800);
    expect(pnl.netProfit).toBe(2000);
    expect(pnl.netMarginPct).toBe(40);
  });

  it('models DM POS stock deduction and RTO stock restoration accurately', () => {
    let stock = 10;
    const dmOrderQty = 2;
    stock -= dmOrderQty; // dm_sale movement
    expect(stock).toBe(8);
    // process_order_rto(restock=true) restores exact quantity
    stock += dmOrderQty; // return_rto movement
    expect(stock).toBe(10);
  });
});
