import express from 'express';
import crypto from 'node:crypto';
import {
  db,
  getSettings,
  saveSettings,
  productFromRow,
  categoryFromRow,
  bannerFromRow,
  couponFromRow,
  userFromRow,
  orderFromRow,
  complaintFromRow,
  notificationFromRow,
  notificationFromRow as mapNotification,
  hashPin,
  verifyPin,
  now,
  uid,
  setMeta,
  addNotification,
  safeJson,
} from '../db.js';
import {
  setAdminSession,
  clearAdminSession,
  getAdminSession,
  requireAdmin,
  createRateLimiter,
} from '../auth.js';
import {
  getAdminData,
  dashboardData,
  exportBackup,
  restoreBackup,
  adminProduct,
  adminBanner,
} from './helpers.js';
import { broadcast } from '../sse.js';
import { sendNtfy, formatTaka } from '../notify.js';
import { createDefaultSettings, ORDER_STATUSES, COLOR_IDS } from '../defaults.js';

export const adminRouter = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: 'অনেকবার ভুল পিন দেওয়া হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।',
});

const clean = (value, max = 400) =>
  String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);

const MAX_IMAGE_CHARS = 4_000_000;
const cleanImage = (value) => {
  const src = String(value ?? '')
    .replace(/\u0000/g, '')
    .trim();
  if (src.length > MAX_IMAGE_CHARS) {
    const error = new Error('ছবিটি অনেক বড়। ছোট করে আবার আপলোড করুন।');
    error.status = 400;
    throw error;
  }
  return src;
};

const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const bn = (value) => String(value).replace(/\d/g, (d) => bnDigits[Number(d)]);

const normalizePhone = (value) => {
  let phone = String(value || '').replace(/[^\d]/g, '');
  if (phone.startsWith('880')) phone = phone.slice(3);
  else if (phone.startsWith('88')) phone = phone.slice(2);
  else if (phone.startsWith('0') && phone.length === 11) phone = phone.slice(1);
  return phone;
};

adminRouter.post('/login', loginLimiter, (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (!pin) return res.status(400).json({ error: 'নিরাপত্তা পিন দিন।' });
  const admin = db.prepare('SELECT * FROM admin WHERE id = 1').get();
  if (!admin || !verifyPin(pin, admin.pin_hash)) {
    return res.status(401).json({ error: 'পিন সঠিক নয়। আবার চেষ্টা করুন।' });
  }
  loginLimiter.reset?.(req);
  setAdminSession(res);
  res.json({ ok: true });
});

adminRouter.post('/logout', (req, res) => {
  clearAdminSession(res);
  res.json({ ok: true });
});

adminRouter.get('/session', (req, res) => {
  res.json({ authenticated: !!getAdminSession(req) });
});

adminRouter.use(requireAdmin);

adminRouter.get('/data', (req, res) => {
  res.json(getAdminData());
});

adminRouter.get('/dashboard', (req, res) => {
  const period = ['today', '7d', 'month'].includes(req.query.period)
    ? req.query.period
    : '7d';
  res.json(dashboardData(period));
});

// ---------- Settings & security ----------

