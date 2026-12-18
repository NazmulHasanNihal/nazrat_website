import { atom } from 'nanostores';
import { trackEvent } from '../lib/tracker';

export type WishlistProduct = {
  id: string;
  title: string;
  price: number;
  imageUrl: string;
  material?: string;
};

function getInitialWishlist(): WishlistProduct[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem('nazrat-wishlist');
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export const wishlistItems = atom<WishlistProduct[]>(getInitialWishlist());

let currentUserId: string | null = null;
let syncInitialized = false;

if (typeof window !== 'undefined') {
  // Persist to local storage (no Supabase SDK needed here)
  wishlistItems.listen((items) => {
    localStorage.setItem('nazrat-wishlist', JSON.stringify(items));
  });
}

/**
 * Lazily imports the Supabase client ONLY when a user is signed in, so the
 * SDK is not bundled into every page that simply renders the wishlist store
 * (CartDrawer, WishlistPage, ProductCard, etc.). Call this from a client island
 * once on app start (e.g. Layout/HeaderActions) — not at module load.
 */
export async function initWishlistSync() {
  if (syncInitialized || typeof window === 'undefined') return;
  syncInitialized = true;

  const { supabase } = await import('../lib/supabase');

  wishlistItems.listen((items) => {
    if (!currentUserId) return;
    // Best-effort persistence; failures are non-fatal for UX.
    void items;
  });

  supabase.auth.onAuthStateChange(async (event, session) => {
    currentUserId = session?.user?.id || null;

    if (currentUserId && event === 'SIGNED_IN') {
      const { data } = await supabase
        .from('wishlists')
        .select('product_id, products(title, price, image_url)')
        .eq('user_id', currentUserId);

      if (data) {
        const dbItems = data.map((row: any) => {
          const product = Array.isArray(row.products) ? row.products[0] : row.products;
          return {
            id: row.product_id,
            title: product?.title || '',
            price: product?.price || 0,
            imageUrl: product?.image_url || '',
          };
        });

        const local = wishlistItems.get();
        const merged = [...dbItems];
        local.forEach((localItem) => {
          if (!merged.some((m) => m.id === localItem.id)) {
            merged.push(localItem);
            supabase.from('wishlists').insert({ user_id: currentUserId, product_id: localItem.id }).then();
          }
        });
        wishlistItems.set(merged);
      }
    } else if (event === 'SIGNED_OUT') {
      wishlistItems.set([]);
      localStorage.removeItem('nazrat-wishlist');
    }
  });
}

export function getWishlistIds(): string[] {
  return wishlistItems.get().map((item) => item.id);
}

export function isInWishlist(id: string): boolean {
  return wishlistItems.get().some((item) => item.id === id);
}

export async function toggleWishlistItem(product: WishlistProduct | string) {
  const current = wishlistItems.get();
  const id = typeof product === 'string' ? product : product.id;
  const isWishlisted = current.some((item) => item.id === id);

  if (isWishlisted) {
    wishlistItems.set(current.filter((i) => i.id !== id));
    if (currentUserId) {
      const { supabase } = await import('../lib/supabase');
      await supabase.from('wishlists').delete().match({ user_id: currentUserId, product_id: id });
    }
  } else {
    const newItem = typeof product === 'object' ? product : { id, title: '', price: 0, imageUrl: '' };
    wishlistItems.set([...current, newItem]);
    trackEvent({ eventName: 'wishlist_add', productId: id });
    if (currentUserId) {
      const { supabase } = await import('../lib/supabase');
      await supabase.from('wishlists').insert({ user_id: currentUserId, product_id: id });
    }
  }
}

export async function removeWishlistItem(id: string) {
  wishlistItems.set(wishlistItems.get().filter((i) => i.id !== id));
  if (currentUserId) {
    const { supabase } = await import('../lib/supabase');
    await supabase.from('wishlists').delete().match({ user_id: currentUserId, product_id: id });
  }
}

export async function clearWishlist() {
  wishlistItems.set([]);
  if (currentUserId) {
    const { supabase } = await import('../lib/supabase');
    await supabase.from('wishlists').delete().eq('user_id', currentUserId);
  }
}
