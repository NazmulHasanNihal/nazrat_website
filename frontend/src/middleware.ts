import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { getServerSession } from "./lib/supabase";

// Initialize Redis only if env vars are present (to avoid crashing if user hasn't set them yet)
const redisUrl = import.meta.env.UPSTASH_REDIS_REST_URL;
const redisToken = import.meta.env.UPSTASH_REDIS_REST_TOKEN;

const redis = redisUrl && redisToken ? new Redis({
  url: redisUrl,
  token: redisToken,
}) : null;

// Create a new ratelimiter, that allows 5 requests per 10 seconds
const ratelimit = redis ? new Ratelimit({
  redis: redis,
  limiter: Ratelimit.slidingWindow(5, "10 s"),
  analytics: true,
}) : null;

export const onRequest = async (context: any, next: any) => {
  const requestUrl = new URL(context.request.url);
  const isApiV1 = requestUrl.pathname.startsWith('/api/v1/');

  // --- Admin route protection (server-side, authoritative) ---
  // Every /admin/* request must have a valid session AND an admin role.
  // Component-level redirects in AdminLayout remain as defense-in-depth.
  if (requestUrl.pathname.startsWith('/admin')) {
    const session = await getServerSession(context.cookies);
    if (!session.user || session.profile?.role !== 'admin') {
      // API-style admin endpoints get 403; pages redirect to login.
      if (requestUrl.pathname.startsWith('/admin/api') || requestUrl.pathname.includes('.')) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return context.redirect('/account/login?redirect=' + encodeURIComponent(requestUrl.pathname));
    }
  }

  // CSRF Protection
  let csrfToken = context.cookies.get('csrf_token')?.value;
  if (!csrfToken) {
    csrfToken = crypto.randomUUID();
    context.cookies.set('csrf_token', csrfToken, {
      path: '/',
      httpOnly: true,
      secure: import.meta.env.PROD,
      sameSite: 'lax',
    });
  }
  context.locals.csrfToken = csrfToken;

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(context.request.method)) {
    if (!isApiV1) {
      const headerToken = context.request.headers.get('x-csrf-token');
      if (!headerToken || headerToken !== csrfToken) {
        return new Response(JSON.stringify({ error: "Invalid CSRF Token" }), {
          status: 403,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
  }

  
  // Apply rate limiting to sensitive routes (e.g., auth, checkout)
  if (ratelimit && (requestUrl.pathname.startsWith('/api/auth') || requestUrl.pathname.includes('/checkout'))) {
    // Get IP from headers (Vercel uses x-forwarded-for)
    const ip = context.request.headers.get("x-forwarded-for") || "127.0.0.1";
    
    const { success, limit, reset, remaining } = await ratelimit.limit(ip);
    
    if (!success) {
      return new Response(JSON.stringify({ error: "Too many requests" }), {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "X-RateLimit-Limit": limit.toString(),
          "X-RateLimit-Remaining": remaining.toString(),
          "X-RateLimit-Reset": reset.toString()
        }
      });
    }
  }

  const response = await next();
  
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    const isDev = import.meta.env.DEV;
    
    // Strict CSP: Removed 'unsafe-eval' for production, added GTM and Klaviyo domains
    const scriptSrc = isDev ? "'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://static.klaviyo.com" : "'self' 'unsafe-inline' https://www.googletagmanager.com https://static.klaviyo.com";
    
    const cspDirectives = [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://images.unsplash.com https://hnehrjejdpnmbhsjkhot.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.klaviyo.com",
      "connect-src 'self' ws://localhost:* http://localhost:* https://hnehrjejdpnmbhsjkhot.supabase.co wss://hnehrjejdpnmbhsjkhot.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://*.doubleclick.net https://*.klaviyo.com https://*.sentry.io https://*.algolianet.com https://*.algolia.net",
      "frame-src 'self' https://www.googletagmanager.com",
      "frame-ancestors 'none'"
    ];

    if (!isDev) {
      cspDirectives.push("upgrade-insecure-requests");
    }

    response.headers.set('Content-Security-Policy', cspDirectives.join('; '));
    
    // Set HSTS in production to enforce secure HTTPS connections
    if (!isDev) {
      response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }
    
    // Prevent Clickjacking attacks
    response.headers.set('X-Frame-Options', 'DENY');
    
    // Prevent MIME-sniffing vulnerability
    response.headers.set('X-Content-Type-Options', 'nosniff');
    
    // Set privacy-compliant referrer header policy
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  
  return response;
}
