import type { APIRoute } from 'astro';
import { supabase } from '../../../lib/supabase';

function isAuthorized(request: Request) {
  const apiKey = request.headers.get('x-erp-api-key');
  const expectedKey = import.meta.env.ERP_API_KEY || 'test-erp-key-123';
  return apiKey === expectedKey;
}

export const PATCH: APIRoute = async ({ request }) => {
  if (!isAuthorized(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }

  try {
    const body = await request.json();
    const { products } = body; // Expected: [{ sku, quantity, price }]

    if (!products || !Array.isArray(products)) {
      return new Response(JSON.stringify({ error: 'Invalid payload. Expected array of products.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    const results = [];
    const errors = [];

    for (const item of products) {
      const { sku, quantity, price } = item;
      if (!sku) continue;

      const updateData: any = {};
      if (quantity !== undefined) updateData.quantity = quantity;
      if (price !== undefined) updateData.price = price;

      const { data, error } = await supabase
        .from('products')
        .update(updateData)
        .eq('sku', sku)
        .select('id, sku, quantity, price');

      if (error) {
        errors.push({ sku, error: error.message });
      } else if (data && data.length > 0) {
        results.push(data[0]);
      }
    }

    return new Response(JSON.stringify({ success: true, updated: results, errors }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
