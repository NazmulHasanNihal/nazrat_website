import { createClient } from '@supabase/supabase-js';
import algoliasearch from 'algoliasearch';
import * as dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Setup Algolia client
const algoliaClient = algoliasearch('ICAEE9K8FA', '5276c33aa912b216fdc4ac59002a7346');
const index = algoliaClient.initIndex('nazrat_products');

async function syncProductsToAlgolia() {
  console.log('Fetching products from Supabase...');
  const { data: products, error } = await supabase.from('products').select('*');

  if (error) {
    console.error('Error fetching products:', error);
    return;
  }

  console.log(`Found ${products.length} products. Transforming for Algolia...`);
  
  const algoliaRecords = products.map((product) => ({
    objectID: product.id,
    title: product.title,
    price: product.price,
    description: product.description,
    category: product.category,
    image_url: product.image_url,
    sku: product.sku,
    colors: product.colors || [],
    created_at: product.created_at,
  }));

  console.log('Uploading to Algolia...');
  try {
    const { objectIDs } = await index.saveObjects(algoliaRecords);
    console.log(`Successfully indexed ${objectIDs.length} products to Algolia!`);

    console.log('Configuring searchable attributes...');
    await index.setSettings({
      searchableAttributes: [
        'title',
        'category',
        'description',
        'sku'
      ],
      customRanking: [
        'desc(created_at)'
      ],
      attributesForFaceting: [
        'category',
        'colors'
      ]
    });
    console.log('Algolia settings configured successfully.');
  } catch (err) {
    console.error('Error indexing to Algolia:', err);
  }
}

syncProductsToAlgolia();
