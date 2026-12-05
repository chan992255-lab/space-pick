import { AudioEngine, TrackId } from './audio';
import { EnemyKind, Hud, Mode, Result, UPGRADES, Upgrade } from './types';

export const W = 390;
export const H = 844;

const PLAY_L = 22;
const PLAY_R = W - 22;
const PLAY_TOP = 150;
const PLAY_BOTTOM = H - 46;

const STAGE_SECONDS = 30;
const BEST_KEY = 'spacepick.best.v1';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

interface Palette {
  a: string;
  b: string;
  neb: string;
  accent: string;
}

const PALETTES: Palette[] = [
  { a: '#05030f', b: '#190b38', neb: '#6b3df0', accent: '#8b5cf6' }, // stage 1 — 보랏빛 성계
  { a: '#01131a', b: '#063138', neb: '#12b8a6', accent: '#2ee6c8' }, // stage 2 — 청록 성운
  { a: '#190208', b: '#3b0716', neb: '#ff2d6f', accent: '#ff5c8a' }, // stage 3 — 진홍 소행성대
  { a: '#0a0208', b: '#2a0311', neb: '#ff1e3c', accent: '#ff3355' }, // boss — 보스 성역
];

const STAGE_SUB: Record<number, string> = {
  1: '외곽 성계 · 정찰 함대',
  2: '청록 성운 · 중장갑 함대',
  3: '진홍 소행성대 · 자폭 부대',
  4: '보스 성역',
};

interface Star {
  x: number;
  y: number;
  z: number;
  s: number;
}

interface Laser {
  x: number;
  y: number;
  vy: number;
  r: number;
  dmg: number;
}

interface Missile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
}

interface EBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  baseX: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  score: number;
  t: number;
  phase: number;
  flash: number;
  shieldCd: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  drag: number;
}

interface Pop {
  x: number;
  y: number;
  vy: number;
  life: number;
  text: string;
  color: string;
}

interface Player {
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  dmg: number;
  fireInterval: number;
  fireTimer: number;
  missiles: number;
  missileTimer: number;
  shields: number;
  speed: number;
  invuln: number;
  shieldAngle: number;
}

type BossPhase = 'enter' | 'fight' | 'dash' | 'return' | 'dying';

interface Boss {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  t: number;
  phase: BossPhase;
  pat: number;
  patT: number;
  shotT: number;
  burst: number;
  flash: number;
  dashFromX: number;
  dashFromY: number;
  dashToX: number;
  dashToY: number;
  deathT: number;
  exploded: number;
}

interface Handlers {
  onMode: (mode: Mode) => void;
  onUpgrade: (choices: Upgrade[]) => void;
  onGameOver: (r: Result) => void;
  onClear: (r: Result) => void;
}

const hexToRgb = (hex: string) => {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ] as [number, number, number];
};

/** '#rrggbb' 와 'rgb(r,g,b)' 둘 다 파싱한다. */
const parseColor = (color: string): [number, number, number] => {
  if (color.startsWith('rgb')) {
    const m = color.match(/\d+(\.\d+)?/g);
    if (m && m.length >= 3) return [Number(m[0]), Number(m[1]), Number(m[2])];
    return [0, 0, 0];
  }
  return hexToRgb(color);
};

