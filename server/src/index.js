import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { publicRouter } from './api/public.js';
import { authRouter } from './api/auth.js';
import { adminRouter } from './api/admin.js';
import { addSseClient, sseCount } from './sse.js';
import { getAdminSession } from './auth.js';
import { DB_PATH } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const DIST = path.join(ROOT, 'client', 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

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

// API responses carry customer/admin-specific data and live status; never let a
// browser or intermediary reuse a stale response after an order or edit.
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.json({ limit: '32mb' }));
app.use(cookieParser());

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

if (fs.existsSync(DIST)) {
  app.use(
    express.static(DIST, {
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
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
