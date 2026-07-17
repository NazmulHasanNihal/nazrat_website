import { atom } from 'nanostores';
import { supabase } from '../lib/supabase';

export type CurrencyCode = 'BDT' | 'USD' | 'GBP' | 'AED';

export const activeCurrency = atom<CurrencyCode>('BDT');

// Fallback exchange rates (Base: BDT) — used until/if the DB rates load.
// The admin manages live rates in the `currency_rates` table (admin/currency).
export const exchangeRates: Record<CurrencyCode, number> = {
  BDT: 1,
  USD: 0.0091, // 1 USD = ~110 BDT
  GBP: 0.0071, // 1 GBP = ~140 BDT
  AED: 0.0333  // 1 AED = ~30 BDT
};

export const currencySymbols: Record<CurrencyCode, string> = {
  BDT: '৳',
  USD: '$',
  GBP: '£',
  AED: 'د.إ'
};

export const currencyCodes = Object.keys(exchangeRates) as CurrencyCode[];

// Admin-controlled rates loaded from the `currency_rates` table (public read).
// Call once on app init; falls back to the hardcoded values above on error.
export async function loadCurrencyRates(): Promise<void> {
  try {
    const { data, error } = await supabase
      .from('currency_rates')
      .select('code, symbol, rate_to_bdt, is_active')
      .eq('is_active', true);
    if (error || !data || data.length === 0) return;
    for (const row of data) {
      const code = (row.code || '').toUpperCase() as CurrencyCode;
      if (!(code in exchangeRates)) continue;
      const rate = Number(row.rate_to_bdt);
      if (!isNaN(rate) && rate > 0) exchangeRates[code] = 1 / rate; // rate_to_bdt: 1 unit -> BDT, store BDT -> 1 unit
      if (row.symbol) currencySymbols[code] = row.symbol;
    }
  } catch (err) {
    console.warn('loadCurrencyRates failed, using fallback rates', err);
  }
}

// Helper to extract numeric price from strings like "৳ 4,500"
export const parsePrice = (price: string | number): number => {
  if (typeof price === 'number') return price;
  if (!price) return 0;
  const priceStr = price.toString().replace(/[^\d.]/g, '');
  return parseFloat(priceStr) || 0;
};

// Format a BDT base price into the selected currency
export const formatCurrency = (bdtPrice: number | string, currency: CurrencyCode): string => {
  const numPrice = parsePrice(bdtPrice);
  const converted = numPrice * exchangeRates[currency];
  
  // Format with commas and 0 or 2 decimal places depending on currency
  const decimals = currency === 'BDT' ? 0 : 2;
  const formattedNumber = converted.toLocaleString(undefined, { 
    minimumFractionDigits: decimals, 
    maximumFractionDigits: decimals 
  });
  
  return `${currencySymbols[currency]} ${formattedNumber}`;
};
