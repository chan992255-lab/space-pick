import { chromium } from 'playwright';

const URL = 'https://space-pick.vercel.app/';
const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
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
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));

const resp = await page.goto(URL, { waitUntil: 'load' });
console.log('status', resp.status());
await page.waitForSelector('.title-screen', { timeout: 15000 });
await page.waitForTimeout(800);
console.log('title', (await page.title()), '| best:', await page.textContent('.best-card strong'));
console.log('frame', await page.evaluate(() => {
  const f = document.querySelector('.frame').getBoundingClientRect();
  return { w: Math.round(f.width), h: Math.round(f.height) };
}));

await page.click('.start-btn');
await page.waitForTimeout(500);
console.log('hud visible', await page.locator('.hud').isVisible());
await page.mouse.move(195, 700);
await page.mouse.down();
for (let i = 1; i <= 8; i++) {
  await page.mouse.move(195 - i * 8, 700 - i * 5);
  await page.waitForTimeout(16);
}
await page.mouse.up();
await page.waitForTimeout(5000);
console.log('score', await page.textContent('.score-value'));
console.log('stage', (await page.textContent('.stage-chip'))?.replace(/\s+/g, ' ').trim());
console.log('hp cells on', await page.locator('.hp-cell.on').count());
console.log('audio', await page.evaluate(() => {
  const c = document.querySelector('canvas');
  return c ? `${c.width}x${c.height}` : 'no canvas';
}));

await page.click('.hud-btns .icon-btn:nth-child(2)');
await page.waitForTimeout(400);
console.log('pause overlay', await page.locator('.pause-screen').isVisible());
await page.click('.pause-screen .primary-btn');
await page.waitForTimeout(300);
console.log('resumed', !(await page.locator('.pause-screen').isVisible()));

console.log('console errors', errors.length, errors.slice(0, 5));
await browser.close();
