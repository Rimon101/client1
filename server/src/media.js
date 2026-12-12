import crypto from 'node:crypto';
import sharp from 'sharp';
import { db } from './db.js';

// Uploaded images live in SQLite as data URLs so the volume stays the single
// source of truth. The storefront references them through this endpoint
// instead, which keeps /api/store small and lets browsers/CDNs cache each image
// independently.
const MEDIA_TYPES = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const mediaCache = new Map();
const MEDIA_CACHE_LIMIT = 64;
const DATA_URL = /^data:([^;,]+)(;base64)?,([\s\S]*)$/;
const MAX_MEDIA_WIDTH = 1600;
const WEBP_QUALITY = 80;
// Bumping this changes both the ETag and the public media URL so browsers do
// not keep an old, full-size PNG cached as immutable.
export const MEDIA_TRANSFORM = 'webp-1600-q80-v1';

const getProduct = db.prepare(
  'SELECT id, image, gallery_images, updated_at FROM products WHERE id = ?',
);
const getBanner = db.prepare('SELECT id, src FROM banners WHERE id = ?');

function parseGallery(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function decodeDataUrl(value) {
  if (typeof value !== 'string') return null;
  const match = DATA_URL.exec(value);
  if (!match || !match[2]) return null;
  const mime = String(match[1] || '').toLowerCase();
  if (!MEDIA_TYPES.has(mime)) return null;
  const buffer = Buffer.from(match[3], 'base64');
  if (!buffer.length || buffer.length > 6 * 1024 * 1024) return null;
  return { mime, buffer };
}

async function toWebp(decoded) {
  if (decoded.mime === 'image/webp' && decoded.buffer.length <= 400 * 1024) {
    return decoded;
  }
  try {
    const buffer = await sharp(decoded.buffer, { animated: decoded.mime === 'image/gif' })
      .rotate()
      .resize({
        width: MAX_MEDIA_WIDTH,
        withoutEnlargement: true,
        fit: 'inside',
      })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer();
    return { mime: 'image/webp', buffer };
  } catch (error) {
    console.error(`media transform failed: ${error.message}`);
    return decoded;
  }
}

function sendMedia(res, cached, immutable) {
  res.setHeader('Content-Type', cached.mime);
  res.setHeader('Content-Length', String(cached.buffer.length));
  res.setHeader('ETag', cached.etag);
  res.setHeader(
    'Cache-Control',
    immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=604800',
  );
  res.end(cached.buffer);
}

async function serveMedia(req, res, { key, src, version }) {
  const cacheKey = `${key}:${version}`;
  const cached = mediaCache.get(cacheKey);
  if (cached) {
    if (req.headers['if-none-match'] === cached.etag) return res.status(304).end();
    return sendMedia(res, cached, Boolean(req.query.v));
  }

  const decoded = decodeDataUrl(src);
  if (!decoded) return res.status(404).end();

  const transformed = await toWebp(decoded);
  const item = {
    ...transformed,
    etag: `"${crypto
      .createHash('sha1')
      .update(MEDIA_TRANSFORM)
      .update(transformed.mime)
      .update(transformed.buffer)
      .update(String(version))
      .digest('base64url')}"`,
  };

  if (mediaCache.size >= MEDIA_CACHE_LIMIT) {
    mediaCache.delete(mediaCache.keys().next().value);
  }
  mediaCache.set(cacheKey, item);

  if (req.headers['if-none-match'] === item.etag) return res.status(304).end();
  sendMedia(res, item, Boolean(req.query.v));
}

export function productMediaHandler(req, res) {
  const row = getProduct.get(req.params.id);
  if (!row) return res.status(404).end();

  const isGallery = req.params.index !== undefined;
  let src = row.image;
  let slot = 'main';

  if (isGallery) {
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0 || index > 20) {
      return res.status(404).end();
    }
    src = parseGallery(row.gallery_images)[index];
    slot = `gallery-${index}`;
  }

  return serveMedia(req, res, {
    key: `product-${row.id}-${slot}`,
    src,
    version: String(row.updated_at || '1'),
  });
}

export function bannerMediaHandler(req, res) {
  const row = getBanner.get(req.params.id);
  if (!row) return res.status(404).end();

  const src = row.src;
  const version =
    String(req.query.v || '') ||
    crypto.createHash('sha1').update(String(src)).digest('base64url').slice(0, 16);

  return serveMedia(req, res, {
    key: `banner-${row.id}`,
    src,
    version,
  });
}

// Admin edits can replace an image without changing every cached URL in the
// same tick. Clearing this bounded cache on store invalidation keeps the media
// endpoint in step with the storefront.
export function clearMediaCache() {
  mediaCache.clear();
}
