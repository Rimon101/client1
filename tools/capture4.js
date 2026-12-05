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
  await page.waitForTimeout(1200);

  // Login button header
  try {
    const loginBtn = page.locator('button:visible').filter({ hasText: /^লগইন$/ }).first();
    console.log('login visible count', await loginBtn.count());
    await loginBtn.click();
    await page.waitForTimeout(800);
    await snap(page, 'login');
    const reg = page.locator('button:visible').filter({ hasText: /রেজিস্টার/ }).first();
    console.log('register count', await reg.count());
    if (await reg.count()) { await reg.click(); await page.waitForTimeout(600); await snap(page, 'register'); }
  } catch (e) { console.log('login fail', e.message); }

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  try {
    await page.getByText('গ্যালাক্সি প্রজেক্টর প্রো', { exact: true }).first().click();
    await page.waitForTimeout(700);
    await page.locator('button:visible').filter({ hasText: 'কার্টে যোগ করুন' }).first().click();
    await page.waitForTimeout(500);
    await page.locator('button:visible[aria-label="বন্ধ করুন"]').first().click();
    await page.waitForTimeout(500);
    await page.locator('button:visible[aria-label^="কার্টে"]').first().click();
    await page.waitForTimeout(1200);
    await snap(page, 'cart');
    const chk = page.locator('button:visible').filter({ hasText: /চেকআউট/ }).first();
    console.log('chk count', await chk.count(), await page.locator('body').innerText().then(t=>t.slice(-2000)));
    await chk.click();
    await page.waitForTimeout(1200);
    await snap(page, 'checkout-page', true);
  } catch (e) { console.log('cart fail', e.message); }

  // Cart page maybe now checkout. Fill some and screenshot payment detail
  try {
    const nameInput = page.locator('input:visible').first();
    console.log('inputs', await page.locator('input:visible').count());
  } catch {}

  await browser.close();
  console.log('DONE');
})().catch(e => { console.error(e); process.exit(1); });
