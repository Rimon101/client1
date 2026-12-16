import crypto from 'node:crypto';
import {
  db,
  getSettings,
  productFromRow,
  categoryFromRow,
  bannerFromRow,
  couponFromRow,
  userFromRow,
  orderFromRow,
  complaintFromRow,
  visitorFromRow,
  notificationFromRow,
  now,
  safeJson,
} from '../db.js';
import { ORDER_STATUSES } from '../defaults.js';
import { MEDIA_TRANSFORM } from '../media.js';

const DASHBOARD_CACHE_MS = 5000;
let storeCache = null;
const dashboardCache = new Map();

export function invalidateCaches() {
  storeCache = null;
  dashboardCache.clear();
}

export const TIMEZONE = process.env.SHOP_TIMEZONE || 'Asia/Dhaka';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function localDateKey(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  return dateFormatter.format(d);
}

export function localHour(value) {
  const d = value instanceof Date ? value : new Date(value);
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    hour12: false,
  }).format(d);
  return Number(hour);
}

export function getPublicSettings() {
  const s = getSettings();
  return {
    brandPrimary: s.brandPrimary,
    brandSecondary: s.brandSecondary,
    tagline: s.tagline,
    logoUrl: s.logoUrl,
    noticeText: s.noticeText,
    noticeEnabled: s.noticeEnabled,
    whatsappNumber: s.whatsappNumber,
    whatsappMessage: s.whatsappMessage,
    facebookUrl: s.facebookUrl,
    dhakaDeliveryFee: s.dhakaDeliveryFee,
    outsideDeliveryFee: s.outsideDeliveryFee,
    flashSaleEnabled: s.flashSaleEnabled,
    flashSaleTimerEnabled: s.flashSaleTimerEnabled,
    flashSaleEndAt: s.flashSaleEndAt,
    flashSaleTitle: s.flashSaleTitle,
    flashSaleSubtitle: s.flashSaleSubtitle,
    liveToastEnabled: s.liveToastEnabled,
    liveToastIntervalSec: s.liveToastIntervalSec,
    enabledPayments: s.enabledPayments,
    merchantWallets: s.merchantWallets,
    aboutSubTagline: s.aboutSubTagline,
    aboutBodyOne: s.aboutBodyOne,
    aboutBodyTwo: s.aboutBodyTwo,
    aboutHelpline: s.aboutHelpline,
    metaPixelId: s.metaPixelId,
  };
}

function publicImageUrl(product, slot, index, src) {
  if (typeof src !== 'string' || !src.startsWith('data:image/')) return src;
  const version = encodeURIComponent(product.updatedAt || product.createdAt || '1');
  const id = encodeURIComponent(product.id);
  const suffix = index === undefined ? '' : `/${index}`;
  return `/media/products/${id}/${slot}${suffix}.webp?v=${version}&t=${MEDIA_TRANSFORM}`;
}

function publicProduct(product) {
  return {
    ...product,
    image: publicImageUrl(product, 'main', undefined, product.image),
    galleryImages: (product.galleryImages || []).map((src, index) =>
      publicImageUrl(product, 'gallery', index, src),
    ),
  };
}

// Admin screens need the same lightweight image references as the storefront.
// Returning raw base64 here made /api/admin/data tens of megabytes and was the
// main reason the panel felt slow. The original data URL stays in SQLite; the
// product save handler resolves these references back before writing.
export function adminProduct(product) {
  return publicProduct(product);
}

function publicBanner(banner) {
  if (typeof banner.src !== 'string' || !banner.src.startsWith('data:image/')) return banner;
  // Banners have no updated_at column, so the content hash doubles as the
  // immutable cache key. A changed image produces a new URL automatically.
  const version = crypto.createHash('sha1').update(banner.src).digest('base64url').slice(0, 16);
  return {
    ...banner,
    src: `/media/banners/${encodeURIComponent(banner.id)}/main.webp?v=${version}&t=${MEDIA_TRANSFORM}`,
  };
}

export function adminBanner(banner) {
  return publicBanner(banner);
}

export function getStore() {
  if (storeCache) return storeCache.data;

  const products = db
    .prepare('SELECT * FROM products WHERE active = 1 ORDER BY rowid ASC')
    .all()
    .map(productFromRow)
    .map(publicProduct);
  const categories = db
    .prepare('SELECT * FROM categories ORDER BY sort ASC, rowid ASC')
    .all()
    .map(categoryFromRow);
  const banners = db
    .prepare('SELECT * FROM banners WHERE active = 1 ORDER BY sort ASC, rowid ASC')
    .all()
    .map(bannerFromRow)
    .map(publicBanner);
  const coupons = db
    .prepare('SELECT * FROM coupons WHERE active = 1 ORDER BY rowid ASC')
    .all()
    .map(couponFromRow);

  storeCache = {
    data: { settings: getPublicSettings(), products, categories, banners, coupons },
    json: null,
    etag: null,
  };
  return storeCache.data;
}

