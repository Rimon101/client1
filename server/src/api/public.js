import express from 'express';
import {
  addNotification,
  compactOrderItems,
  db,
  getSettings,
  newOrderId,
  now,
  orderFromRow,
  productFromRow,
  uid,
} from '../db.js';
import { getStoreResponse, localDateKey } from './helpers.js';
import { optionalUser, createRateLimiter } from '../auth.js';
import { broadcast } from '../sse.js';
import { sendNtfy, formatTaka } from '../notify.js';
import { PAYMENT_LABELS } from '../defaults.js';

export const publicRouter = express.Router();

const orderLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 12,
  message: 'অনেকবার অর্ডার করার চেষ্টা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।',
});
const complaintLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 6,
  message: 'অনেকবার অভিযোগ জমা দেওয়া হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
});
const visitorLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
});
const trackLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 40,
});
const couponLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30 });

const PAYMENT_METHOD_IDS = new Set(['cod', 'bkash', 'nagad', 'rocket', 'card']);

const clean = (value, max = 300) =>
  String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);

const normalizePhone = (value) => {
  let phone = String(value || '').replace(/[^\d]/g, '');
  if (phone.startsWith('880')) phone = phone.slice(3);
  else if (phone.startsWith('88')) phone = phone.slice(2);
  return phone;
};

function computeCoupon(code, subtotal) {
  if (!code) return { valid: false, error: null, coupon: null, discount: 0 };
  const coupon = db
    .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1')
    .get(String(code).trim().toUpperCase());
  if (!coupon) {
    return { valid: false, error: 'কুপন কোডটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।', coupon: null, discount: 0 };
  }
  if (Number(subtotal) < Number(coupon.min_order)) {
    return {
      valid: false,
      error: `এই কুপনের জন্য সর্বনিম্ন অর্ডার ৳${Number(coupon.min_order).toLocaleString('en-US')}`,
      coupon: null,
      discount: 0,
    };
  }
  let discount =
    coupon.discount_type === 'percent'
      ? (Number(subtotal) * Number(coupon.value)) / 100
      : Number(coupon.value);
  discount = Math.min(Math.max(Math.round(discount), 0), Number(subtotal));
  return {
    valid: true,
    error: null,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discountType: coupon.discount_type,
      value: coupon.value,
      minOrder: coupon.min_order,
    },
    discount,
  };
}

publicRouter.get('/store', (req, res) => {
  const cached = getStoreResponse();
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=45');
  res.setHeader('ETag', cached.etag);
  if (req.fresh) return res.status(304).end();
  res.type('application/json; charset=utf-8').send(cached.json);
});

publicRouter.get('/coupons/validate', couponLimiter, (req, res) => {
  const code = clean(req.query.code, 40).toUpperCase();
  const subtotal = Number(req.query.subtotal) || 0;
  if (!code) return res.status(400).json({ error: 'কুপন কোড লিখুন।' });
  const result = computeCoupon(code, subtotal);
  if (!result.valid) return res.status(400).json({ error: result.error });
  res.json({ code: result.coupon.code, discount: result.discount, coupon: result.coupon });
});

publicRouter.post('/visitors', visitorLimiter, (req, res) => {
  const timestamp = now();
  const dateKey = localDateKey();
  const device = req.body?.device === 'মোবাইল' ? 'মোবাইল' : 'ডেস্কটপ';
  const page = clean(req.body?.page, 80) || 'হোম স্টোর';
  let referrer = clean(req.body?.referrer, 120) || 'সরাসরি ভিজিট';
  if (!/^https?:\/\//i.test(referrer) && referrer !== 'সরাসরি ভিজিট') {
    referrer = referrer.slice(0, 40);
  }
  db.prepare(
    'INSERT INTO visitors(id, created_at, date_key, device, page, referrer) VALUES(?, ?, ?, ?, ?, ?)',
  ).run(uid('vis'), timestamp, dateKey, device, page, referrer);
  const count = db.prepare('SELECT COUNT(*) AS c FROM visitors').get().c;
  if (count > 5000) {
    db.prepare(
      'DELETE FROM visitors WHERE id IN (SELECT id FROM visitors ORDER BY created_at ASC LIMIT 500)',
    ).run();
  }
  broadcast('visitors');
  res.status(201).json({ ok: true });
});

