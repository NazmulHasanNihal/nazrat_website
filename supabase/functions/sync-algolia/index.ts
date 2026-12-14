import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import algoliasearch from "https://esm.sh/algoliasearch@4.22.1"

const ALGOLIA_APP_ID = Deno.env.get('ALGOLIA_APP_ID')
const ALGOLIA_ADMIN_KEY = Deno.env.get('ALGOLIA_ADMIN_KEY')
// Assuming the index is named "products". Update if it's different.
const ALGOLIA_INDEX_NAME = 'products' 

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get('origin') || '';
  const allowedOrigins = [Deno.env.get('SITE_ORIGIN'), 'http://localhost:4321', 'https://nazrat.vercel.app'];
  const allowedOrigin = allowedOrigins.includes(origin) ? origin : (Deno.env.get('SITE_ORIGIN') || 'https://nazrat.vercel.app');
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
};

serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    if (!ALGOLIA_ADMIN_KEY) {
      throw new Error("Missing ALGOLIA_ADMIN_KEY secret");
    }

    const client = algoliasearch(ALGOLIA_APP_ID, ALGOLIA_ADMIN_KEY);
    const index = client.initIndex(ALGOLIA_INDEX_NAME);

    // Payload from Supabase Webhook
    const payload = await req.json();
    const { type, record, old_record } = payload;

    if (type === 'INSERT' || type === 'UPDATE') {
      const algoliaRecord = {
        objectID: record.id,
        title: record.title,
        description: record.description,
        price: parseFloat(record.price) || 0,
        category: record.category,
        subCategory: record.sub_category,
        image_url: record.image_url,
        stock: record.stock,
        isNew: record.is_new,
        created_at: record.created_at,
        created_timestamp: new Date(record.created_at).getTime()
      };
      
      await index.saveObject(algoliaRecord);
      
    } else if (type === 'DELETE') {
      await index.deleteObject(old_record.id);
    }

    return new Response(JSON.stringify({ success: true, action: type }), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (error: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Algolia sync error:`, error.message);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      status: 400,
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
    })
  }
})