export function getStoreResponse() {
  const data = getStore();
  if (!storeCache.json) {
    storeCache.json = JSON.stringify(data);
    storeCache.etag = `"${crypto
      .createHash('sha1')
      .update(storeCache.json)
      .digest('base64url')}"`;
  }
  return storeCache;
}

export function dashboardData(period = '7d') {
  const cached = dashboardCache.get(period);
  if (cached && Date.now() - cached.at < DASHBOARD_CACHE_MS) return cached.value;

  const settings = getSettings();
  const orders = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC')
    .all()
    .map(orderFromRow);
  const visitors = db.prepare('SELECT * FROM visitors').all().map(visitorFromRow);
  const usersCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const todayKey = localDateKey();

  const todayOrders = orders.filter((o) => localDateKey(o.createdAt) === todayKey);
  const todaySales = todayOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const totalSales = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const todayVisitors = visitors.filter((v) => v.dateKey === todayKey).length;
  const mobileVisits = visitors.filter((v) => v.device === 'মোবাইল').length;

  const statusCounts = {};
  for (const status of ORDER_STATUSES) statusCounts[status] = 0;
  for (const order of orders) {
    statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
  }

  let series = [];
  if (period === 'today') {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      date: String(hour).padStart(2, '0'),
      label: `${hour}:00`,
      value: 0,
    }));
    for (const order of todayOrders) {
      buckets[localHour(order.createdAt)].value += Number(order.total || 0);
    }
    series = buckets;
  } else {
    const days = period === 'month' ? 30 : 7;
    const map = new Map();
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = localDateKey(new Date(Date.now() - i * 86400000));
      map.set(date, { date, label: date, value: 0 });
    }
    for (const order of orders) {
      const key = localDateKey(order.createdAt);
      if (map.has(key)) map.get(key).value += Number(order.total || 0);
    }
    series = [...map.values()];
  }

  const paymentMethods = {};
  for (const order of orders) {
    paymentMethods[order.paymentMethod] = (paymentMethods[order.paymentMethod] || 0) + 1;
  }

  const result = {
    stats: {
      totalOrders: orders.length,
      totalUsers: usersCount,
      totalSales,
      todayOrders: todayOrders.length,
      todaySales,
      todayVisitors,
      totalVisits: visitors.length,
      mobileVisits,
      desktopVisits: visitors.length - mobileVisits,
      unreadNotifications: db
        .prepare('SELECT COUNT(*) AS c FROM notifications WHERE read = 0')
        .get().c,
    },
    statusCounts,
    series,
    paymentMethods,
    recentOrders: orders.slice(0, 6),
    settings: {
      brandPrimary: settings.brandPrimary,
      brandSecondary: settings.brandSecondary,
      flashSaleEndAt: settings.flashSaleEndAt,
    },
  };
  dashboardCache.set(period, { at: Date.now(), value: result });
  return result;
}

