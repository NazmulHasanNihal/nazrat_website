import { describe, it, expect, beforeEach } from 'vitest';
import {
  wishlistItems,
  toggleWishlistItem,
  removeWishlistItem,
  isInWishlist,
  getWishlistIds,
  clearWishlist,
} from './wishlistStore';

const product = {
  id: 'prod-9',
  title: 'Wish Saree',
  price: 2500,
  imageUrl: 'https://example.com/w.jpg',
};

beforeEach(() => {
  clearWishlist();
});

describe('wishlistStore', () => {
  it('toggles an item into the wishlist', async () => {
    await toggleWishlistItem(product);
    expect(wishlistItems.get()).toHaveLength(1);
    expect(isInWishlist('prod-9')).toBe(true);
    expect(getWishlistIds()).toContain('prod-9');
  });

  it('toggles the same item out (no duplicates)', async () => {
    await toggleWishlistItem(product);
    await toggleWishlistItem(product);
    expect(wishlistItems.get()).toHaveLength(0);
    expect(isInWishlist('prod-9')).toBe(false);
  });

  it('accepts a plain product id string', async () => {
    await toggleWishlistItem('prod-string');
    expect(wishlistItems.get()).toHaveLength(1);
    expect(wishlistItems.get()[0].id).toBe('prod-string');
  });

  it('removes an item by id', async () => {
    await toggleWishlistItem(product);
    removeWishlistItem('prod-9');
    expect(wishlistItems.get()).toHaveLength(0);
  });

  it('clears the wishlist', async () => {
    await toggleWishlistItem(product);
    await toggleWishlistItem({ id: 'prod-10', title: 'X', price: 1, imageUrl: '' });
    clearWishlist();
    expect(wishlistItems.get()).toHaveLength(0);
  });
});
