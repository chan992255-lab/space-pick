/**
 * STAR RAID 밸런스 측정 — 자동 조준(무적)으로 한 판을 끝까지 진행하며
 * 구역별 소요 시간/처치/피해량을 수집한다. 6~8분 목표 검증용.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const DIST = '/workspace/projects/space-pick/dist';
const OUT = process.env.OUT || '/workspace/downloads/space-pick-raid-qa';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.route('http://space-pick.local/**', async (route) => {
  const url = new URL(route.request().url());
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.join(DIST, decodeURIComponent(rel));
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'x' });
  await route.fulfill({
    status: 200,
    contentType: MIME[path.extname(file)] || 'application/octet-stream',
    body: fs.readFileSync(file),
  });
});

const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));

await page.goto('http://space-pick.local/#qa', { waitUntil: 'load' });
await page.waitForSelector('.title-screen');
await page.locator('.pick-card').nth(0).click();
await page.click('.start-btn');
await page.waitForTimeout(300);

const result = await page.evaluate(() => {
  const G = window.__spacepick.game;
  G.debugGodMode(true);
  const picks = [];
  let guard = 0;
  let pathFlip = 0;

  const steer = () => {
    const p = G.player;
    const short = p.weapon === 'shotgun';
    let tx = p.x;
    let ty = short ? 560 : 690;
    if (G.boss) {
      tx = G.boss.x;
      ty = short ? 470 : 640;
    } else if (G.elite) {
      tx = G.elite.x;
      ty = short ? 380 : 620;
    } else if (G.convoy) {
      tx = G.convoy.x;
      ty = short ? 480 : 600;
    } else if (G.enemies.length) {
      let best = null;
      let bd = Infinity;
      for (const e of G.enemies) {
        const d = Math.abs(e.x - p.x) + Math.max(0, e.y - 400) * 0.2;
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best) tx = best.x;
    }
    p.x += (tx - p.x) * 0.22;
    p.y += (ty - p.y) * 0.08;
    if (p.energy >= p.energyMax && p.overdriveT <= 0) G.overdrive();
  };

  while (guard++ < 200000) {
    if (G.mode === 'clear' || G.mode === 'gameover') break;
    if (G.elapsed > 700) break;
    if (G.mode === 'upgrade') {
      const card = G.cards[0];
      if (!card) break;
      picks.push(card.id);
      G.chooseCard(card.id);
      continue;
    }
    if (G.mode === 'path') {
      G.choosePath(pathFlip++ % 2 === 0 ? 'risky' : 'safe');
      continue;
    }
    if (G.mode === 'running') {
      steer();
      G.debugAdvance(1 / 30);
    } else {
      break;
    }
  }

  return {
    mode: G.mode,
    guard,
    picks,
    elapsed: Number(G.elapsed.toFixed(1)),
    sector: G.sector,
    hp: G.player.hp,
    score: G.score,
    balance: G.balance,
    best: G.best,
    weapon: G.player.weapon,
    modules: G.player.modules,
  };
});

console.log(`mode=${result.mode} sector=${result.sector} time=${result.elapsed}s score=${result.score}`);
console.log(`weapon=${result.weapon} modules=${result.modules.join(',') || '없음'} picks=${result.picks.join(',')}`);
if (result.balance) {
  const b = result.balance;
  console.log(`\n총 전투 시간: ${b.totalSeconds}s (${(b.totalSeconds / 60).toFixed(2)}분) · 보스 ${b.bossSeconds}s · 평균 DPS ${b.dps} · 피해 ${b.taken}`);
  console.log('구역 | 유형 | 시간(s) | 처치 | 가한피해 | 받은피해 | 종료체력 | 보너스');
  for (const s of b.sectors) {
    console.log(
      ` ${s.index}   | ${s.mission.padEnd(8)} | ${String(s.seconds).padStart(6)} | ${String(s.kills).padStart(4)} | ${String(s.dealt).padStart(7)} | ${String(s.taken).padStart(7)} | ${String(s.hpEnd).padStart(6)} | ${s.bonus ? 'O' : 'X'}`,
    );
  }
} else {
  console.log('밸런스 리포트 없음');
}
const file = path.join(OUT, 'balance.json');
fs.writeFileSync(file, JSON.stringify({ ...result, errors }, null, 2));
console.log(`saved ${file} · console errors ${errors.length}`);
await browser.close();