export function getAdminData() {
  const products = db
    .prepare('SELECT * FROM products ORDER BY rowid ASC')
    .all()
    .map(productFromRow)
    .map(adminProduct);
  const categories = db
    .prepare('SELECT * FROM categories ORDER BY sort ASC, rowid ASC')
    .all()
    .map(categoryFromRow);
  const banners = db
    .prepare('SELECT * FROM banners ORDER BY sort ASC, rowid ASC')
    .all()
    .map(bannerFromRow)
    .map(adminBanner);
  const coupons = db
    .prepare('SELECT * FROM coupons ORDER BY rowid ASC')
    .all()
    .map(couponFromRow);
  const users = db
    .prepare('SELECT * FROM users ORDER BY created_at DESC')
    .all()
    .map(userFromRow);
  const orders = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 1000')
    .all()
    .map(orderFromRow);
  const complaints = db
    .prepare('SELECT * FROM complaints ORDER BY created_at DESC')
    .all()
    .map(complaintFromRow);
  const visitors = db
    .prepare('SELECT * FROM visitors ORDER BY created_at DESC LIMIT 150')
    .all()
    .map(visitorFromRow);
  const notifications = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 60')
    .all()
    .map(notificationFromRow);

  const orderStats = new Map();
  for (const order of orders) {
    if (!order.userId) continue;
    const current = orderStats.get(order.userId) || { count: 0, spent: 0 };
    current.count += 1;
    current.spent += Number(order.total || 0);
    orderStats.set(order.userId, current);
  }
  const usersWithStats = users.map((user) => {
    const stat = orderStats.get(user.id) || { count: 0, spent: 0 };
    return { ...user, orderCount: stat.count, totalSpent: stat.spent };
  });

  const todayKey = localDateKey();
  const allVisitorCount = db.prepare('SELECT COUNT(*) AS c FROM visitors').get().c;
  const todayVisitorCount = db
    .prepare('SELECT COUNT(*) AS c FROM visitors WHERE date_key = ?')
    .get(todayKey).c;
  const mobileCount = db
    .prepare("SELECT COUNT(*) AS c FROM visitors WHERE device = 'মোবাইল'")
    .get().c;

  return {
    settings: getSettings(),
    products,
    categories,
    banners,
    coupons,
    users: usersWithStats,
    orders,
    complaints,
    visitors,
    notifications,
    visitorStats: {
      today: todayVisitorCount,
      total: allVisitorCount,
      mobile: mobileCount,
      desktop: allVisitorCount - mobileCount,
    },
    serverTime: now(),
  };
}

export function exportBackup() {
  const data = getAdminData();
  const users = db.prepare('SELECT * FROM users').all().map((u) => ({
    ...userFromRow(u),
    passwordHash: u.password_hash,
  }));
  return {
    app: 'aponjon-eshop',
    version: 1,
    exportedAt: now(),
    settings: data.settings,
    // Export raw rows: admin payloads replace uploaded data URLs with
    // /media/... references, which would make a restored backup lose every
    // uploaded product and banner image.
    products: db
      .prepare('SELECT * FROM products ORDER BY rowid ASC')
      .all()
      .map(productFromRow),
    categories: data.categories,
    banners: db
      .prepare('SELECT * FROM banners ORDER BY sort ASC, rowid ASC')
      .all()
      .map(bannerFromRow),
    coupons: data.coupons,
    users,
    orders: db
      .prepare('SELECT * FROM orders ORDER BY created_at ASC')
      .all()
      .map((row) => ({ ...orderFromRow(row), items: safeJson(row.items, []) })),
    complaints: db
      .prepare('SELECT * FROM complaints ORDER BY created_at ASC')
      .all()
      .map(complaintFromRow),
    visitors: db
      .prepare('SELECT * FROM visitors ORDER BY created_at ASC')
      .all()
      .map(visitorFromRow),
    notifications: db
      .prepare('SELECT * FROM notifications ORDER BY created_at ASC')
      .all()
      .map(notificationFromRow),
  };
}

function arr(value) {
  return Array.isArray(value) ? value : [];
}

