import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const DIST = '/workspace/projects/space-pick/dist';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const browser = await chromium.launch({ executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.route('http://space-pick.local/**', async (route) => {
  const url = new URL(route.request().url());
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.join(DIST, decodeURIComponent(rel));
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'x' });
  await route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
});
await page.goto('http://space-pick.local/#qa');
await page.waitForSelector('.title-screen');
await page.click('.start-btn');
await page.waitForTimeout(800);

const perf = await page.evaluate(async () => {
  const G = window.__spacepick.game;
  G.debugGodMode(true);
  // 최대 부하: 적탄 160발 + 파티클 400개 + 적 10기
  for (let i = 0; i < 3; i++) G.debugSpawnAll();
  for (let i = 0; i < 90; i++) {
    G.ebullets.push({
      x: 20 + Math.random() * 350,
      y: 150 + Math.random() * 500,
      vx: (Math.random() - 0.5) * 120,
      vy: (Math.random() - 0.5) * 120,
      r: 5,
      dmg: 1,
      color: '#ff4d6d',
      grazed: false,
      kind: 'normal',
    });
  }
  for (let i = 0; i < 160; i++) {
    G.particles.push({
      x: Math.random() * 390,
      y: Math.random() * 844,
      vx: (Math.random() - 0.5) * 90,
      vy: (Math.random() - 0.5) * 90,
      life: 2,
      max: 2,
      size: 2.4,
      color: '#ffd166',
      drag: 0.9,
      glow: i % 2 === 0,
    });
  }
  const frames = [];
  await new Promise((resolve) => {
    let last = performance.now();
    const start = last;
    const tick = (now) => {
      frames.push(now - last);
      last = now;
      if (now - start < 3000) requestAnimationFrame(tick);
      else resolve(null);
    };
    requestAnimationFrame(tick);
  });
  const sorted = frames.slice(3).sort((a, b) => a - b);
  const avg = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
  return {
    frames: frames.length,
    avgMs: Number(avg.toFixed(2)),
    fps: Number((1000 / avg).toFixed(1)),
    p95Ms: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(2)),
    bullets: G.ebullets.length,
  };
});
console.log('perf', JSON.stringify(perf));
await browser.close();