publicRouter.post('/orders', orderLimiter, optionalUser, async (req, res) => {
  const settings = getSettings();
  const body = req.body || {};
  const customerName = clean(body.customerName, 80);
  const phone = normalizePhone(body.phone);
  const address = clean(body.address, 300);
  const area = body.area === 'outside' ? 'outside' : 'dhaka';
  const paymentMethod = clean(body.paymentMethod, 20) || 'cod';
  const note = clean(body.note, 300);
  const couponCode = clean(body.couponCode, 40).toUpperCase();
  const items = Array.isArray(body.items) ? body.items : [];

  if (customerName.length < 2) {
    return res.status(400).json({ error: 'দয়া করে আপনার পুরো নাম লিখুন।' });
  }
  if (!/^01[3-9]\d{8}$/.test(phone)) {
    return res.status(400).json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।' });
  }
  if (address.length < 5) {
    return res.status(400).json({ error: 'দয়া করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।' });
  }
  if (!items.length) {
    return res.status(400).json({ error: 'আপনার কার্ট খালি।' });
  }
  if (items.length > 50) {
    return res.status(400).json({ error: 'একসাথে সর্বোচ্চ ৫০ ধরনের পণ্য অর্ডার করা যাবে।' });
  }
  if (
    !PAYMENT_METHOD_IDS.has(paymentMethod) ||
    settings.enabledPayments?.[paymentMethod] !== true
  ) {
    return res.status(400).json({ error: 'এই পেমেন্ট মাধ্যমটি বর্তমানে চালু নেই।' });
  }

  const resolved = [];
  const stockByProduct = new Map();
  for (const raw of items) {
    const product = db
      .prepare('SELECT * FROM products WHERE id = ? AND active = 1')
      .get(String(raw?.productId || ''));
    if (!product) {
      return res.status(400).json({ error: 'কিছু পণ্য পাওয়া যাচ্ছে না। কার্ট রিফ্রেশ করুন।' });
    }
    const qty = Math.max(1, Math.min(99, Math.floor(Number(raw?.quantity) || 1)));
    const color = clean(raw?.color, 40) || 'White';
    resolved.push({ product: productFromRow(product), quantity: qty, color });
    const current = stockByProduct.get(product.id);
    stockByProduct.set(product.id, {
      product,
      quantity: (current?.quantity || 0) + qty,
    });
  }

  // The cart keys lines by product + color, so the same product can appear
  // multiple times. Validate the combined quantity against stock.
  for (const entry of stockByProduct.values()) {
    if (entry.product.stock <= 0) {
      return res.status(409).json({ error: `"${entry.product.name}" বর্তমানে স্টকে নেই।` });
    }
    if (entry.quantity > entry.product.stock) {
      return res.status(409).json({
        error: `"${entry.product.name}" এর স্টকে মাত্র ${entry.product.stock} পিস আছে।`,
      });
    }
  }

  const subtotal = resolved.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const allFreeDelivery = resolved.every((item) => item.product.freeDelivery);
  const deliveryFee = allFreeDelivery
    ? 0
    : area === 'dhaka'
      ? Number(settings.dhakaDeliveryFee) || 0
      : Number(settings.outsideDeliveryFee) || 0;
  let discount = 0;
  let appliedCoupon = '';
  if (couponCode) {
    const result = computeCoupon(couponCode, subtotal);
    if (!result.valid) return res.status(400).json({ error: result.error });
    discount = result.discount;
    appliedCoupon = result.coupon.code;
  }
  const total = Math.max(0, Math.round(subtotal + deliveryFee - discount));
  const id = newOrderId();
  const timestamp = now();
  const history = [{ status: 'অর্ডার গ্রহণ', at: timestamp }];
  const itemSnapshots = compactOrderItems(
    resolved.map((item) => ({
      productId: item.product.id,
      name: item.product.name,
      price: item.product.price,
      quantity: item.quantity,
      color: item.color,
      image: item.product.image,
      freeDelivery: item.product.freeDelivery,
    })),
  );
  const paymentStatus = paymentMethod === 'cod' ? 'cod' : 'pending';

  try {
    db.exec('BEGIN IMMEDIATE');
    db.prepare(
      `INSERT INTO orders (
        id, user_id, customer_name, phone, address, area, items, subtotal,
        delivery_fee, discount, coupon_code, total, payment_method,
        payment_status, status, note, history, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.userId || null,
      customerName,
      phone,
      address,
      area,
      JSON.stringify(itemSnapshots),
      subtotal,
      deliveryFee,
      discount,
      appliedCoupon,
      total,
      paymentMethod,
      paymentStatus,
      'অর্ডার গ্রহণ',
      note,
      JSON.stringify(history),
      timestamp,
      timestamp,
    );
    const updateStock = db.prepare(
      'UPDATE products SET stock = stock - ?, sold = sold + ? WHERE id = ? AND stock >= ?',
    );
    for (const entry of stockByProduct.values()) {
      const info = updateStock.run(
        entry.quantity,
        entry.quantity,
        entry.product.id,
        entry.quantity,
      );
      if (!info.changes) {
        const conflict = new Error(
          `"${entry.product.name}" এর স্টক ইতিমধ্যে পরিবর্তন হয়েছে। কার্ট রিফ্রেশ করুন।`,
        );
        conflict.status = 409;
        throw conflict;
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* noop */
    }
    if (error.status === 409) return res.status(409).json({ error: error.message });
    console.error('Order creation failed:', error);
    return res.status(500).json({ error: 'অর্ডার সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।' });
  }

  addNotification({
    type: 'order',
    title: `নতুন অর্ডার এসেছে (#${id})`,
    message: `${customerName} (${phone}) · ${formatTaka(total)} · ${PAYMENT_LABELS[paymentMethod] || paymentMethod}`,
    orderId: id,
  });
  // The public SSE stream is unauthenticated; an order id is a tracking
  // secret, so broadcast only the change signal.
  broadcast('orders');

  const order = orderFromRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
  sendNtfy(settings, {
    title: `নতুন অর্ডার #${id}`,
    message: `${customerName} (${phone})\n${formatTaka(total)} · ${PAYMENT_LABELS[paymentMethod] || paymentMethod}\n${itemSnapshots.map((i) => `${i.name} × ${i.quantity}`).join(', ')}`,
    orderId: id,
  }).catch(() => {});

  res.status(201).json({
    order,
    payment: {
      method: paymentMethod,
      label: PAYMENT_LABELS[paymentMethod] || paymentMethod,
      status: paymentStatus,
      wallet:
        paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'rocket'
          ? settings.merchantWallets?.[paymentMethod] || ''
          : '',
    },
  });
});

publicRouter.get('/orders/track/:id', trackLimiter, (req, res) => {
  const id = clean(req.params.id, 40).toUpperCase();
  if (!id) return res.status(400).json({ error: 'অর্ডার আইডি দিন।' });
  const row = db.prepare('SELECT * FROM orders WHERE UPPER(id) = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'এই অর্ডার আইডি দিয়ে কোনো অর্ডার পাওয়া যায়নি।' });
  }
  const order = orderFromRow(row);
  const maskedPhone = order.phone.replace(/^(01\d{2})\d{4}(\d{2})$/, '$1****$2');
  res.json({
    order: {
      id: order.id,
      customerName: order.customerName,
      phone: maskedPhone,
      address: order.address.length > 12 ? `${order.address.slice(0, 12)}…` : order.address,
      area: order.area,
      items: order.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        color: item.color,
        price: item.price,
        image: item.image,
      })),
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      discount: order.discount,
      total: order.total,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      history: order.history,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
  });
});

