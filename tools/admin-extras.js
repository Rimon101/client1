const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = process.env.BASE_URL || 'http://localhost:3000';
const out = 'E:\\Client1\\captures\\local';
const log = (...args) => console.log(...args);
const assert = (condition, message) => {
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`);
  log('OK', message);
};

(async () => {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => {
    errors.push(`PAGEERROR: ${error.message}`);
    log('PAGEERROR', error.message);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`CONSOLE: ${message.text()}`);
      log('CONSOLE', message.text());
    }
  });
  page.on('requestfailed', (request) => {
    if (
      request.url().includes('/api/events') &&
      request.failure()?.errorText === 'net::ERR_ABORTED'
    ) {
      return;
    }
    const line = `REQFAIL: ${request.method()} ${request.url()} ${request.failure()?.errorText}`;
    errors.push(line);
    log(line);
  });

  const api = async (url, options = {}) =>
    page.evaluate(
      async ({ url, options }) => {
        const response = await fetch(url, {
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...options,
        });
        const text = await response.text();
        return { status: response.status, body: text ? JSON.parse(text) : null };
      },
      { url, options },
    );

  const data = async () => (await api('/api/admin/data')).body;
  const nav = async (label) => {
    await page.locator('aside nav button').filter({ hasText: label }).first().click();
    await page.waitForTimeout(700);
  };
  const closeConfirm = async () => {
    const dialog = page.locator('div[role="dialog"]');
    await dialog.waitFor({ state: 'visible' });
    await dialog.getByRole('button', { name: 'মুছে ফেলুন', exact: true }).click();
    await page.waitForTimeout(900);
  };

  await page.goto(`${base}/#admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1200);
  let result = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin: '1234' }),
  });
  assert(result.status === 200, 'admin API login');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  assert(await page.getByRole('heading', { name: 'Dashboard' }).count(), 'admin UI is unlocked');

  // ---------- Banners ----------
  const alt = `টেস্ট ব্যানার ${String(Date.now()).slice(-6)}`;
  await nav('ব্যানার ম্যানেজ');
  await page.locator('input[placeholder="ব্যানার ইমেজ URL বা আপলোড করুন"]').fill('/assets/banners/banner-1.jpg');
  await page.locator('input[placeholder="ব্যানারের বিবরণ (Alt Text)"]').fill(alt);
  await page.getByRole('button', { name: /ব্যানার যুক্ত করুন/ }).click();
  await page.waitForTimeout(1200);
  let snapshot = await data();
  let banner = snapshot.banners.find((item) => item.alt === alt);
  assert(!!banner, 'banner created');

  let bannerRow = page.locator('div.p-2\\.5.rounded-2xl').filter({ hasText: alt }).last();
  await bannerRow.getByRole('button', { name: 'সক্রিয়' }).click();
  await page.waitForTimeout(1000);
  snapshot = await data();
  banner = snapshot.banners.find((item) => item.alt === alt);
  assert(banner && banner.active === false, 'banner deactivated');

  bannerRow = page.locator('div.p-2\\.5.rounded-2xl').filter({ hasText: alt }).last();
  const beforeSort = banner.sort;
  await bannerRow.getByRole('button', { name: 'উপরে সরান' }).click();
  await page.waitForTimeout(1100);
  snapshot = await data();
  banner = snapshot.banners.find((item) => item.alt === alt);
  assert(banner && banner.sort < beforeSort, 'banner reordered');

  bannerRow = page.locator('div.p-2\\.5.rounded-2xl').filter({ hasText: alt }).last();
  await bannerRow.getByRole('button', { name: 'ব্যানার মুছুন' }).click();
  await closeConfirm();
  snapshot = await data();
  assert(!snapshot.banners.some((item) => item.alt === alt), 'banner deleted');

  // ---------- Notifications ----------
  snapshot = await data();
  let unreadBefore = snapshot.notifications.filter((item) => !item.read).length;
  if (unreadBefore === 0) {
    result = await api('/api/complaints', {
      method: 'POST',
      body: JSON.stringify({
        phone: '01712345678',
        message: 'নোটিফিকেশন পরীক্ষার জন্য একটি টেস্ট অভিযোগ।',
      }),
    });
    assert(result.status === 201, 'test complaint creates an unread notification');
    await page.waitForTimeout(1200);
    snapshot = await data();
    unreadBefore = snapshot.notifications.filter((item) => !item.read).length;
  }
  assert(unreadBefore > 0, 'notifications have unread items');
  await page.getByRole('button', { name: 'নোটিফিকেশন' }).click();
  await page.waitForTimeout(1200);
  snapshot = await data();
  assert(snapshot.notifications.every((item) => item.read), 'opening the bell marks notifications read');
  await page.screenshot({ path: path.join(out, 'admin-extras-notifications.png'), fullPage: false });
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'বন্ধ করুন' })
    .click();
  await page.waitForTimeout(300);

  // ---------- Backup restore ----------
  const backup = (await api('/api/admin/backup')).body;
  assert(backup.app === 'aponjon-eshop', 'backup API returns a valid app backup');
  const countsBefore = {
    products: backup.products.length,
    categories: backup.categories.length,
    orders: backup.orders.length,
    users: backup.users.length,
  };
  result = await api('/api/admin/restore', {
    method: 'POST',
    body: JSON.stringify(backup),
  });
  assert(result.status === 200, 'backup restores successfully');
  snapshot = await data();
  assert(snapshot.products.length === countsBefore.products, 'restore keeps all products');
  assert(snapshot.categories.length === countsBefore.categories, 'restore keeps all categories');
  assert(snapshot.orders.length === countsBefore.orders, 'restore keeps all orders');
  assert(snapshot.users.length === countsBefore.users, 'restore keeps all users');

  // ---------- Admin PIN rotation ----------
  result = await api('/api/admin/security/pin', {
    method: 'PUT',
    body: JSON.stringify({ currentPin: '1234', newPin: '5678', confirmPin: '5678' }),
  });
  assert(result.status === 200, 'admin PIN changed');
  await api('/api/admin/logout', { method: 'POST', body: JSON.stringify({}) });

  result = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin: '1234' }),
  });
  assert(result.status === 401, 'old PIN no longer works');
  result = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin: '5678' }),
  });
  assert(result.status === 200, 'new PIN works');

  result = await api('/api/admin/security/pin', {
    method: 'PUT',
    body: JSON.stringify({ currentPin: '5678', newPin: '1234', confirmPin: '1234' }),
  });
  assert(result.status === 200, 'admin PIN restored to default');
  result = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin: '1234' }),
  });
  assert(result.status === 200, 'default PIN works again');

  fs.writeFileSync(path.join(out, 'admin-extras-errors.txt'), errors.join('\n'), 'utf8');
  log('ERRORS', errors.length);
  errors.forEach((error) => log(error));
  await browser.close();
  log('ADMIN EXTRAS DONE');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
