import { AudioEngine, TrackId } from './audio';
import {
  BALANCE_KEY,
  BEST_KEY,
  BalanceReport,
  BossHud,
  Card,
  EnemyKind,
  H,
  Hud,
  MISSION,
  MODULES,
  MissionKind,
  Mode,
  ModuleId,
  PATH_OPTIONS,
  PathOption,
  PLAY,
  Panel,
  Result,
  SectorStat,
  TOTAL_SECTORS,
  W,
  WEAPONS,
  WeaponId,
} from './types';
import { Loadout, rollCards, rollModule, weaponChoiceCards } from './upgrades';
import { drawScene } from './view';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

interface Palette {
  a: string;
  b: string;
  neb: string;
  accent: string;
}

const PALETTES: Palette[] = [
  { a: '#05030f', b: '#180b34', neb: '#6b3df0', accent: '#8b5cf6' },
  { a: '#01131a', b: '#062b38', neb: '#12b8a6', accent: '#2ee6c8' },
  { a: '#160210', b: '#36081e', neb: '#ff2d6f', accent: '#ff5c8a' },
  { a: '#0a0518', b: '#241048', neb: '#8b5cf6', accent: '#a78bfa' },
  { a: '#04121a', b: '#0b2f3f', neb: '#20e3ff', accent: '#67e8f9' },
  { a: '#1a0410', b: '#3b0716', neb: '#ff3355', accent: '#ff5c7a' },
  { a: '#12020a', b: '#2a0311', neb: '#ff1e3c', accent: '#ff3355' },
];

export interface Star {
  x: number;
  y: number;
  z: number;
  s: number;
}

export interface PBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  pierce: number;
  kind: 'cannon' | 'shotgun' | 'rail' | 'frag';
  color: string;
  hit: Set<number>;
  chain: boolean;
  split: boolean;
  trail: number;
}

export interface EBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  grazed: boolean;
  kind: 'normal' | 'sniper' | 'laser' | 'mine';
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  score: number;
  t: number;
  phase: number;
  flash: number;
  anchorY: number;
  aimState: 'none' | 'aim' | 'lock';
  aimT: number;
  aimAngle: number;
  fireCd: number;
  mineCd: number;
  buffT: number;
  burn: number;
  burnTick: number;
  shieldFacing: number;
  guardT: number;
  guardDown: boolean;
  elite: boolean;
}

export interface Mine {
  x: number;
  y: number;
  r: number;
  hp: number;
  timer: number;
  max: number;
  flash: number;
}

export interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  rot: number;
  rotV: number;
  kind: 'rock' | 'crate';
  flash: number;
}

export interface Pickup {
  x: number;
  y: number;
  vy: number;
  kind: 'hp' | 'energy';
  life: number;
  t: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  drag: number;
  glow?: boolean;
}

export interface Pop {
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  text: string;
  color: string;
  size: number;
}

export interface Arc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  max: number;
  color: string;
  width: number;
  seed: number;
}

export interface LaserBeam {
  x: number;
  y: number;
  angle: number;
  len: number;
  width: number;
  life: number;
  max: number;
  tick: number;
}

export interface Ghost {
  x: number;
  y: number;
  life: number;
  max: number;
}

export interface DashZone {
  x: number;
  y: number;
  life: number;
  max: number;
  tick: number;
}

export interface Convoy {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  t: number;
  flash: number;
  escaped: boolean;
}

export interface Elite {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  t: number;
  flash: number;
  shotT: number;
  pattern: number;
  phase: number;
  escaped: boolean;
}

export interface BossPart {
  hp: number;
  maxHp: number;
  alive: boolean;
  flash: number;
}

export interface Boss {
  x: number;
  y: number;
  t: number;
  phase: 'enter' | 'telegraph' | 'attack' | 'recover' | 'dying';
  phaseT: number;
  attack: 'fan' | 'laser' | 'burst' | 'spiral';
  attackT: number;
  shotT: number;
  aimAngle: number;
  aimT: number;
  lockT: number;
  flash: number;
  enraged: boolean;
  left: BossPart;
  right: BossPart;
  core: BossPart;
  deathT: number;
  exploded: number;
  volley: number;
  addT: number;
}

export interface Player {
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  weapon: WeaponId;
  modules: ModuleId[];
  dmgMul: number;
  fireMul: number;
  speedMul: number;
  speed: number;
  dashMax: number;
  dashRechargeMul: number;
  dashCharges: number[];
  dashT: number;
  dashVX: number;
  dashVY: number;
  dirX: number;
  dirY: number;
  grazeBonus: number;
  grazeMul: number;
  killEnergyMul: number;
  odDuration: number;
  odClear: number;
  nearBonus: number;
  ghost: boolean;
  railPierce: number;
  orbChance: number;
  counts: Record<string, number>;
  fireTimer: number;
  invuln: number;
  hitFlash: number;
  energy: number;
  energyMax: number;
  overdriveT: number;
  moving: boolean;
  tilt: number;
}

interface Handlers {
  onMode: (mode: Mode) => void;
  onCards: (cards: Card[], panel: Panel) => void;
  onPaths: (paths: PathOption[]) => void;
  onResult: (r: Result) => void;
}

const ENEMY_STATS: Record<EnemyKind, { hp: number; r: number; score: number }> = {
  chaser: { hp: 5, r: 12, score: 12 },
  sniper: { hp: 6, r: 12, score: 18 },
  shield: { hp: 15, r: 18, score: 24 },
  support: { hp: 9, r: 14, score: 22 },
  miner: { hp: 11, r: 16, score: 20 },
};

const MISSION_TIME: Record<MissionKind, number> = {
  escort: 44,
  elite: 60,
  survival: 48,
  debris: 48,
};

/** 분기 없이 고정으로 진행되는 구역 */
const FIXED_MISSION: Record<number, MissionKind> = { 3: 'survival', 5: 'escort' };

type Formation = { kind: EnemyKind; dx: number; dy: number }[];

const FORMATIONS: Record<string, Formation> = {
  chase3: [
    { kind: 'chaser', dx: 0, dy: 0 },
    { kind: 'chaser', dx: -52, dy: 34 },
    { kind: 'chaser', dx: 52, dy: 52 },
  ],
  snipePair: [
    { kind: 'sniper', dx: -46, dy: 0 },
    { kind: 'sniper', dx: 46, dy: 26 },
    { kind: 'chaser', dx: 0, dy: 52 },
  ],
  shieldWall: [
    { kind: 'shield', dx: -34, dy: 0 },
    { kind: 'shield', dx: 42, dy: 26 },
  ],
  supportWall: [
    { kind: 'support', dx: 0, dy: -30 },
    { kind: 'shield', dx: -66, dy: 24 },
    { kind: 'shield', dx: 66, dy: 24 },
  ],
  mineSweep: [
    { kind: 'miner', dx: -36, dy: 0 },
    { kind: 'chaser', dx: 56, dy: 40 },
  ],
  mixed: [
    { kind: 'sniper', dx: -44, dy: 0 },
    { kind: 'support', dx: 42, dy: -24 },
    { kind: 'chaser', dx: 0, dy: 46 },
  ],
};

