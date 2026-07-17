// Local verification + optional seed for the Phase D admin-feature tables.
// Run from repo root:  node database/verify-and-seed.js [--seed]
//
// It checks that schema_v26 (RLS) and schema_v27 (feature tables) are applied,
// and (with --seed) inserts sample rows so the storefront renders real content
// instead of falling back to hardcoded demo data.
//
// Uses the anon key (public read) to verify, and performs inserts with the
// service role if SUPABASE_SERVICE_ROLE_KEY is provided (RLS requires admin).
import { createRequire } from 'node:module';
import fs from 'fs';
import path from 'path';

// @supabase/supabase-js lives in frontend/node_modules; resolve it from there
// so this script runs from the repo root without symlinks.
const require = createRequire(path.resolve('./frontend/package.json'));
const { createClient } = require('@supabase/supabase-js');

const envPath = path.resolve('./frontend/.env');
if (!fs.existsSync(envPath)) {
  console.error('Missing frontend/.env — cannot connect to Supabase.');
  process.exit(1);
}
const env = fs.readFileSync(envPath, 'utf8');
const get = (k) => (env.match(new RegExp(`${k}=(.*)`))?.[1] || '').trim().replace(/^"|"$/g, '');

const url = get('PUBLIC_SUPABASE_URL');
const anon = get('PUBLIC_SUPABASE_ANON_KEY');
const service = get('SUPABASE_SERVICE_ROLE_KEY');

if (!url || !anon) {
  console.error('Missing PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY in frontend/.env');
  process.exit(1);
}

const doSeed = process.argv.includes('--seed');
// For seeding we need the service role to bypass RLS admin-write (or an admin JWT).
const client = createClient(url, doSeed && service ? service : anon);

const TABLES = [
  'loyalty_tiers',
  'collections',
  'currency_rates',
  'shoppable_feed',
  'styled_by_you',
  'size_calculator_config',
  'wishlists',
];

async function verify() {
  console.log('\n=== Verifying Phase D tables (public read) ===\n');
  let ok = 0;
  for (const t of TABLES) {
    const { error } = await client.from(t).select('*').limit(1);
    if (error) {
      // code 42P01 = relation does not exist
      console.log(`  ✗ ${t.padEnd(24)} ${error.code === '42P01' ? 'TABLE MISSING (apply schema_v27)' : error.message}`);
    } else {
      console.log(`  ✓ ${t.padEnd(24)} exists`);
      ok++;
    }
  }
  console.log(`\n${ok}/${TABLES.length} tables present.`);
  return ok === TABLES.length;
}

async function seed() {
  if (!service) {
    console.error('\n--seed requires SUPABASE_SERVICE_ROLE_KEY in frontend/.env to write (RLS blocks anon writes).');
    process.exit(1);
  }
  console.log('\n=== Seeding sample data ===\n');

  const seeders = {
    loyalty_tiers: [
      { name: 'Member', min_points: 0, perks: ['1x Points Earning'], badge_color: '#2A5C38', order_index: 1 },
      { name: 'Silver', min_points: 501, perks: ['1.2x Points Earning'], badge_color: '#9CA3AF', order_index: 2 },
      { name: 'Gold', min_points: 1001, perks: ['1.5x Points Earning', 'Early Access'], badge_color: '#D4AF37', order_index: 3 },
      { name: 'Platinum', min_points: 2001, perks: ['2x Points Earning', 'Early Access'], badge_color: '#334155', order_index: 4 },
      { name: 'Diamond', min_points: 4001, perks: ['3x Points Earning', 'Early Access', 'Dedicated VIP Support'], badge_color: '#0F172A', order_index: 5 },
    ],
    currency_rates: [
      { code: 'BDT', symbol: '৳', rate_to_bdt: 1, is_active: true },
      { code: 'USD', symbol: '$', rate_to_bdt: 110, is_active: true },
      { code: 'GBP', symbol: '£', rate_to_bdt: 140, is_active: true },
      { code: 'AED', symbol: 'د.إ', rate_to_bdt: 30, is_active: true },
    ],
    size_calculator_config: [
      {
        category: 'default',
        measurements: [{ label: 'Height (cm)', key: 'height' }, { label: 'Weight (kg)', key: 'weight' }],
        size_chart: [
          { minHeight: 0, maxHeight: 154, minWeight: 0, maxWeight: 49, size: 'S' },
          { minHeight: 155, maxHeight: 169, minWeight: 50, maxWeight: 64, size: 'M' },
          { minHeight: 165, maxHeight: 169, minWeight: 65, maxWeight: 200, size: 'L' },
          { minHeight: 170, maxHeight: 999, minWeight: 70, maxWeight: 200, size: 'XL' },
        ],
        active: true,
      },
    ],
  };

  for (const [table, rows] of Object.entries(seeders)) {
    const { error } = await client.from(table).upsert(rows, { onConflict: table === 'currency_rates' ? 'code' : 'id' });
    console.log(`  ${error ? '✗' : '✓'} ${table}: ${rows.length} rows ${error ? error.message : 'upserted'}`);
  }
  console.log('\n(shoppable_feed / styled_by_you / collections are best edited from the admin UI with real product IDs.)');
}

(async () => {
  const allPresent = await verify();
  if (doSeed) {
    if (!allPresent) {
      console.error('\nAborting seed — some tables are missing. Apply schema_v26 + schema_v27 first.');
      process.exit(1);
    }
    await seed();
  } else {
    console.log('\nTip: run with --seed to insert sample loyalty tiers, currency rates, and a size chart.');
  }
})();
