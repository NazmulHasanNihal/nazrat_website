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

/**
 * Helper to get an optimized image URL using Supabase Image Transformations.
 */
export function getOptimizedImageUrl(bucket: string, path: string, width: number, height?: number) {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path, {
    transform: {
      width,
      height,
      resize: 'cover',
      quality: 80,
      // @ts-ignore - Supabase JS types only accept 'origin' even though the API accepts 'avif'/'webp'
      format: 'avif',
    },
  });
  return data.publicUrl;
}

/**
 * Helper to get a sized and format-optimized image URL.
 * Works for both Unsplash mock images and Supabase storage URLs.
 */
export function getOptimizedImage(url: string | null | undefined, width = 600) {
  if (!url) {
    return 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop';
  }

  // Unsplash Optimization
  if (url.includes('images.unsplash.com')) {
    const baseUrl = url.split('?')[0];
    return `${baseUrl}?q=80&w=${width}&auto=format&fit=crop`;
  }

  // Supabase Storage Image Transformation (rewrites /object/public/ to /render/image/public/)
  if (url.includes('/storage/v1/object/public/')) {
    return url.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/') + 
      `?width=${width}&resize=cover&quality=80&format=avif`;
  }

  return url;
}