publicRouter.get('/orders/lookup/:id', trackLimiter, (req, res) => {
  const id = clean(req.params.id, 40).toUpperCase();
  const row = db.prepare('SELECT * FROM orders WHERE UPPER(id) = ?').get(id);
  if (!row) return res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি।' });
  const order = orderFromRow(row);
  res.json({ id: order.id, status: order.status });
});

publicRouter.post('/complaints', complaintLimiter, (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const message = clean(req.body?.message, 1200);
  const orderId = clean(req.body?.orderId, 40).toUpperCase();
  if (!/^01[3-9]\d{8}$/.test(phone)) {
    return res.status(400).json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।' });
  }
  if (message.length < 5) {
    return res.status(400).json({ error: 'অনুগ্রহ করে আপনার সমস্যাটি বিস্তারিত লিখুন।' });
  }
  const id = uid('cmp');
  const timestamp = now();
  db.prepare(
    'INSERT INTO complaints(id, order_id, phone, message, status, created_at) VALUES(?, ?, ?, ?, ?, ?)',
  ).run(id, orderId, phone, message, 'new', timestamp);
  addNotification({
    type: 'complaint',
    title: 'নতুন কাস্টমার অভিযোগ',
    message: `${phone}${orderId ? ` · ${orderId}` : ''} · ${message.slice(0, 90)}`,
    orderId,
  });
  broadcast('complaints');
  res.status(201).json({
    ok: true,
    complaint: { id, orderId, phone, message, status: 'new', createdAt: timestamp },
  });
});
