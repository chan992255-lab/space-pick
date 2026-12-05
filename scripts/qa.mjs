import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const DIST = process.env.DIST || '/workspace/projects/space-pick/dist';
const BASE = process.env.BASE || 'http://space-pick.local/#qa';
const OUT = process.env.OUT || '/workspace/downloads/space-pick-2026-12-05';
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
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

await page.route('http://space-pick.local/**', async (route) => {
  const url = new URL(route.request().url());
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.join(DIST, decodeURIComponent(rel));
  if (!file.startsWith(DIST) || !fs.existsSync(file)) {
    await route.fulfill({ status: 404, body: 'not found' });
    return;
  }
  await route.fulfill({
    status: 200,
    contentType: MIME[path.extname(file)] || 'application/octet-stream',
    body: fs.readFileSync(file),
  });
});

const errors = [];
const failed = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});
page.on('requestfailed', (r) => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '')));

const log = [];
const say = (s) => {
  log.push(s);
  console.log(s);
};
const snap = (name) => page.screenshot({ path: path.join(OUT, name) });
const g = (fn) => page.evaluate(fn);

try {
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('.title-screen', { timeout: 10000 });
  await page.waitForTimeout(1200);

  say(`title best = ${await page.textContent('.best-card strong')}`);
  say(`weapons in guide = ${await page.locator('.weapon').count()}`);
  await snap('01-title.png');

  // ---- 시작 ----
  await page.click('.start-btn');
  await page.waitForTimeout(800);
  say(`mode after start = ${await g(() => window.__spacepick.game.mode)}`);
  say(`audio = ${await g(() => `${window.__spacepick.audio.ctx?.state} / track=${window.__spacepick.audio.track}`)}`);

  // ---- 드래그 ----
  const before = await g(() => ({ x: window.__spacepick.game.player.x, y: window.__spacepick.game.player.y }));
  await page.mouse.move(195, 690);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(195 - i * 7, 690 - i * 5, { steps: 1 });
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.waitForTimeout(150);
  const after = await g(() => ({ x: window.__spacepick.game.player.x, y: window.__spacepick.game.player.y }));
  say(`drag dx=${(after.x - before.x).toFixed(1)} dy=${(after.y - before.y).toFixed(1)}`);

  // ---- 실제 플레이 5초 ----
  await page.waitForTimeout(5000);
  say(
    `play 5s: ${JSON.stringify(
      await g(() => ({
        score: window.__spacepick.game.hud.score,
        hp: window.__spacepick.game.hud.hp,
        enemies: window.__spacepick.game.enemies.length,
        lasers: window.__spacepick.game.lasers.length,
        fireInterval: window.__spacepick.game.player.fireInterval,
      })),
    )}`,
  );

  // ---- 피격 ----
  await g(() => window.__spacepick.game.debugHurt());
  await page.waitForTimeout(120);
  say(
    `after hit: hp=${await g(() => window.__spacepick.game.hud.hp)} invuln=${await g(() =>
      Number(window.__spacepick.game.player.invuln.toFixed(2)),
    )}`,
  );
  await snap('02-gameplay.png');

  // ---- 레벨업 ----
  await g(() => window.__spacepick.game.debugAddScore(100 - window.__spacepick.game.hud.score));
  await page.waitForSelector('.upgrade-screen', { timeout: 4000 });
  const frozenA = await g(() => ({
    mode: window.__spacepick.game.mode,
    level: window.__spacepick.game.hud.level,
    enemyY: window.__spacepick.game.enemies[0]?.y ?? null,
  }));
  await page.waitForTimeout(650);
  const frozenB = await g(() => ({
    enemyY: window.__spacepick.game.enemies[0]?.y ?? null,
    lasers: window.__spacepick.game.lasers.length,
  }));
  say(`upgrade cards=${await page.locator('.card').count()} level=${frozenA.level} frozen=${frozenA.enemyY === frozenB.enemyY}`);
  await snap('03-upgrade-or-end.png');

  await page.click('.card:first-child');
  await page.waitForTimeout(400);
  say(
    `after pick: ${JSON.stringify(
      await g(() => {
        const p = window.__spacepick.game.player;
        return {
          mode: window.__spacepick.game.mode,
          dmg: p.dmg,
          fireInterval: Number(p.fireInterval.toFixed(3)),
          maxHp: p.maxHp,
          shields: p.shields,
          missiles: p.missiles,
          speed: p.speed,
        };
      }),
    )}`,
  );

  // ---- 일시정지 / 음소거 ----
  await page.click('.hud-btns .icon-btn:nth-child(2)');
  await page.waitForTimeout(300);
  say(`pause = ${await g(() => window.__spacepick.game.mode)}`);
  await page.click('.pause-screen .primary-btn');
  await page.waitForTimeout(300);
  say(`resume = ${await g(() => window.__spacepick.game.mode)}`);

  const gain0 = await g(() => window.__spacepick.audio.master.gain.value);
  await page.click('.hud-btns .icon-btn:first-child');
  await page.waitForTimeout(300);
  const mute = await g(() => ({ muted: window.__spacepick.audio.muted, gain: Number(window.__spacepick.audio.master.gain.value.toFixed(3)) }));
  say(`mute ${gain0} -> ${JSON.stringify(mute)}`);
  await page.click('.hud-btns .icon-btn:first-child');
  await page.waitForTimeout(200);
  const unmute = await g(() => ({ muted: window.__spacepick.audio.muted, gain: Number(window.__spacepick.audio.master.gain.value.toFixed(2)) }));
  say(`unmute -> ${JSON.stringify(unmute)}`);

  // ---- 스테이지 전환 (30초) ----
  const clearUpgrades = async () => {
    let guard = 0;
    while ((await page.locator('.upgrade-screen').count()) > 0 && guard++ < 6) {
      await page.click('.card:first-child');
      await page.waitForTimeout(350);
    }
  };
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(3000);
    await g(() => window.__spacepick.game.debugHeal());
    await clearUpgrades();
  }
  say(
    `after 33s: ${JSON.stringify(
      await g(() => ({
        stage: window.__spacepick.game.hud.stage,
        track: window.__spacepick.audio.track,
        banner: window.__spacepick.game.hud.banner,
        pal: window.__spacepick.game.pal.b,
      })),
    )}`,
  );

  // ---- 보스 ----
  await clearUpgrades();
  await g(() => window.__spacepick.game.debugSkipToBoss());
  await page.waitForTimeout(4400);
  say(
    `boss: ${JSON.stringify(
      await g(() => ({
        hp: window.__spacepick.game.boss?.hp,
        phase: window.__spacepick.game.boss?.phase,
        y: Math.round(window.__spacepick.game.boss?.y ?? 0),
        track: window.__spacepick.audio.track,
      })),
    )}`,
  );
  await snap('04-boss.png');

  const pats = new Set();
  for (let i = 0; i < 16; i++) {
    await page.waitForTimeout(650);
    const st = await g(() => ({
      pat: window.__spacepick.game.boss?.pat,
      phase: window.__spacepick.game.boss?.phase,
    }));
    if (st.phase === 'fight') pats.add(st.pat);
    if (i % 3 === 0) await g(() => window.__spacepick.game.debugHeal());
    if (i === 8) await snap('05-boss-pattern.png');
  }
  say(`boss patterns seen = ${JSON.stringify([...pats])}`);

  await g(() => window.__spacepick.game.debugKillBoss());
  await page.waitForSelector('.end-screen.clear', { timeout: 7000 });
  await page.waitForTimeout(900);
  say(
    `clear: ${JSON.stringify(
      await g(() => ({
        mode: window.__spacepick.game.mode,
        score: window.__spacepick.game.hud.score,
        best: localStorage.getItem('spacepick.best.v1'),
        newBest: !!document.querySelector('.new-best'),
        buttons: document.querySelectorAll('.end-screen.clear .overlay-btns button').length,
      })),
    )}`,
  );
  await snap('06-clear.png');

  // ---- 게임오버 ----
  await page.click('.end-screen.clear .primary-btn');
  await page.waitForTimeout(900);
  await g(() => window.__spacepick.game.debugGameOver());
  await page.waitForSelector('.end-screen:not(.clear)', { timeout: 4000 });
  await page.waitForTimeout(900);
  say(
    `gameover: ${JSON.stringify(
      await g(() => ({
        mode: window.__spacepick.game.mode,
        best: localStorage.getItem('spacepick.best.v1'),
        buttons: document.querySelectorAll('.end-screen .overlay-btns button').length,
      })),
    )}`,
  );
  await snap('07-gameover.png');

  // ---- 타이틀 복귀 ----
  await page.click('.end-screen .ghost-btn');
  await page.waitForTimeout(600);
  say(`title best = ${await page.textContent('.best-card strong')}`);

  const metrics = await g(() => {
    const f = document.querySelector('.frame').getBoundingClientRect();
    const c = document.querySelector('canvas');
    return {
      frame: { w: Math.round(f.width), h: Math.round(f.height) },
      canvas: { w: c.width, h: c.height },
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
  say(`metrics: ${JSON.stringify(metrics)}`);
} catch (e) {
  say(`FAILED: ${e.message}`);
  await snap('99-failure.png');
} finally {
  say(`console errors: ${errors.length}`);
  for (const e of errors) say('  ' + e);
  say(`failed requests: ${failed.length}`);
  for (const f of failed) say('  ' + f);
  fs.writeFileSync(path.join(OUT, 'qa-report.txt'), log.join('\n') + '\n');
  await browser.close();
}
