import type { APIRoute } from 'astro';
import { supabase } from '../lib/supabase';

export const GET: APIRoute = async ({ request, site }) => {
  try {
    // Prefer the configured `site` (astro.config) so the sitemap always points
    // at the production domain, even on preview builds. Falls back to request origin.
    const fallback = new URL(request.url).origin;
    const baseUrl = (import.meta.env.SITE_URL || site?.href || fallback).replace(/\/$/, '');

    // Fetch content in parallel
    const [
      productsRes,
      categoriesRes,
      postsRes,
      collectionsRes,
    ] = await Promise.all([
      supabase.from('products').select('id, updated_at'),
      supabase.from('categories').select('slug, updated_at'),
      supabase.from('posts').select('id, updated_at').eq('status', 'Published'),
      supabase.from('categories').select('slug, title').eq('is_mega', true),
    ]);

    const products = productsRes.data || [];
    const categories = categoriesRes.data || [];
    const posts = postsRes.data || [];
    const megaCategories = collectionsRes.data || [];

    let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    sitemap += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

    // Static pages (with lastmod + priority)
    const staticPages: { path: string; priority: string; freq: string }[] = [
      { path: '', priority: '1.0', freq: 'daily' },
      { path: '/products', priority: '0.9', freq: 'daily' },
      { path: '/blog', priority: '0.8', freq: 'weekly' },
      { path: '/about', priority: '0.6', freq: 'monthly' },
      { path: '/delivery', priority: '0.6', freq: 'monthly' },
      { path: '/privacy', priority: '0.3', freq: 'yearly' },
      { path: '/terms', priority: '0.3', freq: 'yearly' },
    ];
    for (const page of staticPages) {
      sitemap += `  <url>\n`;
      sitemap += `    <loc>${baseUrl}${page.path}</loc>\n`;
      sitemap += `    <changefreq>${page.freq}</changefreq>\n`;
      sitemap += `    <priority>${page.priority}</priority>\n`;
      sitemap += `  </url>\n`;
    }

    // Category listing pages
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

    // Collection landing pages (mega categories + their sub-groups)
    for (const cat of megaCategories) {
      sitemap += `  <url>\n`;
      sitemap += `    <loc>${baseUrl}/collections/${cat.slug}</loc>\n`;
      sitemap += `    <changefreq>weekly</changefreq>\n`;
      sitemap += `    <priority>0.7</priority>\n`;
      sitemap += `  </url>\n`;
    }

    // Blog posts
    for (const post of posts) {
      sitemap += `  <url>\n`;
      sitemap += `    <loc>${baseUrl}/blog/${post.id}</loc>\n`;
      if (post.updated_at) {
        sitemap += `    <lastmod>${new Date(post.updated_at).toISOString().split('T')[0]}</lastmod>\n`;
      }
      sitemap += `    <changefreq>monthly</changefreq>\n`;
      sitemap += `    <priority>0.7</priority>\n`;
      sitemap += `  </url>\n`;
    }

    // Products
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

    sitemap += `</urlset>`;

    return new Response(sitemap, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
  } catch (err) {
    return new Response('Error generating sitemap', { status: 500 });
  }
};
