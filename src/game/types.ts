/** STAR RAID — 공용 타입과 밸런스 데이터 */

export const W = 390;
export const H = 844;

export const PLAY = { l: 18, r: W - 18, top: 146, bottom: H - 112 };

export const BEST_KEY = 'spacepick.best.v1';
export const BALANCE_KEY = 'spacepick.balance.v1';
export const MUTE_KEY = 'spacepick.muted.v1';

export type Mode = 'title' | 'running' | 'paused' | 'upgrade' | 'path' | 'gameover' | 'clear';

export type WeaponId = 'cannon' | 'shotgun' | 'rail';
export type ModuleId = 'chain' | 'split' | 'burn' | 'salvage';
export type EnemyKind = 'chaser' | 'sniper' | 'shield' | 'support' | 'miner';
export type MissionKind = 'escort' | 'elite' | 'survival' | 'debris';

export interface OverdriveSpec {
  interval: number;
  dmgMul: number;
  pellets?: number;
  spread?: number;
  pierce?: number;
  radius?: number;
  twin?: boolean;
  label: string;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  en: string;
  tagline: string;
  desc: string;
  icon: string;
  color: string;
  interval: number;
  dmg: number;
  speed: number;
  life: number;
  pellets: number;
  spread: number;
  pierce: number;
  radius: number;
  od: OverdriveSpec;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  cannon: {
    id: 'cannon',
    name: '기관포',
    en: 'VULCAN',
    tagline: '빠른 연사 · 안정적 단일 대상',
    desc: '0.12초마다 한 발. 초당 피해 9.6. 다루기 가장 쉽습니다.',
    icon: '⌖',
    color: '#20e3ff',
    interval: 0.12,
    dmg: 1.15,
    speed: 820,
    life: 1.2,
    pellets: 1,
    spread: 0,
    pierce: 0,
    radius: 4,
    od: { interval: 0.045, dmgMul: 0.9, twin: true, label: '초고속 난사' },
  },
  shotgun: {
    id: 'shotgun',
    name: '산탄포',
    en: 'SCATTER',
    tagline: '짧은 사거리 · 다발 확산 · 근접 고화력',
    desc: '0.52초마다 6발 확산. 사거리 200, 전탄 명중 시 피해 3.7.',
    icon: '⁂',
    color: '#ffb347',
    interval: 0.52,
    dmg: 0.62,
    speed: 560,
    life: 0.36,
    pellets: 6,
    spread: 0.62,
    pierce: 0,
    radius: 3.4,
    od: { interval: 0.34, dmgMul: 0.9, pellets: 12, spread: Math.PI * 2, label: '전방위 폭풍 산탄' },
  },
  rail: {
    id: 'rail',
    name: '레일건',
    en: 'RAILGUN',
    tagline: '느린 발사 · 적 관통 고화력',
    desc: '0.95초마다 관통 3회, 피해 8.4. 정밀 조준이 필요합니다.',
    icon: '⊹',
    color: '#b18cff',
    interval: 0.95,
    dmg: 8.4,
    speed: 1280,
    life: 1.1,
    pellets: 1,
    spread: 0,
    pierce: 3,
    radius: 7,
    od: { interval: 0.58, dmgMul: 1.55, radius: 27, pierce: 99, label: '초대형 관통 빔' },
  },
};

export const WEAPON_ORDER: WeaponId[] = ['cannon', 'shotgun', 'rail'];

export interface ModuleSpec {
  id: ModuleId;
  name: string;
  en: string;
  icon: string;
  color: string;
  desc: string;
  detail: string;
}

export const MODULES: Record<ModuleId, ModuleSpec> = {
  chain: {
    id: 'chain',
    name: '연쇄',
    en: 'CHAIN',
    icon: '⚡',
    color: '#7cd4ff',
    desc: '명중 시 근처 다른 적에게 전격 추가 피해',
    detail: '명중 지점 130px 내 다른 적 1기에게 피해 45% (연쇄 재발동 없음)',
  },
  split: {
    id: 'split',
    name: '분열',
    en: 'SPLIT',
    icon: '✦',
    color: '#ffd166',
    desc: '적중 지점에서 약한 파편 생성',
    detail: '명중 시 파편 3개 생성, 파편 피해 = 원래 피해의 35% (재분열 없음)',
  },
  burn: {
    id: 'burn',
    name: '소각',
    en: 'BURN',
    icon: '🔥',
    color: '#ff7a45',
    desc: '지속 도트 피해 + 처치 시 소폭발',
    detail: '2.4초간 초당 피해 1.4, 소각된 적 처치 시 주변 60px에 피해 6',
  },
  salvage: {
    id: 'salvage',
    name: '회수',
    en: 'SALVAGE',
    icon: '♻',
    color: '#7cf7c4',
    desc: '처치 시 과부하 에너지 획득량 증가',
    detail: '처치 에너지 +100% (기본 5 → 10), 회수 구슬 생성',
  },
};

