import { MODULES, ModuleId, WEAPONS, WeaponId, Card, MODULE_ORDER, WEAPON_ORDER } from './types';

export interface Loadout {
  weapon: WeaponId;
  modules: ModuleId[];
  hp: number;
  maxHp: number;
  dmgMul: number;
  fireMul: number;
  speedMul: number;
  dashMax: number;
  dashRechargeMul: number;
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
}

const dps = (l: Loadout) => {
  const w = WEAPONS[l.weapon];
  return (w.dmg * l.dmgMul * w.pellets) / Math.max(0.02, w.interval * l.fireMul);
};

const fmt = (n: number, d = 2) => {
  const v = Number(n.toFixed(d));
  return Number.isInteger(v) ? String(v) : String(v);
};

interface Def {
  id: string;
  tag: string;
  build: (l: Loadout) => Card | null;
}

const DEFS: Def[] = [
  {
    id: 'power',
    tag: '공격',
    build: (l) => {
      if ((l.counts.power ?? 0) >= 5) return null;
      const before = WEAPONS[l.weapon].dmg * l.dmgMul * WEAPONS[l.weapon].pellets;
      const after = WEAPONS[l.weapon].dmg * (l.dmgMul + 0.25) * WEAPONS[l.weapon].pellets;
      return {
        id: 'power',
        kind: 'upgrade',
        name: '출력 증폭',
        tag: '공격',
        icon: '⚡',
        color: '#ffd166',
        desc: '무기 출력을 끌어올려 모든 피해를 높입니다',
        detail: `한 발 피해 ${fmt(before)} → ${fmt(after)} · 초당 피해 ${fmt(dps(l))} → ${fmt(
          after / Math.max(0.02, WEAPONS[l.weapon].interval * l.fireMul),
        )}`,
      };
    },
  },
  {
    id: 'rate',
    tag: '공격',
    build: (l) => {
      if ((l.counts.rate ?? 0) >= 5) return null;
      const w = WEAPONS[l.weapon];
      const before = w.interval * l.fireMul;
      const after = before * 0.88;
      return {
        id: 'rate',
        kind: 'upgrade',
        name: '연사 강화',
        tag: '공격',
        icon: '🔥',
        color: '#ff9f43',
        desc: '발사 간격을 12% 단축합니다',
        detail: `발사 간격 ${before.toFixed(3)}s → ${after.toFixed(3)}s · 초당 피해 ${fmt(dps(l))} → ${fmt(
          dps(l) / 0.88,
        )}`,
      };
    },
  },
  {
    id: 'glass',
    tag: '공격',
    build: (l) => {
      if ((l.counts.glass ?? 0) >= 1 || l.maxHp < 3) return null;
      const before = WEAPONS[l.weapon].dmg * l.dmgMul;
      const after = before * 1.6;
      return {
        id: 'glass',
        kind: 'upgrade',
        name: '유리 대포',
        tag: '공격',
        icon: '💥',
        color: '#ff5c8a',
        desc: '모든 피해가 크게 오르지만 선체가 약해집니다',
        detail: `한 발 피해 ${fmt(before)} → ${fmt(after)} (+60%)`,
        trade: `최대 체력 ${l.maxHp} → ${l.maxHp - 1}`,
        note: l.weapon === 'shotgun' ? '산탄포 근접 폭딜과 궁합이 좋습니다' : undefined,
      };
    },
  },
  {
    id: 'hunter',
    tag: '공격',
    build: (l) => {
      if ((l.counts.hunter ?? 0) >= 1) return null;
      return {
        id: 'hunter',
        kind: 'upgrade',
        name: '근접 사냥꾼',
        tag: '공격',
        icon: '🗡',
        color: '#ff7a59',
        desc: '가까운 적을 더 아프게 때립니다',
        detail: `근접(150px 이내) 피해 100% → ${Math.round((1 + l.nearBonus + 0.55) * 100)}%`,
        note: l.weapon === 'shotgun' ? '짧은 사거리 산탄포의 딜이 크게 오릅니다' : '적에게 붙어 싸울수록 강해집니다',
      };
    },
  },
  {
    id: 'pierce',
    tag: '공격',
    build: (l) => {
      if (l.weapon !== 'rail' || (l.counts.pierce ?? 0) >= 1) return null;
      return {
        id: 'pierce',
        kind: 'upgrade',
        name: '정밀 관통',
        tag: '공격',
        icon: '⊹',
        color: '#b18cff',
        desc: '레일건이 더 많은 적을 꿰뚫습니다',
        detail: `관통 ${WEAPONS.rail.pierce + l.railPierce} → ${WEAPONS.rail.pierce + l.railPierce + 2}기 · 피해 +25%`,
        note: '관통할 때마다 피해가 줄지 않습니다',
      };
    },
  },
  {
    id: 'hull',
    tag: '생존',
    build: (l) => {
      if ((l.counts.hull ?? 0) >= 3) return null;
      return {
        id: 'hull',
        kind: 'upgrade',
        name: '강화 장갑',
        tag: '생존',
        icon: '🛡',
        color: '#20e3ff',
        desc: '최대 체력이 늘고 즉시 회복합니다',
        detail: `최대 체력 ${l.maxHp} → ${l.maxHp + 2} · 체력 ${l.hp} → ${Math.min(l.maxHp + 2, l.hp + 2)}`,
      };
    },
  },
  {
    id: 'repair',
    tag: '생존',
    build: (l) => {
      if (l.hp >= l.maxHp || (l.counts.repair ?? 0) >= 4) return null;
      return {
        id: 'repair',
        kind: 'upgrade',
        name: '응급 정비',
        tag: '생존',
        icon: '➕',
        color: '#7cf7c4',
        desc: '선체를 즉시 수리합니다',
        detail: `체력 ${l.hp} → ${Math.min(l.maxHp, l.hp + 3)} / ${l.maxHp}`,
      };
    },
  },
  {
    id: 'thruster',
    tag: '기동',
    build: (l) => {
      if ((l.counts.thruster ?? 0) >= 3) return null;
      return {
        id: 'thruster',
        kind: 'upgrade',
        name: '추진기 개조',
        tag: '기동',
        icon: '💨',
        color: '#7cf7c4',
        desc: '이동이 빨라지고 대시가 빨리 충전됩니다',
        detail: `이동 속도 +16% · 대시 충전 2.4s → ${(2.4 * l.dashRechargeMul * 0.88).toFixed(2)}s`,
      };
    },
  },
  {
    id: 'dashPlus',
    tag: '기동',
    build: (l) => {
      if ((l.counts.dashPlus ?? 0) >= 1 || l.dashMax >= 3) return null;
      return {
        id: 'dashPlus',
        kind: 'upgrade',
        name: '추가 대시',
        tag: '기동',
        icon: '⤢',
        color: '#20e3ff',
        desc: '대시 충전이 한 번 더 늘어납니다',
        detail: `대시 충전 ${l.dashMax} → ${l.dashMax + 1}회`,
      };
    },
  },
  {
    id: 'ghost',
    tag: '기동',
    build: (l) => {
      if (l.ghost || (l.counts.ghost ?? 0) >= 1) return null;
      return {
        id: 'ghost',
        kind: 'upgrade',
        name: '대시 잔상',
        tag: '기동',
        icon: '👤',
        color: '#8b5cf6',
        desc: '대시 경로에 피해를 주는 잔상을 남깁니다',
        detail: '대시 잔상 피해 0 → 초당 12 · 1.4초 유지 (관통)',
        note: '도망치면서 동시에 딜을 넣을 수 있습니다',
      };
    },
  },
  {
    id: 'graze',
    tag: '과부하',
    build: (l) => {
      if ((l.counts.graze ?? 0) >= 2) return null;
      return {
        id: 'graze',
        kind: 'upgrade',
        name: '근접 회피장',
        tag: '과부하',
        icon: '✧',
        color: '#9fe8ff',
        desc: '탄을 스치는 판정이 넓어져 에너지를 더 모읍니다',
        detail: `회피 판정 ${26 + l.grazeBonus}px → ${36 + l.grazeBonus}px · 회피 에너지 ${(2.6 * l.grazeMul).toFixed(
          1,
        )} → ${(2.6 * (l.grazeMul + 0.5)).toFixed(1)}`,
      };
    },
  },
  {
    id: 'battery',
    tag: '과부하',
    build: (l) => {
      if ((l.counts.battery ?? 0) >= 2) return null;
      return {
        id: 'battery',
        kind: 'upgrade',
        name: '비상 배터리',
        tag: '과부하',
        icon: '🔋',
        color: '#ffd166',
        desc: '과부하 에너지를 가득 채우고 지속 시간을 늘립니다',
        detail: `에너지 즉시 100 · 과부하 지속 ${l.odDuration.toFixed(1)}s → ${(l.odDuration + 1).toFixed(1)}s`,
      };
    },
  },
  {
    id: 'surge',
    tag: '과부하',
    build: (l) => {
      if ((l.counts.surge ?? 0) >= 2) return null;
      return {
        id: 'surge',
        kind: 'upgrade',
        name: '과부하 증폭',
        tag: '과부하',
        icon: '☢',
        color: '#ff3355',
        desc: '과부하가 더 길고 강하게 폭주합니다',
        detail: `지속 +1.5s · 탄 소거 범위 ${Math.round(l.odClear)} → ${Math.round(l.odClear + 90)}px`,
      };
    },
  },
  {
    id: 'salvageCore',
    tag: '과부하',
    build: (l) => {
      if ((l.counts.salvageCore ?? 0) >= 2) return null;
      return {
        id: 'salvageCore',
        kind: 'upgrade',
        name: '회수 코어',
        tag: '과부하',
        icon: '♻',
        color: '#7cf7c4',
        desc: '적을 처치할 때 에너지를 더 많이 얻습니다',
        detail: `처치 에너지 ${(5 * l.killEnergyMul).toFixed(1)} → ${(7.5 * l.killEnergyMul).toFixed(1)} · 회수 구슬 ${Math.round(
          l.orbChance * 100,
        )}% → ${Math.round((l.orbChance + 0.15) * 100)}%`,
      };
    },
  },
  {
    id: 'tune',
    tag: '공격',
    build: (l) => {
      if ((l.counts.tune ?? 0) >= 8) return null;
      const w = WEAPONS[l.weapon];
      const before = w.dmg * l.dmgMul;
      const after = w.dmg * (l.dmgMul + 0.15);
      return {
        id: 'tune',
        kind: 'upgrade',
        name: '정밀 조율',
        tag: '공격',
        icon: '⌁',
        color: '#e6ecff',
        desc: '무기 탄도를 다듬어 피해를 조금씩 올립니다',
        detail: `한 발 피해 ${fmt(before)} → ${fmt(after)} · 초당 피해 ${fmt(dps(l))} → ${fmt(
          (after * w.pellets) / Math.max(0.02, w.interval * l.fireMul),
        )}`,
      };
    },
  },
  {
    id: 'afterburner',
    tag: '기동',
    build: (l) => {
      if ((l.counts.afterburner ?? 0) >= 6) return null;
      return {
        id: 'afterburner',
        kind: 'upgrade',
        name: '애프터버너',
        tag: '기동',
        icon: '⇢',
        color: '#7cf7c4',
        desc: '추진 출력을 올려 기동을 가볍게 합니다',
        detail: `이동 속도 ${Math.round(310 * l.speedMul)} → ${Math.round(310 * (l.speedMul + 0.1))} · 대시 충전 ${(
          2.4 * l.dashRechargeMul
        ).toFixed(2)}s → ${(2.4 * l.dashRechargeMul * 0.94).toFixed(2)}s`,
      };
    },
  },
  ...MODULE_ORDER.map<Def>((id) => ({
    id: `mod_${id}`,
    tag: '모듈',
    build: (l) => {
      const m = MODULES[id];
      if (l.modules.includes(id)) return null;
      if (l.modules.length >= 2) return null;
      return {
        id: `mod_${id}`,
        kind: 'upgrade',
        name: `모듈 · ${m.name}`,
        tag: '모듈',
        icon: m.icon,
        color: m.color,
        desc: m.desc,
        detail: `${m.detail} · 장착 ${l.modules.length}/2 → ${l.modules.length + 1}/2`,
        note: `장착 ${l.modules.length}/2 → ${l.modules.length + 1}/2`,
      };
    },
  })),
];

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** 현재 장비에 의미 있는 카드 3장을 뽑는다 (역할이 겹치지 않게 우선). */
export function rollCards(l: Loadout): Card[] {
  const pool = DEFS.map((d) => d.build(l)).filter((c): c is Card => !!c);

  // 무기 교체는 최대 1장만 후보에 넣는다
  const otherWeapons = WEAPON_ORDER.filter((w) => w !== l.weapon);
  const swapTarget = otherWeapons[Math.floor(Math.random() * otherWeapons.length)];
  if (swapTarget) {
    const spec = WEAPONS[swapTarget];
    const cur = WEAPONS[l.weapon];
    const curDps = (cur.dmg * l.dmgMul * cur.pellets) / Math.max(0.02, cur.interval * l.fireMul);
    const newDps = (spec.dmg * l.dmgMul * spec.pellets) / Math.max(0.02, spec.interval * l.fireMul);
    pool.push({
      id: `weapon_${swapTarget}`,
      kind: 'weapon',
      name: `무기 교체 · ${spec.name}`,
      tag: '무기',
      icon: spec.icon,
      color: spec.color,
      desc: spec.tagline,
      detail: `${spec.desc} 초당 피해 ${fmt(curDps)} → ${fmt(newDps)}`,
      note: l.modules.length ? '장착 모듈은 그대로 유지됩니다' : undefined,
      value: swapTarget,
    });
  }

  const byTag = new Map<string, Card[]>();
  for (const c of shuffle(pool)) {
    const list = byTag.get(c.tag) ?? [];
    list.push(c);
    byTag.set(c.tag, list);
  }

  const tags = shuffle([...byTag.keys()]);
  const picked: Card[] = [];
  for (const t of tags) {
    if (picked.length >= 3) break;
    const list = byTag.get(t)!;
    picked.push(list[0]);
  }
  if (picked.length < 3) {
    for (const c of shuffle(pool)) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.id === c.id)) picked.push(c);
    }
  }
  return picked.slice(0, 3);
}

