import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { publicRouter } from './api/public.js';
import { authRouter } from './api/auth.js';
import { adminRouter } from './api/admin.js';
import { addSseClient, sseCount } from './sse.js';
import { getAdminSession } from './auth.js';
import { getStore } from './api/helpers.js';
import { productMediaHandler, bannerMediaHandler } from './media.js';
import { DB_PATH } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const DIST = path.join(ROOT, 'client', 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const escapeAttr = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const inlineJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Compress JSON and text responses, but never buffer the live SSE stream.
const shouldCompress = compression.filter;
app.use(
  compression({
    threshold: 1024,
    filter(req, res) {
      const contentType = String(res.getHeader('Content-Type') || '');
      if (contentType.includes('text/event-stream')) return false;
      return shouldCompress(req, res);
    },
  }),
);

// API responses carry customer/admin-specific data and live status; never let a
// browser or intermediary reuse a stale response after an order or edit.
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.json({ limit: '32mb' }));
app.use(cookieParser());

// Give the SPA a first-paint hint about the hero layout so its loading skeleton
// matches the real storefront (with banner, text-only, or no hero).
app.use((req, res, next) => {
  if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
    try {
      const store = getStore();
      const hero = store.banners.length ? 'banner' : store.settings.flashSaleEnabled ? 'text' : 'none';
      res.cookie('aponjon_hero', hero, { maxAge: 300000, sameSite: 'lax', path: '/' });
    } catch {
      // The storefront still loads its data from /api/store.
    }
  }
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'aponjon-eshop',
    time: new Date().toISOString(),
    liveClients: sseCount(),
  });
});

app.get('/api/events', (req, res) => {
  addSseClient(req, res);
});

// Admin SSE feed is deliberately not exposed; the public stream only carries
// change signals (never customer data), which keeps it safe for storefronts.
app.use('/api', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/account', authRouter);
app.use('/api/admin', adminRouter);

app.get('/api/admin/session-check', (req, res) => {
  res.json({ authenticated: !!getAdminSession(req) });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route পাওয়া যায়নি।' });
});

// Product images uploaded through the admin panel are stored as data URLs in
// SQLite. Serving them from their own immutable URLs keeps the store payload
// tiny and lets the browser fetch/preload the first product image immediately.
app.get('/media/products/:id/main.webp', productMediaHandler);
app.get('/media/products/:id/gallery/:index.webp', productMediaHandler);
app.get('/media/banners/:id/main.webp', bannerMediaHandler);

if (fs.existsSync(DIST)) {
  const hashedAsset = /-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2?)$/;
  const imageAsset = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;
  const indexPath = path.join(DIST, 'index.html');
  const indexTemplate = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';

  app.get(['/', '/index.html'], (req, res, next) => {
    if (!indexTemplate) return next();
    let html = indexTemplate;
    let store = null;
    try {
      store = getStore();
      // Preload whichever hero image is above the fold: a media-served banner
      // when one is active, otherwise the first product. Static banner JPGs are
      // left to the responsive <picture> source so we don't preload the wrong
      // format.
      const bannerImage = store.banners[0]?.src || '';
      const firstImage = store.banners.length
        ? bannerImage.startsWith('/media/')
          ? bannerImage
          : ''
        : store.products[0]?.image;
      if (firstImage && !firstImage.startsWith('data:')) {
        html = html.replace(
          '</head>',
          `<link rel="preload" as="image" href="${escapeAttr(firstImage)}" fetchpriority="high" /></head>`,
        );
      }
    } catch {
      // Serve the regular shell if the store cache is temporarily unavailable.
    }
    if (store) {
      // Let the first React render show real products immediately instead of
      // waiting for the /api/store round trip. The client still refreshes and
      // listens to SSE, so this remains only a first-paint hint.
      html = html.replace(
        '</body>',
        `<script>window.__APONJON_STORE__=${inlineJson(store)};</script></body>`,
      );
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(html);
  });

  app.use(
    express.static(DIST, {
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (hashedAsset.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (imageAsset.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.sendFile(path.join(DIST, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res
      .status(200)
      .type('html')
      .send(
        `<body style="font-family:system-ui;background:#f6f5f1;padding:40px">
          <h1>আপনজন ই-শপ API চলছে</h1>
          <p>প্রোডাকশন বিল্ড তৈরি করতে <code>npm run build</code> চালান। ডেভেলপমেন্টে <code>npm run dev</code> ব্যবহার করুন।</p>
        </body>`,
      );
  });
}

app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'ফাইলটি অনেক বড়। ছোট ছবি ব্যবহার করুন।' });
  }
  if (err?.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message || 'অনুরোধটি সঠিক নয়।' });
  }
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'সার্ভারে সমস্যা হয়েছে। আবার চেষ্টা করুন।' });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`\n  আপনজন ই-শপ server listening on http://localhost:${PORT}`);
  console.log(`  Database: ${DB_PATH}`);
  console.log(`  Static build: ${fs.existsSync(DIST) ? DIST : 'not built (use npm run build)'}\n`);
});

function shutdown(signal) {
  console.log(`\n${signal} received, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
