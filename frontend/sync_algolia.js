import { createClient } from '@supabase/supabase-js';
import algoliasearch from 'algoliasearch';
import path from 'path';
import { pathToFileURL } from 'url';

export const ALGOLIA_INDEX_NAME = process.env.ALGOLIA_INDEX_NAME || 'nazrat_products';

export const ALGOLIA_INDEX_SETTINGS = {
  searchableAttributes: [
    'unordered(sku), unordered(product_code)',
    'name',
    'category, subcategory',
    'material, color',
    'description',
  ],
  customRanking: [
    'desc(in_stock)',
    'desc(is_featured)',
    'desc(created_at)',
  ],
  typoTolerance: true,
  minWordSizefor1Typo: 3,
  minWordSizefor2Typos: 6,
  attributesForFaceting: [
    'filterOnly(in_stock)',
    'searchable(category)',
    'searchable(material)',
    'searchable(color)',
    'price',
  ],
  attributesToHighlight: [
    'name',
    'sku',
    'product_code',
    'category',
    'material',
  ],
  highlightPreTag: '<mark>',
  highlightPostTag: '</mark>',
  ignorePlurals: ['en'],
  removeStopWords: ['en'],
};

export const ALGOLIA_SYNONYMS = [
  {
    objectID: 'syn-kameez-three-piece',
    type: 'synonym',
    synonyms: ['kameez', 'kamiz', 'salwar kameez', 'three piece', '3pc', '3-piece', 'unstitched'],
  },
  {
    objectID: 'syn-dupatta-orna',
    type: 'synonym',
    synonyms: ['dupatta', 'orna', 'shawl', 'scarf'],
  },
  {
    objectID: 'syn-cotton-lawn',
    type: 'synonym',
    synonyms: ['cotton', 'koton', 'lawn', 'khadi'],
  },
  {
    objectID: 'syn-georgette-chiffon',
    type: 'synonym',
    synonyms: ['georgette', 'jorjet', 'chiffon'],
  },
  {
    objectID: 'syn-eid-festive',
    type: 'synonym',
    synonyms: ['eid', 'festive', 'party', 'wedding', 'formal'],
  },
  {
    objectID: 'oneway-3ps',
    type: 'oneWaySynonym',
    input: '3ps',
    synonyms: ['three piece', '3pc', '3-piece', 'kameez', 'unstitched'],
  },
  {
    objectID: 'oneway-hijab-scarf',
    type: 'oneWaySynonym',
    input: 'hijab',
    synonyms: ['scarf', 'dupatta', 'orna'],
  },
];

export function transformProductToAlgoliaRecord(product) {
  const stockQuantity = Math.max(0, Number(product.stock_quantity ?? product.stock ?? 0) || 0);
  const priceNumber = Number(String(product.price ?? 0).replace(/[^\d.]/g, '')) || 0;
  const createdMs = product.created_at ? new Date(product.created_at).getTime() : Date.now();
  const normalizedColors = Array.isArray(product.colors)
    ? product.colors
        .map((c) => String(c || '').replace(/^bg-/, '').replace(/-\d+$/, '').trim())
        .filter(Boolean)
    : product.color
      ? [String(product.color).trim()]
      : [];

  const title = product.name || product.title || '';
  const sku = product.sku || '';
  const productCode = product.product_code || sku;
  const thumbnail = product.thumbnail_url || product.image_url || '';

  return {
    objectID: product.id,
    name: title,
    title,
    slug: product.slug || product.id,
    sku,
    product_code: productCode,
    category: (product.category || '').toLowerCase(),
    subcategory: product.subcategory || product.sub_category || '',
    material: product.material || '',
    color: Array.from(new Set(normalizedColors)),
    price: priceNumber,
    stock_quantity: stockQuantity,
    in_stock: stockQuantity > 0,
    is_featured: Boolean(product.is_featured ?? product.is_trending ?? product.is_new),
    created_at: Number.isFinite(createdMs) ? createdMs : Date.now(),
    created_at_iso: product.created_at || null,
    thumbnail_url: thumbnail,
    image_url: thumbnail,
    description: product.description || '',
  };
}

export async function syncProductsToAlgolia() {
  try {
    const dotenv = await import('dotenv');
    dotenv.config({ path: path.resolve(process.cwd(), '.env') });
  } catch {
    // Rely on process.env (e.g., node --env-file=.env or CI env) if dotenv is omitted
  }

  const supabaseUrl = process.env.PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.PUBLIC_SUPABASE_ANON_KEY;
  const algoliaAppId = process.env.ALGOLIA_APP_ID;
  const algoliaAdminKey = process.env.ALGOLIA_ADMIN_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing PUBLIC_SUPABASE_URL or Supabase key in .env');
    process.exit(1);
  }
  if (!algoliaAppId || !algoliaAdminKey) {
    console.error('Missing ALGOLIA_APP_ID or ALGOLIA_ADMIN_KEY in .env');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const algoliaClient = algoliasearch(algoliaAppId, algoliaAdminKey);
  const index = algoliaClient.initIndex(ALGOLIA_INDEX_NAME);

  console.log('Fetching products from Supabase...');
  const { data: products, error } = await supabase.from('products').select('*');

  if (error) {
    console.error('Error fetching products:', error);
    process.exit(1);
  }

  console.log(`Found ${products.length} products. Transforming for Algolia index "${ALGOLIA_INDEX_NAME}"...`);
  const algoliaRecords = products.map(transformProductToAlgoliaRecord);

  try {
    console.log('1/3 Configuring index settings (priority, custom ranking, typo tolerance, facets)...');
    await index.setSettings(ALGOLIA_INDEX_SETTINGS);

    console.log('2/3 Batch-saving Bangladesh fashion & Manglish synonyms...');
    await index.saveSynonyms(ALGOLIA_SYNONYMS, { replaceExistingSynonyms: true });

    console.log('3/3 Uploading product objects to Algolia...');
    const { objectIDs } = await index.saveObjects(algoliaRecords);
    console.log(`Successfully indexed ${objectIDs.length} products, settings, and ${ALGOLIA_SYNONYMS.length} synonym sets to "${ALGOLIA_INDEX_NAME}"!`);
  } catch (err) {
    console.error('Error indexing to Algolia:', err);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  syncProductsToAlgolia();
}
