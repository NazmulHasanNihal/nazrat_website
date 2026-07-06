import type { APIRoute } from 'astro';
import { supabase } from '../lib/supabase';

export const GET: APIRoute = async ({ request }) => {
  try {
    // Dynamically get the base URL from the request (works for localhost, vercel, or .com)
    const url = new URL(request.url);
    const baseUrl = `${url.protocol}//${url.host}`;

    // Fetch active products from Supabase
    // Note: Assuming 'active' flag or just fetching all if not present. 
    // We'll just fetch all products for now.
    const { data: products, error } = await supabase
      .from('products')
      .select('id, updated_at');

    if (error) {
      console.error("Error fetching products for sitemap:", error);
    }

    // Fetch categories
    const { data: categories } = await supabase
      .from('categories')
      .select('slug, updated_at');

    let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    sitemap += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

    // Add static pages
    const staticPages = ['', '/products', '/about', '/contact', '/cart'];
    for (const page of staticPages) {
      sitemap += `  <url>\n`;
      sitemap += `    <loc>${baseUrl}${page}</loc>\n`;
      sitemap += `    <changefreq>daily</changefreq>\n`;
      sitemap += `    <priority>${page === '' ? '1.0' : '0.8'}</priority>\n`;
      sitemap += `  </url>\n`;
    }

    // Add Categories
    if (categories) {
      for (const cat of categories) {
        sitemap += `  <url>\n`;
        sitemap += `    <loc>${baseUrl}/products?category=${cat.slug}</loc>\n`;
        if (cat.updated_at) {
          sitemap += `    <lastmod>${new Date(cat.updated_at).toISOString().split('T')[0]}</lastmod>\n`;
        }
        sitemap += `    <changefreq>weekly</changefreq>\n`;
        sitemap += `    <priority>0.7</priority>\n`;
        sitemap += `  </url>\n`;
      }
    }

    // Add Products
    if (products) {
      for (const prod of products) {
        sitemap += `  <url>\n`;
        sitemap += `    <loc>${baseUrl}/products/${prod.id}</loc>\n`;
        if (prod.updated_at) {
          sitemap += `    <lastmod>${new Date(prod.updated_at).toISOString().split('T')[0]}</lastmod>\n`;
        }
        sitemap += `    <changefreq>daily</changefreq>\n`;
        sitemap += `    <priority>0.9</priority>\n`;
        sitemap += `  </url>\n`;
      }
    }

    sitemap += `</urlset>`;

    return new Response(sitemap, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600' // Cache for 1 hour
      }
    });
  } catch (err) {
    return new Response('Error generating sitemap', { status: 500 });
  }
};
