import type { APIRoute } from 'astro';
import { getServerAdminClient } from '../../../../lib/supabaseAdmin';
import { logErpApiAudit, verifyErpApiKey } from '../../../../lib/erpAuth';
import { triggerRevalidateAndSync } from '../../../../lib/erpSync';
import { dispatchOutboundWebhook } from '../../../../lib/erpWebhooks';

export const POST: APIRoute = async ({ request }) => {
  const auth = await verifyErpApiKey(request, 'products:sync');
  if (!auth.authorized) {
    return new Response(JSON.stringify({ error: auth.reason || 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json();
    const items = Array.isArray(body?.products) ? body.products : [];
    if (items.length === 0) {
      return new Response(JSON.stringify({ error: 'Expected non-empty products array' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sb = getServerAdminClient();
    const synced: any[] = [];
    const errors: any[] = [];

    for (const item of items) {
      const id =
        item.id ||
        (item.sku ? String(item.sku).toLowerCase().replace(/[^a-z0-9]+/g, '-') : null);
      if (!id || !item.title || item.price === undefined) {
        errors.push({ item, error: 'id/sku, title, and price are required' });
        continue;
      }

      const { data: existing } = await sb
        .from('products')
        .select('id, stock')
        .eq('id', id)
        .maybeSingle();

      const nextStock = Math.max(0, Number(item.stock ?? item.quantity ?? existing?.stock ?? 0));

      const upsertPayload: Record<string, unknown> = {
        id,
        title: String(item.title),
        price: Number(item.price),
        sku: item.sku ? String(item.sku) : null,
        category: item.category ? String(item.category).toLowerCase() : 'clothing',
        sub_category: item.sub_category ? String(item.sub_category) : null,
        description: item.description ? String(item.description) : '',
        image_url: item.image_url ? String(item.image_url) : null,
        stock: nextStock,
        cost_price: item.cost_price !== undefined ? Number(item.cost_price) : 0,
        is_new: Boolean(item.is_new),
        allow_preorder: Boolean(item.allow_preorder),
      };

      const { data: upserted, error } = await sb
        .from('products')
        .upsert(upsertPayload, { onConflict: 'id' })
        .select('id, sku, title, stock, price, cost_price')
        .single();

      if (error || !upserted) {
        errors.push({ id, error: error?.message || 'Upsert failed' });
        continue;
      }

      const prevStock = Number(existing?.stock ?? 0);
      const delta = nextStock - prevStock;
      if (delta !== 0 || !existing) {
        await sb.from('stock_movements').insert({
          product_id: upserted.id,
          sku: upserted.sku,
          delta: existing ? delta : nextStock,
          balance_after: nextStock,
          movement_type: 'adjustment',
          reference_id: `erp-product-sync:${auth.keyName || 'key'}`,
          notes: `Bulk product sync (${existing ? `${prevStock} -> ${nextStock}` : 'initial'})`,
        });
      }

      synced.push(upserted);
    }

    const syncedIds = synced.map((s) => s.id);
    if (syncedIds.length > 0) {
      await Promise.all([
        triggerRevalidateAndSync(syncedIds),
        dispatchOutboundWebhook('inventory.updated', { synced }),
        logErpApiAudit('erp-products-sync', 'product', syncedIds.join(','), `Synced ${synced.length} products`),
      ]);
    }

    return new Response(JSON.stringify({ success: true, synced, errors }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('[api/v1/products/sync] Error:', err);
    return new Response(JSON.stringify({ error: err?.message || 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
