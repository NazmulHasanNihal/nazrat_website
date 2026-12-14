import { describe, it, expect } from 'vitest';
import {
  normalizeBdPhone,
  isValidBdPhone,
  calculateBdShippingFee,
  bdCheckoutSchema,
} from './bdLocations';

describe('Bangladesh phone normalization & validation', () => {
  it('normalizes +880 and 880 numbers into 01XXXXXXXXX', () => {
    expect(normalizeBdPhone('+880 1711-223344')).toBe('01711223344');
    expect(normalizeBdPhone('8801812345678')).toBe('01812345678');
    expect(normalizeBdPhone('01912-345678')).toBe('01912345678');
  });

  it('validates Bangladesh mobile numbers strictly', () => {
    expect(isValidBdPhone('+8801711223344')).toBe(true);
    expect(isValidBdPhone('01300112233')).toBe(true);
    expect(isValidBdPhone('01200112233')).toBe(false); // 012 is invalid BD prefix
    expect(isValidBdPhone('0171122')).toBe(false);
  });
});

describe('Bangladesh cascading shipping math', () => {
  it('returns ৳80 for Dhaka Metro areas', () => {
    const quote = calculateBdShippingFee({
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Banani',
    });
    expect(quote.fee).toBe(80);
    expect(quote.zone).toBe('dhaka_metro');
  });

  it('returns ৳120 for Dhaka Sub-areas', () => {
    const quote = calculateBdShippingFee({
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Savar (Sub-area)',
    });
    expect(quote.fee).toBe(120);
    expect(quote.zone).toBe('dhaka_sub');
  });

  it('returns ৳150 for Outside Dhaka districts', () => {
    const quote = calculateBdShippingFee({
      division: 'Chattogram',
      district: 'Chattogram',
      area: 'Chattogram City (GEC / Nasirabad / Agrabad)',
    });
    expect(quote.fee).toBe(150);
    expect(quote.zone).toBe('outside_dhaka');
  });

  it('validates and transforms checkout schema cleanly', () => {
    const ok = bdCheckoutSchema.safeParse({
      fullName: 'Tasnia Rahman',
      phone: '+880 1711-223344',
      email: 'tasnia@example.com',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Gulshan 1 & 2',
      address: 'House 12, Road 45, Gulshan 2',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.phone).toBe('01711223344');
    }
  });
});
