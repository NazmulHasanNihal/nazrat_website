import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ request, site }) => {
  const fallback = new URL(request.url).origin;
  const baseUrl = (import.meta.env.SITE_URL || site?.href || fallback).replace(/\/$/, '');

  const robotsTxt = `
User-agent: *
Allow: /

# Private / non-indexable areas
Disallow: /account
Disallow: /admin
Disallow: /api
Disallow: /checkout
Disallow: /wishlist
Disallow: /track-order
Disallow: /cart

# Sitemaps
Host: ${baseUrl.replace(/^https?:\/\//, '')}
Sitemap: ${baseUrl}/sitemap.xml
`.trim();

  return new Response(robotsTxt, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain',
    },
  });
};