function sanitizeSettings(input) {
  const current = getSettings();
  const next = { ...current };
  const strKeys = [
    'brandPrimary',
    'brandSecondary',
    'tagline',
    'logoUrl',
    'noticeText',
    'whatsappNumber',
    'whatsappMessage',
    'facebookUrl',
    'flashSaleTitle',
    'flashSaleSubtitle',
    'aboutSubTagline',
    'aboutBodyOne',
    'aboutBodyTwo',
    'aboutHelpline',
    'mobileNotifyTopic',
    'metaPixelId',
  ];
  for (const key of strKeys) {
    if (input[key] !== undefined) {
      next[key] =
        key === 'logoUrl' ? cleanImage(input[key]) : clean(input[key], key === 'noticeText' ? 900 : 2000);
    }
  }
  const numKeys = [
    'dhakaDeliveryFee',
    'outsideDeliveryFee',
    'liveToastIntervalSec',
  ];
  for (const key of numKeys) {
    if (input[key] !== undefined) next[key] = Math.max(0, Number(input[key]) || 0);
  }
  const boolKeys = [
    'noticeEnabled',
    'flashSaleEnabled',
    'flashSaleTimerEnabled',
    'liveToastEnabled',
    'mobileNotifyEnabled',
  ];
  for (const key of boolKeys) {
    if (input[key] !== undefined) next[key] = !!input[key];
  }
  if (input.flashSaleEndAt !== undefined) {
    const date = new Date(input.flashSaleEndAt);
    if (!Number.isNaN(date.getTime())) next.flashSaleEndAt = date.toISOString();
  }
  if (input.enabledPayments && typeof input.enabledPayments === 'object') {
    next.enabledPayments = {
      cod: !!input.enabledPayments.cod,
      bkash: !!input.enabledPayments.bkash,
      nagad: !!input.enabledPayments.nagad,
      rocket: !!input.enabledPayments.rocket,
      card: !!input.enabledPayments.card,
    };
    if (!Object.values(next.enabledPayments).some(Boolean)) {
      next.enabledPayments.cod = true;
    }
  }
  if (input.merchantWallets && typeof input.merchantWallets === 'object') {
    next.merchantWallets = {
      bkash: clean(input.merchantWallets.bkash, 30),
      nagad: clean(input.merchantWallets.nagad, 30),
      rocket: clean(input.merchantWallets.rocket, 30),
    };
  }
  return next;
}

adminRouter.put('/settings', (req, res) => {
  const settings = saveSettings(sanitizeSettings(req.body || {}));
  broadcast('settings');
  res.json({ settings });
});

adminRouter.post('/settings/reset', (req, res) => {
  const defaults = createDefaultSettings();
  const settings = saveSettings(defaults);
  broadcast('settings');
  res.json({ settings });
});

adminRouter.put('/security/pin', (req, res) => {
  const currentPin = String(req.body?.currentPin || '').trim();
  const newPin = String(req.body?.newPin || '').trim();
  const confirmPin = String(req.body?.confirmPin || '').trim();
  const admin = db.prepare('SELECT * FROM admin WHERE id = 1').get();
  if (!verifyPin(currentPin, admin.pin_hash)) {
    return res.status(400).json({ error: 'বর্তমান পিন সঠিক নয়।' });
  }
  if (!/^\d{4,12}$/.test(newPin)) {
    return res.status(400).json({ error: 'নতুন পিন কমপক্ষে ৪ সংখ্যার হতে হবে।' });
  }
  if (newPin !== confirmPin) {
    return res.status(400).json({ error: 'নতুন পিন ও কনফার্ম পিন মিলছে না।' });
  }
  db.prepare('UPDATE admin SET pin_hash = ?, updated_at = ? WHERE id = 1').run(
    hashPin(newPin),
    now(),
  );
  // Invalidates every existing admin session, then restores this one.
  setMeta('session_secret', crypto.randomBytes(48).toString('hex'));
  setAdminSession(res);
  res.json({ ok: true });
});

adminRouter.post('/notify/test', async (req, res) => {
  const settings = getSettings();
  if (!settings.mobileNotifyEnabled) {
    return res.status(400).json({ error: 'মোবাইল নোটিফিকেশন চালু নেই।' });
  }
  const result = await sendNtfy(settings, {
    title: 'আপনজন ই-শপ টেস্ট নোটিফিকেশন',
    message: 'অভিনন্দন! আপনার অর্ডার নোটিফিকেশন সঠিকভাবে সেটআপ হয়েছে।',
    tags: ['white_check_mark'],
  });
  if (result.ok) return res.json({ ok: true });
  res.status(502).json({
    error: 'নোটিফিকেশন পাঠানো যায়নি। টপিক ও ইন্টারনেট সংযোগ যাচাই করুন।',
    detail: result,
  });
});

// ---------- Products ----------

