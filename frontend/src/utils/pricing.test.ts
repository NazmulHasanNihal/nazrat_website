import { describe, it, expect } from 'vitest';
import { parsePrice } from './pricing';

describe('parsePrice', () => {
  it('handles standard numeric prices', () => {
    expect(parsePrice(4500)).toBe(4500);
    expect(parsePrice(0)).toBe(0);
    expect(parsePrice(4500.99)).toBe(4500); // floors the value
  });

  it('handles string prices with currency symbols', () => {
    expect(parsePrice('৳ 4,500')).toBe(4500);
    expect(parsePrice('৳4500')).toBe(4500);
    expect(parsePrice('BDT 5,000')).toBe(5000);
  });

  it('handles string prices with decimals', () => {
    expect(parsePrice('4,500.50')).toBe(4500);
    expect(parsePrice('৳ 99.99')).toBe(99);
  });

  it('handles edge cases and invalid inputs gracefully', () => {
    expect(parsePrice(null)).toBe(0);
    expect(parsePrice(undefined)).toBe(0);
    expect(parsePrice('')).toBe(0);
    expect(parsePrice('abc')).toBe(0);
    expect(parsePrice(NaN)).toBe(0);
  });
});
