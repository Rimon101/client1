import { invalidateCaches } from './api/helpers.js';
import { clearMediaCache } from './media.js';

const clients = new Set();
const CACHE_INVALIDATING_TYPES = new Set([
  'products',
  'settings',
  'coupons',
  'categories',
  'banners',
  'orders',
  'restore',
]);

// Only product and banner edits change the bytes behind /media URLs. Clearing
// the transformed-image cache for every new order would force expensive WebP
// work on the next storefront/admin visit for no benefit.
const MEDIA_INVALIDATING_TYPES = new Set(['products', 'banners', 'restore']);

export function addSseClient(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const client = { res };
  clients.add(client);
  res.write(`retry: 3000\n\n`);
  res.write(`event: hello\ndata: {"ok":true}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      /* closed */
    }
  }, 25000);
  heartbeat.unref?.();

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

export function broadcast(type = 'change', payload = {}) {
  if (CACHE_INVALIDATING_TYPES.has(type)) {
    invalidateCaches();
    if (MEDIA_INVALIDATING_TYPES.has(type)) clearMediaCache();
  }
  const data = JSON.stringify({ type, ...payload, at: Date.now() });
  for (const client of clients) {
    try {
      client.res.write(`event: message\ndata: ${data}\n\n`);
    } catch {
      clients.delete(client);
    }
  }
}

export function sseCount() {
  return clients.size;
}
