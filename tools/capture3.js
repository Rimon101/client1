const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = 'https://ee.scanscania7.workers.dev';
const out = 'E:\\Client1\\captures';

async function snap(page, name, fullPage = false) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage });
  fs.writeFileSync(path.join(out, name + '.txt'), await page.locator('body').innerText(), 'utf8');
  console.log('snap', name);
}

(async () => {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  await page.goto(base, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(1500);

  // Login
  try {
    await page.locator('nav').getByText('লগইন', { exact: true }).click();
    await page.waitForTimeout(800);
    await snap(page, 'login');
    const reg = page.getByText('রেজিস্টার', { exact: false }).first();
    console.log('register count', await reg.count());
    if (await reg.count()) { await reg.click(); await page.waitForTimeout(600); await snap(page, 'register'); }
    await page.keyboard.press('Escape').catch(()=>{});
  } catch (e) { console.log('login fail', e.message); }

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // Add product to cart
  try {
    await page.getByText('গ্যালাক্সি প্রজেক্টর প্রো', { exact: true }).first().click();
    await page.waitForTimeout(700);
    const add = page.getByText('কার্টে যোগ করুন', { exact: true }).first();
    await add.click();
    await page.waitForTimeout(500);
    const close = page.locator('[aria-label="বন্ধ করুন"]').first();
    if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await snap(page, 'after-add');
  } catch (e) { console.log('add fail', e.message); }

  // go to cart via bottom nav text containing কার্ট (1)
  try {
    const cartNav = page.getByText(/^কার্ট/).last();
    await cartNav.click();
    await page.waitForTimeout(1000);
    await snap(page, 'cart');
    const cbtn = page.getByText(/চেকআউট|অর্ডার/).last();
    console.log('checkout candidates', await page.getByText(/চেকআউট/).count());
    await page.getByText(/চেকআউট/).first().click();
    await page.waitForTimeout(1100);
    await snap(page, 'checkout-page');
    // scroll for payment area
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await snap(page, 'checkout-page-bottom');
  } catch (e) { console.log('cart/checkout fail', e.message); }

  // customer account
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
    await page.getByText('কাস্টমার অ্যাকাউন্ট', { exact: true }).first().click();
    await page.waitForTimeout(700);
    await snap(page, 'account');
  } catch (e) { console.log('account fail', e.message); }

  // complaint
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
    await page.getByText('অভিযোগ / সাপোর্ট', { exact: true }).first().click();
    await page.waitForTimeout(700);
    await snap(page, 'complaint-page');
  } catch (e) { console.log('complaint fail', e.message); }

  await browser.close();
  console.log('DONE');
})().catch(e => { console.error(e); process.exit(1); });
