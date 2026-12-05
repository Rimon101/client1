const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = 'https://ee.scanscania7.workers.dev';
const out = 'E:\\Client1\\captures';
async function snap(page, name, fullPage = false) {
  await page.waitForTimeout(900);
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
    await page.locator('button:visible').filter({ hasText: 'চেকআউট করুন' }).first().click({ force: true });
    await page.waitForTimeout(800);
    const inputs = page.locator('input:visible');
    console.log('inputs', await inputs.count());
    await inputs.nth(0).fill('রহিম উদ্দিন');
    await inputs.nth(1).fill('01712345678');
    await page.locator('textarea:visible').first().fill('বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা');
    // choose bkash
    await page.locator('button:visible').filter({ hasText: 'বিকাশ (GoPay)' }).click();
    await page.waitForTimeout(400);
    await snap(page, 'checkout-bkash');
    await page.locator('button:visible').filter({ hasText: 'অর্ডার নিশ্চিত করুন' }).click();
    await page.waitForTimeout(1200);
    await snap(page, 'order-success');
    console.log(await page.locator('body').innerText().then(t=>t.slice(-2500)));
    // if payment instructions screen
    const pay = page.locator('button:visible').filter({ hasText: /পেমেন্ট|বিকাশ/ }).last();
    if (await pay.count()) { await pay.click({force:true}); await page.waitForTimeout(800); await snap(page, 'order-payment', true); }
  } catch (e) { console.log('fail', e.message); }

  // complaint footer link
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
    await page.locator('button:visible').filter({ hasText: 'অভিযোগ কেন্দ্র' }).first().click({force:true});
    await page.waitForTimeout(800);
    await snap(page, 'complaint-page');
  } catch (e) { console.log('complaint fail', e.message); }
  try {
    await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
    await page.locator('button:visible').filter({ hasText: 'আমাদের সম্পর্কে জানুন' }).first().click({force:true});
    await page.waitForTimeout(800);
    await snap(page, 'about-page', true);
  } catch (e) { console.log('about fail', e.message); }
  await browser.close();
  console.log('DONE');
})().catch(e => { console.error(e); process.exit(1); });