function productPayload(input, existing = {}) {
  const name = clean(input.name ?? existing.name, 120);
  const category = clean(input.category ?? existing.category, 80);
  const price = Math.max(0, Number(input.price ?? existing.price) || 0);
  const oldPrice = Math.max(0, Number(input.oldPrice ?? existing.oldPrice) || 0);
  if (!name) throw new Error('পণ্যের নাম দিন।');
  if (!category) throw new Error('ক্যাটাগরি নির্বাচন করুন।');
  if (price <= 0) throw new Error('বিক্রয় মূল্য ০ এর বেশি হতে হবে।');

  let discountLabel = clean(input.discountLabel ?? existing.discountLabel, 40);
  if (!discountLabel && oldPrice > price) {
    discountLabel = `${bn(Math.round(((oldPrice - price) / oldPrice) * 100))}% ছাড়`;
  }
  const colors = Array.isArray(input.colors ?? existing.colors)
    ? (input.colors ?? existing.colors).filter((c) => COLOR_IDS.includes(c))
    : COLOR_IDS;
  const resolveExistingImage = (value) => {
    if (!existing?.id || typeof value !== 'string') return value;
    const path = value.split('?')[0];
    const prefix = `/media/products/${encodeURIComponent(existing.id)}/`;
    if (!path.startsWith(prefix)) return value;
    const rest = path.slice(prefix.length);
    if (rest === 'main.webp') return existing.image;
    const match = /^gallery\/(\d+)\.webp$/.exec(rest);
    if (!match) return value;
    return existing.galleryImages?.[Number(match[1])] ?? value;
  };
  const galleryImages = Array.isArray(input.galleryImages ?? existing.galleryImages)
    ? (input.galleryImages ?? existing.galleryImages)
        .map((s) => cleanImage(resolveExistingImage(s)))
        .filter(Boolean)
    : [];
  const specs = Array.isArray(input.specs ?? existing.specs)
    ? (input.specs ?? existing.specs).map((s) => clean(s, 500)).filter(Boolean)
    : [];
  const image = cleanImage(resolveExistingImage(input.image ?? existing.image));
  const allImages = [...new Set([image, ...galleryImages].filter(Boolean))];
  const hasExplicitImages = input.image !== undefined || input.galleryImages !== undefined;
  if (hasExplicitImages && allImages.length > 5) {
    const error = new Error('সর্বোচ্চ ৫টি ছবি যোগ করা যাবে।');
    error.status = 400;
    throw error;
  }
  const images = allImages.slice(0, 5);
  // The edit form sends deltas from the values it started with. Applying those
  // to the current row preserves stock/sold changes made by orders while the
  // form was open. Absolute values are still accepted for new products and
  // older clients.
  const applyStock = (deltaKey, absoluteValue, currentValue) => {
    if (input[deltaKey] === undefined) {
      return Math.max(0, Number(absoluteValue ?? currentValue) || 0);
    }
    const delta = Math.trunc(Number(input[deltaKey]) || 0);
    return Math.max(0, (Number(currentValue) || 0) + delta);
  };
  return {
    name,
    category,
    price,
    oldPrice,
    discountLabel,
    isFlashBadge: !!(input.isFlashBadge ?? existing.isFlashBadge),
    freeDelivery: !!(input.freeDelivery ?? existing.freeDelivery),
    image: images[0] || '',
    galleryImages: images.slice(1),
    colors: colors.length ? colors : ['White'],
    sold: applyStock('soldDelta', input.sold, existing.sold),
    left: applyStock('leftDelta', input.left, existing.left),
    shortDesc: clean(input.shortDesc ?? existing.shortDesc, 1000),
    specs,
    active: input.active === undefined ? existing.active !== false : !!input.active,
  };
}

