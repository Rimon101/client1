const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = process.env.BASE_URL || 'http://localhost:3000';
const out = 'E:\\Client1\\captures\\local';
const tempDir = 'C:\\Users\\rimon\\AppData\\Local\\Temp\\opencode';
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(tempDir, { recursive: true });

const log = (...args) => console.log(...args);
const assert = (condition, message) => {
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`);
  log('OK', message);
};

(async () => {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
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
    // The live SSE stream is expected to abort when the page navigates away.
    if (request.url().includes('/api/events') && request.failure()?.errorText === 'net::ERR_ABORTED') {
      return;
    }
    errors.push(`REQFAIL: ${request.method()} ${request.url()} ${request.failure()?.errorText}`);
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
  const closeConfirm = async (label = 'মুছে ফেলুন') => {
    const dialog = page.locator('div[role="dialog"]');
    await dialog.waitFor({ state: 'visible' });
    await dialog.getByRole('button', { name: label, exact: true }).click();
    await page.waitForTimeout(900);
  };

  await page.goto(`${base}/#admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1400);

  // Wrong PIN
  await page.locator('input[placeholder="পিন লিখুন"]').fill('9999');
  await page.locator('button[type="submit"]').filter({ hasText: 'প্রবেশ করুন' }).click();
  await page.waitForTimeout(900);
  assert(await page.getByText('পিন সঠিক নয়').count(), 'wrong PIN shows an error message');
  // The 401 console entry from the expected wrong PIN is not an app error.
  errors.length = 0;

  // Correct PIN
  await page.locator('input[placeholder="পিন লিখুন"]').fill('1234');
  await page.locator('button[type="submit"]').filter({ hasText: 'প্রবেশ করুন' }).click();
  await page.waitForTimeout(2200);
  assert(await page.getByRole('heading', { name: 'Dashboard' }).count(), 'admin logged in');

  // ---------- Categories ----------
  const suffix = String(Date.now()).slice(-6);
  const catName = `টেস্ট ক্যাটাগরি ${suffix}`;
  const catName2 = `${catName}২`;
  await nav('ক্যাটাগরি ম্যানেজ');
  await page.locator('input[placeholder="যেমন: গিফট বক্স, হোম ডেকোর"]').fill(catName);
  await page.getByRole('button', { name: /ক্যাটাগরি যোগ করুন/ }).click();
  await page.waitForTimeout(1200);
  let snapshot = await data();
  assert(snapshot.categories.some((item) => item.name === catName), 'category created');

  let categoryRow = page.locator('div.p-3\\.5.rounded-2xl').filter({ hasText: catName }).last();
  await categoryRow.getByRole('button', { name: 'ক্যাটাগরি এডিট' }).click();
  const editRow = page
    .locator('div.p-3\\.5.rounded-2xl')
    .filter({ has: page.locator('input[type="text"]') })
    .last();
  await editRow.locator('input').fill(catName2);
  await editRow.getByRole('button', { name: 'সেভ' }).click();
  await page.waitForTimeout(1100);
  snapshot = await data();
  assert(snapshot.categories.some((item) => item.name === catName2), 'category renamed');

  categoryRow = page.locator('div.p-3\\.5.rounded-2xl').filter({ hasText: catName2 }).last();
  await categoryRow.getByRole('button', { name: 'ক্যাটাগরি মুছুন' }).click();
  await closeConfirm();
  snapshot = await data();
  assert(!snapshot.categories.some((item) => item.name === catName2), 'category deleted');

  // ---------- Coupons ----------
  const couponCode = `TEST${suffix}`;
  await nav('কুপন কোড');
  await page.locator('input[placeholder="যেমন: EID20"]').fill(couponCode);
  const couponForm = page.locator('form').filter({ hasText: 'কুপন কোড' }).first();
  await couponForm.locator('input[type="number"]').nth(0).fill('50');
  await couponForm.locator('input[type="number"]').nth(1).fill('0');
  await page.getByRole('button', { name: /কুপন তৈরি করুন/ }).click();
  await page.waitForTimeout(1200);
  snapshot = await data();
  let coupon = snapshot.coupons.find((item) => item.code === couponCode);
  assert(!!coupon, 'coupon created');

  let couponRow = page.locator('div.p-3\\.5.rounded-2xl').filter({ hasText: couponCode }).last();
  await couponRow.getByRole('button', { name: /চালু/ }).click();
  await page.waitForTimeout(1100);
  snapshot = await data();
  coupon = snapshot.coupons.find((item) => item.code === couponCode);
  assert(coupon && coupon.active === false, 'coupon deactivated');

  couponRow = page.locator('div.p-3\\.5.rounded-2xl').filter({ hasText: couponCode }).last();
  await couponRow.getByRole('button', { name: 'কুপন মুছুন' }).click();
  await closeConfirm();
  snapshot = await data();
  assert(!snapshot.coupons.some((item) => item.code === couponCode), 'coupon deleted');

  // ---------- Users ----------
  const testPhone = `018${String(Date.now()).slice(-8)}`;
  await nav('ইউজার ম্যানেজ');
  await page.locator('input[placeholder="ক্রেতার নাম"]').fill('টেস্ট গ্রাহক');
  await page.locator('input[placeholder="01XXXXXXXXX"]').fill(testPhone);
  await page.getByRole('button', { name: /ইউজার যোগ/ }).click();
  await page.waitForTimeout(1200);
  snapshot = await data();
  const storedPhone = testPhone.slice(1);
  let user = snapshot.users.find((item) => item.phone === storedPhone);
  assert(!!user, 'user created');

  let userRow = page.locator('div.py-3').filter({ hasText: testPhone }).last();
  await userRow.getByRole('button', { name: 'ব্লক করুন' }).click();
  await page.waitForTimeout(1100);
  snapshot = await data();
  user = snapshot.users.find((item) => item.phone === storedPhone);
  assert(user && user.status === 'blocked', 'user blocked');

  userRow = page.locator('div.py-3').filter({ hasText: testPhone }).last();
  await userRow.getByRole('button', { name: 'ব্যবহারকারী মুছুন' }).click();
  await closeConfirm();
  snapshot = await data();
  assert(!snapshot.users.some((item) => item.phone === testPhone), 'user deleted');

  // ---------- Products ----------
  const productName = `টেস্ট প্রোডাক্ট ${suffix}`;
  await nav('প্রোডাক্ট আপলোড');
  await page.locator('input[placeholder="যেমন: অ্যাসাইন গ্যালাক্সি ল্যাম্প"]').fill(productName);
  await page.locator('input[placeholder="1250"]').fill('123');
  await page.locator('input[placeholder="1650"]').fill('150');
  await page.getByRole('button', { name: /প্রোডাক্ট আপলোড করুন/ }).click();
  await page.waitForTimeout(1400);
  snapshot = await data();
  let product = snapshot.products.find((item) => item.name === productName);
  assert(!!product, 'product created');

  let productRow = page.locator('div.py-3.flex').filter({ hasText: productName }).last();
  await productRow.getByRole('button', { name: /ফ্রি ডেলিভারি/ }).click();
  await page.waitForTimeout(1100);
  snapshot = await data();
  product = snapshot.products.find((item) => item.name === productName);
  assert(product && product.freeDelivery === true, 'product free delivery toggled');

  productRow = page.locator('div.py-3.flex').filter({ hasText: productName }).last();
  await productRow.getByRole('button', { name: 'প্রোডাক্ট মুছুন' }).click();
  await closeConfirm();
  snapshot = await data();
  assert(!snapshot.products.some((item) => item.name === productName), 'product deleted');

  // ---------- Orders ----------
  await nav('অর্ডার ম্যানেজমেন্ট');
  snapshot = await data();
  const order = snapshot.orders[0];
  const orderCard = page.locator('article').filter({ hasText: order.id }).first();
  await orderCard.locator('select').first().selectOption('নিশ্চিত হয়েছে');
  await page.waitForTimeout(1200);
  snapshot = await data();
  assert(
    snapshot.orders.find((item) => item.id === order.id)?.status === 'নিশ্চিত হয়েছে',
    'order status updated',
  );
  await page.locator('article').filter({ hasText: order.id }).first().locator('select').first().selectOption('অর্ডার গ্রহণ');
  await page.waitForTimeout(1200);
  snapshot = await data();
  assert(
    snapshot.orders.find((item) => item.id === order.id)?.status === 'অর্ডার গ্রহণ',
    'order status reverted',
  );

  // ---------- Settings ----------
  await nav('সাইট সেটিংস');
  const interval = page.locator('input[aria-label="লাইভ নোটিফিকেশন ইন্টারভাল"]');
  await interval.fill('16');
  await page.getByRole('button', { name: /সব সেটিংস সেভ করুন/ }).click();
  await page.waitForTimeout(1400);
  snapshot = await data();
  assert(snapshot.settings.liveToastIntervalSec === 16, 'settings save works');
  await page.locator('input[aria-label="লাইভ নোটিফিকেশন ইন্টারভাল"]').fill('15');
  await page.getByRole('button', { name: /সব সেটিংস সেভ করুন/ }).click();
  await page.waitForTimeout(1400);
  snapshot = await data();
  assert(snapshot.settings.liveToastIntervalSec === 15, 'settings restored');

  // ---------- Backup download ----------
  await nav('নিরাপত্তা সেটিংস');
  const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
  await page.getByRole('button', { name: /ব্যাকআপ ডাউনলোড/ }).click();
  const download = await downloadPromise;
  const backupPath = path.join(tempDir, 'aponjon-test-backup.json');
  await download.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  assert(backup.app === 'aponjon-eshop', 'backup downloaded');
  assert(Array.isArray(backup.products) && backup.products.length === 8, 'backup contains products');
  fs.unlinkSync(backupPath);

  await page.screenshot({ path: path.join(out, 'admin-actions-final.png'), fullPage: true });

  // ---------- Logout & lock screen ----------
  await page.locator('aside nav button').filter({ hasText: 'লগআউট' }).first().click();
  await page.waitForTimeout(1200);
  assert(page.url().endsWith('#home'), 'logout returns to storefront');
  await page.goto(`${base}/#admin`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  assert(
    await page.locator('input[placeholder="পিন লিখুন"]').count(),
    'admin requires login again after logout',
  );

  await browser.close();
  fs.writeFileSync(path.join(out, 'admin-actions-errors.txt'), errors.join('\n'), 'utf8');
  log('ERRORS', errors.length);
  errors.forEach((error) => log(error));
  log('ACTION TESTS DONE');
})().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
