const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = 'https://ee.scanscania7.workers.dev';
const out = 'E:\\Client1\\captures';
fs.mkdirSync(out, { recursive: true });

async function snap(page, name, fullPage = true) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage });
  fs.writeFileSync(path.join(out, name + '.txt'), await page.locator('body').innerText(), 'utf8');
  console.log('snap', name);
}

async function clickText(page, text, opts = {}) {
  const loc = page.getByText(text, { exact: opts.exact !== false }).first();
  await loc.click({ timeout: 10000 });
  await page.waitForTimeout(900);
}

(async () => {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message));

  await page.goto(base, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2000);

  // ---- Storefront screens ----
  // Shop tab
  try {
    const nav = page.locator('nav');
    await nav.getByText('শপ', { exact: true }).click({ timeout: 8000 });
    await page.waitForTimeout(1000);
    await snap(page, 'shop');
  } catch (e) { console.log('shop fail', e.message); }

  // Product detail: click product card image/title
  try {
    await page.getByText('গ্যালাক্সি প্রজেক্টর প্রো', { exact: true }).first().click({ timeout: 8000 });
    await page.waitForTimeout(1200);
    await snap(page, 'product-detail');
  } catch (e) { console.log('product fail', e.message); }

  // Add to cart from detail if exists
  try {
    const add = page.getByText('কার্টে যোগ করুন', { exact: true }).first();
    if (await add.count()) { await add.click(); await page.waitForTimeout(800); await snap(page, 'product-detail-added'); }
  } catch (e) { console.log('add fail', e.message); }

  // Go to cart via bottom nav or header
  try {
    await page.getByText('কার্ট', { exact: true }).first().click({ timeout: 8000 });
    await page.waitForTimeout(1000);
    await snap(page, 'cart');
  } catch (e) { console.log('cart fail', e.message); }

  // Checkout
  try {
    const btn = page.getByText('চেকআউট', { exact: false }).first();
    if (await btn.count()) { await btn.click(); await page.waitForTimeout(1000); await snap(page, 'checkout'); }
    else {
      const b2 = page.locator('button').filter({ hasText: 'অর্ডার' }).last();
      if (await b2.count()) { await b2.click(); await page.waitForTimeout(1000); await snap(page, 'checkout'); }
    }
  } catch (e) { console.log('checkout fail', e.message); }

  // Login
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    await page.locator('nav').getByText('লগইন', { exact: true }).click();
    await page.waitForTimeout(900);
    await snap(page, 'login');
  } catch (e) { console.log('login fail', e.message); }

  // Order track
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    await page.getByText('অর্ডার ট্র্যাক', { exact: true }).first().click();
    await page.waitForTimeout(900);
    await snap(page, 'order-track');
  } catch (e) { console.log('track fail', e.message); }

  // Complaint
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    await page.getByText('অভিযোগ কেন্দ্র', { exact: true }).first().click();
    await page.waitForTimeout(900);
    await snap(page, 'complaint');
  } catch (e) { console.log('complaint fail', e.message); }

  // About
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    await page.getByText('আমাদের সম্পর্কে জানুন', { exact: true }).first().click();
    await page.waitForTimeout(900);
    await snap(page, 'about');
  } catch (e) { console.log('about fail', e.message); }

  // ---- Mobile ----
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  await mp.goto(base, { waitUntil: 'networkidle', timeout: 90000 });
  await mp.waitForTimeout(2000);
  await mp.screenshot({ path: path.join(out, 'mobile-home.png'), fullPage: true });
  fs.writeFileSync(path.join(out, 'mobile-home.txt'), await mp.locator('body').innerText(), 'utf8');
  await mp.goto(base + '/#admin', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(2000);
  await mp.screenshot({ path: path.join(out, 'mobile-admin.png'), fullPage: true });
  await mctx.close();

  // ---- Admin tabs ----
  await page.goto(base + '/#admin', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2000);
  const tabs = [
    ['প্রোডাক্ট আপলোড', 'admin-products'],
    ['অর্ডার ম্যানেজমেন্ট', 'admin-orders'],
    ['ক্যাটাগরি ম্যানেজ', 'admin-categories'],
    ['কুপন কোড', 'admin-coupons'],
    ['ইউজার ম্যানেজ', 'admin-users'],
    ['সাইট সেটিংস', 'admin-settings'],
    ['ব্যানার ম্যানেজ', 'admin-banners'],
    ['ভিজিটর রিপোর্ট', 'admin-visitors'],
    ['নিরাপত্তা সেটিংস', 'admin-security'],
  ];
  for (const [label, name] of tabs) {
    try {
      await page.getByText(label, { exact: true }).first().click({ timeout: 8000 });
      await page.waitForTimeout(1200);
      await snap(page, name);
    } catch (e) { console.log('tab fail', label, e.message); }
  }

  await browser.close();
  console.log('DONE');
})().catch(e => { console.error(e); process.exit(1); });
