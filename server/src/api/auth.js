import express from 'express';
import crypto from 'node:crypto';
import { db, userFromRow, now, uid } from '../db.js';
import {
  setUserSession,
  clearUserSession,
  getUserSession,
  requireUser,
  createRateLimiter,
} from '../auth.js';
import { orderFromRow } from '../db.js';

export const authRouter = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'অনেকবার লগইন চেষ্টা করা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।',
});

function normalizePhone(value) {
  let phone = String(value || '').replace(/[^\d]/g, '');
  if (phone.startsWith('880')) phone = phone.slice(3);
  else if (phone.startsWith('88')) phone = phone.slice(2);
  else if (phone.startsWith('0') && phone.length === 11) phone = phone.slice(1);
  return phone;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(test, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

authRouter.post('/login', loginLimiter, (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim();
  const confirmPassword = String(req.body?.confirmPassword || '');

  if (!/^1[3-9]\d{8}$/.test(phone)) {
    return res.status(400).json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
  }
  if (confirmPassword && password !== confirmPassword) {
    return res.status(400).json({ error: 'পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মিলছে না।' });
  }

  const existing = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);

  if (!existing) {
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'নতুন অ্যাকাউন্ট খুলতে আপনার নাম লিখুন।' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    const id = uid('usr');
    db.prepare(
      'INSERT INTO users(id, name, phone, email, password_hash, status, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
    ).run(id, name, phone, '', hashPassword(password), 'active', now());
    setUserSession(res, id);
    const user = userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
    return res.json({ user, created: true });
  }

  if (existing.status === 'blocked') {
    return res.status(403).json({ error: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। সাপোর্টে যোগাযোগ করুন।' });
  }

  if (!existing.password_hash) {
    // An account created by the shop owner for offline records. First verified
    // login sets the password, but only when the customer knows the saved name.
    if (!name || (existing.name && name !== existing.name)) {
      return res.status(401).json({
        error: 'এই নম্বরের অ্যাকাউন্টে নাম মিলছে না। দোকানের সাথে যোগাযোগ করুন।',
      });
    }
    db.prepare('UPDATE users SET password_hash = ?, name = ? WHERE id = ?').run(
      hashPassword(password),
      name,
      existing.id,
    );
    setUserSession(res, existing.id);
    return res.json({
      user: userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id)),
      created: false,
    });
  }

  if (!verifyPassword(password, existing.password_hash)) {
    return res.status(401).json({ error: 'পাসওয়ার্ড সঠিক নয়।' });
  }

  if (name && existing.name && name !== existing.name) {
    return res.status(400).json({ error: 'এই মোবাইল নম্বরে অন্য নামে অ্যাকাউন্ট আছে।' });
  }
  if (!existing.name && name) {
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, existing.id);
  }

  setUserSession(res, existing.id);
  const user = userFromRow(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id));
  res.json({ user, created: false });
});

authRouter.post('/logout', (req, res) => {
  clearUserSession(res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  const session = getUserSession(req);
  if (!session) return res.json({ user: null });
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(session.id);
  if (!row) {
    clearUserSession(res);
    return res.json({ user: null });
  }
  res.json({ user: userFromRow(row) });
});

authRouter.get('/orders', requireUser, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(req.userId);
  res.json({ orders: rows.map(orderFromRow) });
});