export const MODULE_ORDER: ModuleId[] = ['chain', 'split', 'burn', 'salvage'];

export const MISSION: Record<MissionKind, { name: string; sub: string; goal: string; icon: string; color: string }> = {
  escort: {
    name: '수송선 추격',
    sub: '도주하는 수송선을 사로잡아라',
    goal: '도주 전 파괴 → 무기 선택권',
    icon: '🚚',
    color: '#ffd166',
  },
  elite: {
    name: '정예 사냥',
    sub: '호위 함대가 지키는 정예 함선',
    goal: '정예 처치 → 개조 모듈',
    icon: '☠',
    color: '#ff5c8a',
  },
  survival: {
    name: '생존 구역',
    sub: '끊임없는 편대를 버텨라',
    goal: '제한 시간 생존',
    icon: '⏱',
    color: '#20e3ff',
  },
  debris: {
    name: '잔해 지대',
    sub: '소행성과 보급 상자 사이',
    goal: '잔해 돌파 · 보급 회수',
    icon: '🪨',
    color: '#7cf7c4',
  },
};

export interface BossHud {
  left: number;
  leftMax: number;
  right: number;
  rightMax: number;
  core: number;
  coreMax: number;
  exposed: boolean;
  enraged: boolean;
  phase: 'enter' | 'telegraph' | 'attack' | 'recover' | 'dying';
  pattern: string;
}

export interface Hud {
  mode: Mode;
  score: number;
  best: number;
  hp: number;
  maxHp: number;
  energy: number;
  energyMax: number;
  overdrive: boolean;
  overdriveT: number;
  dashCharges: number;
  dashMax: number;
  dashCd: number;
  sector: number;
  sectorTotal: number;
  mission: MissionKind;
  missionName: string;
  missionGoal: string;
  progress: number;
  boss: BossHud | null;
  weapon: WeaponId;
  modules: ModuleId[];
  banner: string;
  bannerSub: string;
  bannerTone: 'normal' | 'warn' | 'good';
  kills: number;
  graze: number;
  time: number;
  elapsed: number;
  bonus: string;
  combo: number;
}

export interface Result {
  score: number;
  best: number;
  newBest: boolean;
  sector: number;
  kills: number;
  graze: number;
  time: number;
  weapon: WeaponId;
  modules: ModuleId[];
  cleared: boolean;
  bossParts: number;
}

export interface Panel {
  kicker: string;
  title: string;
  sub: string;
}

export interface Card {
  id: string;
  kind: 'upgrade' | 'weapon';
  name: string;
  tag: string;
  icon: string;
  color: string;
  desc: string;
  detail: string;
  trade?: string;
  note?: string;
  value?: string;
}

export interface PathOption {
  id: 'safe' | 'risky';
  title: string;
  sub: string;
  rewards: string[];
  risks: string[];
  mission: MissionKind;
  icon: string;
  color: string;
  tag: string;
}

export const PATH_OPTIONS: PathOption[] = [
  {
    id: 'safe',
    title: '안전한 정비 구역',
    sub: '잔해 지대를 돌아갑니다',
    rewards: ['체력 2 회복', '보급 상자 다수', '적 밀도 낮음'],
    risks: ['모듈 보상 없음'],
    mission: 'debris',
    icon: '🛠',
    color: '#20e3ff',
    tag: '안전 · 회복',
  },
  {
    id: 'risky',
    title: '위험한 정예 구역',
    sub: '정예 함대를 정면 돌파합니다',
    rewards: ['개조 모듈 확정', '점수 1.5배'],
    risks: ['정예 함선 + 호위 편대', '체력 회복 없음'],
    mission: 'elite',
    icon: '☠',
    color: '#ff5c8a',
    tag: '위험 · 보상',
  },
];

export const TOTAL_SECTORS = 6;
export const SECTOR_MISSIONS: MissionKind[] = ['escort', 'elite', 'survival', 'debris', 'escort', 'elite'];

export interface SectorStat {
  index: number;
  mission: MissionKind;
  seconds: number;
  kills: number;
  dealt: number;
  taken: number;
  hpEnd: number;
  scoreEnd: number;
  bonus: boolean;
}

export interface BalanceReport {
  totalSeconds: number;
  bossSeconds: number;
  sectors: SectorStat[];
  dps: number;
  taken: number;
  weapon: WeaponId;
  modules: ModuleId[];
  cleared: boolean;
  savedAt: string;
}