adminRouter.post('/products', (req, res) => {
  try {
    const data = productPayload(req.body || {});
    const id = clean(req.body?.id, 80) || `prod-${Date.now().toString(36)}`;
    if (db.prepare('SELECT id FROM products WHERE id = ?').get(id)) {
      return res.status(409).json({ error: 'এই আইডির পণ্য আগে থেকেই আছে।' });
    }
    const stamp = now();
    db.prepare(
      `INSERT INTO products (
        id, name, category, price, old_price, discount_label, is_flash_badge,
        free_delivery, image, gallery_images, colors, sold, stock, short_desc,
        specs, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      data.name,
      data.category,
      data.price,
      data.oldPrice,
      data.discountLabel,
      data.isFlashBadge ? 1 : 0,
      data.freeDelivery ? 1 : 0,
      data.image,
      JSON.stringify(data.galleryImages),
      JSON.stringify(data.colors),
      data.sold,
      data.left,
      data.shortDesc,
      JSON.stringify(data.specs),
      data.active ? 1 : 0,
      stamp,
      stamp,
    );
    broadcast('products');
    res.status(201).json({
      product: adminProduct(
        productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(id)),
      ),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

adminRouter.put('/products/:id', (req, res) => {
  const existingRow = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existingRow) return res.status(404).json({ error: 'পণ্য পাওয়া যায়নি।' });
  try {
    const existing = productFromRow(existingRow);
    const data = productPayload(req.body || {}, existing);
    db.prepare(
      `UPDATE products SET name = ?, category = ?, price = ?, old_price = ?,
        discount_label = ?, is_flash_badge = ?, free_delivery = ?, image = ?,
        gallery_images = ?, colors = ?, sold = ?, stock = ?, short_desc = ?,
        specs = ?, active = ?, updated_at = ? WHERE id = ?`,
    ).run(
      data.name,
      data.category,
      data.price,
      data.oldPrice,
      data.discountLabel,
      data.isFlashBadge ? 1 : 0,
      data.freeDelivery ? 1 : 0,
      data.image,
      JSON.stringify(data.galleryImages),
      JSON.stringify(data.colors),
      data.sold,
      data.left,
      data.shortDesc,
      JSON.stringify(data.specs),
      data.active ? 1 : 0,
      now(),
      req.params.id,
    );
    broadcast('products');
    res.json({
      product: adminProduct(
        productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id)),
      ),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

adminRouter.delete('/products/:id', (req, res) => {
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'পণ্য পাওয়া যায়নি।' });
  broadcast('products');
  res.json({ ok: true });
});

// ---------- Categories ----------

adminRouter.post('/categories', (req, res) => {
  const name = clean(req.body?.name, 80);
  if (!name) return res.status(400).json({ error: 'ক্যাটাগরির নাম দিন।' });
  if (db.prepare('SELECT id FROM categories WHERE name = ?').get(name)) {
    return res.status(409).json({ error: 'এই নামে ক্যাটাগরি আগে থেকেই আছে।' });
  }
  const sort = (db.prepare('SELECT MAX(sort) AS m FROM categories').get().m || 0) + 1;
  const id = uid('cat');
  db.prepare('INSERT INTO categories(id, name, sort) VALUES(?, ?, ?)').run(id, name, sort);
  broadcast('categories');
  res.status(201).json({ category: categoryFromRow(db.prepare('SELECT * FROM categories WHERE id = ?').get(id)) });
});

adminRouter.put('/categories/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'ক্যাটাগরি পাওয়া যায়নি।' });
  const name = clean(req.body?.name, 80);
  if (!name) return res.status(400).json({ error: 'ক্যাটাগরির নাম দিন।' });
  const duplicate = db
    .prepare('SELECT id FROM categories WHERE name = ? AND id <> ?')
    .get(name, row.id);
  if (duplicate) return res.status(409).json({ error: 'এই নামে ক্যাটাগরি আগে থেকেই আছে।' });
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, row.id);
    db.prepare('UPDATE products SET category = ? WHERE category = ?').run(name, row.name);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: error.message });
  }
  broadcast('categories');
  broadcast('products');
  res.json({ category: categoryFromRow(db.prepare('SELECT * FROM categories WHERE id = ?').get(row.id)) });
});

adminRouter.delete('/categories/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'ক্যাটাগরি পাওয়া যায়নি।' });
  const used = db.prepare('SELECT COUNT(*) AS c FROM products WHERE category = ?').get(row.name).c;
  if (used > 0) {
    return res.status(409).json({
      error: `এই ক্যাটাগরিতে ${used} টি পণ্য আছে। আগে পণ্যগুলোর ক্যাটাগরি পরিবর্তন করুন।`,
    });
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(row.id);
  broadcast('categories');
  res.json({ ok: true });
});

// ---------- Banners ----------

adminRouter.post('/banners', (req, res) => {
  const body = req.body || {};
  const src = cleanImage(body.src);
  if (!src) return res.status(400).json({ error: 'ব্যানার ছবি আপলোড করুন বা URL দিন।' });
  const sort = (db.prepare('SELECT MAX(sort) AS m FROM banners').get().m || 0) + 1;
  const id = uid('bnr');
  db.prepare('INSERT INTO banners(id, src, alt, active, sort) VALUES(?, ?, ?, ?, ?)').run(
    id,
    src,
    clean(body.alt, 300),
    body.active === false ? 0 : 1,
    sort,
  );
  broadcast('banners');
  res.status(201).json({
    banner: adminBanner(bannerFromRow(db.prepare('SELECT * FROM banners WHERE id = ?').get(id))),
  });
});

adminRouter.put('/banners/reorder', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
  if (!ids.length) return res.status(400).json({ error: 'ব্যানারের ক্রম পাওয়া যায়নি।' });
  db.exec('BEGIN IMMEDIATE');
  try {
    ids.forEach((id, index) => {
      db.prepare('UPDATE banners SET sort = ? WHERE id = ?').run(index + 1, id);
    });
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: error.message });
  }
  broadcast('banners');
  res.json({ ok: true });
});

adminRouter.put('/banners/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM banners WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'ব্যানার পাওয়া যায়নি।' });
  let nextSrc = req.body?.src !== undefined ? String(req.body.src) : row.src;
  const mediaPrefix = `/media/banners/${encodeURIComponent(row.id)}/`;
  if (nextSrc.split('?')[0].startsWith(mediaPrefix)) nextSrc = row.src;
  const src = cleanImage(nextSrc);
  if (!src) return res.status(400).json({ error: 'ব্যানার ছবি দিন।' });
  db.prepare('UPDATE banners SET src = ?, alt = ?, active = ? WHERE id = ?').run(
    src,
    req.body?.alt !== undefined ? clean(req.body.alt, 300) : row.alt,
    req.body?.active !== undefined ? (req.body.active ? 1 : 0) : row.active,
    row.id,
  );
  broadcast('banners');
  res.json({
    banner: adminBanner(
      bannerFromRow(db.prepare('SELECT * FROM banners WHERE id = ?').get(row.id)),
    ),
  });
});

adminRouter.delete('/banners/:id', (req, res) => {
  const info = db.prepare('DELETE FROM banners WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'ব্যানার পাওয়া যায়নি।' });
  broadcast('banners');
  res.json({ ok: true });
});

// ---------- Coupons ----------

adminRouter.post('/coupons', (req, res) => {
  const code = clean(req.body?.code, 40).toUpperCase().replace(/\s+/g, '');
  const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
  const value = Math.max(0, Number(req.body?.value) || 0);
  const minOrder = Math.max(0, Number(req.body?.minOrder) || 0);
  if (!code) return res.status(400).json({ error: 'কুপন কোড দিন।' });
  if (!value) return res.status(400).json({ error: 'ডিসকাউন্ট পরিমাণ দিন।' });
  if (discountType === 'percent' && value > 100) {
    return res.status(400).json({ error: 'শতাংশ ডিসকাউন্ট ১০০ এর বেশি হতে পারে না।' });
  }
  if (db.prepare('SELECT id FROM coupons WHERE code = ?').get(code)) {
    return res.status(409).json({ error: 'এই কুপন কোড আগে থেকেই আছে।' });
  }
  const id = uid('cpn');
  db.prepare(
    'INSERT INTO coupons(id, code, discount_type, value, min_order, active, created_at) VALUES(?, ?, ?, ?, ?, 1, ?)',
  ).run(id, code, discountType, value, minOrder, now());
  broadcast('coupons');
  res.status(201).json({ coupon: couponFromRow(db.prepare('SELECT * FROM coupons WHERE id = ?').get(id)) });
});

adminRouter.put('/coupons/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM coupons WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'কুপন পাওয়া যায়নি।' });
  const code = req.body?.code !== undefined ? clean(req.body.code, 40).toUpperCase().replace(/\s+/g, '') : row.code;
  const discountType = req.body?.discountType
    ? req.body.discountType === 'flat'
      ? 'flat'
      : 'percent'
    : row.discount_type;
  const value = req.body?.value !== undefined ? Math.max(0, Number(req.body.value) || 0) : row.value;
  const minOrder =
    req.body?.minOrder !== undefined ? Math.max(0, Number(req.body.minOrder) || 0) : row.min_order;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : row.active;
  if (!code) return res.status(400).json({ error: 'কুপন কোড দিন।' });
  if (!value) return res.status(400).json({ error: 'ডিসকাউন্ট পরিমাণ দিন।' });
  if (discountType === 'percent' && value > 100) {
    return res.status(400).json({ error: 'শতাংশ ডিসকাউন্ট ১০০ এর বেশি হতে পারে না।' });
  }
  const duplicate = db
    .prepare('SELECT id FROM coupons WHERE code = ? AND id <> ?')
    .get(code, row.id);
  if (duplicate) return res.status(409).json({ error: 'এই কুপন কোড আগে থেকেই আছে।' });
  db.prepare(
    'UPDATE coupons SET code = ?, discount_type = ?, value = ?, min_order = ?, active = ? WHERE id = ?',
  ).run(code, discountType, value, minOrder, active, row.id);
  broadcast('coupons');
  res.json({ coupon: couponFromRow(db.prepare('SELECT * FROM coupons WHERE id = ?').get(row.id)) });
});

adminRouter.delete('/coupons/:id', (req, res) => {
  const info = db.prepare('DELETE FROM coupons WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'কুপন পাওয়া যায়নি।' });
  broadcast('coupons');
  res.json({ ok: true });
});

// ---------- Users & complaints ----------

adminRouter.post('/users', (req, res) => {
  const name = clean(req.body?.name, 100);
  const phone = normalizePhone(req.body?.phone);
  const email = clean(req.body?.email, 160);
  const password = String(req.body?.password || '');
  if (!name) return res.status(400).json({ error: 'ব্যবহারকারীর নাম দিন।' });
  if (!/^1[3-9]\d{8}$/.test(phone)) {
    return res.status(400).json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।' });
  }
  if (password && password.length < 6) {
    return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
  }
  if (db.prepare('SELECT id FROM users WHERE phone = ?').get(phone)) {
    return res.status(409).json({ error: 'এই মোবাইল নম্বরে ব্যবহারকারী আগে থেকেই আছে।' });
  }
  const id = uid('usr');
  db.prepare(
    'INSERT INTO users(id, name, phone, email, password_hash, status, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
  ).run(id, name, phone, email, password ? hashPin(password) : null, 'active', now());
  broadcast('users');
  res.status(201).json({ user: userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
});

adminRouter.put('/users/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
  const name = req.body?.name !== undefined ? clean(req.body.name, 100) : row.name;
  const phone =
    req.body?.phone !== undefined ? normalizePhone(req.body.phone) : row.phone;
  const email = req.body?.email !== undefined ? clean(req.body.email, 160) : row.email;
  const status = req.body?.status === 'blocked' ? 'blocked' : 'active';
  const password = String(req.body?.password || '');
  if (!name) return res.status(400).json({ error: 'ব্যবহারকারীর নাম দিন।' });
  if (!/^1[3-9]\d{8}$/.test(phone)) {
    return res.status(400).json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।' });
  }
  if (password && password.length < 6) {
    return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
  }
  const duplicate = db
    .prepare('SELECT id FROM users WHERE phone = ? AND id <> ?')
    .get(phone, row.id);
  if (duplicate) return res.status(409).json({ error: 'এই মোবাইল নম্বরে ব্যবহারকারী আগে থেকেই আছে।' });
  const passwordHash = password ? hashPin(password) : row.password_hash;
  db.prepare(
    'UPDATE users SET name = ?, phone = ?, email = ?, password_hash = ?, status = ? WHERE id = ?',
  ).run(name, phone, email, passwordHash, status, row.id);
  broadcast('users');
  res.json({ user: userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id)) });
});

adminRouter.delete('/users/:id', (req, res) => {
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
  db.prepare('UPDATE orders SET user_id = NULL WHERE user_id = ?').run(req.params.id);
  broadcast('users');
  res.json({ ok: true });
});

adminRouter.put('/complaints/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM complaints WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'অভিযোগ পাওয়া যায়নি।' });
  const status = ['new', 'seen', 'resolved'].includes(req.body?.status)
    ? req.body.status
    : row.status;
  db.prepare('UPDATE complaints SET status = ? WHERE id = ?').run(status, row.id);
  broadcast('complaints');
  res.json({
    complaint: complaintFromRow(db.prepare('SELECT * FROM complaints WHERE id = ?').get(row.id)),
  });
});

adminRouter.delete('/complaints/:id', (req, res) => {
  const info = db.prepare('DELETE FROM complaints WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'অভিযোগ পাওয়া যায়নি।' });
  broadcast('complaints');
  res.json({ ok: true });
});

// ---------- Orders ----------

adminRouter.put('/orders/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি।' });
  const body = req.body || {};
  const status = ORDER_STATUSES.includes(body.status) ? body.status : row.status;
  const paymentStatus = ['pending', 'verified', 'cod', 'refunded'].includes(body.paymentStatus)
    ? body.paymentStatus
    : row.payment_status;
  let history;
  try {
    history = JSON.parse(row.history);
  } catch {
    history = [];
  }
  if (status !== row.status) {
    history.push({ status, at: now() });
  }
  const updatedAt = now();
  db.prepare(
    'UPDATE orders SET status = ?, payment_status = ?, history = ?, updated_at = ? WHERE id = ?',
  ).run(status, paymentStatus, JSON.stringify(history), updatedAt, row.id);
  if (status !== row.status) {
    addNotification({
      type: 'status',
      title: `অর্ডার #${row.id} স্ট্যাটাস আপডেট`,
      message: `নতুন স্ট্যাটাস: ${status}`,
      orderId: row.id,
    });
  }
  broadcast('orders');
  res.json({
    order: orderFromRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(row.id)),
  });
});

