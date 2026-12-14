import type { APIRoute } from 'astro';
import { supabase } from '../../../lib/supabase';

// Server-only endpoint that returns public store settings (hero sliders,
// announcement, etc.) as JSON. Lets client islands fetch fallbacks without
// bundling the Supabase SDK.
export const GET: APIRoute = async () => {
  const { data, error } = await supabase
    .from('store_settings')
    .select('hero_sliders, announcement_text, show_whats_new')
    .eq('id', 1)
    .single();

  if (error) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Error fetching store settings:`, error);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
};
