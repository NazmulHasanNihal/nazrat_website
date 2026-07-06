import { atom } from 'nanostores';

export type CurrencyCode = 'BDT' | 'USD' | 'GBP' | 'AED';

export const activeCurrency = atom<CurrencyCode>('BDT');

// Hardcoded exchange rates (Base: BDT)
// In a real ERP system, these would be fetched periodically from an API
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
