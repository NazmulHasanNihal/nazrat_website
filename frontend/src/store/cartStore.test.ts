import { describe, it, expect, beforeEach } from 'vitest';
import {
  cartItems,
  addCartItem,
  removeCartItem,
  updateCartItemQuantity,
  clearCart,
} from './cartStore';

const baseItem = {
  id: 'prod-1',
  title: 'Test Saree',
  price: 1000,
  imageUrl: 'https://example.com/img.jpg',
};

beforeEach(() => {
  clearCart();
});

describe('cartStore', () => {
  it('adds a new item with quantity 1', () => {
    addCartItem(baseItem);
    const items = cartItems.get();
    const keys = Object.keys(items);
    expect(keys).toHaveLength(1);
    expect(items[keys[0]].quantity).toBe(1);
    expect(items[keys[0]].title).toBe('Test Saree');
  });

  it('increments quantity when adding the same product again', () => {
    addCartItem(baseItem);
    addCartItem(baseItem);
    const items = cartItems.get();
    const keys = Object.keys(items);
    expect(keys).toHaveLength(1);
    expect(items[keys[0]].quantity).toBe(2);
  });

  it('keeps separate cart keys for different variants', () => {
    addCartItem({ ...baseItem, variant: 'Size: M' });
    addCartItem({ ...baseItem, variant: 'Size: L' });
    expect(Object.keys(cartItems.get())).toHaveLength(2);
  });

  it('removes an item by cart key', () => {
    addCartItem(baseItem);
    const key = Object.keys(cartItems.get())[0];
    removeCartItem(key);
    expect(Object.keys(cartItems.get())).toHaveLength(0);
  });

  it('updates item quantity', () => {
    addCartItem(baseItem);
    const key = Object.keys(cartItems.get())[0];
    updateCartItemQuantity(key, 5);
    expect(cartItems.get()[key].quantity).toBe(5);
  });

  it('clears the cart', () => {
    addCartItem(baseItem);
    clearCart();
    expect(Object.keys(cartItems.get())).toHaveLength(0);
  });
});
