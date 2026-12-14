import type { APIRoute } from 'astro';
import { verifyErpApiKey } from '../../../lib/erpAuth';
import { getServerSession } from '../../../lib/supabase';
import { triggerRevalidateAndSync } from '../../../lib/erpSync';

export const POST: APIRoute = async ({ request, cookies }) => {
  const erpAuth = await verifyErpApiKey(request);
  let authorized = erpAuth.authorized;

  if (!authorized) {
    const session = await getServerSession(cookies);
    authorized = Boolean(session.user && session.profile?.role === 'admin');
  }

  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const productIds = Array.isArray(body?.productIds)
      ? body.productIds.map(String)
      : Array.isArray(body?.slugs)
        ? body.slugs.map(String)
        : [];

    const result = await triggerRevalidateAndSync(productIds);
    return new Response(JSON.stringify({ success: true, ...result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Revalidation failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
