import type { APIRoute } from 'astro';
import { getServerAdminClient } from '../../../lib/supabaseAdmin';
import { logErpApiAudit, verifyErpApiKey } from '../../../lib/erpAuth';
import { dispatchOutboundWebhook } from '../../../lib/erpWebhooks';
import { triggerRevalidateAndSync } from '../../../lib/erpSync';

export const PATCH: APIRoute = async ({ request }) => {
  const auth = await verifyErpApiKey(request, 'inventory:write');
  if (!auth.authorized) {
    return new Response(JSON.stringify({ error: auth.reason || 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json();
    const { products } = body; // Expected: [{ sku, quantity/stock, price }]

    if (!products || !Array.isArray(products)) {
      return new Response(
        JSON.stringify({ error: 'Invalid payload. Expected array of products.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const sb = getServerAdminClient();
    const results: any[] = [];
    const errors: any[] = [];
    const outOfStockAlerts: any[] = [];
    const touchedIds: string[] = [];

    for (const item of products) {
      const { sku, quantity, stock, price } = item;
      const targetStock = stock !== undefined ? stock : quantity;
      if (!sku) continue;

      const { data: existing } = await sb
        .from('products')
        .select('id, sku, stock, price, title')
        .eq('sku', sku)
        .maybeSingle();

      if (!existing) {
        errors.push({ sku, error: 'SKU not found' });
        continue;
      }

      const updateData: Record<string, unknown> = {};
      if (targetStock !== undefined) updateData.stock = Math.max(0, Number(targetStock));
      if (price !== undefined) updateData.price = Number(price);

      const { data: updated, error } = await sb
        .from('products')
        .update(updateData)
        .eq('id', existing.id)
        .select('id, sku, stock, price, title')
        .single();

      if (error || !updated) {
        errors.push({ sku, error: 'Failed to update item' });
        continue;
      }

      results.push(updated);
      touchedIds.push(updated.id);

      if (targetStock !== undefined) {
        const prevStock = Number(existing.stock) || 0;
        const nextStock = Number(updated.stock) || 0;
        const delta = nextStock - prevStock;
        if (delta !== 0) {
          await sb.from('stock_movements').insert({
            product_id: updated.id,
            sku: updated.sku,
            delta,
            balance_after: nextStock,
            movement_type: 'adjustment',
            reference_id: `erp-api:${auth.keyName || 'key'}`,
            notes: `ERP inventory sync (${prevStock} -> ${nextStock})`,
          });
        }
        if (nextStock === 0 && prevStock > 0) {
          outOfStockAlerts.push({ product_id: updated.id, sku: updated.sku, title: updated.title });
        }
      }
    }

    if (touchedIds.length > 0) {
      await Promise.all([
        triggerRevalidateAndSync(touchedIds),
        dispatchOutboundWebhook('inventory.updated', { updated: results }),
        logErpApiAudit(
          'erp-inventory-sync',
          'product',
          touchedIds.join(','),
          `Updated ${results.length} SKUs via ${auth.keyName}`
        ),
      ]);
    }

    for (const oos of outOfStockAlerts) {
      await dispatchOutboundWebhook('inventory.out_of_stock', oos);
    }

    return new Response(JSON.stringify({ success: true, updated: results, errors }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error processing inventory update:`, err);
    return new Response(
      JSON.stringify({ error: 'An internal server error occurred.', correlationId }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
