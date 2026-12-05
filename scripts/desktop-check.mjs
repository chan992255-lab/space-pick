import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('https://space-pick.vercel.app/#qa', { waitUntil: 'load' });
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.title-screen');
await page.waitForTimeout(800);
await page.screenshot({ path: '/workspace/downloads/space-pick-raid-qa/desktop-title.png' });
const box = await page.evaluate(() => {
  const f = document.querySelector('.frame').getBoundingClientRect();
  return { w: Math.round(f.width), h: Math.round(f.height), left: Math.round(f.left), top: Math.round(f.top) };
});
await page.click('.start-btn');
await page.waitForTimeout(3500);
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(400);
await page.keyboard.up('ArrowLeft');
const st = await page.evaluate(() => ({ x: Math.round(window.__spacepick.game.player.x), mode: window.__spacepick.game.mode }));
await page.screenshot({ path: '/workspace/downloads/space-pick-raid-qa/desktop-play.png' });
console.log(JSON.stringify({ box, st, errors }));
await browser.close();
