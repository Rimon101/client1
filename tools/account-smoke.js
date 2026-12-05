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
  fs.mkdirSync(out, { recursive: true });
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

  const suffix = String(Date.now()).slice(-8);
  const phone11 = `018${suffix}`;
  const phone10 = phone11.slice(1);
  const customerName = `টেস্ট ক্রেতা ${suffix.slice(-4)}`;
  const password = 'test1234';

  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1200);

  // Create a customer record from the admin API, then log in to that account
  // through the storefront form. First login sets the password with the saved name.
  let result = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin: '1234' }),
  });
  assert(result.status === 200, 'admin API login for fixture setup');

  result = await api('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ name: customerName, phone: phone11 }),
  });
  assert(result.status === 201, 'admin creates customer for account test');
  assert(result.body.user.phone === phone10, 'admin stores canonical 10-digit customer phone');
  const userId = result.body.user.id;

  await page.goto(`${base}/#login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const loginForm = page.locator('form').filter({ hasText: 'লগইন করুন' }).first();
  await loginForm.locator('input[placeholder="আপনার নাম লিখুন"]').fill(customerName);
  await loginForm.locator('input[placeholder="1XXXXXXXXX"]').fill(phone10);
  await loginForm.locator('input[placeholder="পাসওয়ার্ড দিন"]').fill(password);
  await loginForm.locator('input[placeholder="পুনরায় পাসওয়ার্ড লিখুন"]').fill(password);
  await loginForm.locator('button[type="submit"]').click();
  await page.waitForTimeout(1500);

  let me = await api('/api/auth/me');
  assert(me.body.user?.id === userId, 'customer account is logged in');
  assert((await page.locator('body').innerText()).includes(`+880${phone10}`), 'account page shows +880 number');
  await page.screenshot({ path: path.join(out, 'account-logged-in.png'), fullPage: true });

  // Sign out, then sign back in with the password set on first login.
  await page.getByRole('button', { name: 'লগআউট' }).click();
  await page.waitForTimeout(900);
  me = await api('/api/auth/me');
  assert(!me.body.user, 'customer logout clears the session');

  await page.goto(`${base}/#login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const secondForm = page.locator('form').filter({ hasText: 'লগইন করুন' }).first();
  await secondForm.locator('input[placeholder="1XXXXXXXXX"]').fill(phone10);
  await secondForm.locator('input[placeholder="পাসওয়ার্ড দিন"]').fill(password);
  await secondForm.locator('input[placeholder="পুনরায় পাসওয়ার্ড লিখুন"]').fill(password);
  await secondForm.locator('button[type="submit"]').click();
  await page.waitForTimeout(1500);
  me = await api('/api/auth/me');
  assert(me.body.user?.id === userId, 'customer can sign back in with the saved password');

  // Place an order while logged in and confirm it is linked to the account.
  await page.goto(`${base}/#home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  await page.locator('#products article button[aria-label$="দেখুন"]').first().click();
  await page.waitForTimeout(500);
  await page.locator('div[role="dialog"] button').filter({ hasText: 'কার্টে যোগ করুন' }).first().click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.locator('button[aria-label^="কার্টে"]').first().click();
  await page.waitForTimeout(600);
  await page.locator('button:visible').filter({ hasText: 'চেকআউট করুন' }).first().click();
  await page.waitForTimeout(600);

  const checkout = page.locator('div[aria-label="চেকআউট"]');
  await checkout.locator('input[placeholder="আপনার নাম লিখুন"]').fill(customerName);
  await checkout.locator('input[placeholder="01XXXXXXXXX"]').fill(phone11);
  await checkout.locator('textarea:visible').first().fill('বাসা ৯, রোড ৩, উত্তরা, ঢাকা');
  await checkout.locator('button[type="submit"]').click();
  await page.waitForTimeout(1800);

  const successText = await page.locator('body').innerText();
  const orderMatch = successText.match(/AJ-[A-Z0-9]{8}/);
  assert(!!orderMatch, 'logged-in checkout creates an order');
  const orderId = orderMatch[0];
  log('ORDER', orderId);
  await page.screenshot({ path: path.join(out, 'account-checkout-success.png'), fullPage: true });

  const adminData = await api('/api/admin/data');
  const order = adminData.body.orders.find((item) => item.id === orderId);
  assert(!!order, 'admin sees the new customer order');
  assert(order.userId === userId, 'new order is linked to the signed-in customer');
  assert(order.phone === phone11, 'order keeps the 11-digit delivery phone');

  await page
    .locator('div[aria-label="অর্ডার নিশ্চিত হয়েছে"] button[aria-label="সফল অর্ডার উইন্ডো বন্ধ করুন"]')
    .click();
  await page.waitForTimeout(500);
  assert(!(await page.locator('div[aria-label="অর্ডার নিশ্চিত হয়েছে"]').count()), 'success modal closes');

  await page.goto(`${base}/#account`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  const accountText = await page.locator('body').innerText();
  assert(accountText.includes(orderId), 'customer account lists the new order');
  assert(
    !accountText.includes('এখনও কোনো অর্ডার করা হয়নি'),
    'account list is not showing the empty state',
  );
  await page.screenshot({ path: path.join(out, 'account-orders.png'), fullPage: true });

  fs.writeFileSync(path.join(out, 'account-smoke-errors.txt'), errors.join('\n'), 'utf8');
  log('ERRORS', errors.length);
  errors.forEach((error) => log(error));
  await browser.close();
  log('ACCOUNT SMOKE DONE');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
