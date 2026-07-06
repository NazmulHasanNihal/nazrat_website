import { atom } from 'nanostores';
import { supabase } from '../lib/supabase';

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

if (typeof window !== 'undefined') {
  // Persist to local storage
  wishlistItems.listen((items) => {
    localStorage.setItem('nazrat-wishlist', JSON.stringify(items));
  });

  // Setup Supabase Auth Listener
  supabase.auth.onAuthStateChange(async (event, session) => {
    currentUserId = session?.user?.id || null;
    
    if (currentUserId && event === 'SIGNED_IN') {
      // Sync DB to Local
      const { data } = await supabase
        .from('wishlists')
        .select('product_id, products(title, price, image_url)')
        .eq('user_id', currentUserId);
        
      if (data) {
        const dbItems = data.map(row => {
          const product = (Array.isArray(row.products) ? row.products[0] : row.products) as any;
          return {
            id: row.product_id,
            title: product?.title || '',
            price: product?.price || 0,
            imageUrl: product?.image_url || ''
          };
        });
        
        // Merge local and DB (prefer DB)
        const local = wishlistItems.get();
        const merged = [...dbItems];
        local.forEach(localItem => {
          if (!merged.some(m => m.id === localItem.id)) {
            merged.push(localItem);
            // Push local to DB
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
  return wishlistItems.get().map(item => item.id);
}

export function isInWishlist(id: string): boolean {
  return wishlistItems.get().some(item => item.id === id);
}

export async function toggleWishlistItem(product: WishlistProduct | string) {
  const current = wishlistItems.get();
  const id = typeof product === 'string' ? product : product.id;
  const isWishlisted = current.some(item => item.id === id);

  if (isWishlisted) {
    wishlistItems.set(current.filter(i => i.id !== id));
    if (currentUserId) {
      await supabase.from('wishlists').delete().match({ user_id: currentUserId, product_id: id });
    }
  } else {
    const newItem = typeof product === 'object' ? product : { id, title: '', price: 0, imageUrl: '' };
    wishlistItems.set([...current, newItem]);
    if (currentUserId) {
      await supabase.from('wishlists').insert({ user_id: currentUserId, product_id: id });
    }
  }
}

export async function removeWishlistItem(id: string) {
  wishlistItems.set(wishlistItems.get().filter(i => i.id !== id));
  if (currentUserId) {
    await supabase.from('wishlists').delete().match({ user_id: currentUserId, product_id: id });
  }
}

export async function clearWishlist() {
  wishlistItems.set([]);
  if (currentUserId) {
    await supabase.from('wishlists').delete().eq('user_id', currentUserId);
  }
}
