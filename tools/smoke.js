const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = process.env.BASE_URL || 'http://localhost:3000';
const out = 'E:\\Client1\\captures\\local';
fs.mkdirSync(out, { recursive: true });

const log = (...args) => console.log(...args);

async function snap(page, name, fullPage = false) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage });
  fs.writeFileSync(path.join(out, `${name}.txt`), await page.locator('body').innerText(), 'utf8');
  log('snap', name);
}

(async () => {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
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

  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1200);
  await snap(page, 'home');

  // Open product modal
  await page.locator('#products article button[aria-label$="দেখুন"]').first().click();
  await page.waitForTimeout(500);
  await snap(page, 'product-modal');
  // add to cart from modal
  const addBtn = page.locator('div[role="dialog"] button').filter({ hasText: 'কার্টে যোগ করুন' }).first();
  await addBtn.click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Go to cart
  await page.locator('button[aria-label^="কার্টে"]').first().click();
  await page.waitForTimeout(600);
  await snap(page, 'cart');
  await page.locator('button:visible').filter({ hasText: 'চেকআউট করুন' }).first().click();
  await page.waitForTimeout(600);
  await snap(page, 'checkout');
  const checkout = page.locator('div[aria-label="চেকআউট"]');
  await checkout.locator('input[placeholder="আপনার নাম লিখুন"]').fill('রহিম উদ্দিন');
  await checkout.locator('input[placeholder="01XXXXXXXXX"]').fill('01712345678');
  await checkout.locator('textarea:visible').first().fill('বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা');
  const coupon = checkout.locator('input[placeholder="কুপন কোড লিখুন"]');
  await coupon.fill('APONJON10');
  await checkout.locator('button:visible').filter({ hasText: 'প্রয়োগ' }).click();
  await page.waitForTimeout(700);
  await snap(page, 'checkout-filled');
  await checkout.locator('button[type="submit"]').click();
  await page.waitForTimeout(1500);
  await snap(page, 'order-success');
  const bodyText = await page.locator('body').innerText();
  log('SUCCESS SNIPPET', bodyText.slice(-1200));

  // Try track from success
  const trackBtn = page.locator('div[aria-label="অর্ডার নিশ্চিত হয়েছে"] button').filter({ hasText: 'অর্ডার ট্র্যাক' }).first();
  if (await trackBtn.count()) {
    await trackBtn.click();
    await page.waitForTimeout(900);
    await snap(page, 'track');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }

  // About modal
  await page.locator('button:visible').filter({ hasText: 'আমাদের সম্পর্কে জানুন' }).first().click();
  await page.waitForTimeout(500);
  await snap(page, 'about');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // Complaint modal
  await page.locator('button:visible').filter({ hasText: 'অভিযোগ কেন্দ্র' }).first().click();
  await page.waitForTimeout(500);
  await snap(page, 'complaint');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // Login
  await page.goto(`${base}/#login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  await snap(page, 'login');

  // Mobile home
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await mobile.newPage();
  mp.on('pageerror', (error) => log('MOBILE PAGEERROR', error.message));
  await mp.goto(base, { waitUntil: 'domcontentloaded' });
  await mp.waitForTimeout(1000);
  await mp.screenshot({ path: path.join(out, 'mobile-home.png'), fullPage: true });

  await browser.close();
  fs.writeFileSync(path.join(out, 'errors.txt'), errors.join('\n'), 'utf8');
  log('ERRORS', errors.length);
  errors.forEach((e) => log(e));
  log('DONE');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

