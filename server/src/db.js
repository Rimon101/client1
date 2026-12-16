import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_PRODUCTS,
  DEFAULT_CATEGORIES,
  DEFAULT_BANNERS,
  DEFAULT_COUPONS,
  createDefaultSettings,
  COLOR_IDS,
} from './defaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT, 'server', 'data');

fs.mkdirSync(DATA_DIR, { recursive: true });
export const DB_PATH = path.join(DATA_DIR, 'aponjon.db');

export const db = new DatabaseSync(DB_PATH);
// One embedded connection is intentional. node:sqlite is synchronous and SQLite
// permits one writer; a connection pool would add contention without improving
// throughput. WAL lets readers continue while a short write transaction runs.
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA cache_size = -16000;');
db.exec('PRAGMA temp_store = MEMORY;');

const now = () => new Date().toISOString();

db.exec(`
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  pin_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL DEFAULT 0,
  old_price REAL NOT NULL DEFAULT 0,
  discount_label TEXT NOT NULL DEFAULT '',
  is_flash_badge INTEGER NOT NULL DEFAULT 0,
  free_delivery INTEGER NOT NULL DEFAULT 0,
  image TEXT NOT NULL DEFAULT '',
  gallery_images TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]',
  sold INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  short_desc TEXT NOT NULL DEFAULT '',
  specs TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS banners (
  id TEXT PRIMARY KEY,
  src TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL DEFAULT 'percent',
  value REAL NOT NULL DEFAULT 0,
  min_order REAL NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL DEFAULT '',
  password_hash TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT 'dhaka',
  items TEXT NOT NULL DEFAULT '[]',
  subtotal REAL NOT NULL DEFAULT 0,
  delivery_fee REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  coupon_code TEXT NOT NULL DEFAULT '',
  total REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  status TEXT NOT NULL DEFAULT 'অর্ডার গ্রহণ',
  note TEXT NOT NULL DEFAULT '',
  history TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  date_key TEXT NOT NULL,
  device TEXT NOT NULL DEFAULT 'ডেস্কটপ',
  page TEXT NOT NULL DEFAULT 'হোম স্টোর',
  referrer TEXT NOT NULL DEFAULT 'সরাসরি ভিজিট'
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'order',
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  order_id TEXT NOT NULL DEFAULT '',
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);
CREATE INDEX IF NOT EXISTS idx_visitors_created ON visitors(created_at);
CREATE INDEX IF NOT EXISTS idx_visitors_date_device ON visitors(date_key, device);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_read_created ON notifications(read, created_at);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);
CREATE INDEX IF NOT EXISTS idx_products_category_active ON products(category, active);
CREATE INDEX IF NOT EXISTS idx_categories_sort ON categories(sort);
CREATE INDEX IF NOT EXISTS idx_banners_active_sort ON banners(active, sort);
CREATE INDEX IF NOT EXISTS idx_coupons_active_code ON coupons(active, code);
CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at);
CREATE INDEX IF NOT EXISTS idx_complaints_created ON complaints(created_at);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
`);

export function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(pin), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPin(pin, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(pin), salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(test, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function getMeta(key) {
  return db.prepare('SELECT value FROM meta WHERE key = ?').get(key)?.value ?? null;
}

export function setMeta(key, value) {
  db.prepare(
    'INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function sessionSecret() {
  let secret = getMeta('session_secret');
  if (!secret) {
    secret = crypto.randomBytes(48).toString('hex');
    setMeta('session_secret', secret);
  }
  return secret;
}

export function getSettings() {
  const row = db.prepare('SELECT json FROM settings WHERE id = 1').get();
  if (!row) return createDefaultSettings();
  try {
    return { ...createDefaultSettings(), ...JSON.parse(row.json) };
  } catch {
    return createDefaultSettings();
  }
}

export function saveSettings(settings) {
  const current = getSettings();
  const next = { ...current, ...settings };
  db.prepare(
    `INSERT INTO settings(id, json, updated_at) VALUES(1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`,
  ).run(JSON.stringify(next), now());
  return next;
}

// Historical order snapshots stored full base64 product photos. Response
// mapping already replaces them with media references, but every admin load
// still had to parse ~46 MB of JSON. Shrink those rows once at startup so the
// panel stays light without touching the image source stored on the product.
function migrateLegacyOrderSnapshots() {
  const rows = db
    .prepare("SELECT id, items FROM orders WHERE items LIKE '%data:image/%'")
    .all();
  if (!rows.length) return;

  const update = db.prepare('UPDATE orders SET items = ? WHERE id = ?');
  let changed = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of rows) {
      let items;
      try {
        items = JSON.parse(row.items);
      } catch {
        continue;
      }
      if (!Array.isArray(items)) continue;
      update.run(JSON.stringify(compactOrderItems(items)), row.id);
      changed += 1;
    }
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* already rolled back */
    }
    throw error;
  }
  if (changed) console.log(`Compacted image payloads in ${changed} legacy order(s).`);
}