/** 수송선 격파 보상 — 다른 무기 2종 + 현재 무기 강화 */
export function weaponChoiceCards(l: Loadout): Card[] {
  const out: Card[] = [];
  const cur = WEAPONS[l.weapon];
  const curDps = (cur.dmg * l.dmgMul * cur.pellets) / Math.max(0.02, cur.interval * l.fireMul);
  for (const w of WEAPON_ORDER) {
    if (w === l.weapon) continue;
    const spec = WEAPONS[w];
    const newDps = (spec.dmg * l.dmgMul * spec.pellets) / Math.max(0.02, spec.interval * l.fireMul);
    out.push({
      id: `bonus_weapon_${w}`,
      kind: 'weapon',
      name: spec.name,
      tag: '무기 교체',
      icon: spec.icon,
      color: spec.color,
      desc: spec.tagline,
      detail: `${spec.desc} 초당 피해 ${fmt(curDps)} → ${fmt(newDps)}`,
      value: w,
    });
  }
  out.push({
    id: 'bonus_reinforce',
    kind: 'weapon',
    name: `${cur.name} 강화`,
    tag: '무기 유지',
    icon: '⬆',
    color: cur.color,
    desc: '지금 무기를 그대로 두고 위력을 올립니다',
    detail: `한 발 피해 ${fmt(cur.dmg * l.dmgMul)} → ${fmt(cur.dmg * (l.dmgMul + 0.3))} · 초당 피해 ${fmt(
      curDps,
    )} → ${fmt(curDps * ((l.dmgMul + 0.3) / l.dmgMul))}`,
    value: 'reinforce',
  });
  return out.slice(0, 3);
}

/** 엘리트 처치 시 획득할 모듈 (슬롯 여유가 있는 것 중) */
export function rollModule(l: Loadout): ModuleId | null {
  const free = MODULE_ORDER.filter((m) => !l.modules.includes(m));
  if (!free.length || l.modules.length >= 2) return null;
  return free[Math.floor(Math.random() * free.length)];
}
