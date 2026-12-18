import { getServerAdminClient } from './supabaseAdmin';

export async function triggerRevalidateAndSync(productIds: string[] = []): Promise<{
  revalidated: string[];
  algoliaSynced: number;
  feedUpdated: number;
}> {
  const sb = getServerAdminClient();
  const revalidated: string[] = [];
  let algoliaSynced = 0;
  let feedUpdated = 0;

  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  const bypassToken = import.meta.env.VERCEL_ISR_BYPASS_TOKEN;
  const siteOrigin = (import.meta.env.SITE_URL || 'https://nazrat.com').replace(/\/$/, '');

  // 1. Trigger On-Demand Vercel ISR revalidation when bypass token is configured
  const pathsToRevalidate = ['/', '/products', ...uniqueIds.map((id) => `/products/${id}`)];
  if (bypassToken) {
    await Promise.allSettled(
      pathsToRevalidate.map(async (path) => {
        const res = await fetch(`${siteOrigin}${path}`, {
          method: 'HEAD',
          headers: { 'x-prerender-revalidate': bypassToken },
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) revalidated.push(path);
      })
    );
  }

  // 2. Sync updated products to inventory_feed & Algolia webhook
  if (uniqueIds.length > 0) {
    const { data: products } = await sb
      .from('products')
      .select('id, title, price, description, image_url, sku, category, sub_category, material, colors, stock, is_new, is_trending, created_at')
      .in('id', uniqueIds);

    if (products && products.length > 0) {
      const feedRows = products.map((p: any) => ({
        product_id: p.id,
        sku: p.sku || null,
        title: p.title,
        stock: Number(p.stock) || 0,
        is_sellable: (Number(p.stock) || 0) > 0,
        price: Number(String(p.price).replace(/[^\d.]/g, '')) || 0,
        synced_at: new Date().toISOString(),
      }));

      const { error: feedErr } = await sb
        .from('inventory_feed')
        .upsert(feedRows, { onConflict: 'product_id' });
      if (!feedErr) feedUpdated = feedRows.length;

      // Invoke sync-algolia Edge Function for each updated product (best-effort)
      await Promise.allSettled(
        products.map(async (prod: any) => {
          const { error } = await sb.functions.invoke('sync-algolia', {
            body: { type: 'UPDATE', record: prod },
          });
          if (!error) algoliaSynced++;
        })
      );
    }
  }

  return { revalidated, algoliaSynced, feedUpdated };
}
