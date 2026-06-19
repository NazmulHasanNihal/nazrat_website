import { atom } from 'nanostores';

export type WishlistProduct = {
  id: string;
  title: string;
  price: number;
  imageUrl: string;
  material?: string;
};

// Initialize from localStorage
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

// Persist to localStorage on change
if (typeof window !== 'undefined') {
  wishlistItems.listen((items) => {
    localStorage.setItem('nazrat-wishlist', JSON.stringify(items));
  });
}

// Legacy: expose just the IDs for backward compat with ProductCardInteractive
export function getWishlistIds(): string[] {
  return wishlistItems.get().map(item => item.id);
}

export function isInWishlist(id: string): boolean {
  return wishlistItems.get().some(item => item.id === id);
}

export function toggleWishlistItem(product: WishlistProduct | string) {
  const current = wishlistItems.get();
  
  // Support both full product object and just ID (backward compat)
  const id = typeof product === 'string' ? product : product.id;
  
  if (current.some(item => item.id === id)) {
    wishlistItems.set(current.filter(i => i.id !== id));
  } else if (typeof product === 'object') {
    wishlistItems.set([...current, product]);
  } else {
    // If only ID is provided, add with minimal info
    wishlistItems.set([...current, { id, title: '', price: 0, imageUrl: '' }]);
  }
}

export function removeWishlistItem(id: string) {
  wishlistItems.set(wishlistItems.get().filter(i => i.id !== id));
}

export function clearWishlist() {
  wishlistItems.set([]);
}
