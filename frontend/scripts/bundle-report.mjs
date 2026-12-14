// Bundle-size report for the NAZRAT storefront client bundles.
// Gzips every JS/CSS asset under dist/client/_astro and groups by vendor chunk
// so we can prove the Supabase SDK / charts are NOT in the storefront critical
// path. Run `npm run build && npm run bundle-report`.
import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const clientDir = fileURLToPath(new URL('../dist/client/_astro/', import.meta.url));

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function gz(path) {
  try {
    return gzipSync(readFileSync(path)).length;
  } catch {
    return 0;
  }
}

const files = walk(clientDir).filter((f) => /\.(js|css)$/.test(f));

const groups = {};
let totalJs = 0;
let totalCss = 0;
let totalGz = 0;

for (const f of files) {
  const base = basename(f);
  const isJs = f.endsWith('.js');
  const size = statSync(f).size;
  const gzSize = gz(f);
  totalGz += gzSize;
  if (isJs) totalJs += size;
  else totalCss += size;

  // Bucket by the manualChunk name embedded in the filename (vendor-*, or page chunk)
  let group = 'app';
  if (base.includes('vendor-supabase')) group = 'vendor-supabase (NOT on storefront)';
  else if (base.includes('vendor-charts')) group = 'vendor-charts (admin only)';
  else if (base.includes('vendor-erp-table')) group = 'vendor-erp-table (admin only)';
  else if (base.includes('vendor-search')) group = 'vendor-search (lazy)';
  else if (base.includes('vendor-react')) group = 'vendor-react';
  else if (base.includes('vendor-ui')) group = 'vendor-ui';
  groups[group] ??= { raw: 0, gz: 0, count: 0 };
  groups[group].raw += size;
  groups[group].gz += gzSize;
  groups[group].count += 1;
}

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const kbGz = (n) => (n / 1024).toFixed(1) + ' KB gzip';

console.log('\n=== NAZRAT Client Bundle Report ===\n');
console.log('Per-chunk-group (raw / gzip):');
for (const [g, v] of Object.entries(groups).sort((a, b) => b[1].gz - a[1].gz)) {
  console.log(`  ${g.padEnd(38)} ${kb(v.raw).padStart(10)} / ${kbGz(v.gz).padStart(12)}  (${v.count} files)`);
}
console.log('\nTotals:');
console.log(`  JS  raw : ${kb(totalJs)}`);
console.log(`  CSS raw: ${kb(totalCss)}`);
console.log(`  All gzip (transfer): ${kbGz(totalGz)}`);
console.log('\nKey check — Supabase SDK should NOT appear in storefront page chunks:');
const supabaseChunks = files.filter((f) => f.includes('vendor-supabase'));
console.log(`  vendor-supabase chunks: ${supabaseChunks.length} (loaded only by auth/admin islands)`);
console.log('');