export function restoreBackup(data) {
  if (!data || typeof data !== 'object') throw new Error('ব্যাকআপ ফাইল সঠিক নয়।');
  if (!Array.isArray(data.products) || !Array.isArray(data.orders)) {
    throw new Error('ব্যাকআপ ফাইলে প্রয়োজনীয় ডাটা নেই।');
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`
      DELETE FROM products;
      DELETE FROM categories;
      DELETE FROM banners;
      DELETE FROM coupons;
      DELETE FROM orders;
      DELETE FROM complaints;
      DELETE FROM visitors;
      DELETE FROM notifications;
      DELETE FROM users;
    `);

    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, name, category, price, old_price, discount_label, is_flash_badge,
        free_delivery, image, gallery_images, colors, sold, stock, short_desc,
        specs, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of arr(data.products)) {
      const stamp = p.updatedAt || p.createdAt || now();
      insertProduct.run(
        String(p.id),
        String(p.name || ''),
        String(p.category || ''),
        Number(p.price) || 0,
        Number(p.oldPrice) || 0,
        String(p.discountLabel || ''),
        p.isFlashBadge ? 1 : 0,
        p.freeDelivery ? 1 : 0,
        String(p.image || ''),
        JSON.stringify(arr(p.galleryImages)),
        JSON.stringify(arr(p.colors)),
        Number(p.sold) || 0,
        Number(p.left) || 0,
        String(p.shortDesc || ''),
        JSON.stringify(arr(p.specs)),
        p.active === false ? 0 : 1,
        p.createdAt || stamp,
        stamp,
      );
    }

    const insertCategory = db.prepare(
      'INSERT INTO categories(id, name, sort) VALUES(?, ?, ?)',
    );
    arr(data.categories).forEach((c, i) => {
      insertCategory.run(String(c.id || `cat-${i + 1}`), String(c.name), Number(c.sort) || i + 1);
    });

    const insertBanner = db.prepare(
      'INSERT INTO banners(id, src, alt, active, sort) VALUES(?, ?, ?, ?, ?)',
    );
    arr(data.banners).forEach((b, i) => {
      insertBanner.run(
        String(b.id || `banner-${i + 1}`),
        String(b.src || ''),
        String(b.alt || ''),
        b.active === false ? 0 : 1,
        Number(b.sort) || i + 1,
      );
    });

    const insertCoupon = db.prepare(
      'INSERT INTO coupons(id, code, discount_type, value, min_order, active, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
    );
    for (const c of arr(data.coupons)) {
      insertCoupon.run(
        String(c.id),
        String(c.code || '').toUpperCase(),
        c.discountType === 'flat' ? 'flat' : 'percent',
        Number(c.value) || 0,
        Number(c.minOrder) || 0,
        c.active === false ? 0 : 1,
        c.createdAt || now(),
      );
    }

    const insertUser = db.prepare(
      'INSERT INTO users(id, name, phone, email, password_hash, status, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
    );
    for (const u of arr(data.users)) {
      insertUser.run(
        String(u.id),
        String(u.name || ''),
        String(u.phone || ''),
        String(u.email || ''),
        u.passwordHash || null,
        u.status === 'blocked' ? 'blocked' : 'active',
        u.createdAt || now(),
      );
    }

    const insertOrder = db.prepare(`
      INSERT INTO orders (
        id, user_id, customer_name, phone, address, area, items, subtotal,
        delivery_fee, discount, coupon_code, total, payment_method,
        payment_status, status, note, history, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of arr(data.orders)) {
      insertOrder.run(
        String(o.id),
        o.userId || null,
        String(o.customerName || ''),
        String(o.phone || ''),
        String(o.address || ''),
        o.area === 'outside' ? 'outside' : 'dhaka',
        JSON.stringify(arr(o.items)),
        Number(o.subtotal) || 0,
        Number(o.deliveryFee) || 0,
        Number(o.discount) || 0,
        String(o.couponCode || ''),
        Number(o.total) || 0,
        String(o.paymentMethod || 'cod'),
        String(o.paymentStatus || 'cod'),
        String(o.status || 'অর্ডার গ্রহণ'),
        String(o.note || ''),
        JSON.stringify(arr(o.history)),
        o.createdAt || now(),
        o.updatedAt || o.createdAt || now(),
      );
    }

    const insertComplaint = db.prepare(
      'INSERT INTO complaints(id, order_id, phone, message, status, created_at) VALUES(?, ?, ?, ?, ?, ?)',
    );
    for (const c of arr(data.complaints)) {
      insertComplaint.run(
        String(c.id),
        String(c.orderId || ''),
        String(c.phone || ''),
        String(c.message || ''),
        String(c.status || 'new'),
        c.createdAt || now(),
      );
    }

    const insertVisitor = db.prepare(
      'INSERT INTO visitors(id, created_at, date_key, device, page, referrer) VALUES(?, ?, ?, ?, ?, ?)',
    );
    for (const v of arr(data.visitors)) {
      insertVisitor.run(
        String(v.id),
        v.timestamp || now(),
        v.dateKey || localDateKey(v.timestamp || now()),
        String(v.device || 'ডেস্কটপ'),
        String(v.page || 'হোম স্টোর'),
        String(v.referrer || 'সরাসরি ভিজিট'),
      );
    }

    const insertNotification = db.prepare(
      'INSERT INTO notifications(id, type, title, message, order_id, read, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
    );
    for (const n of arr(data.notifications)) {
      insertNotification.run(
        String(n.id),
        String(n.type || 'order'),
        String(n.title || ''),
        String(n.message || ''),
        String(n.orderId || ''),
        n.read ? 1 : 0,
        n.createdAt || now(),
      );
    }

    if (data.settings && typeof data.settings === 'object') {
      const allowed = { ...data.settings };
      delete allowed.adminPin;
      delete allowed.adminPinEnabled;
      const row = db.prepare('SELECT json FROM settings WHERE id = 1').get();
      const current = row ? safeJson(row.json, {}) : {};
      db.prepare('UPDATE settings SET json = ?, updated_at = ? WHERE id = 1').run(
        JSON.stringify({ ...current, ...allowed }),
        now(),
      );
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
