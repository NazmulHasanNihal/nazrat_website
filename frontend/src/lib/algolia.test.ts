import { describe, it, expect } from 'vitest';
import {
  ALGOLIA_INDEX_NAME,
  ALGOLIA_INDEX_SETTINGS,
  ALGOLIA_SYNONYMS,
  transformProductToAlgoliaRecord,
} from '../../sync_algolia.js';

describe('Algolia search index configuration & transform', () => {
  it('uses nazrat_products index with exact attribute priority and custom ranking', () => {
    expect(ALGOLIA_INDEX_NAME).toBe('nazrat_products');
    expect(ALGOLIA_INDEX_SETTINGS.searchableAttributes[0]).toContain('unordered(sku)');
    expect(ALGOLIA_INDEX_SETTINGS.searchableAttributes[0]).toContain('unordered(product_code)');
    expect(ALGOLIA_INDEX_SETTINGS.searchableAttributes[1]).toBe('name');
    expect(ALGOLIA_INDEX_SETTINGS.customRanking).toEqual([
      'desc(in_stock)',
      'desc(is_featured)',
      'desc(created_at)',
    ]);
    expect(ALGOLIA_INDEX_SETTINGS.typoTolerance).toBe(true);
    expect(ALGOLIA_INDEX_SETTINGS.minWordSizefor1Typo).toBe(3);
    expect(ALGOLIA_INDEX_SETTINGS.minWordSizefor2Typos).toBe(6);
    expect(ALGOLIA_INDEX_SETTINGS.attributesForFaceting).toEqual([
      'filterOnly(in_stock)',
      'searchable(category)',
      'searchable(material)',
      'searchable(color)',
      'price',
    ]);
  });

  it('includes Bangladesh Manglish & fashion synonyms', () => {
    const flattened = ALGOLIA_SYNONYMS.flatMap((s) => s.synonyms);
    expect(flattened).toContain('kamiz');
    expect(flattened).toContain('orna');
    expect(flattened).toContain('koton');
    expect(flattened).toContain('jorjet');
    expect(flattened).toContain('festive');
  });

  it('maps Supabase product fields cleanly to Algolia record schema', () => {
    const rec = transformProductToAlgoliaRecord({
      id: 'prod-1',
      title: 'Emerald Lawn 3pc',
      sku: 'NZ-LW-001',
      category: 'Clothing',
      sub_category: 'Three Piece',
      material: 'Cotton',
      colors: ['bg-emerald-900', 'bg-gold-500'],
      price: '৳ 3,450',
      stock: 4,
      is_new: true,
      created_at: '2026-12-01T10:00:00.000Z',
      image_url: 'https://example.com/img.jpg',
      description: 'Breathable summer cotton.',
    });

    expect(rec.objectID).toBe('prod-1');
    expect(rec.name).toBe('Emerald Lawn 3pc');
    expect(rec.slug).toBe('prod-1');
    expect(rec.sku).toBe('NZ-LW-001');
    expect(rec.product_code).toBe('NZ-LW-001');
    expect(rec.category).toBe('clothing');
    expect(rec.subcategory).toBe('Three Piece');
    expect(rec.color).toEqual(['emerald', 'gold']);
    expect(rec.price).toBe(3450);
    expect(rec.stock_quantity).toBe(4);
    expect(rec.in_stock).toBe(true);
    expect(rec.is_featured).toBe(true);
    expect(rec.thumbnail_url).toBe('https://example.com/img.jpg');
  });
});
