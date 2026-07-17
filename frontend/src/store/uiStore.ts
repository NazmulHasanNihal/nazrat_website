import { atom } from 'nanostores';

export const isCartOpen = atom(false);
export const isSearchOpen = atom(false);
export const searchQuery = atom('');
export const quickViewProductId = atom<string | null>(null);
export const isMobileMenuOpen = atom(false);
export const isProductReviewsVisible = atom(false);

export function openCart() { isCartOpen.set(true); }
export function closeCart() { isCartOpen.set(false); }
export function openSearch(query = '') { searchQuery.set(query); isSearchOpen.set(true); }
export function closeSearch() { isSearchOpen.set(false); }
export function openQuickView(id: string) { quickViewProductId.set(id); }
export function closeQuickView() { quickViewProductId.set(null); }
export function openMobileMenu() { isMobileMenuOpen.set(true); }
export function closeMobileMenu() { isMobileMenuOpen.set(false); }
