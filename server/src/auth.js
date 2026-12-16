import crypto from 'node:crypto';
import { db, sessionSecret } from './db.js';

const ADMIN_COOKIE = 'aponjon_admin';
const USER_COOKIE = 'aponjon_user';
const ADMIN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const USER_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function sign(value) {
  return crypto.createHmac('sha256', sessionSecret()).update(value).digest('base64url');
}

function encode(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

function decode(token) {
  if (!token || !token.includes('.')) return null;
  const [body, signature] = token.split('.');
  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

const cookieOptions = (maxAge) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.COOKIE_SECURE === '1',
  path: '/',
  maxAge,
});

export function setAdminSession(res) {
  const token = encode({ sub: 'admin', exp: Date.now() + ADMIN_MAX_AGE });
  res.cookie(ADMIN_COOKIE, token, cookieOptions(ADMIN_MAX_AGE));
}

export function clearAdminSession(res) {
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
}

export function getAdminSession(req) {
  const payload = decode(req.cookies?.[ADMIN_COOKIE]);
  // Customer tokens share the same signer, so the role claim is mandatory.
  return payload?.sub === 'admin' ? payload : null;
}

export function requireAdmin(req, res, next) {
  if (!getAdminSession(req)) {
    return res.status(401).json({ error: 'অনুমতি নেই। অনুগ্রহ করে আবার লগইন করুন।' });
  }
  req.admin = { id: 'admin' };
  next();
}

export function setUserSession(res, userId) {
  const token = encode({ sub: 'user', id: userId, exp: Date.now() + USER_MAX_AGE });
  res.cookie(USER_COOKIE, token, cookieOptions(USER_MAX_AGE));
}

export function clearUserSession(res) {
  res.clearCookie(USER_COOKIE, { path: '/' });
}

export function getUserSession(req) {
  const payload = decode(req.cookies?.[USER_COOKIE]);
  if (!payload || payload.sub !== 'user') return null;
  return payload;
}

function userStatus(id) {
  if (!id) return null;
  return db.prepare('SELECT status FROM users WHERE id = ?').get(id)?.status ?? null;
}

export function requireUser(req, res, next) {
  const payload = getUserSession(req);
  if (!payload) return res.status(401).json({ error: 'অনুগ্রহ করে লগইন করুন।' });
  const status = userStatus(payload.id);
  if (!status) return res.status(401).json({ error: 'অনুগ্রহ করে আবার লগইন করুন।' });
  if (status === 'blocked') {
    return res.status(403).json({ error: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে।' });
  }
  req.userId = payload.id;
  next();
}

export function optionalUser(req, res, next) {
  const payload = getUserSession(req);
  if (!payload) {
    req.userId = null;
    return next();
  }
  const status = userStatus(payload.id);
  if (!status) return res.status(401).json({ error: 'অনুগ্রহ করে আবার লগইন করুন।' });
  if (status === 'blocked') {
    return res.status(403).json({ error: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে।' });
  }
  req.userId = payload.id;
  next();
}

export function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, entry] of hits) {
      if (entry.first < cutoff) hits.delete(key);
    }
  }, Math.max(windowMs, 60000));
  cleanup.unref?.();

  const limiter = (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const t = Date.now();
    let entry = hits.get(key);
    if (!entry || t - entry.first > windowMs) {
      entry = { first: t, count: 0 };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.first + windowMs - t) / 1000));
      return res.status(429).json({
        error: message || 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      });
    }
    next();
  };

  // A successful sign-in must not eat into the brute-force budget, otherwise
  // repeated legitimate logins end up locking the correct PIN out.
  limiter.reset = (req) => {
    hits.delete(req.ip || req.socket?.remoteAddress || 'unknown');
  };

  return limiter;
}
