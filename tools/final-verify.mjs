const base = process.env.BASE_URL || 'http://localhost:3000';
const clean = process.argv.includes('--clean');

const fail = (message) => {
  throw new Error(message);
};
const assert = (condition, message) => {
  if (!condition) fail(message);
  console.log('OK', message);
};

const json = async (path, options = {}, cookie = '') => {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(`${base}${path}`, { ...options, headers });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { response, body };
};

const health = await json('/api/health');
assert(health.response.status === 200 && health.body.ok, 'health endpoint responds');
assert(
  health.response.headers.get('cache-control') === 'no-store',
  'API responses are marked no-store',
);

const store = await json('/api/store');
assert(store.response.status === 200, 'store API responds');
assert(store.body.products.length === 8, '8 seeded products are present');
assert(store.body.categories.length === 3, '3 seeded categories are present');
assert(store.body.coupons.length === 2, '2 seeded coupons are present');
assert(store.body.banners.length === 2, '2 seeded banners are present');
assert(!('mobileNotifyTopic' in store.body.settings), 'private ntfy topic is not public');

const coupon = await json('/api/coupons/validate?code=APONJON10&subtotal=3600');
assert(coupon.response.status === 200 && coupon.body.discount === 360, 'coupon validation works');

const html = await fetch(`${base}/`);
const htmlText = await html.text();
assert(html.status === 200 && htmlText.includes('<div id="root">'), 'built storefront HTML is served');
assert(/\/assets\/index-[A-Za-z0-9_-]+\.js/.test(htmlText), 'built JavaScript bundle is referenced');

const login = await json('/api/admin/login', {
  method: 'POST',
  body: JSON.stringify({ pin: '1234' }),
});
assert(login.response.status === 200, 'seeded admin PIN 1234 works');
const cookie = (login.response.headers.getSetCookie?.() || [])
  .map((value) => value.split(';')[0])
  .join('; ');
assert(!!cookie, 'admin session cookie is set');

const admin = await json('/api/admin/data', {}, cookie);
assert(admin.response.status === 200, 'admin data is authenticated');
assert(admin.body.products.length === 8, 'admin has all seeded products');
assert(admin.body.orders.length === 0, 'database starts with no test orders');
assert(admin.body.users.length === 0, 'database starts with no test users');
assert(admin.body.notifications.length === 0, 'database starts with no test notifications');
assert(
  /^aponjon-eshop-[0-9a-f]{8}$/.test(admin.body.settings.mobileNotifyTopic),
  'a random private ntfy topic was generated',
);
assert(!('adminPin' in admin.body.settings), 'admin PIN is not exposed in settings');

const backup = await json('/api/admin/backup', {}, cookie);
assert(backup.response.status === 200 && backup.body.app === 'aponjon-eshop', 'backup API works');
assert(backup.body.products.length === 8, 'backup contains the seeded catalog');
assert(!('adminPin' in backup.body.settings), 'backup does not contain the admin PIN');

if (clean) {
  const removed = await json('/api/admin/visitors', { method: 'DELETE', body: '{}' }, cookie);
  assert(removed.response.status === 200, 'test visitor data is cleared');
  const after = await json('/api/admin/data', {}, cookie);
  assert(after.body.visitors.length === 0, 'visitor log is empty');
}

await json('/api/admin/logout', { method: 'POST', body: '{}' }, cookie);
console.log(clean ? 'FINAL CLEANUP DONE' : 'FINAL VERIFY DONE');
