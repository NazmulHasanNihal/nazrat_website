import { atom } from 'nanostores';
import { supabase } from '../lib/supabase';

export type CurrencyCode = 'BDT' | 'USD' | 'GBP' | 'AED';

export const CURRENCY_COOKIE = 'nazrat_currency';
const STORAGE_KEY = 'nazrat-currency';

function isValidCurrency(val: string | null | undefined): val is CurrencyCode {
  return val === 'BDT' || val === 'USD' || val === 'GBP' || val === 'AED';
}

function getInitialCurrency(): CurrencyCode {
  if (typeof document !== 'undefined') {
    const cookieMatch = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${CURRENCY_COOKIE}=`));
    const cookieVal = cookieMatch ? decodeURIComponent(cookieMatch.split('=')[1]) : null;
    if (isValidCurrency(cookieVal)) return cookieVal;

    const ssrAttr = document.documentElement?.getAttribute('data-currency');
    if (isValidCurrency(ssrAttr)) return ssrAttr;
  }
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isValidCurrency(saved)) return saved;
  }
  return 'BDT';
}

export const activeCurrency = atom<CurrencyCode>(getInitialCurrency());

export function setCurrency(next: CurrencyCode): void {
  if (!isValidCurrency(next)) return;
  activeCurrency.set(next);
}

if (typeof window !== 'undefined') {
  activeCurrency.listen((next) => {
    localStorage.setItem(STORAGE_KEY, next);
    document.cookie = `${CURRENCY_COOKIE}=${encodeURIComponent(next)}; SameSite=Lax; Path=/; max-age=31536000`;
    document.documentElement.setAttribute('data-currency', next);
  });
}

// Fallback exchange rates (Base: BDT) — used until/if the DB rates load.
export const exchangeRates: Record<CurrencyCode, number> = {
  BDT: 1,
  USD: 0.0091,
  GBP: 0.0071,
  AED: 0.0333
};

export const currencySymbols: Record<CurrencyCode, string> = {
  BDT: '৳',
  USD: '$',
  GBP: '£',
  AED: 'د.إ'
};

export const currencyCodes = Object.keys(exchangeRates) as CurrencyCode[];

const RATES_CACHE_KEY = 'nazrat-currency-rates-v1';
let currencyRatesPromise: Promise<void> | null = null;

function applyRateRows(rows: any[]): void {
  for (const row of rows) {
    const code = (row.code || '').toUpperCase() as CurrencyCode;
    if (!(code in exchangeRates)) continue;
    const rate = Number(row.rate_to_bdt);
    if (!isNaN(rate) && rate > 0) exchangeRates[code] = 1 / rate;
    if (row.symbol) currencySymbols[code] = row.symbol;
  }
}

export async function loadCurrencyRates(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(RATES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.rows) && Date.now() < parsed.expiresAt) {
          applyRateRows(parsed.rows);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  if (currencyRatesPromise) return currencyRatesPromise;

  currencyRatesPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from('currency_rates')
        .select('code, symbol, rate_to_bdt, is_active')
        .eq('is_active', true);
      if (error || !data || data.length === 0) return;
      applyRateRows(data);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(
            RATES_CACHE_KEY,
            JSON.stringify({ rows: data, expiresAt: Date.now() + 10 * 60 * 1000 })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch (err) {
      console.warn('loadCurrencyRates failed, using fallback rates', err);
    }
  })();

  return currencyRatesPromise;
}

export const parsePrice = (price: string | number): number => {
  if (typeof price === 'number') return price;
  if (!price) return 0;
  const priceStr = price.toString().replace(/[^\d.]/g, '');
  return parseFloat(priceStr) || 0;
};

export const formatCurrency = (bdtPrice: number | string, currency: CurrencyCode): string => {
  const numPrice = parsePrice(bdtPrice);
  const converted = numPrice * exchangeRates[currency];

  const decimals = currency === 'BDT' ? 0 : 2;
  const formattedNumber = converted.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });

  return `${currencySymbols[currency]} ${formattedNumber}`;
};
