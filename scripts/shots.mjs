import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const DIST = '/workspace/projects/space-pick/dist';
const OUT = '/workspace/downloads/space-pick-raid-qa';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const page = await ctx.newPage();
await page.route('http://space-pick.local/**', async (route) => {
  const url = new URL(route.request().url());
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.join(DIST, decodeURIComponent(rel));
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'x' });
  await route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://space-pick.local/#qa', { waitUntil: 'load' });
await page.waitForSelector('.title-screen');
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, 'shot-title.png') });

await page.click('.start-btn');
await page.waitForTimeout(9000);
await page.screenshot({ path: path.join(OUT, 'shot-live.png') });
await page.evaluate(() => {
  const G = window.__spacepick.game;
  G.debugGodMode(true);
  G.enemies = [];
  G.player.x = 195;
  G.player.y = 620;
  const s = G.spawnEnemy('support', 110, 210);
  s.hp = s.maxHp = 30;
  G.spawnEnemy('shield', 150, 270);
  const sn = G.spawnEnemy('sniper', 275, 250);
  sn.aimState = 'aim';
  sn.aimT = 0.8;
  G.spawnEnemy('chaser', 70, 360);
  const mi = G.spawnEnemy('miner', 310, 330);
  mi.mineCd = 0.01;
  G.debugAdvance(0.9);
  G.debugFillEnergy();
  G.showBanner('SECTOR 1', '수송선 추격 · 편대', 'normal', 3);
});
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(OUT, 'shot-enemies.png') });

await page.evaluate(() => {
  const G = window.__spacepick.game;
  G.debugBossPart('left');
  G.debugBossPart('right');
  G.debugEndSector(true);
});
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, 'shot-upgrade.png') });
await page.evaluate(() => window.__spacepick.game.chooseCard(window.__spacepick.game.cards[0].id));
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT, 'shot-path.png') });

await page.evaluate(() => {
  const G = window.__spacepick.game;
  G.choosePath('risky');
  G.debugSkipToBoss();
  G.boss.phase = 'telegraph';
  G.boss.attack = 'laser';
  G.boss.phaseT = 0.6;
  G.boss.core.hp = G.boss.core.maxHp * 0.3;
  G.boss.enraged = true;
  G.boss.left.hp = 180;
  G.boss.right.hp = 40;
});
await page.waitForTimeout(1000);
await page.screenshot({ path: path.join(OUT, 'shot-boss.png') });
console.log('errors', errors);
await browser.close();
