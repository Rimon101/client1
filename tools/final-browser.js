const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const base = process.env.BASE_URL || 'http://localhost:3000';
const out = 'E:\\Client1\\captures\\local';
const log = (...args) => console.log(...args);
const assert = (condition, message) => {
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`);
  log('OK', message);
};

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });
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
    errors.push(`REQFAIL: ${request.method()} ${request.url()} ${request.failure()?.errorText}`);
  });

  await page.goto(`${base}/#home`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1300);
  assert((await page.locator('#products article').count()) === 8, 'home renders 8 products');
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(bodyBg === 'rgb(246, 245, 241)', 'Tailwind styles are applied');
  assert(
    await page.locator('img[src="/assets/banners/banner-1.jpg"]').first().isVisible(),
    'hero banner is visible',
  );
  await page.screenshot({ path: path.join(out, 'final-home.png'), fullPage: true });

  await page.locator('#products article button[aria-label$="দেখুন"]').first().click();
  await page.waitForTimeout(500);
  assert(await page.getByRole('dialog').count(), 'product modal opens');
  assert(
    await page.locator('div[role="dialog"] button').filter({ hasText: 'কার্টে যোগ করুন' }).count(),
    'product modal has an add-to-cart action',
  );
  await page.screenshot({ path: path.join(out, 'final-product-modal.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  await page.goto(`${base}/#admin`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  assert(await page.locator('input[placeholder="পিন লিখুন"]').count(), 'admin login is locked');
  await page.locator('input[placeholder="পিন লিখুন"]').fill('1234');
  await page.locator('button[type="submit"]').filter({ hasText: 'প্রবেশ করুন' }).click();
  await page.waitForTimeout(1800);
  assert(await page.getByRole('heading', { name: 'Dashboard' }).count(), 'admin dashboard loads');
  assert(await page.locator('aside nav button').count() >= 11, 'admin sidebar is complete');
  await page.screenshot({ path: path.join(out, 'final-admin.png'), fullPage: true });

  await browser.close();
  fs.writeFileSync(path.join(out, 'final-browser-errors.txt'), errors.join('\n'), 'utf8');
  log('ERRORS', errors.length);
  errors.forEach((error) => log(error));
  log('FINAL BROWSER DONE');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
