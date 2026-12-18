import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getServerAdminClient } from '../../lib/supabaseAdmin';

const payloadSchema = z.object({
  email: z.string().email().max(254),
  cart_data: z.array(z.record(z.string(), z.unknown())).max(50),
  subtotal: z.number().min(0).max(5_000_000),
});

export const POST: APIRoute = async ({ request }) => {
  try {
    const raw = await request.json();
    const parsed = payloadSchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid cart payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sb = getServerAdminClient();
    const { email, cart_data, subtotal } = parsed.data;
    const { error } = await sb.rpc('upsert_abandoned_cart', {
      p_email: email,
      p_cart_data: cart_data,
      p_subtotal: subtotal,
    });

    if (error) {
      // Best-effort direct server-only fallback if RPC not yet applied
      await sb.from('abandoned_carts').upsert(
        {
          email: email.trim().toLowerCase(),
          cart_data,
          subtotal,
        },
        { onConflict: 'email' }
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
