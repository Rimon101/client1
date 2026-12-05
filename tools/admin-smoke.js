const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = process.env.BASE_URL || 'http://localhost:3000';
const out = 'E:\\Client1\\captures\\local';
fs.mkdirSync(out, { recursive: true });

const log = (...args) => console.log(...args);

async function snap(page, name, fullPage = true) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage });
  fs.writeFileSync(path.join(out, `${name}.txt`), await page.locator('body').innerText(), 'utf8');
  log('snap', name);
}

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
    errors.push(`REQFAIL: ${request.method()} ${request.url()} ${request.failure()?.errorText}`);
  });

  await page.goto(`${base}/#admin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  await snap(page, 'admin-login');

  await page.locator('input[placeholder="পিন লিখুন"]').fill('1234');
  await page.locator('button[type="submit"]').filter({ hasText: 'প্রবেশ করুন' }).click();
  await page.waitForTimeout(2000);
  await snap(page, 'admin-dashboard');

  const tabs = [
    ['products', 'প্রোডাক্ট আপলোড'],
    ['orders', 'অর্ডার ম্যানেজমেন্ট'],
    ['categories', 'ক্যাটাগরি ম্যানেজ'],
    ['coupons', 'কুপন কোড'],
    ['users', 'ইউজার ম্যানেজ'],
    ['settings', 'সাইট সেটিংস'],
    ['banners', 'ব্যানার ম্যানেজ'],
    ['visitors', 'ভিজিটর রিপোর্ট'],
    ['security', 'নিরাপত্তা সেটিংস'],
  ];

  for (const [id, label] of tabs) {
    await page.locator('aside nav button').filter({ hasText: label }).first().click();
    await page.waitForTimeout(900);
    await snap(page, `admin-${id}`);
  }

  // back to dashboard and open notifications
  await page.locator('aside nav button').filter({ hasText: 'Dashboard' }).first().click();
  await page.waitForTimeout(600);
  await page.locator('button[aria-label="নোটিফিকেশন"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.join(out, 'admin-notifications.png'),
    fullPage: false,
  });
  log('snap admin-notifications');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // mobile view
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(out, 'admin-mobile.png'), fullPage: true });
  await page.locator('button[aria-label="মেনু খুলুন"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, 'admin-mobile-menu.png'), fullPage: false });
  log('snap admin-mobile');

  await browser.close();
  fs.writeFileSync(path.join(out, 'admin-errors.txt'), errors.join('\n'), 'utf8');
  log('ERRORS', errors.length);
  errors.forEach((error) => log(error));
  log('DONE');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
