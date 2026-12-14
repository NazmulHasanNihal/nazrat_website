import { map } from 'nanostores';

export type CartItem = {
  id: string; // This is now the cartKey
  productId: string; // The real database ID
  title: string;
  price: number;
  imageUrl: string;
  quantity: number;
  variant?: string;
  isBundleItem?: boolean;
  discountPercentage?: number;
};

function getInitialCart(): Record<string, CartItem> {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem('nazrat-cart');
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

export const cartItems = map<Record<string, CartItem>>(getInitialCart());

if (typeof window !== 'undefined') {
  cartItems.listen((items) => {
    localStorage.setItem('nazrat-cart', JSON.stringify(items));
  });
}

export function addCartItem(item: Omit<CartItem, 'quantity' | 'productId'> & { productId?: string }) {
  const realProductId = item.productId || item.id;
  // If it's a bundle item, append a bundle flag to the cart key so it doesn't merge with a non-bundle purchase
  const bundleSuffix = item.isBundleItem ? '|bundle' : '';
  const cartKey = item.variant ? `${realProductId}|${item.variant}${bundleSuffix}` : `${realProductId}${bundleSuffix}`;
  const existing = cartItems.get()[cartKey];
  
  if (existing) {
    cartItems.setKey(cartKey, {
      ...existing,
      quantity: existing.quantity + 1,
    });
  } else {
    cartItems.setKey(cartKey, { ...item, quantity: 1, id: cartKey, productId: realProductId });
  }
}

export function removeCartItem(id: string) {
  const current = { ...cartItems.get() };
  delete current[id];
  cartItems.set(current);
}

export function updateCartItemQuantity(id: string, quantity: number) {
  const current = cartItems.get();
  if (current[id]) {
    cartItems.set({
      ...current,
      [id]: { ...current[id], quantity }
    });
  }
}

export function clearCart() {
  cartItems.set({});
}
