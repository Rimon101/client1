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
  try {
    await page.locator('button:visible[aria-label$="কার্টে যোগ করুন"]').first().click();
    await page.waitForTimeout(500);
    await page.locator('button:visible[aria-label^="কার্টে"]').first().click();
    await page.waitForTimeout(800);
    const chk = page.locator('button:visible').filter({ hasText: 'চেকআউট করুন' }).first();
    console.log('chk', await chk.count());
    await chk.click({ force: true });
    await page.waitForTimeout(1200);
    await snap(page, 'checkout-page', true);
    console.log(await page.locator('body').innerText().then(t=>t.slice(-2600)));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    await snap(page, 'checkout-page-bottom');
  } catch (e) { console.log('fail', e.message); }
  await browser.close();
  console.log('DONE');
})().catch(e => { console.error(e); process.exit(1); });