const mixColor = (a: string, b: string, t: number) => {
  const ca = parseColor(a);
  const cb = parseColor(b);
  const k = clamp(t, 0, 1);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * k);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * k);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * k);
  return `rgb(${r},${g},${bl})`;
};

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: AudioEngine;
  private handlers: Handlers;
  private ratio = 1;
  private raf = 0;
  private last = 0;
  private time = 0;

  mode: Mode = 'title';
  hud: Hud;
  choices: Upgrade[] = [];

  private player: Player = this.makePlayer();
  private enemies: Enemy[] = [];
  private lasers: Laser[] = [];
  private missiles: Missile[] = [];
  private ebullets: EBullet[] = [];
  private particles: Particle[] = [];
  private pops: Pop[] = [];
  private stars: Star[] = [];
  private boss: Boss | null = null;

  private score = 0;
  private level = 1;
  private nextLevelAt = 100;
  private stage = 1;
  private stageElapsed = 0;
  private transition = 0;
  private spawnTimer = 0.9;
  private pendingUp = 0;
  private best = 0;
  private banner = '';
  private bannerSub = '';
  private bannerT = 0;
  private shake = 0;
  private flash = 0;
  private bestNew = false;

  private pal: Palette = { ...PALETTES[0] };
  private palTarget = 0;

  private dragging = false;
  private lastPx = 0;
  private lastPy = 0;
  private keys = new Set<string>();
  private enemyId = 1;

  constructor(canvas: HTMLCanvasElement, audio: AudioEngine, handlers: Handlers) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');
    this.ctx = ctx;
    this.audio = audio;
    this.handlers = handlers;
    try {
      this.best = Number(localStorage.getItem(BEST_KEY) || '0') || 0;
    } catch {
      this.best = 0;
    }
    this.hud = this.emptyHud();
    this.initStars();
    this.resize();
    this.attach();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.updateHud();
  }

  private makePlayer(): Player {
    return {
      x: W / 2,
      y: H - 120,
      r: 13,
      hp: 5,
      maxHp: 5,
      dmg: 1,
      fireInterval: 0.2,
      fireTimer: 0.1,
      missiles: 1,
      missileTimer: 0.8,
      shields: 1,
      speed: 320,
      invuln: 0,
      shieldAngle: 0,
    };
  }

  private emptyHud(): Hud {
    return {
      mode: 'title',
      score: 0,
      best: this.best,
      hp: 5,
      maxHp: 5,
      stage: 1,
      level: 1,
      stageProgress: 0,
      bossHp: 0,
      bossMax: 0,
      banner: '',
      bannerSub: '',
    };
  }

  private initStars() {
    const stars: Star[] = [];
    for (let i = 0; i < 110; i++) {
      const z = Math.random();
      stars.push({ x: Math.random() * W, y: Math.random() * H, z, s: 0.5 + z * 1.7 });
    }
    this.stars = stars;
  }

  // ---------------- lifecycle ----------------

  start() {
    this.resetRun();
    this.setMode('running');
    this.banner = 'STAGE 1';
    this.bannerSub = STAGE_SUB[1];
    this.bannerT = 1.8;
    this.audio.playTrack('stage1');
  }

  restart() {
    this.audio.stopMusic();
    this.start();
  }

  toTitle() {
    this.resetRun();
    this.setMode('title');
    this.audio.stopMusic();
  }

  pause() {
    if (this.mode !== 'running') return;
    this.cancelDrag();
    this.setMode('paused');
    this.audio.stopMusic();
  }

  resume() {
    if (this.mode !== 'paused') return;
    this.setMode('running');
    this.audio.playTrack(this.currentTrack());
  }

  togglePause() {
    if (this.mode === 'running') this.pause();
    else if (this.mode === 'paused') this.resume();
  }

  private currentTrack(): TrackId {
    if (this.boss) return 'boss';
    return (`stage${this.stage}` as TrackId) || 'stage1';
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.hud.mode = m;
    this.handlers.onMode(m);
  }

  private resetRun() {
    this.player = this.makePlayer();
    this.enemies = [];
    this.lasers = [];
    this.missiles = [];
    this.ebullets = [];
    this.particles = [];
    this.pops = [];
    this.boss = null;
    this.score = 0;
    this.level = 1;
    this.nextLevelAt = 100;
    this.stage = 1;
    this.stageElapsed = 0;
    this.transition = 0;
    this.spawnTimer = 0.9;
    this.pendingUp = 0;
    this.banner = '';
    this.bannerSub = '';
    this.bannerT = 0;
    this.shake = 0;
    this.flash = 0;
    this.bestNew = false;
    this.pal = { ...PALETTES[0] };
    this.palTarget = 0;
    this.cancelDrag();
    this.enemyId = 1;
    this.choices = [];
    this.updateHud();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.detach();
    this.audio.stopMusic();
  }

  // ---------------- 검증용 훅 (#qa 해시에서만 연결) ----------------

  debugAddScore(n: number) {
    if (this.mode !== 'running') return;
    this.addScore(n);
    this.updateHud();
  }

  debugSkipToBoss() {
    if (this.mode !== 'running') return;
    this.stage = 3;
    this.stageElapsed = STAGE_SECONDS;
    this.enemies = [];
    this.ebullets = [];
    this.spawnBoss();
    this.updateHud();
  }

  debugKillBoss() {
    if (!this.boss) return;
    this.damageBoss(99999);
  }

  debugHeal() {
    this.player.hp = this.player.maxHp;
  }

  debugSetHp(n: number) {
    this.player.hp = n;
    this.updateHud();
  }

  debugHurt() {
    if (this.mode === 'running') this.hurt(1);
  }

  debugGameOver() {
    if (this.mode !== 'running') return;
    this.player.hp = 0;
    this.die();
  }

  // ---------------- input ----------------

  private attach() {
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private detach() {
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden && this.mode === 'running') this.pause();
  };

  private toLocal(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * W,
      y: ((clientY - r.top) / Math.max(1, r.height)) * H,
    };
  }

  private onDown = (e: PointerEvent) => {
    e.preventDefault();
    this.audio.ensure();
    if (this.mode !== 'running') return;
    const p = this.toLocal(e.clientX, e.clientY);
    this.dragging = true;
    this.lastPx = p.x;
    this.lastPy = p.y;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  private onMove = (e: PointerEvent) => {
    if (!this.dragging || this.mode !== 'running') return;
    e.preventDefault();
    const p = this.toLocal(e.clientX, e.clientY);
    const dx = p.x - this.lastPx;
    const dy = p.y - this.lastPy;
    this.lastPx = p.x;
    this.lastPy = p.y;
    const pl = this.player;
    pl.x = clamp(pl.x + dx, PLAY_L + 14, PLAY_R - 14);
    pl.y = clamp(pl.y + dy, PLAY_TOP + 20, PLAY_BOTTOM - 10);
  };

  private onUp = () => {
    this.dragging = false;
  };

  private cancelDrag() {
    this.dragging = false;
    this.keys.clear();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' '].includes(k)) {
      e.preventDefault();
      this.keys.add(k);
    }
    if (k === 'escape' || k === 'p') this.togglePause();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = rect.width || W;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const ratio = clamp((cssW / W) * dpr, 1, 3.2);
    this.ratio = ratio;
    const pw = Math.round(W * ratio);
    const ph = Math.round(H * ratio);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  };

  // ---------------- upgrade ----------------

  chooseUpgrade(id: string) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up || this.mode !== 'upgrade') return;
    const p = this.player;
    switch (id) {
      case 'atk':
        p.dmg += 1;
        break;
      case 'rate':
        p.fireInterval = Math.max(0.07, p.fireInterval * 0.86);
        break;
      case 'hp':
        p.maxHp += 1;
        p.hp = Math.min(p.maxHp, p.hp + 2);
        break;
      case 'shield':
        p.shields = Math.min(6, p.shields + 1);
        break;
      case 'missile':
        p.missiles = Math.min(5, p.missiles + 1);
        break;
      case 'speed':
        p.speed = Math.min(620, p.speed + 55);
        break;
      default:
        break;
    }
    this.audio.upgradePick();
    this.choices = [];
    this.setMode('running');
    if (this.pendingUp > 0) this.openUpgrade();
  }

  private queueUpgrade() {
    this.pendingUp += 1;
    if (this.mode === 'running') this.openUpgrade();
  }

  private openUpgrade() {
    if (this.pendingUp <= 0 || this.mode !== 'running') return;
    this.pendingUp -= 1;
    const pool = [...UPGRADES];
    const picked: Upgrade[] = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    this.choices = picked;
    this.cancelDrag();
    this.setMode('upgrade');
    this.audio.levelUp();
    this.handlers.onUpgrade(picked);
  }

  // ---------------- loop ----------------

  private loop = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.mode === 'running') {
      this.update(dt);
    } else if (this.mode === 'title' || this.mode === 'clear' || this.mode === 'gameover') {
      this.time += dt;
      this.updateStars(dt);
      this.lerpPalette(dt);
      this.updateBanner(dt);
      this.updateParticles(dt);
    }
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    this.time += dt;
    this.updateStars(dt);
    this.lerpPalette(dt);
    this.updateBanner(dt);
    this.shake = Math.max(0, this.shake - dt * 44);
    this.flash = Math.max(0, this.flash - dt * 3.2);

    this.updateStage(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateLasers(dt);
    this.updateMissiles(dt);
    this.updateEBullets(dt);
    this.updateBoss(dt);
    this.updateParticles(dt);
    this.updatePops(dt);
    this.collide();
    this.updateHud();
  }

  private updateStars(dt: number) {
    for (const s of this.stars) {
      s.y += (14 + s.z * 95) * dt;
      if (s.y > H + 4) {
        s.y = -6;
        s.x = Math.random() * W;
      }
    }
  }

  private lerpPalette(dt: number) {
    const target = PALETTES[this.palTarget] || PALETTES[0];
    const k = Math.min(1, dt * 1.6);
    this.pal = {
      a: mixColor(this.pal.a, target.a, k),
      b: mixColor(this.pal.b, target.b, k),
      neb: mixColor(this.pal.neb, target.neb, k),
      accent: mixColor(this.pal.accent, target.accent, k),
    };
  }

  private updateBanner(dt: number) {
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) {
        this.banner = '';
        this.bannerSub = '';
      }
    }
  }

  private showBanner(main: string, sub: string, t: number) {
    this.banner = main;
    this.bannerSub = sub;
    this.bannerT = t;
  }

  private updateStage(dt: number) {
    if (this.boss) return;
    if (this.transition > 0) {
      this.transition -= dt;
      if (this.transition <= 0) {
        this.stage += 1;
        this.stageElapsed = 0;
        this.palTarget = this.stage - 1;
        this.spawnTimer = 1.1;
        this.audio.playTrack(this.currentTrack());
        this.showBanner(`STAGE ${this.stage}`, STAGE_SUB[this.stage] || '', 1.7);
      }
      return;
    }
    this.stageElapsed += dt;
    if (this.stage < 3 && this.stageElapsed >= STAGE_SECONDS) {
      this.transition = 1.6;
      this.palTarget = this.stage; // 다음 성계 팔레트로 미리 이동
      this.showBanner(`STAGE ${this.stage + 1}`, STAGE_SUB[this.stage + 1] || '', 1.6);
      this.audio.stopMusic();
      this.clearEnemyBullets();
      return;
    }
    if (this.stage >= 3 && this.stageElapsed >= STAGE_SECONDS) {
      this.spawnBoss();
      return;
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnEnemy(this.pickKind());
      const base = [0, 0.8, 0.68, 0.5][this.stage] ?? 0.9;
      const ramp = 1 - Math.min(0.3, (this.stageElapsed / STAGE_SECONDS) * 0.3);
      this.spawnTimer = base * ramp * rand(0.72, 1.2);
    }
  }

  private clearEnemyBullets() {
    for (const b of this.ebullets) {
      this.burst(b.x, b.y, 3, '#ff7a8a', 50);
    }
    this.ebullets = [];
  }

  private pickKind(): EnemyKind {
    const r = Math.random();
    if (this.stage <= 1) return r < 0.72 ? 'grunt' : 'fast';
    if (this.stage === 2) {
      if (r < 0.34) return 'grunt';
      if (r < 0.58) return 'fast';
      if (r < 0.78) return 'tank';
      return 'zigzag';
    }
    if (r < 0.24) return 'grunt';
    if (r < 0.5) return 'fast';
    if (r < 0.68) return 'tank';
    if (r < 0.85) return 'zigzag';
    return 'kamikaze';
  }

  private spawnEnemy(kind: EnemyKind) {
    const s = this.stage;
    const x = rand(PLAY_L + 28, PLAY_R - 28);
    const spec: Record<EnemyKind, { hp: number; r: number; score: number; vy: number }> = {
      grunt: { hp: 3 + s, r: 13, score: 10, vy: 92 + s * 10 },
      fast: { hp: 2, r: 10, score: 15, vy: 200 + s * 14 },
      tank: { hp: 13 + s * 5, r: 22, score: 30, vy: 46 + s * 4 },
      zigzag: { hp: 5 + s, r: 13, score: 20, vy: 76 + s * 6 },
      kamikaze: { hp: 4, r: 14, score: 25, vy: 90 },
    };
    const sp = spec[kind];
    this.enemies.push({
      id: this.enemyId++,
      kind,
      x,
      y: -40,
      baseX: x,
      vx: 0,
      vy: sp.vy,
      hp: sp.hp,
      maxHp: sp.hp,
      r: sp.r,
      score: sp.score,
      t: 0,
      phase: Math.random() * Math.PI * 2,
      flash: 0,
      shieldCd: 0,
    });
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    let kx = 0;
    let ky = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) kx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) kx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) ky -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) ky += 1;
    if (kx || ky) {
      const len = Math.hypot(kx, ky) || 1;
      p.x += (kx / len) * p.speed * dt;
      p.y += (ky / len) * p.speed * dt;
    }
    p.x = clamp(p.x, PLAY_L + 14, PLAY_R - 14);
    p.y = clamp(p.y, PLAY_TOP + 20, PLAY_BOTTOM - 10);

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    p.shieldAngle += dt * 2.3;

    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      this.fireLaser();
      p.fireTimer = Math.max(0.06, p.fireTimer + p.fireInterval);
    }

    p.missileTimer -= dt;
    if (p.missileTimer <= 0) {
      this.fireMissiles();
      p.missileTimer = 1.15;
    }

    // 엔진 잔불
    if (Math.random() < 0.55) {
      this.particles.push({
        x: p.x + rand(-3, 3),
        y: p.y + 18,
        vx: rand(-16, 16),
        vy: rand(60, 120),
        life: 0.28,
        max: 0.28,
        size: rand(1.5, 3),
        color: Math.random() < 0.5 ? '#20e3ff' : '#7c5cff',
        drag: 0.9,
      });
    }
  }

  private fireLaser() {
    const p = this.player;
    this.lasers.push({ x: p.x, y: p.y - 20, vy: -760, r: 4, dmg: p.dmg });
    this.audio.shoot();
  }

  private fireMissiles() {
    const p = this.player;
    const n = p.missiles;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 16;
      const ang = -Math.PI / 2 + off * 0.012;
      this.missiles.push({
        x: p.x + off * 0.6,
        y: p.y + 2,
        vx: Math.cos(ang) * 220,
        vy: Math.sin(ang) * 220,
        r: 4,
        dmg: 2,
        life: 2.8,
      });
    }
    if (n > 0) this.audio.missile();
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.enemies) {
      e.t += dt;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 5);
      if (e.shieldCd > 0) e.shieldCd = Math.max(0, e.shieldCd - dt);

      switch (e.kind) {
        case 'grunt':
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.t * 1.4 + e.phase) * 18;
          break;
        case 'fast':
          e.y += e.vy * dt;
          break;
        case 'tank':
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.t * 0.8 + e.phase) * 10;
          break;
        case 'zigzag':
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.t * 2.7 + e.phase) * 72;
          break;
        case 'kamikaze': {
          if (e.t < 0.7) {
            e.y += e.vy * dt;
          } else {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = 255;
            e.vx += (Math.cos(ang) * sp - e.vx) * Math.min(1, dt * 3.2);
            e.vy += (Math.sin(ang) * sp - e.vy) * Math.min(1, dt * 3.2);
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            if (Math.random() < 0.5) {
              this.particles.push({
                x: e.x,
                y: e.y,
                vx: rand(-20, 20),
                vy: rand(-20, 20),
                life: 0.25,
                max: 0.25,
                size: 2,
                color: '#ff9f43',
                drag: 0.9,
              });
            }
          }
          break;
        }
        default:
          break;
      }
      e.x = clamp(e.x, 8, W - 8);
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.y < H + 70 && e.x > -100 && e.x < W + 100);
  }

  private updateLasers(dt: number) {
    for (const b of this.lasers) b.y += b.vy * dt;
    this.lasers = this.lasers.filter((b) => b.y > -30);
  }

  private nearestTarget(x: number, y: number): { x: number; y: number; enemy?: Enemy } | null {
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.enemies) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (this.boss && this.boss.phase !== 'dying') {
      const d = (this.boss.x - x) ** 2 + (this.boss.y - y) ** 2;
      if (!best || d < bd) return { x: this.boss.x, y: this.boss.y };
    }
    if (best) return { x: best.x, y: best.y, enemy: best };
    return null;
  }

  private updateMissiles(dt: number) {
    for (const m of this.missiles) {
      m.life -= dt;
      const target = this.nearestTarget(m.x, m.y);
      if (target) {
        const want = Math.atan2(target.y - m.y, target.x - m.x);
        const cur = Math.atan2(m.vy, m.vx);
        let diff = want - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = clamp(diff, -5.2 * dt, 5.2 * dt);
        const ang = cur + turn;
        const sp = 330;
        m.vx = Math.cos(ang) * sp;
        m.vy = Math.sin(ang) * sp;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (Math.random() < 0.8) {
        this.particles.push({
          x: m.x,
          y: m.y,
          vx: rand(-14, 14),
          vy: rand(-14, 14),
          life: 0.3,
          max: 0.3,
          size: rand(1.5, 2.6),
          color: '#ffb347',
          drag: 0.88,
        });
      }
    }
    this.missiles = this.missiles.filter(
      (m) => m.life > 0 && m.x > -40 && m.x < W + 40 && m.y > -40 && m.y < H + 40,
    );
  }

  private updateEBullets(dt: number) {
    for (const b of this.ebullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.ebullets = this.ebullets.filter(
      (b) => b.y > -30 && b.y < H + 40 && b.x > -40 && b.x < W + 40,
    );
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - p.drag * dt * 3;
      p.vy *= 1 - p.drag * dt * 3;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  private updatePops(dt: number) {
    for (const p of this.pops) {
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= 1 - dt * 1.6;
    }
    this.pops = this.pops.filter((p) => p.life > 0);
  }

  // ---------------- collisions ----------------

  private collide() {
    const p = this.player;

    // 레이저
    for (const b of this.lasers) {
      let hit = false;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + b.r) ** 2) {
          this.damageEnemy(e, b.dmg);
          hit = true;
          break;
        }
      }
      if (!hit && this.boss && this.boss.phase !== 'dying') {
        if (this.hitBoss(b.x, b.y, b.r)) {
          this.damageBoss(b.dmg);
          hit = true;
        }
      }
      if (hit) b.y = -100;
    }
    this.lasers = this.lasers.filter((b) => b.y > -40);

    // 유도탄
    for (const m of this.missiles) {
      let hit = false;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if ((e.x - m.x) ** 2 + (e.y - m.y) ** 2 < (e.r + m.r) ** 2) {
          this.damageEnemy(e, m.dmg);
          hit = true;
          break;
        }
      }
      if (!hit && this.boss && this.boss.phase !== 'dying' && this.hitBoss(m.x, m.y, m.r)) {
        this.damageBoss(m.dmg);
        hit = true;
      }
      if (hit) {
        m.life = 0;
        this.burst(m.x, m.y, 6, '#ffb347', 120);
      }
    }
    this.missiles = this.missiles.filter((m) => m.life > 0);

    // 궤도 방패
    if (p.shields > 0) {
      const orbs = this.orbPositions();
      for (const o of orbs) {
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.shieldCd > 0) continue;
          if ((e.x - o.x) ** 2 + (e.y - o.y) ** 2 < (e.r + 7) ** 2) {
            this.damageEnemy(e, 3);
            e.shieldCd = 0.35;
            this.burst(o.x, o.y, 4, '#20e3ff', 90);
          }
        }
        for (let i = this.ebullets.length - 1; i >= 0; i--) {
          const b = this.ebullets[i];
          if ((b.x - o.x) ** 2 + (b.y - o.y) ** 2 < (b.r + 8) ** 2) {
            this.burst(b.x, b.y, 4, '#9fe8ff', 80);
            this.ebullets.splice(i, 1);
            this.audio.hit();
          }
        }
        if (this.boss && this.boss.phase !== 'dying' && this.hitBoss(o.x, o.y, 7)) {
          this.damageBoss(1.6);
          this.burst(o.x, o.y, 5, '#20e3ff', 100);
        }
      }
    }

    // 적과 충돌
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + p.r) ** 2) {
        this.hurt(1);
        this.damageEnemy(e, 6);
        if (e.kind === 'kamikaze') {
          this.explodeAt(e.x, e.y, 26);
          e.hp = 0;
        }
      }
    }

    // 적 탄
    for (let i = this.ebullets.length - 1; i >= 0; i--) {
      const b = this.ebullets[i];
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.r + p.r) ** 2) {
        this.ebullets.splice(i, 1);
        this.hurt(b.dmg);
      }
    }

    // 보스 몸통
    if (this.boss && this.boss.phase !== 'dying') {
      const b = this.boss;
      if (Math.abs(b.x - p.x) < 62 && Math.abs(b.y - p.y) < 46) this.hurt(2);
    }
  }

  private hitBoss(x: number, y: number, r: number) {
    if (!this.boss) return false;
    const b = this.boss;
    const nx = clamp(x, b.x - 56, b.x + 56);
    const ny = clamp(y, b.y - 34, b.y + 34);
    return (nx - x) ** 2 + (ny - y) ** 2 < (r + 4) ** 2;
  }

  private damageEnemy(e: Enemy, dmg: number) {
    e.hp -= dmg;
    e.flash = 1;
    if (e.hp <= 0) {
      this.killEnemy(e);
    } else {
      this.burst(e.x, e.y, 2, '#ffffff', 60, 0.55);
      this.audio.hit();
    }
  }

  private killEnemy(e: Enemy) {
    this.addScore(e.score);
    const color =
      e.kind === 'tank' ? '#ff7a59' : e.kind === 'fast' ? '#c6ff4d' : e.kind === 'zigzag' ? '#39e6ff' : e.kind === 'kamikaze' ? '#ff9f43' : '#a88bff';
    this.explodeAt(e.x, e.y, e.r + 6, color);
    this.pops.push({ x: e.x, y: e.y - 8, vy: -34, life: 0.8, text: `+${e.score}`, color });
    this.audio.explode(e.kind === 'tank');
    this.shake = Math.min(12, this.shake + (e.kind === 'tank' ? 5 : 1.6));
    if (e.kind === 'kamikaze' || e.kind === 'tank') this.audio.hit();
  }

  private hurt(dmg: number) {
    const p = this.player;
    if (p.invuln > 0 || this.mode !== 'running') return;
    p.hp -= dmg;
    p.invuln = 1.5;
    this.shake = 14;
    this.flash = 0.75;
    this.audio.playerHit();
    this.burst(p.x, p.y, 12, '#ff5c8a', 180);
    if (p.hp <= 0) {
      p.hp = 0;
      this.die();
    }
  }

  private die() {
    this.explodeAt(this.player.x, this.player.y, 34, '#20e3ff');
    this.explodeAt(this.player.x, this.player.y, 48, '#7c5cff');
    this.audio.stopMusic();
    this.audio.gameOver();
    this.shake = 22;
    const res = this.commitScore();
    this.setMode('gameover');
    this.handlers.onGameOver(res);
  }

  private commitScore(): Result {
    const newBest = this.score > this.best;
    if (newBest) {
      this.best = this.score;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        /* noop */
      }
    }
    this.bestNew = newBest;
    return {
      score: this.score,
      best: this.best,
      newBest,
      stage: this.stage,
      level: this.level,
    };
  }

  private addScore(n: number) {
    this.score += n;
    while (this.score >= this.nextLevelAt) {
      this.nextLevelAt += 100;
      this.level += 1;
      this.queueUpgrade();
    }
  }

  // ---------------- boss ----------------

  private spawnBoss() {
    this.boss = {
      x: W / 2,
      y: -110,
      hp: 320,
      maxHp: 320,
      t: 0,
      phase: 'enter',
      pat: 0,
      patT: 0,
      shotT: 0,
      burst: 0,
      flash: 0,
      dashFromX: W / 2,
      dashFromY: 200,
      dashToX: W / 2,
      dashToY: 200,
      deathT: 1.8,
      exploded: 0,
    };
    this.palTarget = 3;
    this.audio.playTrack('boss');
    this.audio.bossWarn();
    this.showBanner('WARNING', '보스 함선 접근 중', 2.4);
    this.clearEnemyBullets();
    this.shake = 8;
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    b.t += dt;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 5);

    if (b.phase === 'enter') {
      b.y += 78 * dt;
      if (b.y >= 200) {
        b.y = 200;
        b.phase = 'fight';
        b.pat = 0;
        b.patT = 0;
        b.shotT = 0.6;
      }
      return;
    }

    if (b.phase === 'dying') {
      b.deathT -= dt;
      b.x += Math.sin(b.t * 4) * 20 * dt;
      if (b.t > b.exploded * 0.14 && b.exploded < 12) {
        b.exploded++;
        this.explodeAt(b.x + rand(-60, 60), b.y + rand(-34, 34), rand(14, 30), Math.random() < 0.5 ? '#ffd166' : '#ff5c8a');
        this.audio.explode(true);
        this.shake = Math.min(20, this.shake + 3);
      }
      if (b.deathT <= 0) this.finishClear();
      return;
    }

    if (b.phase === 'fight') {
      b.x = W / 2 + Math.sin(b.t * 0.85) * 112;
      b.y = 200 + Math.sin(b.t * 0.6) * 8;
      b.patT += dt;
      if (b.pat === 0) {
        // 부채꼴 탄
        b.shotT -= dt;
        if (b.shotT <= 0) {
          this.bossFan();
          b.shotT = 0.62;
        }
        if (b.patT > 2.6) this.nextBossPattern();
      } else if (b.pat === 1) {
        // 직선 연속 탄
        b.shotT -= dt;
        if (b.shotT <= 0) {
          this.bossBurst();
          b.shotT = 0.12;
        }
        if (b.patT > 2.4) this.nextBossPattern();
      } else {
        // 돌진 준비
        b.shotT -= dt;
        if (b.patT < 0.75) {
          if (Math.random() < 0.6) {
            this.particles.push({
              x: b.x + rand(-50, 50),
              y: b.y + rand(-26, 26),
              vx: rand(-30, 30),
              vy: rand(-10, 40),
              life: 0.4,
              max: 0.4,
              size: rand(2, 4),
              color: '#ff3355',
              drag: 0.9,
            });
          }
        } else if (b.patT < 1.32) {
          b.phase = 'dash';
          b.dashFromX = b.x;
          b.dashFromY = b.y;
          b.dashToX = this.player.x;
          b.dashToY = clamp(this.player.y - 60, 300, H - 260);
          b.patT = 0;
          this.audio.bossDash();
        }
      }
      return;
    }

    if (b.phase === 'dash') {
      b.patT += dt;
      const k = clamp(b.patT / 0.62, 0, 1);
      const e = k * k;
      b.x = b.dashFromX + (b.dashToX - b.dashFromX) * e;
      b.y = b.dashFromY + (b.dashToY - b.dashFromY) * e;
      if (Math.random() < 0.9) {
        this.particles.push({
          x: b.x + rand(-40, 40),
          y: b.y + rand(-24, 24),
          vx: rand(-40, 40),
          vy: rand(-60, 10),
          life: 0.35,
          max: 0.35,
          size: rand(2, 5),
          color: '#ff3355',
          drag: 0.86,
        });
      }
      if (k >= 1) {
        b.phase = 'return';
        b.patT = 0;
        b.dashFromX = b.x;
        b.dashFromY = b.y;
        this.shake = Math.max(this.shake, 8);
      }
      return;
    }

    if (b.phase === 'return') {
      b.patT += dt;
      const k = clamp(b.patT / 1.1, 0, 1);
      b.x = b.dashFromX + (W / 2 - b.dashFromX) * k;
      b.y = b.dashFromY + (200 - b.dashFromY) * k;
      if (k >= 1) {
        b.phase = 'fight';
        b.pat = 0;
        b.patT = 0;
        b.shotT = 0.5;
      }
    }
  }

  private nextBossPattern() {
    const b = this.boss;
    if (!b) return;
    b.pat = (b.pat + 1) % 3;
    b.patT = 0;
    b.shotT = b.pat === 1 ? 0.15 : 0.55;
    b.burst = 0;
  }

  private bossFan() {
    const b = this.boss;
    if (!b) return;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = Math.PI / 2 + (i - (n - 1) / 2) * 0.16;
      this.ebullets.push({
        x: b.x,
        y: b.y + 34,
        vx: Math.cos(ang) * 175,
        vy: Math.sin(ang) * 175,
        r: 6,
        dmg: 1,
        color: '#ff4d6d',
      });
    }
    this.audio.missile();
  }

  private bossBurst() {
    const b = this.boss;
    if (!b) return;
    const p = this.player;
    for (const side of [-42, 42]) {
      const sx = b.x + side;
      const sy = b.y + 26;
      const ang = Math.atan2(p.y - sy, p.x - sx);
      this.ebullets.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * 275,
        vy: Math.sin(ang) * 275,
        r: 5,
        dmg: 1,
        color: '#ff9f43',
      });
    }
    this.audio.shoot();
  }

  private damageBoss(dmg: number) {
    const b = this.boss;
    if (!b || b.phase === 'dying') return;
    b.hp -= dmg;
    b.flash = 1;
    this.audio.hit();
    this.burst(b.x + rand(-50, 50), b.y + rand(-30, 30), 2, '#ffd166', 80, 0.5);
    if (b.hp <= 0) {
      b.hp = 0;
      b.phase = 'dying';
      b.deathT = 1.8;
      b.t = 0;
      b.exploded = 0;
      this.score += 500;
      this.pops.push({ x: b.x, y: b.y, vy: -40, life: 1.4, text: '+500', color: '#ffd166' });
      this.audio.explode(true);
      this.shake = 20;
      this.clearEnemyBullets();
    }
  }

  private finishClear() {
    const res = this.commitScore();
    this.audio.stopMusic();
    this.audio.clear();
    this.setMode('clear');
    this.boss = null;
    this.hud.bossHp = 0;
    this.hud.bossMax = 0;
    this.handlers.onClear(res);
  }

  // ---------------- effects ----------------

  private explodeAt(x: number, y: number, r: number, color = '#ff9f43') {
    const n = Math.round(clamp(r * 0.9, 10, 34));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = rand(40, 60 + r * 4);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(0.3, 0.75),
        max: 0.75,
        size: rand(1.6, 3.4),
        color: Math.random() < 0.35 ? '#ffffff' : color,
        drag: 0.9,
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.32,
      max: 0.32,
      size: r * 1.1,
      color,
      drag: 1,
    });
  }

  private burst(x: number, y: number, n: number, color: string, speed: number, life = 0.4) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = rand(speed * 0.3, speed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(life * 0.5, life),
        max: life,
        size: rand(1.4, 3),
        color,
        drag: 0.9,
      });
    }
  }

  private orbPositions() {
    const p = this.player;
    const out: { x: number; y: number }[] = [];
    const n = p.shields;
    for (let i = 0; i < n; i++) {
      const a = p.shieldAngle + (i / n) * Math.PI * 2;
      out.push({ x: p.x + Math.cos(a) * 46, y: p.y + Math.sin(a) * 46 });
    }
    return out;
  }

  // ---------------- HUD ----------------

  private updateHud() {
    const p = this.player;
    const h = this.hud;
    h.mode = this.mode;
    h.score = this.score;
    h.best = this.best;
    h.hp = p.hp;
    h.maxHp = p.maxHp;
    h.stage = this.stage;
    h.level = this.level;
    h.stageProgress = this.boss ? 1 : clamp(this.stageElapsed / STAGE_SECONDS, 0, 1);
    h.bossHp = this.boss ? Math.max(0, this.boss.hp) : 0;
    h.bossMax = this.boss ? this.boss.maxHp : 0;
    h.banner = this.bannerT > 0 ? this.banner : '';
    h.bannerSub = this.bannerT > 0 ? this.bannerSub : '';
  }

  // ---------------- render ----------------

  private render() {
    const ctx = this.ctx;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate(rand(-this.shake, this.shake) * 0.5, rand(-this.shake, this.shake) * 0.5);
    }
    this.drawBackground();

    if (this.mode !== 'title') {
      this.drawEntities();
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,70,110,${this.flash * 0.3})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  private drawBackground() {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, this.pal.a);
    g.addColorStop(0.55, this.pal.b);
    g.addColorStop(1, this.pal.a);
    ctx.fillStyle = g;
    ctx.fillRect(-30, -30, W + 60, H + 60);

    // 성운 덩어리
    const blobs = [
      { x: W * 0.2 + Math.sin(this.time * 0.05) * 16, y: H * 0.3, r: 230, a: 0.16 },
      { x: W * 0.85 + Math.cos(this.time * 0.06) * 14, y: H * 0.62, r: 260, a: 0.13 },
      { x: W * 0.5, y: H * 0.9 + Math.sin(this.time * 0.04) * 10, r: 220, a: 0.1 },
    ];
    for (const b of blobs) {
      const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      rg.addColorStop(0, this.withAlpha(this.pal.neb, b.a));
      rg.addColorStop(1, this.withAlpha(this.pal.neb, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }

    // 별
    for (const s of this.stars) {
      const a = 0.25 + s.z * 0.65;
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }

    // 아래쪽 안개
    const fg = ctx.createLinearGradient(0, H - 220, 0, H);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(1, this.withAlpha(this.pal.neb, 0.14));
    ctx.fillStyle = fg;
    ctx.fillRect(0, H - 220, W, 220);
  }

  private withAlpha(color: string, a: number) {
    if (color.startsWith('rgb(')) return color.replace('rgb(', 'rgba(').replace(')', `,${a})`);
    return color;
  }

  private drawTitleShip() {
    const ctx = this.ctx;
    const t = this.time;
    ctx.save();
    ctx.translate(W / 2, H * 0.68 + Math.sin(t * 1.4) * 8);
    ctx.globalAlpha = 0.9;
    this.drawShip(0, 0, false);
    ctx.restore();
  }

  private drawEntities() {
    const ctx = this.ctx;
    if (this.boss) this.drawBoss();
    for (const e of this.enemies) this.drawEnemy(e);
    for (const b of this.lasers) this.drawLaser(b);
    for (const m of this.missiles) this.drawMissile(m);
    for (const b of this.ebullets) this.drawEBullet(b);
    if (this.mode !== 'gameover') this.drawPlayer();
    this.drawParticles();
    this.drawPops();
    if (this.boss && this.boss.phase !== 'dying') ctx.globalAlpha = 1;
  }

  private drawPlayer() {
    const p = this.player;
    if (this.mode === 'gameover') return;
    const blink = p.invuln > 0 && Math.floor(this.time * 14) % 2 === 0;
    if (blink) return;
    this.drawShip(p.x, p.y, true);
    // 방패 궤도 링
    if (p.shields > 0) {
      this.ctx.strokeStyle = 'rgba(32,227,255,0.12)';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, 46, 0, Math.PI * 2);
      this.ctx.stroke();
    }
    // 방패 구체
    const orbs = this.orbPositions();
    for (const o of orbs) {
      const g = this.ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, 9);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(32,227,255,0.9)');
      g.addColorStop(1, 'rgba(32,227,255,0)');
      this.ctx.fillStyle = g;
      this.ctx.beginPath();
      this.ctx.arc(o.x, o.y, 9, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = 'rgba(160,245,255,0.8)';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.arc(o.x, o.y, 6, 0, Math.PI * 2);
      this.ctx.stroke();
    }
  }

  private drawShip(x: number, y: number, flame: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (flame) ctx.scale(1.12, 1.12);

    if (flame) {
      const f = 12 + Math.random() * 12;
      const fg = ctx.createLinearGradient(0, 16, 0, 16 + f);
      fg.addColorStop(0, 'rgba(255,255,255,0.95)');
      fg.addColorStop(0.4, 'rgba(80,220,255,0.9)');
      fg.addColorStop(1, 'rgba(124,92,255,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-5, 14);
      ctx.lineTo(0, 16 + f);
      ctx.lineTo(5, 14);
      ctx.closePath();
      ctx.fill();
    }

    // 날개
    ctx.fillStyle = '#241a52';
    ctx.strokeStyle = 'rgba(140,120,255,0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(-20, 12);
    ctx.lineTo(-12, 16);
    ctx.lineTo(-5, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, 2);
    ctx.lineTo(20, 12);
    ctx.lineTo(12, 16);
    ctx.lineTo(5, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 본체
    const bg = ctx.createLinearGradient(0, -22, 0, 16);
    bg.addColorStop(0, '#f2f8ff');
    bg.addColorStop(0.5, '#9db9ff');
    bg.addColorStop(1, '#5b48c9');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(7, -2);
    ctx.lineTo(6, 14);
    ctx.lineTo(-6, 14);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fill();

    // 조종석
    ctx.fillStyle = 'rgba(32,227,255,0.95)';
    ctx.beginPath();
    ctx.ellipse(0, -5, 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 날개 불빛
    ctx.fillStyle = '#20e3ff';
    ctx.fillRect(-20, 12, 3, 3);
    ctx.fillRect(17, 12, 3, 3);
    ctx.restore();
  }

  private drawLaser(b: Laser) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, b.y - 16, 0, b.y + 6);
    g.addColorStop(0, 'rgba(32,227,255,0)');
    g.addColorStop(0.5, 'rgba(32,227,255,0.95)');
    g.addColorStop(1, 'rgba(190,255,255,0.9)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 18);
    ctx.lineTo(b.x, b.y + 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 14);
    ctx.lineTo(b.x, b.y + 2);
    ctx.stroke();
  }

  private drawMissile(m: Missile) {
    const ctx = this.ctx;
    const ang = Math.atan2(m.vy, m.vx);
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = '#ffca7a';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,120,60,0.9)';
    ctx.fillRect(-2, 4, 4, 5);
    ctx.restore();
  }

  private drawEBullet(b: EBullet) {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 2.4);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, b.color);
    g.addColorStop(1, 'rgba(255,60,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawEnemy(e: Enemy) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    switch (e.kind) {
      case 'grunt': {
        ctx.rotate(0);
        const g = ctx.createLinearGradient(0, -14, 0, 14);
        g.addColorStop(0, flash ? '#ffffff' : '#c4a6ff');
        g.addColorStop(1, flash ? '#ffffff' : '#5b2bb8');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.lineTo(13, -8);
        ctx.lineTo(6, -12);
        ctx.lineTo(-6, -12);
        ctx.lineTo(-13, -8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(10,0,30,0.55)';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'fast': {
        const g = ctx.createLinearGradient(0, -14, 0, 14);
        g.addColorStop(0, flash ? '#fff' : '#eaffb0');
        g.addColorStop(1, flash ? '#fff' : '#7bbf1f');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 16);
        ctx.lineTo(8, -10);
        ctx.lineTo(0, -3);
        ctx.lineTo(-8, -10);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'tank': {
        ctx.rotate(e.t * 0.5);
        const g = ctx.createLinearGradient(-22, -22, 22, 22);
        g.addColorStop(0, flash ? '#ffffff' : '#ff8e6e');
        g.addColorStop(1, flash ? '#ffffff' : '#8c1f2c');
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 2;
          const px = Math.cos(a) * 22;
          const py = Math.sin(a) * 22;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,190,160,0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.rotate(-e.t * 0.5);
        ctx.fillStyle = '#ffe1c9';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        // 체력바
        const w = 40;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(-w / 2, -34, w, 4);
        ctx.fillStyle = '#ff5c8a';
        ctx.fillRect(-w / 2, -34, w * ratio, 4);
        break;
      }
      case 'zigzag': {
        ctx.rotate(Math.PI / 4 + Math.sin(e.t * 4) * 0.15);
        const g = ctx.createLinearGradient(-12, -12, 12, 12);
        g.addColorStop(0, flash ? '#fff' : '#c9fbff');
        g.addColorStop(1, flash ? '#fff' : '#0693a8');
        ctx.fillStyle = g;
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = 'rgba(220,255,255,0.8)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.fillStyle = 'rgba(4,30,40,0.7)';
        ctx.fillRect(-4, -4, 8, 8);
        break;
      }
      case 'kamikaze': {
        const pulse = 1 + Math.sin(e.t * 12) * 0.1;
        ctx.scale(pulse, pulse);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
        g.addColorStop(0, flash ? '#fff' : '#fff2c9');
        g.addColorStop(0.45, flash ? '#fff' : '#ff9f43');
        g.addColorStop(1, flash ? '#fff' : 'rgba(255,60,40,0.1)');
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (Math.PI / 5) * i;
          const rr = i % 2 === 0 ? 16 : 9;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }

  private drawBoss() {
    const b = this.boss;
    if (!b) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(b.x, b.y);
    const charging = b.phase === 'fight' && b.pat === 2 && b.patT < 0.75;
    if (charging) {
      const cg = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
      cg.addColorStop(0, 'rgba(255,51,85,0.35)');
      cg.addColorStop(1, 'rgba(255,51,85,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, 110, 0, Math.PI * 2);
      ctx.fill();
    }

    // 본체
    const g = ctx.createLinearGradient(0, -40, 0, 40);
    g.addColorStop(0, '#43101f');
    g.addColorStop(0.5, '#1d060e');
    g.addColorStop(1, '#0b0206');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-66, -10);
    ctx.lineTo(-46, -32);
    ctx.lineTo(-16, -38);
    ctx.lineTo(0, -46);
    ctx.lineTo(16, -38);
    ctx.lineTo(46, -32);
    ctx.lineTo(66, -10);
    ctx.lineTo(48, 30);
    ctx.lineTo(20, 40);
    ctx.lineTo(-20, 40);
    ctx.lineTo(-48, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,120,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 장갑 패널과 측면 포드
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,130,155,0.18)';
    ctx.lineWidth = 1;
    for (const sx of [-40, -18, 18, 40]) {
      ctx.beginPath();
      ctx.moveTo(sx, -44);
      ctx.lineTo(sx, 42);
      ctx.stroke();
    }
    const panel = ctx.createLinearGradient(0, -46, 0, 10);
    panel.addColorStop(0, 'rgba(255,180,195,0.12)');
    panel.addColorStop(1, 'rgba(255,120,150,0)');
    ctx.fillStyle = panel;
    ctx.fillRect(-66, -46, 132, 26);
    ctx.restore();

    ctx.fillStyle = '#3a0d1a';
    ctx.strokeStyle = 'rgba(255,120,150,0.45)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(side * 52 - 12, 2, 24, 30, 6);
      ctx.fill();
      ctx.stroke();
    }

    // 하단 엔진 불빛
    for (const ex of [-26, 0, 26]) {
      const eg = ctx.createRadialGradient(ex, 34, 0, ex, 34, 12);
      eg.addColorStop(0, 'rgba(255,80,110,0.9)');
      eg.addColorStop(1, 'rgba(255,40,70,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, 34, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // 코어
    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
    core.addColorStop(0, '#fff5f8');
    core.addColorStop(0.35, '#ff3355');
    core.addColorStop(1, 'rgba(255,30,60,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();

    // 포탑
    ctx.fillStyle = '#4a1020';
    ctx.fillRect(-52, 6, 16, 26);
    ctx.fillRect(36, 6, 16, 26);
    ctx.fillStyle = '#ff8ba0';
    ctx.fillRect(-48, 28, 8, 4);
    ctx.fillRect(40, 28, 8, 4);

    // 눈
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(-24, -14, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(24, -14, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 피격 플래시 (몸통 위에 덧씌움)
    if (b.flash > 0.02) {
      ctx.globalAlpha = Math.min(0.16, b.flash * 0.16);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-66, -10);
      ctx.lineTo(-46, -32);
      ctx.lineTo(-16, -38);
      ctx.lineTo(0, -46);
      ctx.lineTo(16, -38);
      ctx.lineTo(46, -32);
      ctx.lineTo(66, -10);
      ctx.lineTo(48, 30);
      ctx.lineTo(20, 40);
      ctx.lineTo(-20, 40);
      ctx.lineTo(-48, 30);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  private drawParticles() {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawPops() {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    for (const p of this.pops) {
      const a = clamp(p.life / 0.8, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.font = '700 12px Orbitron, system-ui, sans-serif';
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

