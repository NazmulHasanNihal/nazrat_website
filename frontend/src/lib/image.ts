// Pure image-URL helpers — intentionally free of any Supabase client import.
// Keeping these separate from `lib/supabase.ts` stops the @supabase/supabase-js
// SDK from being pulled into client bundles that only need URL transforms
// (product cards, homepage sliders, etc.).

const cloudinaryCloudName = import.meta.env.PUBLIC_CLOUDINARY_CLOUD_NAME;

/**
 * Helper to get a sized and format-optimized image URL.
 * Routes through Cloudinary if configured, otherwise falls back to
 * Supabase/Unsplash transform params. Pure string manipulation — no network.
 */
export function getOptimizedImage(url: string | null | undefined, width = 600): string {
  if (!url) {
    url = 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?q=80&w=600&auto=format&fit=crop';
  }

  // If Cloudinary is configured, use its powerful fetch API for ALL images
  if (cloudinaryCloudName && cloudinaryCloudName !== 'YOUR_CLOUDINARY_CLOUD_NAME_HERE') {
    const cloudinaryBase = `https://res.cloudinary.com/${cloudinaryCloudName}/image/fetch/f_auto,q_auto,w_${width},c_fill/`;
    return `${cloudinaryBase}${url}`;
  }

  // --- Fallbacks if Cloudinary is not configured ---

  // Unsplash Optimization
  if (url.includes('images.unsplash.com')) {
    const baseUrl = url.split('?')[0];
    const sigMatch = url.match(/sig=\d+/);
    const sigStr = sigMatch ? `&${sigMatch[0]}` : '';
    return `${baseUrl}?q=80&w=${width}&auto=format&fit=crop${sigStr}`;
  }

  // Supabase Storage Image Transformation
  if (url.includes('/storage/v1/object/public/')) {
    return (
      url.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/') +
      `?width=${width}&resize=cover&quality=80&format=avif`
    );
  }

  return url;
}

/**
 * Build a Supabase image-transformation URL from a bucket + path.
 * If a real Supabase client is needed for signed URLs, call this from a
 * server context that imports the client explicitly.
 */
export function getOptimizedImageUrl(
  supabaseUrl: string,
  bucket: string,
  path: string,
  width: number,
  height?: number
): string {
  const params = new URLSearchParams({ width: String(width), resize: 'cover', quality: '80', format: 'avif' });
  if (height) params.set('height', String(height));
  return `${supabaseUrl}/storage/v1/render/image/public/${bucket}/${path}?${params.toString()}`;
}