const SECTOR_TITLES = [
  '외곽 성계 · 잔해 항로',
  '청록 성운 · 정찰 구역',
  '진홍 소행성대',
  '보랏빛 성계 · 정예 초계선',
  '심우주 · 수송 항로',
  '보스 성역 외곽',
  '보스 성역',
];

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  audio: AudioEngine;
  handlers: Handlers;
  ratio = 1;
  raf = 0;
  last = 0;
  time = 0;
  elapsed = 0;
  timeScale = 1;

  mode: Mode = 'title';
  hud: Hud;
  cards: Card[] = [];
  panel: Panel = { kicker: '', title: '', sub: '' };
  paths: PathOption[] = [];

  player: Player;
  enemies: Enemy[] = [];
  bullets: PBullet[] = [];
  ebullets: EBullet[] = [];
  mines: Mine[] = [];
  asteroids: Asteroid[] = [];
  pickups: Pickup[] = [];
  particles: Particle[] = [];
  pops: Pop[] = [];
  arcs: Arc[] = [];
  lasers: LaserBeam[] = [];
  ghosts: Ghost[] = [];
  zones: DashZone[] = [];
  stars: Star[] = [];

  boss: Boss | null = null;
  convoy: Convoy | null = null;
  elite: Elite | null = null;

  score = 0;
  best = 0;
  kills = 0;
  graze = 0;
  combo = 0;
  comboT = 0;
  sector = 1;
  mission: MissionKind = 'escort';
  sectorElapsed = 0;
  sectorDuration = 44;
  sectorActive = false;
  sectorBonus: 'weapon' | 'module' | null = null;
  bonusState = '';
  transitionT = 0;

  private spawnTimer = 1.2;
  private flow: ('bonus' | 'upgrade' | 'path' | 'next' | 'boss')[] = [];
  private banner = '';
  private bannerSub = '';
  private bannerTone: 'normal' | 'warn' | 'good' = 'normal';
  private bannerT = 0;
  shake = 0;
  flash = 0;
  redFlash = 0;
  overdriveFlash = 0;

  pal: Palette = { ...PALETTES[0] };
  palTarget = 0;

  private dragging = false;
  private dragId: number | null = null;
  private lastPx = 0;
  private lastPy = 0;
  keys = new Set<string>();
  private enemyId = 1;
  private stats: SectorStat[] = [];
  private statKills = 0;
  private statDealt = 0;
  private statTaken = 0;
  private runDealt = 0;
  private runTaken = 0;
  private bossStart = 0;
  private bossSeconds = 0;
  private bestNew = false;
  balance: BalanceReport | null = null;
  godMode = false;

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
    this.player = this.makePlayer('cannon');
    this.hud = this.emptyHud();
    this.initStars();
    this.resize();
    this.attach();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.updateHud();
  }

  // ---------------- setup ----------------

  private makePlayer(weapon: WeaponId): Player {
    return {
      x: W / 2,
      y: PLAY.bottom - 70,
      r: 11,
      hp: 6,
      maxHp: 6,
      weapon,
      modules: [],
      dmgMul: 1,
      fireMul: 1,
      speedMul: 1,
      speed: 310,
      dashMax: 2,
      dashRechargeMul: 1,
      dashCharges: [0, 0],
      dashT: 0,
      dashVX: 0,
      dashVY: 0,
      dirX: 0,
      dirY: -1,
      grazeBonus: 0,
      grazeMul: 1,
      killEnergyMul: 1,
      odDuration: 4.2,
      odClear: 250,
      nearBonus: 0,
      ghost: false,
      railPierce: 0,
      orbChance: 0,
      counts: {},
      fireTimer: 0.15,
      invuln: 1.2,
      hitFlash: 0,
      energy: 0,
      energyMax: 100,
      overdriveT: 0,
      moving: false,
      tilt: 0,
    };
  }

  loadout(): Loadout {
    const p = this.player;
    return {
      weapon: p.weapon,
      modules: [...p.modules],
      hp: p.hp,
      maxHp: p.maxHp,
      dmgMul: p.dmgMul,
      fireMul: p.fireMul,
      speedMul: p.speedMul,
      dashMax: p.dashMax,
      dashRechargeMul: p.dashRechargeMul,
      grazeBonus: p.grazeBonus,
      grazeMul: p.grazeMul,
      killEnergyMul: p.killEnergyMul,
      odDuration: p.odDuration,
      odClear: p.odClear,
      nearBonus: p.nearBonus,
      ghost: p.ghost,
      railPierce: p.railPierce,
      orbChance: p.orbChance,
      counts: { ...p.counts },
    };
  }

  private emptyHud(): Hud {
    return {
      mode: 'title',
      score: 0,
      best: this.best,
      hp: 6,
      maxHp: 6,
      energy: 0,
      energyMax: 100,
      overdrive: false,
      overdriveT: 0,
      dashCharges: 2,
      dashMax: 2,
      dashCd: 0,
      sector: 1,
      sectorTotal: TOTAL_SECTORS,
      mission: 'escort',
      missionName: MISSION.escort.name,
      missionGoal: MISSION.escort.goal,
      progress: 0,
      boss: null,
      weapon: 'cannon',
      modules: [],
      banner: '',
      bannerSub: '',
      bannerTone: 'normal',
      kills: 0,
      graze: 0,
      time: 0,
      elapsed: 0,
      bonus: '',
      combo: 0,
    };
  }

  private initStars() {
    const stars: Star[] = [];
    for (let i = 0; i < 120; i++) {
      const z = Math.random();
      stars.push({ x: Math.random() * W, y: Math.random() * H, z, s: 0.5 + z * 1.7 });
    }
    this.stars = stars;
  }

  // ---------------- lifecycle ----------------

  start(weapon: WeaponId) {
    this.audio.ensure();
    this.player = this.makePlayer(weapon);
    this.enemies = [];
    this.bullets = [];
    this.ebullets = [];
    this.mines = [];
    this.asteroids = [];
    this.pickups = [];
    this.particles = [];
    this.pops = [];
    this.arcs = [];
    this.lasers = [];
    this.ghosts = [];
    this.zones = [];
    this.boss = null;
    this.convoy = null;
    this.elite = null;
    this.score = 0;
    this.kills = 0;
    this.graze = 0;
    this.combo = 0;
    this.comboT = 0;
    this.elapsed = 0;
    this.sector = 1;
    this.sectorElapsed = 0;
    this.sectorActive = true;
    this.transitionT = 0;
    this.stats = [];
    this.statKills = 0;
    this.statDealt = 0;
    this.statTaken = 0;
    this.runDealt = 0;
    this.runTaken = 0;
    this.bossSeconds = 0;
    this.bestNew = false;
    this.balance = null;
    this.flow = [];
    this.cards = [];
    this.paths = [];
    this.pal = { ...PALETTES[0] };
    this.palTarget = 0;
    this.shake = 0;
    this.flash = 0;
    this.redFlash = 0;
    this.overdriveFlash = 0;
    this.cancelDrag();
    this.beginSector(1, 'escort');
    this.setMode('running');
    this.audio.playTrack('sector1');
    this.showBanner('SECTOR 1', MISSION.escort.name, 'normal', 2.2);
  }

  toTitle() {
    this.audio.stopMusic();
    this.boss = null;
    this.enemies = [];
    this.bullets = [];
    this.ebullets = [];
    this.mines = [];
    this.asteroids = [];
    this.pickups = [];
    this.convoy = null;
    this.elite = null;
    this.paths = [];
    this.cards = [];
    this.flow = [];
    this.sectorActive = false;
    this.pal = { ...PALETTES[0] };
    this.palTarget = 0;
    this.player = this.makePlayer('cannon');
    this.setMode('title');
    this.updateHud();
  }

  restart() {
    this.start(this.player.weapon);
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
    if (this.boss) return this.boss.enraged ? 'boss2' : 'boss';
    return this.sector >= 3 ? 'sector2' : 'sector1';
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.hud.mode = m;
    this.handlers.onMode(m);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.detach();
    this.audio.stopMusic();
  }

  // ---------------- sector flow ----------------

  private beginSector(index: number, mission: MissionKind) {
    this.sector = index;
    this.mission = mission;
    this.sectorElapsed = 0;
    this.sectorDuration = MISSION_TIME[mission];
    this.sectorActive = true;
    this.transitionT = 0;
    this.spawnTimer = mission === 'elite' ? 2.2 : 1.1;
    this.enemies = [];
    this.ebullets = [];
    this.mines = [];
    this.asteroids = [];
    this.pickups = [];
    this.bullets = [];
    this.convoy = null;
    this.elite = null;
    this.boss = null;
    this.sectorBonus = null;
    this.bonusState = '';
    this.statKills = 0;
    this.statDealt = 0;
    this.statTaken = 0;
    this.palTarget = Math.min(PALETTES.length - 2, index - 1);

    if (mission === 'escort') {
      this.convoy = {
        x: W / 2,
        y: PLAY.top - 2,
        hp: 170 + index * 30,
        maxHp: 170 + index * 30,
        t: 0,
        flash: 0,
        escaped: false,
      };
    }
    if (mission === 'elite') {
      this.spawnTimer = 1.4;
    }
  }

  private endSector(success: boolean) {
    if (!this.sectorActive) return;
    this.sectorActive = false;
    this.enemies = [];
    this.ebullets = [];
    this.mines = [];
    this.asteroids = [];
    this.clearEnemyBullets();
    this.audio.stopMusic();

    this.stats.push({
      index: this.sector,
      mission: this.mission,
      seconds: Number(this.sectorElapsed.toFixed(1)),
      kills: this.statKills,
      dealt: Math.round(this.statDealt),
      taken: Math.round(this.statTaken),
      hpEnd: this.player.hp,
      scoreEnd: this.score,
      bonus: success,
    });

    this.flow = [];
    let bonusText = '보너스 없음';
    if (success && this.sectorBonus === 'module') {
      const mid = rollModule(this.loadout());
      if (mid) {
        this.player.modules.push(mid);
        this.hud.modules = [...this.player.modules];
        bonusText = `모듈 획득 · ${MODULES[mid].name}`;
        this.pops.push({
          x: this.player.x,
          y: this.player.y - 34,
          vy: -34,
          life: 1.6,
          max: 1.6,
          text: `모듈 · ${MODULES[mid].name}`,
          color: MODULES[mid].color,
          size: 13,
        });
      } else {
        this.score += 180;
        bonusText = '모듈 슬롯 가득 · 점수 +180';
      }
    }
    if (success && this.sectorBonus === 'weapon') this.flow.push('bonus');
    this.flow.push('upgrade');
    if (this.sector < TOTAL_SECTORS) {
      this.flow.push(this.sector % 2 === 1 ? 'path' : 'next');
    } else {
      this.flow.push('boss');
    }

    if (success) {
      this.audio.missionClear();
      if (this.sectorBonus === 'weapon') bonusText = '무기 선택권 획득';
      else if (!this.sectorBonus) bonusText = this.bonusState || '구역 돌파 · 다음 구역으로';
      this.showBanner(`SECTOR ${this.sector} CLEAR`, bonusText, 'good', 2.4);
      this.score += 220;
    } else {
      this.audio.missionFail();
      this.showBanner(`SECTOR ${this.sector}`, '보너스 실패 · 보상 없음', 'warn', 2.2);
    }
    this.advanceFlow(0.35);
  }

  private advanceFlow(delay = 0) {
    this.transitionT = delay;
    if (delay <= 0) this.openNextFlow();
  }

  private openNextFlow() {
    const step = this.flow.shift();
    if (!step) return;
    if (step === 'bonus') {
      const cards = weaponChoiceCards(this.loadout());
      this.openCards(cards, {
        kicker: '수송선 격파 보상',
        title: '추가 무기 선택',
        sub: '무기를 바꾸거나 지금 무기를 강화하세요',
      });
    } else if (step === 'upgrade') {
      const cards = rollCards(this.loadout());
      this.openCards(cards, {
        kicker: `SECTOR ${this.sector} · ${this.mission === 'elite' ? '정예 구역' : MISSION[this.mission].name}`,
        title: '강화 선택',
        sub: '정확한 수치를 확인하고 1개를 고르세요 · 게임은 멈춰 있습니다',
      });
    } else if (step === 'path') {
      this.cancelDrag();
      this.paths = PATH_OPTIONS;
      this.handlers.onPaths(PATH_OPTIONS);
      this.setMode('path');
      this.audio.levelUp();
    } else if (step === 'next') {
      const n = this.sector + 1;
      const m = FIXED_MISSION[n] ?? 'survival';
      this.beginSector(n, m);
      this.setMode('running');
      this.audio.playTrack(this.currentTrack());
      this.showBanner(`SECTOR ${n}`, MISSION[m].name, n === 5 ? 'warn' : 'normal', 2.2);
    } else if (step === 'boss') {
      this.startBoss();
    }
  }

  private openCards(cards: Card[], panel: Panel) {
    this.cards = cards;
    this.panel = panel;
    this.cancelDrag();
    this.handlers.onCards(cards, panel);
    this.setMode('upgrade');
    this.audio.levelUp();
  }

  choosePath(id: 'safe' | 'risky') {
    if (this.mode !== 'path') return;
    const opt = PATH_OPTIONS.find((p) => p.id === id) ?? PATH_OPTIONS[0];
    if (opt.id === 'safe') {
      this.heal(2);
      this.bonusState = '정비 완료 · 체력 +2';
    } else {
      this.score += 150;
      this.bonusState = '정예 구역 진입';
    }
    this.paths = [];
    this.audio.upgradePick();
    const nextSector = this.sector + 1;
    this.beginSector(nextSector, opt.mission);
    this.setMode('running');
    this.audio.playTrack(this.currentTrack());
    this.showBanner(`SECTOR ${nextSector}`, `${MISSION[opt.mission].name} · ${opt.title}`, opt.id === 'safe' ? 'normal' : 'warn', 2.2);
  }

  private startBoss() {
    this.sector = 7;
    this.mission = 'elite';
    this.sectorActive = true;
    this.sectorElapsed = 0;
    this.sectorDuration = 999;
    this.enemies = [];
    this.ebullets = [];
    this.mines = [];
    this.asteroids = [];
    this.pickups = [];
    this.bullets = [];
    this.convoy = null;
    this.elite = null;
    this.palTarget = PALETTES.length - 1;
    this.bossStart = this.elapsed;
    this.spawnBoss();
    this.setMode('running');
    this.audio.playTrack('boss');
  }

  chooseCard(id: string) {
    if (this.mode !== 'upgrade') return;
    const card = this.cards.find((c) => c.id === id);
    if (!card) return;
    const p = this.player;
    const inc = (k: string) => {
      p.counts[k] = (p.counts[k] ?? 0) + 1;
    };

    if (card.kind === 'weapon' && card.value) {
      if (card.value === 'reinforce') {
        p.dmgMul += 0.3;
      } else {
        p.weapon = card.value as WeaponId;
        p.fireTimer = 0.1;
      }
    } else {
      switch (card.id) {
        case 'power':
          p.dmgMul += 0.25;
          inc('power');
          break;
        case 'rate':
          p.fireMul *= 0.88;
          inc('rate');
          break;
        case 'glass':
          p.dmgMul *= 1.6;
          p.maxHp = Math.max(2, p.maxHp - 1);
          p.hp = Math.min(p.hp, p.maxHp);
          inc('glass');
          break;
        case 'hunter':
          p.nearBonus += 0.55;
          inc('hunter');
          break;
        case 'pierce':
          p.railPierce += 2;
          p.dmgMul *= 1.25;
          inc('pierce');
          break;
        case 'hull':
          p.maxHp += 2;
          p.hp = Math.min(p.maxHp, p.hp + 2);
          inc('hull');
          break;
        case 'repair':
          this.heal(3);
          inc('repair');
          break;
        case 'thruster':
          p.speedMul += 0.16;
          p.speed = 310 * p.speedMul;
          p.dashRechargeMul *= 0.88;
          inc('thruster');
          break;
        case 'dashPlus':
          p.dashMax += 1;
          p.dashCharges.push(0);
          inc('dashPlus');
          break;
        case 'ghost':
          p.ghost = true;
          inc('ghost');
          break;
        case 'graze':
          p.grazeBonus += 10;
          p.grazeMul += 0.5;
          inc('graze');
          break;
        case 'battery':
          p.energy = p.energyMax;
          p.odDuration += 1;
          inc('battery');
          break;
        case 'surge':
          p.odDuration += 1.5;
          p.odClear += 90;
          inc('surge');
          break;
        case 'salvageCore':
          p.killEnergyMul += 0.5;
          p.orbChance += 0.15;
          inc('salvageCore');
          break;
        case 'tune':
          p.dmgMul += 0.15;
          inc('tune');
          break;
        case 'afterburner':
          p.speedMul += 0.1;
          p.speed = 310 * p.speedMul;
          p.dashRechargeMul *= 0.94;
          inc('afterburner');
          break;
        default:
          if (card.id.startsWith('mod_')) {
            const mid = card.id.slice(4) as ModuleId;
            if (p.modules.length < 2 && !p.modules.includes(mid)) p.modules.push(mid);
            inc(card.id);
          }
          break;
      }
    }

    this.audio.upgradePick();
    this.cards = [];
    this.hud.modules = [...p.modules];
    this.hud.weapon = p.weapon;
    if (this.flow.length) this.openNextFlow();
    else {
      this.setMode('running');
      this.audio.playTrack(this.currentTrack());
    }
  }

  private heal(n: number) {
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + n);
    this.pops.push({
      x: this.player.x,
      y: this.player.y - 24,
      vy: -40,
      life: 1,
      max: 1,
      text: `+${n} HULL`,
      color: '#7cf7c4',
      size: 13,
    });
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
    if (this.dragId !== null && this.dragId !== e.pointerId) return;
    const p = this.toLocal(e.clientX, e.clientY);
    this.dragging = true;
    this.dragId = e.pointerId;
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
    if (this.dragId !== null && e.pointerId !== this.dragId) return;
    e.preventDefault();
    const p = this.toLocal(e.clientX, e.clientY);
    const dx = p.x - this.lastPx;
    const dy = p.y - this.lastPy;
    this.lastPx = p.x;
    this.lastPy = p.y;
    const pl = this.player;
    pl.x = clamp(pl.x + dx, PLAY.l + 14, PLAY.r - 14);
    pl.y = clamp(pl.y + dy, PLAY.top + 18, PLAY.bottom - 8);
    if (Math.abs(dx) + Math.abs(dy) > 0.5) {
      const len = Math.hypot(dx, dy) || 1;
      pl.dirX = dx / len;
      pl.dirY = dy / len;
      pl.tilt = clamp(dx / 12, -1, 1);
      pl.moving = true;
    }
  };

  private onUp = (e: PointerEvent) => {
    if (this.dragId !== null && e.pointerId !== this.dragId) return;
    this.dragging = false;
    this.dragId = null;
  };

  private cancelDrag() {
    this.dragging = false;
    this.dragId = null;
    this.keys.clear();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') {
      this.togglePause();
      return;
    }
    if (this.mode !== 'running') return;
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' ', 'shift'].includes(k)) {
      e.preventDefault();
      this.keys.add(k.startsWith('shift') ? 'shift' : k);
    }
    if (k === 'shift' || k === ' ') {
      e.preventDefault();
      this.dash();
    }
    if (k === 'e' || k === 'enter') {
      e.preventDefault();
      this.overdrive();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys.delete(k.startsWith('shift') ? 'shift' : k);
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

  // ---------------- actions ----------------

  dash() {
    if (this.mode !== 'running') return;
    const p = this.player;
    const idx = p.dashCharges.findIndex((v) => v <= 0);
    if (idx < 0) return;
    p.dashCharges[idx] = 2.4 * p.dashRechargeMul;
    p.dashT = 0.15;
    const len = Math.hypot(p.dirX, p.dirY) || 1;
    p.dashVX = (p.dirX / len) * 1480;
    p.dashVY = (p.dirY / len) * 1480;
    p.invuln = Math.max(p.invuln, 0.34);
    this.audio.dash();
    this.shake = Math.max(this.shake, 3);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * rand(30, 130) - p.dashVX * 0.06,
        vy: Math.sin(a) * rand(30, 130) - p.dashVY * 0.06,
        life: rand(0.18, 0.4),
        max: 0.4,
        size: rand(1.4, 3),
        color: '#9fe8ff',
        drag: 0.86,
        glow: true,
      });
    }
  }

  overdrive() {
    if (this.mode !== 'running') return;
    const p = this.player;
    if (p.energy < p.energyMax || p.overdriveT > 0) return;
    p.energy = 0;
    p.overdriveT = p.odDuration;
    p.invuln = Math.max(p.invuln, 0.4);
    this.overdriveFlash = 1;
    this.shake = 12;
    this.audio.overdrive();
    this.showBanner('OVERDRIVE', WEAPONS[p.weapon].od.label, 'good', 1.5);
    let cleared = 0;
    for (let i = this.ebullets.length - 1; i >= 0; i--) {
      const b = this.ebullets[i];
      if (Math.hypot(b.x - p.x, b.y - p.y) <= p.odClear) {
        this.burst(b.x, b.y, 4, '#9fe8ff', 110, 0.4);
        this.ebullets.splice(i, 1);
        cleared++;
      }
    }
    this.mines = this.mines.filter((m) => {
      if (Math.hypot(m.x - p.x, m.y - p.y) <= p.odClear) {
        this.burst(m.x, m.y, 8, '#ffd166', 140, 0.5);
        return false;
      }
      return true;
    });
    if (cleared > 3) this.pops.push({ x: p.x, y: p.y - 30, vy: -44, life: 1, max: 1, text: `${cleared} 탄 소거`, color: '#9fe8ff', size: 12 });
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      this.particles.push({
        x: p.x + Math.cos(a) * 20,
        y: p.y + Math.sin(a) * 20,
        vx: Math.cos(a) * 320,
        vy: Math.sin(a) * 320,
        life: 0.5,
        max: 0.5,
        size: 2.6,
        color: '#ffe9a8',
        drag: 0.9,
        glow: true,
      });
    }
  }

  // ---------------- loop ----------------

  private loop = (now: number) => {
    const raw = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const dt = raw * this.timeScale;
    if (this.mode === 'running') {
      this.update(dt);
    } else {
      this.time += raw * 0.5;
      this.updateStars(raw * 0.35);
      this.lerpPalette(raw);
      this.updateBanner(raw);
      this.shake = Math.max(0, this.shake - raw * 44);
      this.updateParticles(raw * 0.6);
      this.updatePops(raw * 0.6);
      if (this.transitionT > 0) {
        this.transitionT -= raw;
        if (this.transitionT <= 0) this.openNextFlow();
      }
    }
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    this.time += dt;
    this.elapsed += dt;
    this.updateStars(dt);
    this.lerpPalette(dt);
    this.updateBanner(dt);
    if (this.transitionT > 0) {
      this.transitionT -= dt;
      if (this.transitionT <= 0 && this.flow.length) this.openNextFlow();
    }
    this.shake = Math.max(0, this.shake - dt * 46);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.redFlash = Math.max(0, this.redFlash - dt * 2.4);
    this.overdriveFlash = Math.max(0, this.overdriveFlash - dt * 1.6);
    this.comboT = Math.max(0, this.comboT - dt);
    if (this.comboT <= 0) this.combo = 0;

    if (this.sectorActive) this.updateSector(dt);
    this.updatePlayer(dt);
    this.updateBullets(dt);
    this.updateEnemies(dt);
    this.updateEBullets(dt);
    this.updateMines(dt);
    this.updateAsteroids(dt);
    this.updatePickups(dt);
    this.updateConvoy(dt);
    this.updateElite(dt);
    this.updateBoss(dt);
    this.updateArcs(dt);
    this.updateLasers(dt);
    this.updateGhosts(dt);
    this.updateParticles(dt);
    this.updatePops(dt);
    this.collide(dt);
    this.updateHud();
  }

  private updateStars(dt: number) {
    for (const s of this.stars) {
      s.y += (16 + s.z * 105) * dt;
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

  showBanner(main: string, sub: string, tone: 'normal' | 'warn' | 'good' = 'normal', t = 1.9) {
    this.banner = main;
    this.bannerSub = sub;
    this.bannerTone = tone;
    this.bannerT = t;
  }

  // ---------------- sector ----------------

  private updateSector(dt: number) {
    if (this.boss) return;
    this.sectorElapsed += dt;
    const t = this.sectorElapsed;

    switch (this.mission) {
      case 'escort': {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnFormation(t < 8 ? 'chase3' : pick(['chase3', 'snipePair', 'chase3', 'mineSweep']));
          this.spawnTimer = rand(2.2, 3.2);
        }
        if (this.convoy && this.convoy.hp <= 0) {
          this.sectorBonus = 'weapon';
          this.bonusState = '수송선 격파!';
          this.endSector(true);
        } else if (this.convoy && this.convoy.escaped) {
          this.sectorBonus = null;
          this.bonusState = '수송선 도주';
          this.endSector(true);
        } else if (t >= this.sectorDuration) {
          this.endSector(false);
        }
        break;
      }
      case 'elite': {
        if (!this.elite && t > 1.6) this.spawnElite();
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnFormation(pick(['chase3', 'snipePair', 'mineSweep']));
          this.spawnTimer = rand(3.4, 4.6);
        }
        if (this.elite && this.elite.hp <= 0) {
          this.sectorBonus = 'module';
          this.bonusState = '정예 격파!';
          this.endSector(true);
        } else if (this.elite && this.elite.escaped) {
          this.sectorBonus = null;
          this.bonusState = '정예 함선 도주';
          this.endSector(true);
        } else if (t >= this.sectorDuration) {
          this.endSector(false);
        }
        break;
      }
      case 'survival': {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnFormation(pick(['chase3', 'snipePair', 'shieldWall', 'supportWall', 'mineSweep', 'mixed']));
          const ramp = 1 - Math.min(0.35, (t / this.sectorDuration) * 0.35);
          this.spawnTimer = rand(2.3, 3.3) * ramp;
        }
        if (t >= this.sectorDuration) this.endSector(true);
        break;
      }
      case 'debris': {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnAsteroid(Math.random() < 0.42);
          this.spawnTimer = rand(0.85, 1.5);
        }
        if (Math.floor(t) > 0 && Math.floor(t) % 10 === 0 && Math.floor(t - dt) !== Math.floor(t)) {
          this.spawnFormation(pick(['chase3', 'chase3', 'snipePair']));
        }
        if (t >= this.sectorDuration) this.endSector(true);
        break;
      }
      default:
        break;
    }

    // 수송선 이동
    if (this.convoy) {
      const c = this.convoy;
      c.t += dt;
      c.y += (13 + this.sector * 1.3) * dt;
      c.x = W / 2 + Math.sin(c.t * 0.9) * 92;
      if (c.y > PLAY.bottom + 30) {
        c.escaped = true;
        this.showBanner('수송선 도주', '보너스 상실 · 구역은 계속됩니다', 'warn', 1.8);
      }
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 4);
    }
    if (this.elite) {
      const el = this.elite;
      el.t += dt;
      if (el.flash > 0) el.flash = Math.max(0, el.flash - dt * 4);
    }
    void t;
  }

  private spawnFormation(id: string) {
    if (this.enemies.length >= 13) return;
    const f = FORMATIONS[id] ?? FORMATIONS.chase3;
    const cx = rand(PLAY.l + 60, PLAY.r - 60);
    for (const m of f) {
      this.spawnEnemy(m.kind, cx + m.dx, -30 - m.dy);
    }
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const s = ENEMY_STATS[kind];
    const scale = 1 + (Math.min(this.sector, 6) - 1) * 0.16;
    const hp = Math.round(s.hp * scale);
    const enemy: Enemy = {
      id: this.enemyId++,
      kind,
      x: clamp(x, PLAY.l + 16, PLAY.r - 16),
      y,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      r: s.r,
      score: s.score + this.sector * 2,
      t: 0,
      phase: Math.random() * Math.PI * 2,
      flash: 0,
      anchorY: kind === 'sniper' ? rand(170, 260) : kind === 'support' ? rand(150, 210) : rand(190, 300),
      aimState: 'none',
      aimT: rand(0.8, 1.6),
      aimAngle: Math.PI / 2,
      fireCd: rand(1.2, 2.4),
      mineCd: rand(0.8, 1.6),
      buffT: 0,
      burn: 0,
      burnTick: 0,
      shieldFacing: Math.PI / 2,
      guardT: rand(2.2, 3.4),
      guardDown: false,
      elite: false,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnElite() {
    const hp = 300 + this.sector * 46;
    this.elite = {
      x: W / 2,
      y: -90,
      hp,
      maxHp: hp,
      t: 0,
      flash: 0,
      shotT: 1.4,
      pattern: 0,
      phase: 0,
      escaped: false,
    };
    this.showBanner('ELITE', '정예 함선 접근', 'warn', 1.8);
    this.audio.bossWarn();
  }

  private spawnAsteroid(crate: boolean) {
    const r = crate ? 14 : rand(16, 30);
    this.asteroids.push({
      x: rand(PLAY.l + r, PLAY.r - r),
      y: -30,
      vx: rand(-26, 26),
      vy: crate ? rand(46, 60) : rand(38, 78),
      r,
      hp: crate ? 6 : 10 + r * 0.5,
      maxHp: crate ? 6 : 10 + r * 0.5,
      rot: Math.random() * Math.PI * 2,
      rotV: rand(-0.8, 0.8),
      kind: crate ? 'crate' : 'rock',
      flash: 0,
    });
  }

  private spawnBoss() {
    this.boss = {
      x: W / 2,
      y: -150,
      t: 0,
      phase: 'enter',
      phaseT: 0,
      attack: 'fan',
      attackT: 0,
      shotT: 0,
      aimAngle: Math.PI / 2,
      aimT: 0,
      lockT: 0,
      flash: 0,
      enraged: false,
      left: { hp: 320, maxHp: 320, alive: true, flash: 0 },
      right: { hp: 320, maxHp: 320, alive: true, flash: 0 },
      core: { hp: 860, maxHp: 860, alive: true, flash: 0 },
      deathT: 2.6,
      exploded: 0,
      volley: 0,
      addT: 6,
    };
    this.palTarget = PALETTES.length - 1;
    this.audio.bossWarn();
    this.showBanner('WARNING', '거대 전함 · 3개 부위를 파괴하라', 'warn', 2.6);
    this.clearEnemyBullets();
    this.shake = 10;
  }

  // ---------------- player ----------------

  private updatePlayer(dt: number) {
    const p = this.player;
    const od = p.overdriveT > 0;

    // 대시 충전
    for (let i = 0; i < p.dashCharges.length; i++) {
      if (p.dashCharges[i] > 0) p.dashCharges[i] = Math.max(0, p.dashCharges[i] - dt);
    }

    // 키보드 이동
    let kx = 0;
    let ky = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) kx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) kx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) ky -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) ky += 1;
    if (kx || ky) {
      const len = Math.hypot(kx, ky) || 1;
      const sp = p.speed * (od ? 1.08 : 1);
      p.x += (kx / len) * sp * dt;
      p.y += (ky / len) * sp * dt;
      p.dirX = kx / len;
      p.dirY = ky / len;
      p.tilt = clamp(kx / len, -1, 1);
      p.moving = true;
    } else {
      p.moving = false;
      p.tilt *= 1 - Math.min(1, dt * 8);
    }

    // 대시 이동
    if (p.dashT > 0) {
      p.dashT = Math.max(0, p.dashT - dt);
      p.x += p.dashVX * dt;
      p.y += p.dashVY * dt;
      p.moving = true;
      if (Math.random() < 0.9) {
        this.ghosts.push({ x: p.x, y: p.y, life: 0.4, max: 0.4 });
      }
      if (p.ghost) {
        this.zones.push({ x: p.x, y: p.y, life: 1.4, max: 1.4, tick: 0 });
      }
    }

    p.x = clamp(p.x, PLAY.l + 14, PLAY.r - 14);
    p.y = clamp(p.y, PLAY.top + 16, PLAY.bottom - 8);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
    if (p.overdriveT > 0) {
      p.overdriveT = Math.max(0, p.overdriveT - dt);
      if (Math.random() < 0.7) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 22,
          y: p.y + Math.sin(a) * 22,
          vx: Math.cos(a) * 40,
          vy: Math.sin(a) * 40 - 30,
          life: 0.4,
          max: 0.4,
          size: rand(1.4, 3),
          color: '#ffe9a8',
          drag: 0.9,
          glow: true,
        });
      }
    }

    // 발사
    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      this.fireWeapon();
      const w = WEAPONS[p.weapon];
      const interval = (od ? w.od.interval : w.interval) * p.fireMul;
      p.fireTimer = Math.max(0.025, p.fireTimer + interval);
    }

    // 엔진 잔불
    if (Math.random() < 0.5) {
      this.particles.push({
        x: p.x + rand(-3, 3),
        y: p.y + 15,
        vx: rand(-14, 14),
        vy: rand(70, 130),
        life: 0.24,
        max: 0.24,
        size: rand(1.4, 2.8),
        color: od ? '#ffe9a8' : '#20e3ff',
        drag: 0.9,
        glow: true,
      });
    }
  }

  private fireWeapon() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    const od = p.overdriveT > 0;
    const mul = p.dmgMul * (od ? w.od.dmgMul : 1);
    const dmg = w.dmg * mul;
    const color = od ? '#ffe9a8' : w.color;

    if (p.weapon === 'cannon') {
      const offsets = od ? [-7, 7] : [0];
      for (const ox of offsets) {
        this.bullets.push({
          x: p.x + ox,
          y: p.y - 18,
          vx: 0,
          vy: -w.speed,
          r: w.radius,
          dmg,
          life: w.life,
          pierce: 0,
          kind: 'cannon',
          color,
          hit: new Set(),
          chain: true,
          split: true,
          trail: 0,
        });
      }
      this.audio.fire(od ? 'od' : 'cannon');
    } else if (p.weapon === 'shotgun') {
      const n = od ? w.od.pellets ?? 12 : w.pellets;
      const spread = od ? Math.PI * 2 : w.spread;
      const base = od ? Math.random() * Math.PI * 2 : -Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const ang = od ? base + (i / n) * Math.PI * 2 : base + (i - (n - 1) / 2) * (spread / (n - 1));
        const sp = w.speed * rand(0.92, 1.08);
        this.bullets.push({
          x: p.x,
          y: p.y - 12,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          r: w.radius,
          dmg,
          life: od ? 0.5 : w.life,
          pierce: 0,
          kind: 'shotgun',
          color,
          hit: new Set(),
          chain: true,
          split: true,
          trail: 0,
        });
      }
      this.audio.fire('shotgun');
    } else {
      const radius = od ? w.od.radius ?? 27 : w.radius;
      this.bullets.push({
        x: p.x,
        y: p.y - 20,
        vx: 0,
        vy: -w.speed,
        r: radius,
        dmg,
        life: w.life,
        pierce: od ? 99 : w.pierce + p.railPierce,
        kind: 'rail',
        color,
        hit: new Set(),
        chain: true,
        split: true,
        trail: 0,
      });
      this.audio.fire(od ? 'od' : 'rail');
      this.shake = Math.max(this.shake, od ? 6 : 2.2);
    }
  }

  // ---------------- bullets ----------------

  private updateBullets(dt: number) {
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.trail += dt;
    }
    this.bullets = this.bullets.filter(
      (b) => b.life > 0 && b.y > -40 && b.y < H + 40 && b.x > -40 && b.x < W + 40,
    );
  }

  private updateEBullets(dt: number) {
    const p = this.player;
    const grazeR = p.r + 26 + p.grazeBonus;
    for (const b of this.ebullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (!b.grazed) {
        const vlen = Math.hypot(b.vx, b.vy) || 1;
        const cross = ((p.x - b.x) * b.vy - (p.y - b.y) * b.vx) / vlen;
        const along = ((p.x - b.x) * b.vx + (p.y - b.y) * b.vy) / vlen;
        if (along > 0 && Math.abs(cross) < grazeR && Math.abs(cross) > p.r - 1) {
          b.grazed = true;
          this.graze += 1;
          this.addEnergy(2.6 * p.grazeMul);
          this.audio.graze();
          for (let i = 0; i < 3; i++) {
            this.particles.push({
              x: p.x + rand(-8, 8),
              y: p.y + rand(-8, 8),
              vx: rand(-40, 40),
              vy: rand(-40, 40),
              life: 0.3,
              max: 0.3,
              size: 1.8,
              color: '#c9f6ff',
              drag: 0.9,
              glow: true,
            });
          }
        }
      }
    }
    this.ebullets = this.ebullets.filter(
      (b) => b.y > -40 && b.y < H + 50 && b.x > -40 && b.x < W + 40,
    );
  }

  private updateMines(dt: number) {
    for (const m of this.mines) {
      m.timer -= dt;
      m.y += 10 * dt;
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt * 4);
      if (m.timer <= 0) {
        this.explodeMine(m);
        m.hp = -1;
      } else if (m.timer < 1.1 && Math.floor(m.timer * 4) !== Math.floor((m.timer + dt) * 4)) {
        this.audio.mineBeep();
      }
    }
    this.mines = this.mines.filter((m) => m.hp > 0);
  }

  private explodeMine(m: Mine) {
    this.explodeAt(m.x, m.y, 34, '#ff9f43');
    this.audio.mineBlast();
    this.shake = Math.max(this.shake, 7);
    const p = this.player;
    if (Math.hypot(p.x - m.x, p.y - m.y) < 64 + p.r) this.hurt(2);
    for (const e of this.enemies) {
      if (Math.hypot(e.x - m.x, e.y - m.y) < 64) this.damageEnemy(e, 8);
    }
  }

  private updateAsteroids(dt: number) {
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.rotV * dt;
      if (a.flash > 0) a.flash = Math.max(0, a.flash - dt * 4);
      if (a.x < PLAY.l + a.r) {
        a.x = PLAY.l + a.r;
        a.vx = Math.abs(a.vx);
      }
      if (a.x > PLAY.r - a.r) {
        a.x = PLAY.r - a.r;
        a.vx = -Math.abs(a.vx);
      }
    }
    this.asteroids = this.asteroids.filter((a) => a.hp > 0 && a.y < H + 60);
  }

  private updatePickups(dt: number) {
    const p = this.player;
    for (const u of this.pickups) {
      u.t += dt;
      u.life -= dt;
      u.y += u.vy * dt;
      u.x += Math.sin(u.t * 3) * 18 * dt;
      const d = Math.hypot(p.x - u.x, p.y - u.y);
      if (d < p.r + 26) {
        if (u.kind === 'hp') this.heal(1);
        else this.addEnergy(24);
        u.life = 0;
        this.audio.ui();
      }
    }
    this.pickups = this.pickups.filter((u) => u.life > 0 && u.y < H + 40);
  }

  private updateConvoy(dt: number) {
    const c = this.convoy;
    if (!c) return;
    if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 4);
  }

  private updateElite(dt: number) {
    const el = this.elite;
    if (!el) return;
    el.t += dt;
    if (el.phase === 0) {
      el.y += 90 * dt;
      if (el.y >= 230) el.phase = 1;
      return;
    }
    el.x = W / 2 + Math.sin(el.t * 0.7) * 96;
    el.y = 230 + Math.sin(el.t * 1.6) * 26;
    el.shotT -= dt;
    if (el.shotT <= 0) {
      const p = this.player;
      if (el.pattern % 2 === 0) {
        const n = 11;
        const base = Math.atan2(p.y - el.y, p.x - el.x);
        for (let i = 0; i < n; i++) {
          const ang = base + (i - (n - 1) / 2) * 0.14;
          this.pushEBullet(el.x, el.y + 20, Math.cos(ang) * 190, Math.sin(ang) * 190, 5, 1, '#ff5c8a');
        }
        el.shotT = 2.1;
      } else {
        const ang = Math.atan2(p.y - el.y, p.x - el.x);
        for (let i = 0; i < 3; i++) {
          this.pushEBullet(el.x, el.y + 16, Math.cos(ang + (i - 1) * 0.07) * 300, Math.sin(ang + (i - 1) * 0.07) * 300, 5, 1, '#ffd166');
        }
        el.shotT = 1.4;
      }
      el.pattern++;
    }
    if (el.escaped) return;
  }

  // ---------------- enemies ----------------

  private updateEnemies(dt: number) {
    const p = this.player;
    // 지원선 버프 계산
    for (const e of this.enemies) e.buffT = 0;
    for (const s of this.enemies) {
      if (s.kind !== 'support' || s.hp <= 0) continue;
      for (const e of this.enemies) {
        if (e === s || e.hp <= 0) continue;
        if (Math.hypot(e.x - s.x, e.y - s.y) < 195) {
          e.buffT = 0.12;
          e.hp = Math.min(e.maxHp, e.hp + 2.2 * dt);
        }
      }
    }

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.t += dt;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 5);
      if (e.burn > 0) {
        e.burn -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.25;
          this.damageEnemy(e, 0.35, true);
          this.burst(e.x + rand(-6, 6), e.y + rand(-6, 6), 1, '#ff9f43', 40, 0.35);
        }
        if (e.hp <= 0) continue;
      }

      switch (e.kind) {
        case 'chaser': {
          if (e.t < 0.55) {
            e.y += 95 * dt;
          } else {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = 132 + this.sector * 6;
            e.vx += (Math.cos(ang) * sp - e.vx) * Math.min(1, dt * 2.6);
            e.vy += (Math.sin(ang) * sp - e.vy) * Math.min(1, dt * 2.6);
            e.x += e.vx * dt;
            e.y += e.vy * dt;
          }
          break;
        }
        case 'sniper': {
          if (e.y < e.anchorY) {
            e.y += 78 * dt;
          } else {
            e.x += Math.cos(e.t * 0.8 + e.phase) * 24 * dt;
            if (e.aimState === 'none') {
              e.aimT -= dt;
              if (e.aimT <= 0) {
                e.aimState = 'aim';
                e.aimT = 1.05;
              }
            } else if (e.aimState === 'aim') {
              e.aimT -= dt;
              e.aimAngle = Math.atan2(p.y - e.y, p.x - e.x);
              if (e.aimT <= 0) {
                e.aimState = 'lock';
                e.aimT = 0.34;
                this.audio.laserCharge();
              }
            } else {
              e.aimT -= dt;
              if (e.aimT <= 0) {
                this.pushEBullet(
                  e.x,
                  e.y,
                  Math.cos(e.aimAngle) * 470,
                  Math.sin(e.aimAngle) * 470,
                  5,
                  1,
                  '#ffd166',
                  'sniper',
                );
                this.audio.fire('rail');
                e.aimState = 'none';
                e.aimT = rand(1.7, 2.6);
              }
            }
          }
          break;
        }
        case 'shield': {
          if (e.y < e.anchorY) e.y += 52 * dt;
          else e.x += (p.x - e.x) * 0.32 * dt;
          const want = Math.atan2(p.y - e.y, p.x - e.x);
          let diff = want - e.shieldFacing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          e.shieldFacing += clamp(diff, -1.5 * dt, 1.5 * dt);
          e.guardT -= dt;
          if (e.guardDown) {
            if (e.guardT <= 0) {
              e.guardDown = false;
              e.guardT = rand(2.8, 3.6);
            }
          } else if (e.guardT <= 0) {
            e.guardDown = true;
            e.guardT = 1.15;
            const base = Math.atan2(p.y - e.y, p.x - e.x);
            for (let i = -1; i <= 1; i++) {
              const ang = base + i * 0.2;
              this.pushEBullet(e.x, e.y + 8, Math.cos(ang) * 205, Math.sin(ang) * 205, 4.5, 1, '#7cd4ff');
            }
            this.audio.fire('cannon');
          }
          break;
        }
        case 'support': {
          if (e.y < e.anchorY) e.y += 48 * dt;
          else e.x += Math.cos(e.t * 0.7 + e.phase) * 30 * dt;
          break;
        }
        case 'miner': {
          if (e.y < e.anchorY) {
            e.y += 62 * dt;
          } else {
            e.x += Math.sin(e.t * 0.9 + e.phase) * 70 * dt;
            e.mineCd -= dt;
            if (e.mineCd <= 0 && this.mines.length < 7) {
              this.mines.push({ x: e.x, y: e.y + 14, r: 11, hp: 3, timer: 2.8, max: 2.8, flash: 0 });
              e.mineCd = rand(1.7, 2.4);
            }
          }
          break;
        }
        default:
          break;
      }
      e.x = clamp(e.x, 10, W - 10);
      e.y = Math.min(e.y, PLAY.bottom + 40);
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.y < H + 70);
  }

  // ---------------- boss ----------------

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    b.t += dt;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 5);
    b.left.flash = Math.max(0, b.left.flash - dt * 5);
    b.right.flash = Math.max(0, b.right.flash - dt * 5);
    b.core.flash = Math.max(0, b.core.flash - dt * 5);

    if (b.phase === 'enter') {
      b.y += 105 * dt;
      if (b.y >= 300) {
        b.y = 300;
        b.phase = 'telegraph';
        b.phaseT = 1.2;
        b.attack = 'fan';
        b.t = 0;
      }
      return;
    }

    if (b.phase === 'dying') {
      b.deathT -= dt;
      b.x += Math.sin(b.t * 3) * 18 * dt;
      if (b.t > b.exploded * 0.17 && b.exploded < 15) {
        b.exploded++;
        this.explodeAt(b.x + rand(-70, 70), b.y + rand(-40, 40), rand(16, 34), Math.random() < 0.5 ? '#ffd166' : '#ff5c8a');
        this.audio.explode(true);
        this.shake = Math.min(22, this.shake + 3);
      }
      if (b.deathT <= 0) this.finishClear();
      return;
    }

    b.x = W / 2 + Math.sin(b.t * 0.55) * 86;
    b.y = 300 + Math.sin(b.t * 0.8) * 7;

    if (!b.enraged && b.core.hp < b.core.maxHp * 0.45) {
      b.enraged = true;
      this.audio.playTrack('boss2');
      this.showBanner('ENRAGE', '전함이 폭주합니다', 'warn', 1.8);
      this.shake = 14;
    }

    b.addT -= dt;
    if (b.addT <= 0 && this.enemies.length < 6) {
      this.spawnFormation('chase3');
      b.addT = b.enraged ? 7 : 9.5;
    }

    if (b.phase === 'telegraph') {
      b.phaseT -= dt;
      if (b.attack === 'laser' && b.right.alive) {
        const p = this.player;
        const rt = this.partPos('right');
        if (b.phaseT > 0.42) {
          b.aimAngle = Math.atan2(p.y - rt.y, p.x - rt.x);
        }
        b.aimT = b.phaseT;
      }
      if (b.phaseT <= 0) {
        b.phase = 'attack';
        b.attackT = b.attack === 'spiral' ? 2.2 : 1.7;
        b.shotT = 0;
        b.volley = 0;
        if (b.attack === 'laser' && b.right.alive) {
          this.lasers.push({
            x: this.partPos('right').x,
            y: this.partPos('right').y,
            angle: b.aimAngle,
            len: 980,
            width: b.enraged ? 30 : 24,
            life: 0.62,
            max: 0.62,
            tick: 0,
          });
          this.audio.laserFire();
          this.shake = 12;
        }
      }
      return;
    }

    if (b.phase === 'attack') {
      b.attackT -= dt;
      b.shotT -= dt;
      if (b.attack === 'fan' && b.left.alive && b.shotT <= 0) {
        const lp = this.partPos('left');
        const n = b.enraged ? 11 : 8;
        const base = Math.PI / 2;
        for (let i = 0; i < n; i++) {
          const ang = base + (i - (n - 1) / 2) * 0.2;
          this.pushEBullet(lp.x, lp.y + 16, Math.cos(ang) * (b.enraged ? 205 : 175), Math.sin(ang) * (b.enraged ? 205 : 175), 6, 1, '#ff4d6d');
        }
        b.shotT = b.enraged ? 0.55 : 0.7;
        this.audio.fire('shotgun');
      } else if (b.attack === 'burst' && b.shotT <= 0) {
        const n = b.enraged ? 20 : 14;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + b.t;
          this.pushEBullet(b.x, b.y + 6, Math.cos(ang) * 160, Math.sin(ang) * 160, 5.5, 1, '#ff9f43');
        }
        b.shotT = 0.72;
        this.audio.fire('od');
      } else if (b.attack === 'spiral' && b.shotT <= 0) {
        const arms = b.enraged ? 4 : 3;
        for (let i = 0; i < arms; i++) {
          const ang = b.t * 3.1 + (i / arms) * Math.PI * 2;
          this.pushEBullet(b.x, b.y, Math.cos(ang) * 190, Math.sin(ang) * 190, 5, 1, '#ff5c8a');
        }
        b.shotT = 0.09;
      }
      if (b.attackT <= 0) {
        b.phase = 'recover';
        b.phaseT = 1.25;
      }
      return;
    }

    if (b.phase === 'recover') {
      b.phaseT -= dt;
      if (b.phaseT <= 0) {
        this.pickBossAttack();
        b.phase = 'telegraph';
        b.phaseT = b.enraged ? 0.7 : 0.95;
      }
    }
  }

  private partPos(key: 'left' | 'right' | 'core') {
    const b = this.boss!;
    if (key === 'left') return { x: b.x - 68, y: b.y + 10 };
    if (key === 'right') return { x: b.x + 68, y: b.y + 10 };
    return { x: b.x, y: b.y - 6 };
  }

  private pickBossAttack() {
    const b = this.boss!;
    const pool: ('fan' | 'laser' | 'burst' | 'spiral')[] = [];
    if (b.left.alive) pool.push('fan', 'fan');
    if (b.right.alive) pool.push('laser', 'laser');
    if (!b.left.alive && !b.right.alive) pool.push('burst', 'spiral', 'burst');
    if (b.enraged) pool.push('burst');
    b.attack = pick(pool);
  }

  // ---------------- effects updates ----------------

  private updateArcs(dt: number) {
    for (const a of this.arcs) a.life -= dt;
    this.arcs = this.arcs.filter((a) => a.life > 0);
  }

  private updateLasers(dt: number) {
    const p = this.player;
    for (const l of this.lasers) {
      l.life -= dt;
      l.tick -= dt;
      if (l.life > 0 && l.tick <= 0) {
        const dx = Math.cos(l.angle);
        const dy = Math.sin(l.angle);
        const relX = p.x - l.x;
        const relY = p.y - l.y;
        const proj = relX * dx + relY * dy;
        if (proj > 0 && proj < l.len) {
          const perp = Math.abs(relX * dy - relY * dx);
          if (perp < l.width / 2 + p.r) {
            this.hurt(1);
            l.tick = 0.35;
          }
        }
      }
    }
    this.lasers = this.lasers.filter((l) => l.life > 0);
  }

  private updateGhosts(dt: number) {
    for (const g of this.ghosts) g.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
    for (const z of this.zones) {
      z.life -= dt;
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.2;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - z.x, e.y - z.y) < e.r + 22) this.damageEnemy(e, 2.4);
        }
        if (this.boss) this.damageBossAt(z.x, z.y, 18, 2.4);
      }
    }
    this.zones = this.zones.filter((z) => z.life > 0);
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
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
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

  private collide(dt: number) {
    void dt;
    const p = this.player;

    // 플레이어 탄 → 적 / 보스 / 장애물
    for (const b of this.bullets) {
      if (b.life <= 0) continue;
      let consumed = false;

      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (b.hit.has(e.id)) continue;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + b.r) ** 2) {
          this.hitEnemyWithBullet(e, b);
          b.hit.add(e.id);
          if (b.pierce > 0) b.pierce -= 1;
          else {
            consumed = true;
            break;
          }
        }
      }

      if (!consumed && this.convoy && this.convoy.hp > 0 && this.convoy.y > -20) {
        const c = this.convoy;
        if ((c.x - b.x) ** 2 + (c.y - b.y) ** 2 < (34 + b.r) ** 2) {
          this.damageConvoy(b.dmg);
          b.hit.add(-99);
          if (b.pierce > 0) b.pierce -= 1;
          else consumed = true;
        }
      }

      if (!consumed && this.elite && this.elite.hp > 0) {
        const el = this.elite;
        if ((el.x - b.x) ** 2 + (el.y - b.y) ** 2 < (34 + b.r) ** 2) {
          this.damageElite(b.dmg);
          if (b.pierce > 0) b.pierce -= 1;
          else consumed = true;
        }
      }

      if (!consumed) {
        for (const a of this.asteroids) {
          if (a.hp <= 0) continue;
          if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (a.r + b.r) ** 2) {
            a.hp -= b.dmg;
            a.flash = 1;
            this.burst(b.x, b.y, 3, '#cbd5e1', 80, 0.3);
            if (a.hp <= 0) this.breakAsteroid(a);
            if (b.pierce > 0) b.pierce -= 1;
            else consumed = true;
            break;
          }
        }
      }

      if (!consumed) {
        for (const m of this.mines) {
          if (m.hp <= 0) continue;
          if ((m.x - b.x) ** 2 + (m.y - b.y) ** 2 < (m.r + b.r) ** 2) {
            m.hp -= b.dmg;
            m.flash = 1;
            if (m.hp <= 0) {
              this.explodeAt(m.x, m.y, 20, '#ffd166');
              this.addScore(8);
              this.audio.explode();
            }
            if (b.pierce > 0) b.pierce -= 1;
            else consumed = true;
            break;
          }
        }
      }

      if (!consumed && this.boss && this.boss.phase !== 'enter' && this.boss.phase !== 'dying') {
        this.damageBossAt(b.x, b.y, b.r, b.dmg);
      }

      if (consumed) b.life = 0;
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);

    // 적 몸통 충돌
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + p.r) ** 2) {
        this.hurt(1);
        this.damageEnemy(e, 6);
      }
    }
    if (this.elite && this.elite.hp > 0) {
      const el = this.elite;
      if ((el.x - p.x) ** 2 + (el.y - p.y) ** 2 < (34 + p.r) ** 2) this.hurt(1);
    }
    if (this.convoy && this.convoy.hp > 0) {
      const c = this.convoy;
      if ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 < (34 + p.r) ** 2) this.hurt(1);
    }
    if (this.boss && this.boss.phase !== 'enter' && this.boss.phase !== 'dying') {
      if (Math.abs(this.boss.x - p.x) < 88 && Math.abs(this.boss.y - p.y) < 46) this.hurt(1);
    }

    // 적 탄 → 플레이어
    for (let i = this.ebullets.length - 1; i >= 0; i--) {
      const b = this.ebullets[i];
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.r + p.r) ** 2) {
        this.ebullets.splice(i, 1);
        this.hurt(b.dmg);
      }
    }

    // 장애물 충돌
    for (const a of this.asteroids) {
      if (a.hp <= 0) continue;
      if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < (a.r + p.r) ** 2) {
        this.hurt(1);
        a.hp -= 6;
        a.flash = 1;
        if (a.hp <= 0) this.breakAsteroid(a);
      }
    }
    this.asteroids = this.asteroids.filter((a) => a.hp > 0);
  }

  private hitEnemyWithBullet(e: Enemy, b: PBullet) {
    const p = this.player;
    let dmg = b.dmg;

    if (p.nearBonus > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 150) dmg *= 1 + p.nearBonus;

    if (e.kind === 'shield' && !e.guardDown) {
      const toBullet = Math.atan2(b.y - e.y, b.x - e.x);
      if (Math.cos(toBullet - e.shieldFacing) > 0.35) {
        dmg *= 0.22;
        this.burst(b.x, b.y, 3, '#9fe8ff', 90, 0.3);
      }
    }
    if (e.buffT > 0) dmg *= 0.62;

    this.damageEnemy(e, dmg);
    this.sparkHit(b.x, b.y, b.color);

    // 연쇄
    if (b.chain && p.modules.includes('chain')) {
      let best: Enemy | null = null;
      let bd = 130;
      for (const o of this.enemies) {
        if (o === e || o.hp <= 0) continue;
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (d < bd) {
          bd = d;
          best = o;
        }
      }
      if (best) {
        this.arcs.push({
          x1: e.x,
          y1: e.y,
          x2: best.x,
          y2: best.y,
          life: 0.18,
          max: 0.18,
          color: MODULES.chain.color,
          width: 2.4,
          seed: Math.random() * 100,
        });
        this.damageEnemy(best, dmg * 0.45);
        this.audio.hit();
      }
    }

    // 분열
    if (b.split && b.kind !== 'frag' && p.modules.includes('split')) {
      for (let i = 0; i < 3; i++) {
        const ang = -Math.PI / 2 + (i - 1) * 0.7 + rand(-0.15, 0.15);
        this.bullets.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(ang) * 430,
          vy: Math.sin(ang) * 430,
          r: 3.4,
          dmg: b.dmg * 0.35,
          life: 0.42,
          pierce: 0,
          kind: 'frag',
          color: MODULES.split.color,
          hit: new Set([e.id]),
          chain: false,
          split: false,
          trail: 0,
        });
      }
    }

    // 소각
    if (p.modules.includes('burn')) {
      e.burn = 2.4;
      e.burnTick = Math.min(e.burnTick || 0.25, 0.25);
    }
  }

  private sparkHit(x: number, y: number, color: string) {
    this.burst(x, y, 2, '#ffffff', 70, 0.25);
    this.burst(x, y, 1, color, 50, 0.3);
    this.audio.hit();
  }

  damageEnemy(e: Enemy, dmg: number, dot = false) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    this.statDealt += dmg;
    this.runDealt += dmg;
    e.flash = 1;
    if (e.hp <= 0) {
      this.killEnemy(e, dot);
    } else if (!dot) {
      this.sparkHit(e.x, e.y, '#ffffff');
    }
  }

  private killEnemy(e: Enemy, dot: boolean) {
    const color =
      e.kind === 'chaser'
        ? '#c6a8ff'
        : e.kind === 'sniper'
          ? '#ffd166'
          : e.kind === 'shield'
            ? '#7cd4ff'
            : e.kind === 'support'
              ? '#7cf7c4'
              : '#ff9f43';
    this.explodeAt(e.x, e.y, e.r + 8, color);
    this.pops.push({ x: e.x, y: e.y - 8, vy: -34, life: 0.8, max: 0.8, text: `+${e.score}`, color, size: 11 });
    this.audio.explode(e.kind === 'shield');
    this.shake = Math.min(12, this.shake + (e.kind === 'shield' ? 3.4 : 1.4));
    this.addScore(e.score);
    this.kills += 1;
    this.statKills += 1;
    this.combo += 1;
    this.comboT = 2.6;

    let energy = 5 * this.player.killEnergyMul;
    if (this.player.modules.includes('salvage')) energy *= 2;
    this.addEnergy(energy);
    if (Math.random() < this.player.orbChance + (this.player.modules.includes('salvage') ? 0.18 : 0)) {
      this.pickups.push({ x: e.x, y: e.y, vy: 30, kind: 'energy', life: 10, t: 0 });
    }

    if (this.player.modules.includes('burn') && dot) {
      this.explodeAt(e.x, e.y, 26, '#ff9f43');
      for (const o of this.enemies) {
        if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < 60) this.damageEnemy(o, 6);
      }
    }

    if (e.kind === 'support') {
      this.pops.push({ x: e.x, y: e.y - 24, vy: -30, life: 1, max: 1, text: '지원 끊김', color: '#7cf7c4', size: 10 });
    }
  }

  private damageConvoy(dmg: number) {
    const c = this.convoy;
    if (!c) return;
    c.hp -= dmg;
    c.flash = 1;
    this.statDealt += dmg;
    this.runDealt += dmg;
    this.sparkHit(c.x + rand(-16, 16), c.y + rand(-16, 16), '#ffd166');
    if (c.hp <= 0) {
      this.explodeAt(c.x, c.y, 48, '#ffd166');
      this.audio.explode(true);
      this.shake = 16;
      this.addScore(300);
      this.pops.push({ x: c.x, y: c.y, vy: -40, life: 1.4, max: 1.4, text: '수송선 파괴', color: '#ffd166', size: 13 });
      for (let i = 0; i < 3; i++) {
        this.pickups.push({ x: c.x + rand(-24, 24), y: c.y, vy: 36, kind: 'energy', life: 12, t: 0 });
      }
    }
  }

  private damageElite(dmg: number) {
    const el = this.elite;
    if (!el) return;
    el.hp -= dmg;
    el.flash = 1;
    this.statDealt += dmg;
    this.runDealt += dmg;
    this.sparkHit(el.x + rand(-20, 20), el.y + rand(-20, 20), '#ff5c8a');
    if (el.hp <= 0) {
      this.explodeAt(el.x, el.y, 54, '#ff5c8a');
      this.audio.explode(true);
      this.shake = 20;
      this.addScore(420);
      this.pops.push({ x: el.x, y: el.y, vy: -40, life: 1.5, max: 1.5, text: '정예 격파', color: '#ff5c8a', size: 13 });
      this.addEnergy(24);
    }
  }

  private breakAsteroid(a: Asteroid) {
    if (a.kind === 'crate') {
      this.audio.explode();
      this.pickups.push({
        x: a.x,
        y: a.y,
        vy: 40,
        kind: Math.random() < 0.45 ? 'hp' : 'energy',
        life: 12,
        t: 0,
      });
      this.addScore(15);
    } else {
      this.explodeAt(a.x, a.y, a.r, '#94a3b8');
      this.audio.explode(a.r > 24);
      this.addScore(6);
    }
  }

  private hurt(dmg: number) {
    const p = this.player;
    if (this.mode !== 'running') return;
    if (this.godMode) {
      this.statTaken += dmg;
      this.runTaken += dmg;
      return;
    }
    if (p.invuln > 0) return;
    p.hp -= dmg;
    p.invuln = 1.1;
    p.hitFlash = 1;
    this.shake = 14;
    this.redFlash = 0.8;
    this.statTaken += dmg;
    this.runTaken += dmg;
    this.audio.playerHit();
    this.burst(p.x, p.y, 14, '#ff5c8a', 190, 0.5);
    if (p.hp <= 0) {
      p.hp = 0;
      this.die();
    }
  }

  private die() {
    this.explodeAt(this.player.x, this.player.y, 38, '#20e3ff');
    this.explodeAt(this.player.x, this.player.y, 52, '#7c5cff');
    this.audio.stopMusic();
    this.audio.gameOver();
    this.shake = 24;
    this.sectorActive = false;
    const res = this.finishRun(false);
    this.setMode('gameover');
    this.handlers.onResult(res);
  }

  private finishClear() {
    const res = this.finishRun(true);
    this.audio.stopMusic();
    this.audio.clear();
    this.boss = null;
    this.sectorActive = false;
    this.setMode('clear');
    this.handlers.onResult(res);
  }

  private finishRun(cleared: boolean): Result {
    if (this.bossStart) this.bossSeconds = this.elapsed - this.bossStart;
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

    const totalDealt = this.runDealt;
    const report: BalanceReport = {
      totalSeconds: Number(this.elapsed.toFixed(1)),
      bossSeconds: Number(this.bossSeconds.toFixed(1)),
      sectors: this.stats,
      dps: Number((totalDealt / Math.max(1, this.elapsed)).toFixed(2)),
      taken: Math.round(this.runTaken),
      weapon: this.player.weapon,
      modules: [...this.player.modules],
      cleared,
      savedAt: new Date().toISOString(),
    };
    this.balance = report;
    try {
      localStorage.setItem(BALANCE_KEY, JSON.stringify(report));
    } catch {
      /* noop */
    }
    if (typeof console !== 'undefined') {
      console.info(
        `[STAR RAID balance] ${report.totalSeconds}s · boss ${report.bossSeconds}s · dps ${report.dps} · taken ${report.taken} · ${report.cleared ? 'CLEAR' : 'GAME OVER'}`,
        report.sectors,
      );
    }

    return {
      score: this.score,
      best: this.best,
      newBest,
      sector: this.sector,
      kills: this.kills,
      graze: this.graze,
      time: this.elapsed,
      weapon: this.player.weapon,
      modules: [...this.player.modules],
      cleared,
      bossParts: this.boss ? [this.boss.left.alive, this.boss.right.alive].filter((a) => !a).length : 0,
    };
  }

  private addScore(n: number) {
    this.score += n;
  }

  private addEnergy(n: number) {
    const p = this.player;
    if (p.overdriveT > 0) return;
    p.energy = clamp(p.energy + n, 0, p.energyMax);
    if (p.energy >= p.energyMax) {
      this.pops.push({ x: p.x, y: p.y - 34, vy: -26, life: 0.9, max: 0.9, text: 'OVERDRIVE READY', color: '#ffe9a8', size: 10 });
    }
  }

  private pushEBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    dmg: number,
    color: string,
    kind: EBullet['kind'] = 'normal',
  ) {
    this.ebullets.push({ x, y, vx, vy, r, dmg, color, grazed: false, kind });
  }

  private clearEnemyBullets() {
    for (const b of this.ebullets) this.burst(b.x, b.y, 2, b.color, 60, 0.3);
    this.ebullets = [];
  }

  // ---------------- boss damage ----------------

  damageBossAt(x: number, y: number, r: number, dmg: number) {
    const b = this.boss;
    if (!b || b.phase === 'enter' || b.phase === 'dying') return;
    const parts: { key: 'left' | 'right' | 'core'; px: number; py: number; pr: number }[] = [];
    if (b.left.alive) {
      const l = this.partPos('left');
      parts.push({ key: 'left', px: l.x, py: l.y, pr: 27 });
    }
    if (b.right.alive) {
      const r = this.partPos('right');
      parts.push({ key: 'right', px: r.x, py: r.y, pr: 27 });
    }
    const c = this.partPos('core');
    parts.push({ key: 'core', px: c.x, py: c.y, pr: 30 });

    let target: (typeof parts)[number] | null = null;
    let bestD = Infinity;
    for (const pt of parts) {
      const dxy = (pt.px - x) ** 2 + (pt.py - y) ** 2;
      if (dxy < (pt.pr + r) ** 2 && dxy < bestD) {
        bestD = dxy;
        target = pt;
      }
    }
    if (!target) return;

    let mul = 1;
    if (b.phase === 'recover') mul = 1.3;
    if (target.key === 'core' && (b.left.alive || b.right.alive)) mul *= 0.28;
    if (target.key === 'core' && !b.left.alive && !b.right.alive) mul *= 1.15;
    const p = this.player;
    if (p.nearBonus > 0 && Math.hypot(target.px - p.x, target.py - p.y) < 200) mul *= 1 + p.nearBonus * 0.6;
    const final = dmg * mul;
    this.statDealt += final;
    this.runDealt += final;

    if (target.key === 'core') {
      b.core.hp -= final;
      b.core.flash = 1;
      this.sparkHit(x, y, '#ffd166');
      if (b.core.hp <= 0) {
        b.core.hp = 0;
        this.bossDeath();
      }
    } else {
      const part = target.key === 'left' ? b.left : b.right;
      part.hp -= final;
      part.flash = 1;
      this.sparkHit(x, y, '#ff8ba0');
      if (part.hp <= 0) {
        part.hp = 0;
        part.alive = false;
        this.breakBossPart(target.key);
      }
    }
  }

  private breakBossPart(key: 'left' | 'right') {
    const b = this.boss;
    if (!b) return;
    const pos = this.partPos(key);
    this.explodeAt(pos.x, pos.y, 52, '#ff8ba0');
    this.explodeAt(pos.x, pos.y, 30, '#ffd166');
    this.audio.partBreak();
    this.shake = 22;
    this.addScore(400);
    this.addEnergy(20);
    this.pops.push({
      x: pos.x,
      y: pos.y - 20,
      vy: -36,
      life: 1.6,
      max: 1.6,
      text: key === 'left' ? '좌 포대 파괴' : '우 포대 파괴',
      color: '#ff8ba0',
      size: 13,
    });
    const other = key === 'left' ? b.right : b.left;
    if (!other.alive) {
      this.showBanner('CORE EXPOSED', '코어 장갑 해제 · 피해 증가', 'good', 2.2);
      this.addScore(300);
      this.shake = 18;
    } else {
      this.showBanner(key === 'left' ? '좌 포대 파괴' : '우 포대 파괴', key === 'left' ? '부채꼴 탄막 중단' : '조준 레이저 중단', 'good', 1.8);
    }
  }

  private bossDeath() {
    const b = this.boss;
    if (!b) return;
    b.phase = 'dying';
    b.deathT = 2.6;
    b.t = 0;
    b.exploded = 0;
    this.addScore(2200);
    this.audio.explode(true);
    this.shake = 24;
    this.clearEnemyBullets();
    this.lasers = [];
    this.pops.push({ x: b.x, y: b.y - 30, vy: -40, life: 2, max: 2, text: '전함 격침', color: '#ffd166', size: 15 });
  }

  // ---------------- effects ----------------

  explodeAt(x: number, y: number, r: number, color = '#ff9f43') {
    const n = Math.round(clamp(r * 0.9, 10, 36));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = rand(40, 60 + r * 4);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: rand(0.3, 0.8),
        max: 0.8,
        size: rand(1.6, 3.6),
        color: Math.random() < 0.35 ? '#ffffff' : color,
        drag: 0.9,
        glow: Math.random() < 0.5,
      });
    }
    this.particles.push({ x, y, vx: 0, vy: 0, life: 0.34, max: 0.34, size: r * 1.15, color, drag: 1 });
  }

  burst(x: number, y: number, n: number, color: string, speed: number, life = 0.4) {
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

  // ---------------- HUD ----------------

  render() {
    this.ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    this.ctx.clearRect(0, 0, W, H);
    drawScene(this);
  }

  private updateHud() {
    const p = this.player;
    const h = this.hud;
    h.mode = this.mode;
    h.score = this.score;
    h.best = this.best;
    h.hp = p.hp;
    h.maxHp = p.maxHp;
    h.energy = p.energy;
    h.energyMax = p.energyMax;
    h.overdrive = p.overdriveT > 0;
    h.overdriveT = p.overdriveT;
    h.dashMax = p.dashMax;
    h.dashCharges = p.dashCharges.filter((v) => v <= 0).length;
    h.dashCd = p.dashCharges.length ? 1 - Math.min(...p.dashCharges) / (2.4 * p.dashRechargeMul) : 0;
    h.sector = this.sector;
    h.mission = this.mission;
    h.missionName = this.sector > TOTAL_SECTORS ? '최종 전투' : MISSION[this.mission].name;
    h.missionGoal = this.sector > TOTAL_SECTORS ? '3개 부위를 파괴하라' : MISSION[this.mission].goal;
    h.weapon = p.weapon;
    h.modules = p.modules;
    h.kills = this.kills;
    h.graze = this.graze;
    h.time = this.time;
    h.elapsed = this.elapsed;
    h.combo = this.combo;
    h.banner = this.bannerT > 0 ? this.banner : '';
    h.bannerSub = this.bannerT > 0 ? this.bannerSub : '';
    h.bannerTone = this.bannerTone;

    if (this.sector > TOTAL_SECTORS) h.progress = 1;
    else if (this.mission === 'escort' && this.convoy) h.progress = clamp(1 - this.convoy.hp / this.convoy.maxHp, 0, 1);
    else if (this.mission === 'elite' && this.elite) h.progress = clamp(1 - this.elite.hp / this.elite.maxHp, 0, 1);
    else h.progress = clamp(this.sectorElapsed / Math.max(1, this.sectorDuration), 0, 1);

    h.bonus =
      this.sector > TOTAL_SECTORS
        ? '보스 · 부위 3개'
        : this.mission === 'escort'
          ? '수송선 격파 시 무기 선택권'
          : this.mission === 'elite'
            ? '정예 격파 시 개조 모듈'
            : this.bonusState;

    if (this.boss) {
      const b = this.boss;
      const bh: BossHud = {
        left: Math.max(0, b.left.hp),
        leftMax: b.left.maxHp,
        right: Math.max(0, b.right.hp),
        rightMax: b.right.maxHp,
        core: Math.max(0, b.core.hp),
        coreMax: b.core.maxHp,
        exposed: !b.left.alive && !b.right.alive,
        enraged: b.enraged,
        phase: b.phase,
        pattern: b.phase === 'telegraph' ? '예고' : b.phase === 'attack' ? '공격' : b.phase === 'recover' ? '빈틈' : b.phase === 'dying' ? '침몰' : '접근',
      };
      h.boss = bh;
    } else {
      h.boss = null;
    }
  }

  // ---------------- verify hooks (#qa) ----------------

  debugStart(weapon: WeaponId = 'cannon') {
    this.start(weapon);
  }
  debugFillEnergy() {
    this.player.energy = this.player.energyMax;
  }
  debugAddEnergy(n: number) {
    this.player.energy = clamp(this.player.energy + n, 0, this.player.energyMax);
  }
  debugHurt(n = 1) {
    this.hurt(n);
  }
  debugHeal() {
    this.heal(this.player.maxHp);
  }
  debugKillAll() {
    for (const e of [...this.enemies]) this.damageEnemy(e, 9999);
  }
  debugSpawn(kind: EnemyKind) {
    this.spawnEnemy(kind, rand(PLAY.l + 50, PLAY.r - 50), rand(120, 260));
  }
  debugSpawnAll() {
    const kinds: EnemyKind[] = ['chaser', 'sniper', 'shield', 'support', 'miner'];
    kinds.forEach((k, i) => this.spawnEnemy(k, PLAY.l + 60 + i * 62, 140 + (i % 2) * 60));
  }
  debugGrazeTest() {    const p = this.player;
    this.ebullets.push({
      x: p.x + 20,
      y: p.y - 90,
      vx: 0,
      vy: 320,
      r: 5,
      dmg: 1,
      color: '#ffd166',
      grazed: false,
      kind: 'normal',
    });
  }
  debugEndSector(success = true) {
    this.sectorBonus = this.mission === 'escort' ? 'weapon' : this.mission === 'elite' ? 'module' : null;
    if (success) this.sectorElapsed = this.sectorDuration;
    this.endSector(success);
  }
  debugSkipToBoss() {
    this.flow = [];
    this.sector = TOTAL_SECTORS;
    this.startBoss();
  }
  debugBossPart(key: 'left' | 'right') {
    const b = this.boss;
    if (!b) return;
    const part = key === 'left' ? b.left : b.right;
    part.hp = 0;
    part.alive = false;
    this.breakBossPart(key);
  }
  debugKillBoss() {
    if (!this.boss) return;
    this.boss.core.hp = 0;
    this.bossDeath();
  }
  debugSetBossPhase(phase: 'telegraph' | 'attack' | 'recover') {
    if (!this.boss) return;
    this.boss.phase = phase;
    this.boss.phaseT = 2;
    this.boss.attackT = 2;
  }
  debugGameOver() {
    if (this.mode !== 'running') return;
    this.player.hp = 1;
    this.player.invuln = 0;
    this.hurt(5);
  }
  debugSetTimeScale(x: number) {
    this.timeScale = x;
  }
  debugFireBossAttack(kind: 'fan' | 'laser' | 'burst' | 'spiral') {
    const b = this.boss;
    if (!b) return;
    b.attack = kind;
    b.phase = 'attack';
    b.attackT = 2;
    b.shotT = 0;
  }
  debugAdvance(seconds: number) {
    const steps = Math.round(seconds * 30);
    for (let i = 0; i < steps; i++) this.update(1 / 30);
  }
  debugGodMode(v: boolean) {
    this.godMode = v;
    if (v) this.player.hp = this.player.maxHp;
  }
  debugKillElite() {
    if (this.elite) this.damageElite(99999);
  }
  debugKillConvoy() {
    if (this.convoy) this.damageConvoy(99999);
  }
  debugSetWeapon(w: WeaponId) {
    this.player.weapon = w;
    this.player.fireTimer = 0;
  }
  debugSpawnMine() {
    this.mines.push({ x: this.player.x + 60, y: this.player.y - 120, r: 11, hp: 3, timer: 2.8, max: 2.8, flash: 0 });
  }
}


const hexToRgb = (hex: string) => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)] as [
    number,
    number,
    number,
  ];
};

const parseColor = (color: string): [number, number, number] => {
  if (color.startsWith('rgb')) {
    const m = color.match(/\d+(\.\d+)?/g);
    if (m && m.length >= 3) return [Number(m[0]), Number(m[1]), Number(m[2])];
    return [0, 0, 0];
  }
  return hexToRgb(color);
};

export const mixColor = (a: string, b: string, t: number) => {
  const ca = parseColor(a);
  const cb = parseColor(b);
  const k = clamp(t, 0, 1);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * k);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * k);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * k);
  return `rgb(${r},${g},${bl})`;
};