adminRouter.delete('/orders/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি।' });

  // Deleting an unshipped order is the app's cancellation path, so put its
  // units back. Shipped/delivered orders are not restocked because the goods
  // have already left the shop.
  const statusIndex = ORDER_STATUSES.indexOf(row.status);
  const shouldRestock = statusIndex === 0 || statusIndex === 1;
  const items = safeJson(row.items, []);
  const restock = db.prepare(
    'UPDATE products SET stock = stock + ?, sold = MAX(0, sold - ?) WHERE id = ?',
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    let stockChanged = false;
    if (shouldRestock) {
      for (const item of Array.isArray(items) ? items : []) {
        const productId = String(item?.productId || '');
        const quantity = Math.max(0, Math.floor(Number(item?.quantity) || 0));
        if (!productId || !quantity) continue;
        const info = restock.run(quantity, quantity, productId);
        if (info.changes) stockChanged = true;
      }
    }
    db.prepare('DELETE FROM orders WHERE id = ?').run(row.id);
    db.exec('COMMIT');
    broadcast('orders');
    if (stockChanged) broadcast('products');
    res.json({ ok: true });
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* noop */
    }
    console.error('Order delete failed:', error);
    res.status(500).json({ error: 'অর্ডার মুছে ফেলা যায়নি। আবার চেষ্টা করুন।' });
  }
});

