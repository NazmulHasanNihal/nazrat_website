import { atom } from 'nanostores';

export type Locale = 'en' | 'bn';

const STORAGE_KEY = 'nazrat-locale';

function getInitial(): Locale {
  if (typeof window === 'undefined') return 'en';
  const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
  return saved === 'bn' ? 'bn' : 'en';
}

export const locale = atom<Locale>(getInitial());

// Seed dictionary. Add keys here as you localize more of the UI.
// Keep the English string as the key so `t()` reads naturally in code.
const dict: Record<string, string> = {
  // Navigation / account
  'Sign In': 'সাইন ইন',
  'My Account': 'আমার অ্যাকাউন্ট',
  'My Orders': 'আমার অর্ডার',
  'Wishlist': 'উইশলিস্ট',
  'Track Order': 'অর্ডার ট্র্যাক করুন',
  'Cart': 'কার্ট',
  // CTAs
  'Shop Now': 'এখন কিনুন',
  'Add to Cart': 'কার্টে যোগ করুন',
  'Checkout': 'চেকআউট',
  'Sign Out': 'সাইন আউট',
  'View Details': 'বিস্তারিত দেখুন',
  // Trust / policy
  'Free Shipping': 'ফ্রি শিপিং',
  'Secure Checkout': 'নিরাপদ চেকআউট',
};

/**
 * Translate a UI string. Falls back to the original (English) text when
 * the current locale is English or the key isn't translated yet.
 * Usage: t('Sign In')
 */
export function t(key: string): string {
  if (locale.get() !== 'bn') return key;
  return dict[key] ?? key;
}

export function setLocale(next: Locale) {
  locale.set(next);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next === 'bn' ? 'bn' : 'en';
  }
}

// Apply saved lang on first client load.
if (typeof window !== 'undefined') {
  document.documentElement.lang = getInitial() === 'bn' ? 'bn' : 'en';
}
