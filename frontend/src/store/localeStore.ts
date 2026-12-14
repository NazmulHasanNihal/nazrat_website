import { atom } from 'nanostores';

export type Locale = 'en' | 'bn';

const STORAGE_KEY = 'nazrat-locale';
export const LOCALE_COOKIE = 'nazrat_locale';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

function writeLocaleCookie(val: Locale): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(val)}; SameSite=Lax; Path=/; max-age=31536000`;
}

function getInitial(): Locale {
  if (typeof window === 'undefined') return 'en';
  const fromCookie = readCookie(LOCALE_COOKIE);
  if (fromCookie === 'bn' || fromCookie === 'en') return fromCookie;
  const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
  return saved === 'bn' ? 'bn' : 'en';
}

export const locale = atom<Locale>(getInitial());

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
 */
export function t(key: string): string {
  if (locale.get() !== 'bn') return key;
  return dict[key] ?? key;
}

export function setLocale(next: Locale) {
  locale.set(next);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, next);
    writeLocaleCookie(next);
    document.documentElement.lang = next === 'bn' ? 'bn' : 'en';
  }
}

// Keep cookie/lang in sync if mutated directly or initialized on client
if (typeof window !== 'undefined') {
  const initial = getInitial();
  document.documentElement.lang = initial === 'bn' ? 'bn' : 'en';
  writeLocaleCookie(initial);
}
