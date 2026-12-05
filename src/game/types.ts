export type Mode = 'title' | 'running' | 'paused' | 'upgrade' | 'gameover' | 'clear';

export type EnemyKind = 'grunt' | 'fast' | 'tank' | 'zigzag' | 'kamikaze';

export interface Upgrade {
  id: string;
  name: string;
  desc: string;
  icon: string;
  color: string;
}

export interface Hud {
  mode: Mode;
  score: number;
  best: number;
  hp: number;
  maxHp: number;
  stage: number;
  level: number;
  stageProgress: number; // 0~1
  bossHp: number;
  bossMax: number;
  banner: string;
  bannerSub: string;
}

export interface Result {
  score: number;
  best: number;
  newBest: boolean;
  stage: number;
  level: number;
}

export const UPGRADES: Upgrade[] = [
  {
    id: 'atk',
    name: '공격력 +1',
    desc: '레이저 한 발의 위력이 올라갑니다',
    icon: '⚡',
    color: '#ffd166',
  },
  {
    id: 'rate',
    name: '발사 속도 증가',
    desc: '자동 연사 간격이 짧아집니다',
    icon: '🔥',
    color: '#ff7a59',
  },
  {
    id: 'hp',
    name: '최대 체력 +1',
    desc: '체력이 1 늘고 즉시 2 회복합니다',
    icon: '❤️',
    color: '#ff5c8a',
  },
  {
    id: 'shield',
    name: '궤도 방패 +1',
    desc: '함선 주위를 도는 방패 구체가 늘어납니다',
    icon: '🛡️',
    color: '#20e3ff',
  },
  {
    id: 'missile',
    name: '유도탄 +1',
    desc: '가장 가까운 적을 쫓는 미사일이 늘어납니다',
    icon: '🚀',
    color: '#b18cff',
  },
  {
    id: 'speed',
    name: '이동 속도 증가',
    desc: '드래그에 함선이 더 빠르게 반응합니다',
    icon: '💨',
    color: '#7cf7c4',
  },
];
