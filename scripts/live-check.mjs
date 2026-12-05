import { chromium } from 'playwright';

const URL = process.env.URL || 'https://space-pick.vercel.app/';
const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const errors = [];
const failed = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
page.on('requestfailed', (r) => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '')));

const resp = await page.goto(URL, { waitUntil: 'load' });
console.log('status', resp.status());
await page.waitForSelector('.title-screen', { timeout: 20000 });
await page.waitForTimeout(900);
console.log('title', await page.title());
console.log('bundle', await page.evaluate(() => [...document.querySelectorAll('script')].map((s) => s.src).find((s) => s.includes('assets'))));
console.log('weapon cards', await page.locator('.pick-card').count());
console.log('best', await page.textContent('.best-card strong'));

await page.goto(URL + '#qa', { waitUntil: 'load' });
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.title-screen');
await page.waitForTimeout(600);
await page.locator('.pick-card').nth(2).click();
await page.waitForTimeout(150);
await page.click('.start-btn');
await page.waitForTimeout(1200);
console.log('hud visible', await page.locator('.hud').isVisible());
console.log('sector chip', (await page.textContent('.stage-chip'))?.replace(/\s+/g, ' ').trim());
console.log('action buttons', await page.locator('.act-btn').count());

const p0 = await page.evaluate(() => ({ x: window.__spacepick?.game.player.x ?? null, y: window.__spacepick?.game.player.y ?? null }));
await page.mouse.move(195, 700);
await page.mouse.down();
for (let i = 1; i <= 8; i++) {
  await page.mouse.move(195 - i * 9, 700 - i * 5, { steps: 1 });
  await page.waitForTimeout(16);
}
await page.mouse.up();
await page.waitForTimeout(250);
const p1 = await page.evaluate(() => ({ x: Math.round(window.__spacepick?.game.player.x ?? 0), y: Math.round(window.__spacepick?.game.player.y ?? 0) }));
console.log('drag', JSON.stringify(p0), '->', JSON.stringify(p1));

await page.locator('.act-btn.dash').click();
await page.waitForTimeout(200);
console.log(
  'dash',
  await page.evaluate(() => ({
    charges: window.__spacepick?.game.player.dashCharges.map((v) => Number(v.toFixed(2))),
    invuln: Number((window.__spacepick?.game.player.invuln ?? 0).toFixed(2)),
  })),
);

await page.evaluate(() => window.__spacepick?.game.debugFillEnergy());
await page.waitForTimeout(200);
const odClass = await page.locator('.act-btn.od').getAttribute('class');
await page.locator('.act-btn.od').click();
await page.waitForTimeout(250);
console.log(
  'overdrive',
  { button: odClass?.includes('ready'), state: await page.evaluate(() => Number((window.__spacepick?.game.player.overdriveT ?? 0).toFixed(2))) },
);

console.log('console errors', errors.length);
for (const e of errors.slice(0, 5)) console.log(' ', e);
console.log('failed requests', failed.length);
for (const f of failed.slice(0, 5)) console.log(' ', f);
await browser.close();
