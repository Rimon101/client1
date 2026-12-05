const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const exe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = 'https://ee.scanscania7.workers.dev';
const out = 'E:\\Client1\\captures';
fs.mkdirSync(out, { recursive: true });

async function main() {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', e => consoleErrors.push('PAGEERROR: ' + e.message));
  const requests = new Set();
  page.on('request', r => { const u = r.url(); if (!u.startsWith('data:')) requests.add(u); });

  await page.goto(base, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2500);

  // Capture home
  await page.screenshot({ path: path.join(out, 'home-desktop-full.png'), fullPage: true });
  const html = await page.content();
  fs.writeFileSync(path.join(out, 'home.html'), html, 'utf8');
  const text = await page.locator('body').innerText();
  fs.writeFileSync(path.join(out, 'home.txt'), text, 'utf8');

  // Collect image/canvas info
  const imgs = await page.evaluate(() => Array.from(document.images).map(i => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight })));
  fs.writeFileSync(path.join(out, 'home-images.json'), JSON.stringify(imgs, null, 2), 'utf8');

  const storage = await page.evaluate(() => {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); }
    return o;
  });
  fs.writeFileSync(path.join(out, 'localstorage.json'), JSON.stringify(storage, null, 2), 'utf8');

  // Screenshot sections by scrolling
  const height = await page.evaluate(() => document.body.scrollHeight);
  let idx = 0;
  for (let y = 0; y < height; y += 900) {
    await page.evaluate(v => window.scrollTo(0, v), y);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, `home-d-${String(idx).padStart(2,'0')}.png`) });
    idx++;
  }

  // Admin
  await page.goto(base + '/#admin', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, 'admin-desktop.png'), fullPage: true });
  fs.writeFileSync(path.join(out, 'admin.txt'), await page.locator('body').innerText(), 'utf8');
  fs.writeFileSync(path.join(out, 'admin.html'), await page.content(), 'utf8');

  fs.writeFileSync(path.join(out, 'requests.txt'), Array.from(requests).join('\n'), 'utf8');
  fs.writeFileSync(path.join(out, 'errors.txt'), consoleErrors.join('\n'), 'utf8');

  await browser.close();
  console.log('done', { height, images: imgs.length, requests: requests.size, errors: consoleErrors.length });
}
main().catch(e => { console.error(e); process.exit(1); });