// ---------- Visitors ----------

adminRouter.delete('/visitors', (req, res) => {
  db.exec('DELETE FROM visitors');
  broadcast('visitors');
  res.json({ ok: true });
});

// ---------- Notifications ----------

adminRouter.put('/notifications/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE read = 0').run();
  broadcast('notifications');
  res.json({ ok: true });
});

adminRouter.put('/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(req.params.id);
  broadcast('notifications');
  res.json({ ok: true });
});

adminRouter.delete('/notifications/:id', (req, res) => {
  db.prepare('DELETE FROM notifications WHERE id = ?').run(req.params.id);
  broadcast('notifications');
  res.json({ ok: true });
});

// ---------- Backup & restore ----------

adminRouter.get('/backup', (req, res) => {
  const backup = exportBackup();
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="aponjon-backup-${stamp}.json"`);
  res.send(JSON.stringify(backup, null, 2));
});

adminRouter.post('/restore', (req, res) => {
  try {
    restoreBackup(req.body);
    broadcast('restore');
    broadcast('products');
    broadcast('settings');
    broadcast('orders');
    res.json({ ok: true, counts: getAdminData().products.length });
  } catch (error) {
    res.status(400).json({ error: error.message || 'ব্যাকআপ রিস্টোর করা যায়নি।' });
  }
});