function seed() {
  const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  const stamp = now();

  if (!db.prepare('SELECT id FROM settings WHERE id = 1').get()) {
    saveSettings(createDefaultSettings());
  }

  if (!db.prepare('SELECT id FROM admin WHERE id = 1').get()) {
    let initialPin = String(process.env.ADMIN_PIN || '').trim();
    if (!initialPin) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('ADMIN_PIN must be set before creating the production admin account.');
      }
      initialPin = '1234';
    }
    db.prepare('INSERT INTO admin(id, pin_hash, updated_at) VALUES(1, ?, ?)').run(
      hashPin(initialPin),
      stamp,
    );
  }

  if (productCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, name, category, price, old_price, discount_label, is_flash_badge,
        free_delivery, image, gallery_images, colors, sold, stock, short_desc,
        specs, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    for (const p of DEFAULT_PRODUCTS) {
      insertProduct.run(
        p.id,
        p.name,
        p.category,
        p.price,
        p.oldPrice,
        p.discountLabel,
        p.isFlashBadge ? 1 : 0,
        p.freeDelivery ? 1 : 0,
        p.image,
        JSON.stringify(p.galleryImages || []),
        JSON.stringify(p.colors?.length ? p.colors : COLOR_IDS),
        p.sold,
        p.left,
        p.shortDesc,
        JSON.stringify(p.specs || []),
        stamp,
        stamp,
      );
    }
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM categories').get().c === 0) {
    const ins = db.prepare('INSERT INTO categories(id, name, sort) VALUES(?, ?, ?)');
    DEFAULT_CATEGORIES.forEach((name, i) => ins.run(`cat-${i + 1}`, name, i + 1));
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM banners').get().c === 0) {
    const ins = db.prepare(
      'INSERT INTO banners(id, src, alt, active, sort) VALUES(?, ?, ?, ?, ?)',
    );
    for (const b of DEFAULT_BANNERS) ins.run(b.id, b.src, b.alt, b.active ? 1 : 0, b.sort);
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM coupons').get().c === 0) {
    const ins = db.prepare(
      'INSERT INTO coupons(id, code, discount_type, value, min_order, active, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
    );
    for (const c of DEFAULT_COUPONS) {
      ins.run(
        c.id,
        c.code,
        c.discountType,
        c.value,
        c.minOrder,
        c.active ? 1 : 0,
        stamp,
      );
    }
  }
}

seed();
migrateLegacyOrderSnapshots();
db.exec('PRAGMA optimize;');

// ---------- Model mappers ----------

export function productFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    oldPrice: row.old_price,
    discountLabel: row.discount_label,
    isFlashBadge: !!row.is_flash_badge,
    freeDelivery: !!row.free_delivery,
    image: row.image,
    galleryImages: safeJson(row.gallery_images, []),
    colors: safeJson(row.colors, COLOR_IDS),
    sold: row.sold,
    left: row.stock,
    shortDesc: row.short_desc,
    specs: safeJson(row.specs, []),
    active: !!row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function bannerFromRow(row) {
  return {
    id: row.id,
    src: row.src,
    alt: row.alt,
    active: !!row.active,
    sort: row.sort,
  };
}

export function categoryFromRow(row) {
  return { id: row.id, name: row.name, sort: row.sort };
}

export function couponFromRow(row) {
  return {
    id: row.id,
    code: row.code,
    discountType: row.discount_type,
    value: row.value,
    minOrder: row.min_order,
    active: !!row.active,
    createdAt: row.created_at,
  };
}

export function userFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    status: row.status,
    hasPassword: !!row.password_hash,
    createdAt: row.created_at,
  };
}

// Order item snapshots must never carry uploaded image data URLs. A single
// historical snapshot can contain megabytes of base64; returning all orders
// then exhausts the 512 MB Machine. Keep a compact media reference instead so
// order screens still have an image URL without shipping the image bytes.
export function compactOrderItem(item) {
  if (!item || typeof item !== 'object') return item;
  const image = typeof item.image === 'string' ? item.image : '';
  if (image && !image.startsWith('data:image/')) {
    return { ...item, image };
  }
  if (item.productId) {
    return {
      ...item,
      image: `/media/products/${encodeURIComponent(String(item.productId))}/main.webp`,
    };
  }
  const { image: _image, ...rest } = item;
  return rest;
}

export function compactOrderItems(items) {
  return Array.isArray(items) ? items.map(compactOrderItem) : [];
}

export function orderFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    area: row.area,
    items: compactOrderItems(safeJson(row.items, [])),
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    discount: row.discount,
    couponCode: row.coupon_code,
    total: row.total,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    status: row.status,
    note: row.note,
    history: safeJson(row.history, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function complaintFromRow(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    phone: row.phone,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function visitorFromRow(row) {
  return {
    id: row.id,
    timestamp: row.created_at,
    dateKey: row.date_key,
    device: row.device,
    page: row.page,
    referrer: row.referrer,
  };
}

export function notificationFromRow(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    orderId: row.order_id,
    read: !!row.read,
    createdAt: row.created_at,
  };
}

export function safeJson(text, fallback) {
  try {
    const value = JSON.parse(text);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export function newOrderId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < 8; i += 1) {
    token += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return `AJ-${token}`;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

export function addNotification({ type, title, message, orderId = '' }) {
  const id = uid('ntf');
  db.prepare(
    'INSERT INTO notifications(id, type, title, message, order_id, read, created_at) VALUES(?, ?, ?, ?, ?, 0, ?)',
  ).run(id, type, title, message, orderId, now());
  return db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
}

export { DATA_DIR, now };
