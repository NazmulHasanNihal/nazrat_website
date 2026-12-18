import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import algoliasearch from "https://esm.sh/algoliasearch@4.22.1";

const ALGOLIA_APP_ID = Deno.env.get("ALGOLIA_APP_ID") ?? "";
const ALGOLIA_ADMIN_KEY = Deno.env.get("ALGOLIA_ADMIN_KEY") ?? "";
const ALGOLIA_INDEX_NAME = Deno.env.get("ALGOLIA_INDEX_NAME") || "nazrat_products";

const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const allowedOrigins = [
    Deno.env.get("SITE_ORIGIN"),
    "http://localhost:4321",
    "https://nazrat.com",
    "https://nazrat.vercel.app",
  ].filter(Boolean);
  const allowedOrigin = allowedOrigins.includes(origin)
    ? origin
    : (Deno.env.get("SITE_ORIGIN") || "https://nazrat.com");
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
};

function transformProductRecord(record: Record<string, any>) {
  const stockQuantity = Math.max(0, Number(record.stock_quantity ?? record.stock ?? 0) || 0);
  const priceNumber = Number(String(record.price ?? 0).replace(/[^\d.]/g, "")) || 0;
  const createdMs = record.created_at ? new Date(record.created_at).getTime() : Date.now();
  const normalizedColors = Array.isArray(record.colors)
    ? record.colors
        .map((c: unknown) => String(c || "").replace(/^bg-/, "").replace(/-\d+$/, "").trim())
        .filter(Boolean)
    : record.color
      ? [String(record.color).trim()]
      : [];

  const title = record.name || record.title || "";
  const sku = record.sku || "";
  const productCode = record.product_code || sku;
  const thumbnail = record.thumbnail_url || record.image_url || "";

  return {
    objectID: record.id,
    name: title,
    title,
    slug: record.slug || record.id,
    sku,
    product_code: productCode,
    category: String(record.category || "").toLowerCase(),
    subcategory: record.subcategory || record.sub_category || "",
    material: record.material || "",
    color: Array.from(new Set(normalizedColors)),
    price: priceNumber,
    stock_quantity: stockQuantity,
    in_stock: stockQuantity > 0,
    is_featured: Boolean(record.is_featured ?? record.is_trending ?? record.is_new),
    created_at: Number.isFinite(createdMs) ? createdMs : Date.now(),
    created_at_iso: record.created_at || null,
    thumbnail_url: thumbnail,
    image_url: thumbnail,
    description: record.description || "",
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }

  try {
    if (!ALGOLIA_APP_ID || !ALGOLIA_ADMIN_KEY) {
      throw new Error("Missing ALGOLIA_APP_ID or ALGOLIA_ADMIN_KEY secret");
    }

    const client = algoliasearch(ALGOLIA_APP_ID, ALGOLIA_ADMIN_KEY);
    const index = client.initIndex(ALGOLIA_INDEX_NAME);

    const payload = await req.json();
    const { type, record, old_record } = payload;

    if ((type === "INSERT" || type === "UPDATE") && record?.id) {
      const algoliaRecord = transformProductRecord(record);
      await index.saveObject(algoliaRecord);
    } else if (type === "DELETE" && old_record?.id) {
      await index.deleteObject(old_record.id);
    } else {
      throw new Error("Invalid Algolia webhook payload");
    }

    return new Response(JSON.stringify({ success: true, action: type, index: ALGOLIA_INDEX_NAME }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
    });
  } catch (error: any) {
    const correlationId = crypto.randomUUID();
    console.error(`[${correlationId}] Algolia sync error:`, error?.message || error);
    return new Response(JSON.stringify({ error: "An internal server error occurred.", correlationId }), {
      status: 400,
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
    });
  }
});
