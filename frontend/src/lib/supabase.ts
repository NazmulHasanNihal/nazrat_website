import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

// Check if credentials are missing or are just the placeholder text
const isInvalidUrl = !supabaseUrl || supabaseUrl === 'YOUR_SUPABASE_PROJECT_URL' || !supabaseUrl.startsWith('http');
const isInvalidKey = !supabaseAnonKey || supabaseAnonKey === 'YOUR_SUPABASE_ANON_KEY';

if (isInvalidUrl || isInvalidKey) {
  console.warn("⚠️ Supabase credentials not configured correctly in .env file.");
}

const finalUrl = isInvalidUrl ? "https://placeholder-url.supabase.co" : supabaseUrl;
const finalKey = isInvalidKey ? "placeholder-key" : supabaseAnonKey;

export const supabase = createClient(finalUrl, finalKey);

// Re-export the pure helpers so existing server-side callers keep working.
// (These do NOT pull the SDK into clients — the SDK import lives only above.)
export { getOptimizedImage, getOptimizedImageUrl } from './image';

/**
 * Create a Supabase client authenticated with a user's access token.
 * This client will pass RLS policies as that user.
 */
export function createAuthClient(accessToken: string) {
  return createClient(finalUrl, finalKey, {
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

/**
 * Get the current session from cookies in an SSR context.
 * Uses the user's own access token so RLS policies work correctly.
 */
export async function getServerSession(cookies: any) {
  const accessToken = cookies.get('sb-access-token')?.value;
  const refreshToken = cookies.get('sb-refresh-token')?.value;

  if (!accessToken || !refreshToken) {
    return { user: null, session: null, profile: null };
  }

  // Verify the token and get user info
  const { data: { user }, error } = await supabase.auth.getUser(accessToken);

  if (error || !user) {
    return { user: null, session: null, profile: null };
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

  return {
    user,
    session: { access_token: accessToken, refresh_token: refreshToken },
    profile: profile || null,
  };
}
