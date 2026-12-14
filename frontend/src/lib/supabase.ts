import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

const isInvalidUrl = !supabaseUrl || supabaseUrl === 'YOUR_SUPABASE_PROJECT_URL' || !supabaseUrl.startsWith('http');
const isInvalidKey = !supabaseAnonKey || supabaseAnonKey === 'YOUR_SUPABASE_ANON_KEY';

if (isInvalidUrl || isInvalidKey) {
  throw new Error('CRITICAL: Missing PUBLIC_SUPABASE_URL or PUBLIC_SUPABASE_ANON_KEY environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Re-export the pure helpers so existing server-side callers keep working.
// (These do NOT pull the SDK into clients — the SDK import lives only above.)
export { getOptimizedImage, getOptimizedImageUrl } from './image';

/**
 * Create a Supabase client authenticated with a user's access token.
 * This client will pass RLS policies as that user.
 */
export function createAuthClient(accessToken: string) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Create a Supabase client authenticated with the current user's access token
 * from the browser (read out of the non-httpOnly `sb-access-token` cookie).
 * This client passes RLS policies as the logged-in user, so admin writes
 * succeed via is_admin() while customer writes are scoped to auth.uid().
 *
 * Use this inside client-side admin components instead of the anon `supabase`
 * export, which cannot pass RLS admin checks.
 */
export function getBrowserAuthClient() {
  if (typeof document === 'undefined') {
    // SSR fallback: anon client (read-only public policies still apply).
    return supabase;
  }
  const match = document.cookie
    .split('; ')
    .find((c) => c.startsWith('sb-access-token='));
  const token = match ? decodeURIComponent(match.split('=')[1]) : '';
  if (!token) return supabase;
  return createAuthClient(token);
}

const verifiedUserCache = new Map<string, { user: any; expiresAt: number }>();

function getCachedVerifiedUser(token: string) {
  const hit = verifiedUserCache.get(token);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    verifiedUserCache.delete(token);
    return null;
  }
  return hit.user;
}

function setCachedVerifiedUser(token: string, user: any) {
  if (verifiedUserCache.size >= 150) {
    const oldest = verifiedUserCache.keys().next().value;
    if (oldest) verifiedUserCache.delete(oldest);
  }
  verifiedUserCache.set(token, { user, expiresAt: Date.now() + 15_000 });
}

/**
 * Get the current session from cookies in an SSR context.
 * Uses Astro.locals per-request memoization plus a 15s verified-JWT cache
 * so middleware, page, and layout never stall on duplicate Auth roundtrips.
 */
export async function getServerSession(cookies: any, locals?: Record<string, any>) {
  if (locals && locals.__serverSession) {
    return locals.__serverSession;
  }

  const accessToken = cookies.get('sb-access-token')?.value;
  const refreshToken = cookies.get('sb-refresh-token')?.value;

  if (!accessToken || !refreshToken) {
    const empty = { user: null, session: null, profile: null };
    if (locals) locals.__serverSession = empty;
    return empty;
  }

  let user = getCachedVerifiedUser(accessToken);
  if (!user) {
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data?.user) {
      const empty = { user: null, session: null, profile: null };
      if (locals) locals.__serverSession = empty;
      return empty;
    }
    user = data.user;
    setCachedVerifiedUser(accessToken, user);
  }

  // CRITICAL: Use an authenticated client so RLS policies pass (auth.uid() = user.id)
  const authClient = createAuthClient(accessToken);

  // Fetch profile with the authenticated client
  const { data: profile, error: profileError } = await authClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError) {
    console.error('Profile fetch error:', profileError.message);
  }

  const result = {
    user,
    session: { access_token: accessToken, refresh_token: refreshToken },
    profile: profile || null,
  };
  if (locals) locals.__serverSession = result;
  return result;
}
