import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const DIST = '/workspace/projects/space-pick/dist';
const OUT = process.env.OUT || '/workspace/downloads/space-pick-2026-12-05';
fs.mkdirSync(OUT, { recursive: true });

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
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.route('http://space-pick.local/**', async (route) => {
  const url = new URL(route.request().url());
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.join(DIST, decodeURIComponent(rel));
  if (!file.startsWith(DIST) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
  const ext = path.extname(file);
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[ext] || 'application/octet-stream';
  return route.fulfill({ status: 200, contentType: mime, body: fs.readFileSync(file) });
});

await page.goto('http://space-pick.local/#qa', { waitUntil: 'load' });
await page.waitForSelector('.title-screen');
await page.evaluate(() => localStorage.setItem('spacepick.best.v1', '1240'));
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.title-screen');
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, '01-title.png') });
console.log('title best', await page.textContent('.best-card strong'));

await page.click('.start-btn');
await page.waitForTimeout(900);
await page.mouse.move(195, 700);
await page.mouse.down();
for (let i = 1; i <= 10; i++) {
  await page.mouse.move(195 - i * 9, 700 - i * 6);
  await page.waitForTimeout(16);
}
await page.mouse.up();
await page.waitForTimeout(5200);
await page.screenshot({ path: path.join(OUT, '02-gameplay.png') });
console.log('play', await page.evaluate(() => ({ score: window.__spacepick.game.hud.score, enemies: window.__spacepick.game.enemies.length })));

await page.evaluate(() => window.__spacepick.game.debugAddScore(100 - window.__spacepick.game.hud.score));
await page.waitForSelector('.upgrade-screen');
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(OUT, '03-upgrade-or-end.png') });
await page.click('.card:first-child');
await page.waitForTimeout(500);

await page.evaluate(() => window.__spacepick.game.debugSkipToBoss());
await page.waitForTimeout(4300);
await page.evaluate(() => window.__spacepick.game.debugHeal());
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, '04-boss.png') });
console.log('boss', await page.evaluate(() => ({ hp: window.__spacepick.game.boss.hp, phase: window.__spacepick.game.boss.phase })));

await page.waitForTimeout(2600);
await page.screenshot({ path: path.join(OUT, '05-boss-pattern.png') });

await page.evaluate(() => window.__spacepick.game.debugKillBoss());
await page.waitForSelector('.end-screen.clear');
await page.waitForTimeout(1000);
await page.screenshot({ path: path.join(OUT, '06-clear.png') });

await page.click('.end-screen.clear .primary-btn');
await page.waitForTimeout(900);
await page.evaluate(() => window.__spacepick.game.debugGameOver());
await page.waitForSelector('.end-screen:not(.clear)');
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT, '07-gameover.png') });

console.log('errors', errors);
await browser.close();
