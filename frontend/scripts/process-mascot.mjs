/**
 * Process an isolated Crowned Emerald Jewel Dragonfly image into a clean,
 * alpha-transparent WebP asset at frontend/public/logo/mascot/dragonfly.webp (< 25 KB).
 *
 * Usage:
 *   node scripts/process-mascot.mjs <input-image-path> [--crop-watermark]
 */
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const inputPath = process.argv[2];
const cropWatermark = process.argv.includes('--crop-watermark');

if (!inputPath) {
  console.error('Usage: node scripts/process-mascot.mjs <input-image-path> [--crop-watermark]');
  process.exit(1);
}

const outPath = resolve(__dirname, '../public/logo/mascot/dragonfly.webp');
mkdirSync(dirname(outPath), { recursive: true });

// 1. Load source image and optionally crop bottom-right watermark band
let pipeline = sharp(inputPath).rotate();
const meta = await pipeline.metadata();

if (cropWatermark && meta.width && meta.height) {
  // Trim bottom 8% if watermark resides in bottom-right corner
  pipeline = pipeline.extract({
    left: 0,
    top: 0,
    width: meta.width,
    height: Math.floor(meta.height * 0.92),
  });
}

const { data, info } = await pipeline
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const { width, height, channels } = info;
const visited = new Uint8Array(width * height);
const queue = new Int32Array(width * height);
let head = 0;
let tail = 0;

function isNearWhite(idx) {
  const o = idx * channels;
  const r = data[o];
  const g = data[o + 1];
  const b = data[o + 2];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // Bright neutral / off-white / cream background
  return min >= 225 && (max - min) <= 28;
}

function enqueueIfBg(x, y) {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const idx = y * width + x;
  if (visited[idx]) return;
  if (isNearWhite(idx)) {
    visited[idx] = 1;
    queue[tail++] = idx;
  }
}

// Seed BFS flood-fill from all 4 outer edges so interior jewel highlights are preserved
for (let x = 0; x < width; x++) {
  enqueueIfBg(x, 0);
  enqueueIfBg(x, height - 1);
}
for (let y = 0; y < height; y++) {
  enqueueIfBg(0, y);
  enqueueIfBg(width - 1, y);
}

while (head < tail) {
  const idx = queue[head++];
  const x = idx % width;
  const y = (idx - x) / width;

  // Clear background pixel alpha
  data[idx * channels + 3] = 0;

  enqueueIfBg(x + 1, y);
  enqueueIfBg(x - 1, y);
  enqueueIfBg(x, y + 1);
  enqueueIfBg(x, y - 1);
}

// Soft feather 1px boundary next to cleared background to remove white fringe
for (let y = 1; y < height - 1; y++) {
  for (let x = 1; x < width - 1; x++) {
    const idx = y * width + x;
    if (visited[idx]) continue;
    const hasBgNeighbor =
      visited[idx - 1] || visited[idx + 1] || visited[idx - width] || visited[idx + width];
    if (hasBgNeighbor) {
      const o = idx * channels;
      const lum = (data[o] + data[o + 1] + data[o + 2]) / 3;
      if (lum > 215) {
        data[o + 3] = Math.min(data[o + 3], 120);
      }
    }
  }
}

// 2. Trim transparent margins & resize to max 384px width (Retina sharp, < 25 KB)
const trimmedBuffer = await sharp(data, { raw: { width, height, channels } })
  .trim({ threshold: 10 })
  .resize({ width: 384, withoutEnlargement: true })
  .png()
  .toBuffer();

// 3. Export WebP under 25 KB
let quality = 82;
while (quality >= 35) {
  await sharp(trimmedBuffer)
    .webp({ quality, alphaQuality: 85, effort: 6 })
    .toFile(outPath);

  const bytes = statSync(outPath).size;
  if (bytes <= 25 * 1024 || quality <= 35) {
    const finalMeta = await sharp(outPath).metadata();
    console.log(
      `Exported ${outPath} (${finalMeta.width}x${finalMeta.height}, ${(bytes / 1024).toFixed(2)} KB, q=${quality})`
    );
    break;
  }
  quality -= 8;
}
