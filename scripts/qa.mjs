/**
 * STAR RAID 기능 QA — 390×844 모바일 터치 환경
 * 타이틀 → 무기 선택 → 이동/대시/과부하/근접 회피 → 적 5종/편대
 * → 강화 3택/경로 분기 → 보스 부위 파괴/클리어/게임오버
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const DIST = process.env.DIST || '/workspace/projects/space-pick/dist';
const BASE = process.env.BASE || 'http://space-pick.local/#qa';
const OUT = process.env.OUT || '/workspace/downloads/space-pick-raid-qa';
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
const check = (label, ok, detail = '') => say(`${ok ? 'PASS' : 'FAIL'} · ${label}${detail ? ' :: ' + detail : ''}`);
const mode = () => g(() => window.__spacepick.game.mode);
const resolveMenus = async (pathIndex = 0) => {
  for (let i = 0; i < 8; i++) {
    const m = await mode();
    if (m === 'upgrade' && (await page.locator('.card').count()) > 0) {
      await page.locator('.card').first().click();
      await page.waitForTimeout(550);
      continue;
    }
    if (m === 'path' && (await page.locator('.path-card').count()) > 0) {
      await page.locator('.path-card').nth(pathIndex).click();
      await page.waitForTimeout(750);
      continue;
    }
    break;
  }
};
const state = () =>
  g(() => {
    const G = window.__spacepick.game;
    return {
      mode: G.mode,
      weapon: G.player.weapon,
      hp: G.player.hp,
      maxHp: G.player.maxHp,
      x: Math.round(G.player.x),
      y: Math.round(G.player.y),
      energy: Math.round(G.player.energy),
      od: Number(G.player.overdriveT.toFixed(2)),
      dash: G.player.dashCharges.map((v) => Number(v.toFixed(2))),
      graze: G.graze,
      enemies: G.enemies.length,
      bullets: G.bullets.length,
      ebullets: G.ebullets.length,
      mines: G.mines.length,
      sector: G.sector,
      mission: G.mission,
      convoy: G.convoy ? Math.round(G.convoy.hp) : null,
      elite: G.elite ? Math.round(G.elite.hp) : null,
      boss: G.boss
        ? { l: Math.round(G.boss.left.hp), r: Math.round(G.boss.right.hp), c: Math.round(G.boss.core.hp), phase: G.boss.phase }
        : null,
      cards: G.cards.map((c) => c.id),
      modules: [...G.player.modules],
      dmgMul: Number(G.player.dmgMul.toFixed(2)),
      counts: { ...G.player.counts },
      best: G.best,
    };
  });

try {
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('.title-screen', { timeout: 12000 });
  await page.waitForTimeout(900);

  // ---- 타이틀 / 무기 선택 ----
  const pickCount = await page.locator('.pick-card').count();
  check('타이틀 무기 3종 표시', pickCount === 3, `pick=${pickCount}`);
  await page.locator('.pick-card').nth(2).click();
  await page.waitForTimeout(120);
  const railOn = await page.locator('.pick-card').nth(2).getAttribute('class');
  check('레일건 선택 상태 표시', (railOn || '').includes('on'));
  await page.locator('.pick-card').nth(0).click();
  await page.waitForTimeout(120);
  await snap('01-title.png');

  // ---- 시작 ----
  await page.click('.start-btn');
  await page.waitForTimeout(900);
  let st = await state();
  check('게임 시작 · 모드 running', st.mode === 'running');
  check('수송선 구역 시작', st.sector === 1 && st.mission === 'escort' && (st.convoy ?? 0) > 0, JSON.stringify({ s: st.sector, m: st.mission, c: st.convoy }));
  const audio = await g(() => ({
    ctx: window.__spacepick.audio.contextState,
    track: window.__spacepick.audio.currentTrack,
  }));
  check('오디오/BGM 재생', audio.ctx === 'running' && audio.track === 'sector1', JSON.stringify(audio));

  // ---- 드래그 이동 ----
  const before = await state();
  await page.mouse.move(195, 700);
  await page.mouse.down();
  for (let i = 1; i <= 14; i++) {
    await page.mouse.move(195 - i * 8, 700 - i * 4, { steps: 1 });
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.waitForTimeout(200);
  let after = await state();
  check('드래그 이동', Math.abs(after.x - before.x) > 40 && Math.abs(after.y - before.y) > 15, `dx=${after.x - before.x} dy=${after.y - before.y}`);
  check('화면 밖 이탈 제한', after.x > 0 && after.x < 390 && after.y > 0 && after.y < 844, `x=${after.x} y=${after.y}`);

  // ---- 대시 ----
  const dashBefore = (await state()).dash;
  await page.locator('.act-btn.dash').click();
  await page.waitForTimeout(100);
  const dashAfter = await state();
  const invuln = await g(() => Number(window.__spacepick.game.player.invuln.toFixed(2)));
  check(
    '대시 버튼 · 충전 소모/무적',
    dashAfter.dash.filter((v) => v > 0).length === 1 && invuln > 0,
    `before=${JSON.stringify(dashBefore)} after=${JSON.stringify(dashAfter.dash)} invuln=${invuln}`,
  );
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  const dash2 = (await state()).dash;
  check('PC Space 대시 · 2회 충전 소진', dash2.filter((v) => v > 0).length === 2, JSON.stringify(dash2));
  await page.waitForTimeout(220);
  const posA = await state();
  const noCharge = await g(() => ({
    ready: window.__spacepick.game.player.dashCharges.filter((v) => v <= 0).length,
    dashT: window.__spacepick.game.player.dashT,
  }));
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  const posB = await state();
  check(
    '충전 없으면 대시 불가',
    noCharge.ready === 0 && posA.x === posB.x && posA.y === posB.y,
    `ready=${noCharge.ready} ${posA.x},${posA.y} → ${posB.x},${posB.y}`,
  );

  // 재충전
  await page.waitForTimeout(2700);
  const dash3 = (await state()).dash;
  check('대시 자동 재충전', dash3.filter((v) => v <= 0).length >= 1, JSON.stringify(dash3));

  // ---- 근접 회피 ----
  const graze0 = await state();
  await g(() => window.__spacepick.game.debugGrazeTest());
  await page.waitForTimeout(700);
  const graze1 = await state();
  check(
    '근접 회피 에너지 획득',
    graze1.graze > graze0.graze && graze1.energy > graze0.energy,
    `graze ${graze0.graze}→${graze1.graze} energy ${graze0.energy}→${graze1.energy}`,
  );

  // ---- 과부하 ----
  await g(() => {
    const G = window.__spacepick.game;
    G.ebullets.push({ x: G.player.x + 30, y: G.player.y - 40, vx: 0, vy: 60, r: 5, dmg: 1, color: '#ff4d6d', grazed: false, kind: 'normal' });
    G.ebullets.push({ x: G.player.x - 40, y: G.player.y - 60, vx: 0, vy: 60, r: 5, dmg: 1, color: '#ff4d6d', grazed: false, kind: 'normal' });
    G.debugFillEnergy();
  });
  await page.waitForTimeout(150);
  const ready = await page.locator('.act-btn.od').getAttribute('class');
  check('에너지 100 · 버튼 준비 표시', (ready || '').includes('ready'));
  await page.locator('.act-btn.od').click();
  await page.waitForTimeout(200);
  const od = await state();
  const odInfo = await g(() => ({ cleared: window.__spacepick.game.ebullets.length, od: window.__spacepick.game.player.overdriveT }));
  check('과부하 발동 · 탄 소거', od.od > 0 && odInfo.cleared === 0, `od=${odInfo.od}s bullets=${odInfo.cleared}`);

  // 과부하 무기 형태(기관포 쌍열)
  const twinBullets = await g(() => {
    const G = window.__spacepick.game;
    G.player.fireTimer = 0;
    G.bullets = [];
    G.debugAdvance(0.05);
    return G.bullets.map((b) => ({ x: Math.round(b.x), kind: b.kind }));
  });
  check('과부하 기관포 초고속 난사(쌍열)', twinBullets.length >= 2, JSON.stringify(twinBullets));
  await snap('02-gameplay.png');

  // ---- 적 5종 + 편대 ----
  await g(() => {
    const G = window.__spacepick.game;
    G.enemies = [];
    G.debugSpawnAll();
  });
  await page.waitForTimeout(350);
  const kinds = await g(() => window.__spacepick.game.enemies.map((e) => e.kind));
  check(
    '적 5종 등장',
    ['chaser', 'sniper', 'shield', 'support', 'miner'].every((k) => kinds.includes(k)),
    JSON.stringify(kinds),
  );

  // 지원선 연결 버프
  const buff = await g(() => {
    const G = window.__spacepick.game;
    G.enemies = [];
    const s = G.spawnEnemy('support', 195, 200);
    const sh = G.spawnEnemy('shield', 215, 240);
    G.debugAdvance(0.1);
    return { buffT: Number(sh.buffT.toFixed(2)), sup: G.enemies.filter((e) => e.kind === 'support').length };
  });
  check('지원선 연결 → 주변 적 방어력 상승', buff.buffT > 0, JSON.stringify(buff));

  // 방패선 정면 피해 감쇠
  const shieldTest = await g(() => {
    const G = window.__spacepick.game;
    G.enemies = [];
    const sh = G.spawnEnemy('shield', 195, 300);
    sh.y = 300;
    sh.anchorY = 300;
    sh.hp = 100;
    sh.maxHp = 100;
    sh.buffT = 0;
    G.player.x = 195;
    G.player.y = 560;
    G.debugAdvance(0.05);
    const before = sh.hp;
    G.bullets.push({ x: 195, y: 360, vx: 0, vy: -500, r: 6, dmg: 10, life: 1, pierce: 0, kind: 'cannon', color: '#fff', hit: new Set(), chain: false, split: false, trail: 0 });
    G.debugAdvance(0.2);
    const front = before - sh.hp;
    // 측면에서 타격
    sh.hp = 100;
    sh.buffT = 0;
    G.bullets.push({ x: 300, y: 300, vx: -600, vy: 0, r: 6, dmg: 10, life: 1, pierce: 0, kind: 'cannon', color: '#fff', hit: new Set(), chain: false, split: false, trail: 0 });
    G.debugAdvance(0.3);
    const side = 100 - sh.hp;
    return { front: Number(front.toFixed(2)), side: Number(side.toFixed(2)) };
  });
  check('방패선 정면 피해 감쇠 / 측면 유효', shieldTest.front < shieldTest.side * 0.4, JSON.stringify(shieldTest));

  // 방패선 방어 해제(공격 중) 시 정면 피해
  const guardTest = await g(() => {
    const G = window.__spacepick.game;
    G.enemies = [];
    G.bullets = [];
    G.player.fireTimer = 999;
    const sh = G.spawnEnemy('shield', 195, 300);
    sh.y = 300;
    sh.anchorY = 300;
    sh.hp = 100;
    sh.maxHp = 100;
    sh.buffT = 0;
    sh.guardDown = false;
    sh.guardT = 0.02;
    G.player.x = 195;
    G.player.y = 560;
    let seen = false;
    for (let i = 0; i < 60; i++) {
      G.debugAdvance(1 / 30);
      if (sh.guardDown) {
        seen = true;
        break;
      }
    }
    sh.hp = 100;
    G.bullets = [];
    G.bullets.push({ x: 195, y: 360, vx: 0, vy: -500, r: 6, dmg: 10, life: 1, pierce: 0, kind: 'cannon', color: '#fff', hit: new Set(), chain: false, split: false, trail: 0 });
    G.debugAdvance(0.2);
    const dmg = 100 - sh.hp;
    G.player.fireTimer = 0.2;
    return { seen, dmg: Number(dmg.toFixed(2)), shots: G.ebullets.length };
  });
  check('방패선 방어 해제 시 정면 피해', guardTest.seen && guardTest.dmg > 6, JSON.stringify(guardTest));

  // 저격기 예고 → 조준 고정 → 발사
  const sniper = await g(() => {
    const G = window.__spacepick.game;
    G.enemies = [];
    G.ebullets = [];
    const s = G.spawnEnemy('sniper', 195, 180);
    s.y = 200;
    s.anchorY = 200;
    s.hp = 999;
    s.maxHp = 999;
    s.aimT = 0.05;
    const seen = [];
    for (let i = 0; i < 60; i++) {
      G.debugAdvance(1 / 30);
      seen.push(s.aimState);
    }
    return { states: [...new Set(seen)], bullets: G.ebullets.filter((b) => b.kind === 'sniper').length };
  });
  check('저격기 조준 예고 → 고정 → 고속탄', sniper.states.includes('aim') && sniper.states.includes('lock') && sniper.bullets > 0, JSON.stringify(sniper));

  // 기뢰 설치선
  const miner = await g(() => {
    const G = window.__spacepick.game;
    G.enemies = [];
    G.mines = [];
    G.bullets = [];
    G.player.x = 40;
    const m = G.spawnEnemy('miner', 300, 190);
    m.y = 200;
    m.anchorY = 200;
    m.hp = 999;
    m.maxHp = 999;
    m.mineCd = 0.05;
    G.debugAdvance(0.6);
    const spawned = G.mines.length;
    G.debugAdvance(0.6);
    return { mines: G.mines.length, spawned, timer: G.mines[0] ? Number(G.mines[0].timer.toFixed(1)) : null };
  });
  check('기뢰 설치선 · 폭발 예고 기뢰', miner.mines > 0 && (miner.timer ?? 0) > 0, JSON.stringify(miner));

  // ---- 구역 종료 → 보너스(무기) → 강화 3택 ----
  const fullHp = await g(() => {
    window.__spacepick.game.debugHeal();
    return window.__spacepick.game.player.hp;
  });
  await g(() => window.__spacepick.game.debugEndSector(true));
  await page.waitForTimeout(900);
  let screen = await g(() => ({ mode: window.__spacepick.game.mode, cards: window.__spacepick.game.cards.map((c) => ({ id: c.id, tag: c.tag })) }));
  check('수송선 격파 보너스 · 무기 선택', screen.mode === 'upgrade' && screen.cards.some((c) => c.id.startsWith('bonus_')), JSON.stringify(screen.cards.map((c) => c.id)));
  const bonusCount = await page.locator('.card').count();
  check('보너스 카드 3장', bonusCount === 3, `cards=${bonusCount}`);
  await snap('03-bonus.png');
  await page.locator('.card').first().click();
  await page.waitForTimeout(700);

  screen = await g(() => ({
    mode: window.__spacepick.game.mode,
    cards: window.__spacepick.game.cards.map((c) => ({ id: c.id, tag: c.tag, detail: c.detail })),
  }));
  check('일반 강화 3택 · 역할 중복 없음', screen.mode === 'upgrade' && screen.cards.length === 3 && new Set(screen.cards.map((c) => c.tag)).size === 3, JSON.stringify(screen.cards.map((c) => `${c.id}/${c.tag}`)));
  check('만피 시 단순 회복 제외', !screen.cards.some((c) => c.id === 'repair'), JSON.stringify(screen.cards.map((c) => c.id)));
  check('현재 무기 무관 강화 제외(정밀 관통)', !screen.cards.some((c) => c.id === 'pierce'));
  check('수치 변화 표기', screen.cards.every((c) => c.detail.includes('→')), JSON.stringify(screen.cards.map((c) => c.detail)));  await snap('04-upgrade.png');
  const statBefore = await state();
  await page.locator('.card').first().click();
  await page.waitForTimeout(700);
  const statAfter = await state();
  const changed = await g(() => {
    const G = window.__spacepick.game;
    return { dmg: G.player.dmgMul, rate: G.player.fireMul, maxHp: G.player.maxHp, modules: G.player.modules.length, counts: G.player.counts };
  });
  check(
    '강화 선택 실제 반영',
    JSON.stringify(statBefore.dmgMul) !== JSON.stringify(statAfter.dmgMul) ||
      statAfter.maxHp !== statBefore.maxHp ||
      changed.modules > 0 ||
      Object.keys(changed.counts).length > 0,
    JSON.stringify(changed),
  );

  // ---- 경로 분기 ----
  screen = await g(() => ({
    mode: window.__spacepick.game.mode,
    paths: window.__spacepick.game.paths.map((p) => p.id),
  }));
  check('2갈래 경로 선택 표시', screen.mode === 'path' && screen.paths.length === 2, JSON.stringify(screen));
  const pathText = await page.locator('.path-list').innerText();
  check('위험·보상 명확 표시', pathText.includes('안전') && pathText.includes('위험') && pathText.includes('모듈'), pathText.replace(/\n/g, ' | ').slice(0, 120));
  await snap('05-path.png');
  await page.locator('.path-card').nth(1).click();
  await page.waitForTimeout(900);
  const s2 = await state();
  check('위험 경로 → 정예 구역 진입', s2.sector === 2 && s2.mission === 'elite', JSON.stringify({ s: s2.sector, m: s2.mission }));

  await page.waitForTimeout(2200);
  const eliteOn = await state();
  check('정예 함선 등장', (eliteOn.elite ?? 0) > 0, `elite=${eliteOn.elite}`);

  // 정예 처치 → 모듈 즉시 획득
  await g(() => window.__spacepick.game.debugKillElite());
  await page.waitForTimeout(900);
  const eliteReward = await g(() => ({
    mode: window.__spacepick.game.mode,
    modules: window.__spacepick.game.player.modules,
    cards: window.__spacepick.game.cards.map((c) => c.id),
  }));
  check('정예 처치 → 모듈 보상 지급', eliteReward.modules.length >= 1, JSON.stringify(eliteReward.modules));
  check('엘리트 보상 후 강화 화면', eliteReward.mode === 'upgrade', eliteReward.mode);
  await page.locator('.card').first().click();
  await page.waitForTimeout(900);

  // 짝수 구역 → 다음 고정 구역(생존) 진입
  const s3 = await state();
  check('짝수 구역 후 고정 생존 구역 진행', s3.sector === 3 && s3.mission === 'survival', JSON.stringify({ s: s3.sector, m: s3.mission }));

  // ---- 생존 구역 → 경로 → 잔해 ----
  await page.waitForTimeout(1200);
  await g(() => window.__spacepick.game.debugEndSector(true));
  await page.waitForTimeout(900);
  if ((await page.locator('.upgrade-screen').count()) > 0) {
    await page.locator('.card').first().click();
    await page.waitForTimeout(800);
  }
  const pathAgain = await g(() => ({ mode: window.__spacepick.game.mode, paths: window.__spacepick.game.paths.length }));
  check('생존 구역 후 경로 분기', pathAgain.mode === 'path' && pathAgain.paths === 2, JSON.stringify(pathAgain));
  await page.locator('.path-card').first().click();
  await page.waitForTimeout(900);
  const s4 = await state();
  check('안전 경로 → 잔해 지대', s4.sector === 4 && s4.mission === 'debris', JSON.stringify({ s: s4.sector, m: s4.mission }));
  await page.waitForTimeout(2600);
  const debris = await g(() => ({ asteroids: window.__spacepick.game.asteroids.length, kinds: [...new Set(window.__spacepick.game.asteroids.map((a) => a.kind))] }));
  check('잔해 지대 · 소행성/보급 상자', debris.asteroids > 0, JSON.stringify(debris));

  // ---- 남은 구역 진행: 5(수송선) → 6(잔해) → 보스 ----
  await g(() => window.__spacepick.game.debugEndSector(true));
  await page.waitForTimeout(900);
  await resolveMenus();
  const s5 = await state();
  check('짝수 구역 후 고정 수송선 구역', s5.sector === 5 && s5.mission === 'escort', JSON.stringify({ s: s5.sector, m: s5.mission }));

  await g(() => window.__spacepick.game.debugEndSector(true));
  await page.waitForTimeout(900);
  await resolveMenus(1);
  const s6 = await state();
  check('마지막 분기 → 6구역', s6.sector === 6, JSON.stringify({ s: s6.sector, m: s6.mission }));

  await g(() => window.__spacepick.game.debugEndSector(true));
  await page.waitForTimeout(900);
  await resolveMenus();
  await page.waitForTimeout(2800);
  const boss0 = await state();
  check('6구역 종료 후 보스전 진입', boss0.sector === 7 && !!boss0.boss && boss0.boss.l > 0 && boss0.boss.r > 0 && boss0.boss.c > 0, JSON.stringify({ s: boss0.sector, b: boss0.boss }));
  const bossHud = await page.locator('.boss-parts .boss-part').count();
  check('보스 부위 HUD 3개', bossHud === 3, `parts=${bossHud}`);
  await snap('06-boss.png');

  // 코어 장갑(양 포대 생존 시 피해 감소)
  const coreArmor = await g(() => {
    const G = window.__spacepick.game;
    const b = G.boss;
    b.phase = 'recover';
    const p = { x: b.x, y: b.y - 6 };
    const before = b.core.hp;
    G.damageBossAt(p.x, p.y, 10, 20);
    return Number((before - b.core.hp).toFixed(2));
  });
  check('코어 장갑 상태 피해 감소', coreArmor < 20 * 0.5, `dmg=${coreArmor}`);

  // 왼쪽 포대 부채꼴 → 파괴 후 소멸
  const fan = await g(() => {
    const G = window.__spacepick.game;
    G.ebullets = [];
    G.boss.phase = 'attack';
    G.boss.attack = 'fan';
    G.boss.attackT = 2;
    G.boss.shotT = 0;
    G.debugAdvance(0.1);
    return G.ebullets.length;
  });
  check('좌 포대 부채꼴 탄막', fan > 0, `bullets=${fan}`);
  await g(() => window.__spacepick.game.debugBossPart('left'));
  const fanAfter = await g(() => {
    const G = window.__spacepick.game;
    G.ebullets = [];
    G.boss.phase = 'attack';
    G.boss.attack = 'fan';
    G.boss.attackT = 2;
    G.boss.shotT = 0;
    G.debugAdvance(0.2);
    return { bullets: G.ebullets.length, leftAlive: G.boss.left.alive };
  });
  check('좌 포대 파괴 → 부채꼴 공격 소멸', !fanAfter.leftAlive && fanAfter.bullets === 0, JSON.stringify(fanAfter));

  // 오른쪽 레이저 → 파괴 후 소멸
  const laser = await g(() => {
    const G = window.__spacepick.game;
    G.lasers = [];
    G.boss.attack = 'laser';
    G.boss.phase = 'telegraph';
    G.boss.phaseT = 0.12;
    G.debugAdvance(0.3);
    return { lasers: G.lasers.length, rightAlive: G.boss.right.alive };
  });
  check('우 포대 조준 레이저 발사', laser.lasers > 0, JSON.stringify(laser));
  await g(() => window.__spacepick.game.debugBossPart('right'));
  const laserAfter = await g(() => {
    const G = window.__spacepick.game;
    G.lasers = [];
    G.boss.attack = 'laser';
    G.boss.phase = 'telegraph';
    G.boss.phaseT = 0.12;
    G.debugAdvance(0.4);
    return { lasers: G.lasers.length, exposed: !G.boss.left.alive && !G.boss.right.alive, rightAlive: G.boss.right.alive };
  });
  check('우 포대 파괴 → 레이저 소멸 · 코어 노출', laserAfter.lasers === 0 && laserAfter.exposed, JSON.stringify(laserAfter));

  // 코어 노출 후 피해 증가
  const coreOpen = await g(() => {
    const G = window.__spacepick.game;
    const b = G.boss;
    b.phase = 'recover';
    const p = { x: b.x, y: b.y - 6 };
    const before = b.core.hp;
    G.damageBossAt(p.x, p.y, 10, 20);
    return Number((before - b.core.hp).toFixed(2));
  });
  check('코어 노출 후 피해 증가', coreOpen > coreArmor * 2, `before=${coreArmor} after=${coreOpen}`);
  await snap('07-boss-parts.png');

  // 클리어
  await g(() => window.__spacepick.game.debugKillBoss());
  await page.waitForSelector('.end-screen.clear', { timeout: 8000 });
  await page.waitForTimeout(800);
  const clear = await g(() => ({
    mode: window.__spacepick.game.mode,
    score: window.__spacepick.game.hud.score,
    best: localStorage.getItem('spacepick.best.v1'),
    balance: JSON.parse(localStorage.getItem('spacepick.balance.v1') || 'null'),
    newBest: !!document.querySelector('.new-best'),
  }));
  check('보스 격침 → 클리어 화면', clear.mode === 'clear' && clear.newBest, JSON.stringify({ mode: clear.mode, best: clear.best }));
  check('밸런스 데이터 저장', !!clear.balance && clear.balance.sectors.length > 0, JSON.stringify(clear.balance && { total: clear.balance.totalSeconds, dps: clear.balance.dps, sectors: clear.balance.sectors.length }));
  await snap('08-clear.png');

  // ---- 게임오버 ----
  await page.click('.end-screen.clear .primary-btn');
  await page.waitForTimeout(900);
  await g(() => window.__spacepick.game.debugGameOver());
  await page.waitForSelector('.end-screen:not(.clear)', { timeout: 5000 });
  await page.waitForTimeout(700);
  const over = await state();
  const overButtons = await page.locator('.end-screen:not(.clear) .overlay-btns button').count();
  check('게임오버 화면 · 재시작 버튼', over.mode === 'gameover' && overButtons === 2, `${over.mode} buttons=${overButtons}`);
  await snap('09-gameover.png');

  // ---- 타이틀 복귀 ----
  await page.click('.end-screen:not(.clear) .ghost-btn');
  await page.waitForTimeout(700);
  check('타이틀 복귀 · 최고 점수 표시', (await state()).mode === 'title', `best=${await page.textContent('.best-card strong')}`);

  // ---- PC 키보드 이동/일시정지 ----
  await page.click('.start-btn');
  await page.waitForTimeout(600);
  const kb0 = await state();
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(320);
  await page.keyboard.up('ArrowLeft');
  const kb1 = await state();
  check('PC 방향키 이동', kb1.x < kb0.x - 20, `${kb0.x} → ${kb1.x}`);
  await page.keyboard.press('Shift');
  await page.waitForTimeout(120);
  check('PC Shift 대시', (await state()).dash.some((v) => v > 0));
  await page.keyboard.press('e');
  await page.waitForTimeout(120);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('PC Esc 일시정지', (await state()).mode === 'paused');

  // ---- 보너스 실패(수송선 도주) → 게임오버 없이 진행 ----
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await g(() => {
    const G = window.__spacepick.game;
    G.convoy.y = 1200;
    G.debugAdvance(0.9);
  });
  await page.waitForTimeout(500);
  const failBonus = await g(() => ({
    mode: window.__spacepick.game.mode,
    sector: window.__spacepick.game.sector,
    cards: window.__spacepick.game.cards.map((c) => c.id),
  }));
  check(
    '수송선 도주(보너스 실패) → 게임오버 없이 강화 진행',
    failBonus.mode === 'upgrade' && !failBonus.cards.some((id) => id.startsWith('bonus_')),
    JSON.stringify(failBonus),
  );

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
