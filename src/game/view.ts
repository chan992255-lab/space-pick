import type { Enemy, Game } from './engine';
import type { EnemyKind } from './types';
import { WEAPONS, W, H } from './types';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const withAlpha = (color: string, a: number) => {
  if (color.startsWith('rgb(')) return color.replace('rgb(', 'rgba(').replace(')', `,${a})`);
  if (color.startsWith('#')) {
    const h = color.slice(1);
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }
  return color;
};

/** 발광 스프라이트 캐시 — 매 프레임 방사형 그라디언트를 만드는 비용을 없앤다. */
const GLOW = new Map<string, HTMLCanvasElement>();
function glowSprite(color: string) {
  let c = GLOW.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d')!;
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.26, color);
    rg.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = rg;
    g.beginPath();
    g.arc(32, 32, 32, 0, TAU);
    g.fill();
    GLOW.set(color, c);
  }
  return c;
}

export function drawScene(g: Game) {
  const ctx = g.ctx;
  ctx.save();
  if (g.shake > 0.3) {
    ctx.translate(rand(-g.shake, g.shake) * 0.45, rand(-g.shake, g.shake) * 0.45);
  }
  drawBackground(g);

  if (g.mode === 'title') {
    drawTitleFleet(g);
  } else {
    drawAsteroids(g);
    drawMines(g);
    drawConvoy(g);
    drawElite(g);
    drawEnemies(g);
    drawBoss(g);
    drawGhosts(g);
    drawLasers(g);
    drawBullets(g);
    drawEBullets(g);
    drawArcs(g);
    drawPlayer(g);
    drawPickups(g);
    drawParticles(g);
    drawPops(g);
  }
  ctx.restore();

  drawOverlays(g);
}

// ---------------- background ----------------

function drawBackground(g: Game) {
  const ctx = g.ctx;
  const p = g.pal;
  const grd = ctx.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, p.a);
  grd.addColorStop(0.55, p.b);
  grd.addColorStop(1, p.a);
  ctx.fillStyle = grd;
  ctx.fillRect(-30, -30, W + 60, H + 60);

  const blobs = [
    { x: W * 0.18 + Math.sin(g.time * 0.05) * 18, y: H * 0.28, r: 250, a: 0.2 },
    { x: W * 0.86 + Math.cos(g.time * 0.06) * 16, y: H * 0.58, r: 270, a: 0.15 },
    { x: W * 0.5, y: H * 0.92 + Math.sin(g.time * 0.04) * 12, r: 240, a: 0.12 },
  ];
  for (const b of blobs) {
    const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    rg.addColorStop(0, withAlpha(p.neb, b.a));
    rg.addColorStop(1, withAlpha(p.neb, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }

  // 항로 격자
  ctx.save();
  ctx.strokeStyle = withAlpha(p.accent, 0.028);
  ctx.lineWidth = 1;
  const off = (g.time * 40) % 64;
  for (let y = -64 + off; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  for (const s of g.stars) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + s.z * 0.7})`;
    ctx.fillRect(s.x, s.y, s.s, s.s * (1 + s.z));
  }

  const fg = ctx.createLinearGradient(0, H - 240, 0, H);
  fg.addColorStop(0, 'rgba(0,0,0,0)');
  fg.addColorStop(1, withAlpha(p.neb, 0.16));
  ctx.fillStyle = fg;
  ctx.fillRect(0, H - 240, W, 240);
}

function drawTitleFleet(g: Game) {
  const ctx = g.ctx;
  const t = g.time;
  const cx = W * 0.78;
  const cy = H * 1.02;
  const r = 220;
  const rg = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45, 8, cx, cy, r);
  rg.addColorStop(0, 'rgba(140,110,255,0.4)');
  rg.addColorStop(0.45, 'rgba(70,40,150,0.28)');
  rg.addColorStop(1, 'rgba(5,3,15,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32 + Math.sin(t * 0.1) * 0.02);
  ctx.strokeStyle = `rgba(160,130,255,${0.14 + Math.sin(t * 0.6) * 0.03})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.28, r * 0.28, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

// ---------------- player ----------------

function drawPlayer(g: Game) {
  const p = g.player;
  if (g.mode === 'gameover') return;
  const blink = p.invuln > 0 && p.dashT <= 0 && Math.floor(g.time * 16) % 2 === 0;
  const ctx = g.ctx;

  // 과부하 오라
  if (p.overdriveT > 0) {
    const pulse = 1 + Math.sin(g.time * 12) * 0.08;
    const rg = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 62 * pulse);
    rg.addColorStop(0, 'rgba(255,233,168,0.32)');
    rg.addColorStop(0.6, 'rgba(255,180,80,0.12)');
    rg.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 62 * pulse, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,233,168,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 34 + Math.sin(g.time * 8) * 3, 0, TAU);
    ctx.stroke();
  }

  // 근접 회피 링
  const grazeR = p.r + 26 + p.grazeBonus;
  if (p.energy < p.energyMax && p.overdriveT <= 0) {
    ctx.strokeStyle = `rgba(159,232,255,${0.06 + (p.energy / p.energyMax) * 0.1})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, grazeR, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (!blink) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt * 0.18);
    drawShipShape(g, g.time, p.dashT > 0 ? 1.4 : 0, p.overdriveT > 0);
    ctx.restore();
  }

  if (p.hitFlash > 0) {
    ctx.save();
    ctx.globalAlpha = p.hitFlash * 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawShipShape(g: Game, t: number, boost: number, od: boolean) {
  const ctx = g.ctx;
  const flame = 12 + Math.random() * 10 + boost * 20;
  const fg = ctx.createLinearGradient(0, 14, 0, 14 + flame);
  fg.addColorStop(0, 'rgba(255,255,255,0.95)');
  fg.addColorStop(0.35, od ? 'rgba(255,220,140,0.95)' : 'rgba(80,220,255,0.9)');
  fg.addColorStop(1, od ? 'rgba(255,120,40,0)' : 'rgba(124,92,255,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-5, 12);
  ctx.lineTo(0, 14 + flame);
  ctx.lineTo(5, 12);
  ctx.closePath();
  ctx.fill();

  // 날개
  ctx.fillStyle = '#241a52';
  ctx.strokeStyle = od ? 'rgba(255,220,150,0.8)' : 'rgba(140,120,255,0.65)';
  ctx.lineWidth = 1;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 6, 2);
    ctx.lineTo(s * 19, 12);
    ctx.lineTo(s * 12, 16);
    ctx.lineTo(s * 5, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const bg = ctx.createLinearGradient(0, -22, 0, 16);
  bg.addColorStop(0, '#f4f9ff');
  bg.addColorStop(0.5, od ? '#ffe6b0' : '#9db9ff');
  bg.addColorStop(1, od ? '#ff8a3d' : '#5b48c9');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(7, -2);
  ctx.lineTo(6, 13);
  ctx.lineTo(-6, 13);
  ctx.lineTo(-7, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = od ? 'rgba(255,240,200,0.95)' : 'rgba(32,227,255,0.95)';
  ctx.beginPath();
  ctx.ellipse(0, -5, 3, 6, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = od ? '#ffe9a8' : '#20e3ff';
  ctx.fillRect(-19, 12, 3, 3);
  ctx.fillRect(16, 12, 3, 3);

  // 무기 포구 표시
  const w = WEAPONS[g.player.weapon];
  ctx.fillStyle = withAlpha(w.color, 0.9);
  if (g.player.weapon === 'cannon') {
    ctx.fillRect(-5, -24, 2.5, 6);
    ctx.fillRect(2.5, -24, 2.5, 6);
  } else if (g.player.weapon === 'shotgun') {
    ctx.fillRect(-2.5, -24, 5, 5);
  } else {
    ctx.fillRect(-1.5, -28, 3, 10);
  }
  void t;
}

function drawGhosts(g: Game) {
  const ctx = g.ctx;
  for (const gh of g.ghosts) {
    const a = clamp(gh.life / gh.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = a * 0.32;
    ctx.translate(gh.x, gh.y);
    ctx.fillStyle = '#9fe8ff';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(12, 12);
    ctx.lineTo(0, 7);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const z of g.zones) {
    const a = clamp(z.life / z.max, 0, 1);
    const rg = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, 26);
    rg.addColorStop(0, `rgba(139,92,246,${a * 0.32})`);
    rg.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(z.x, z.y, 26, 0, TAU);
    ctx.fill();
  }
}

// ---------------- bullets ----------------

function drawBullets(g: Game) {
  const ctx = g.ctx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of g.bullets) {
    if (b.kind === 'rail') {
      ctx.fillStyle = withAlpha(b.color, 0.35);
      ctx.beginPath();
      ctx.roundRect(b.x - b.r, b.y - b.r * 6, b.r * 2, b.r * 7, b.r);
      ctx.fill();
      ctx.fillStyle = withAlpha('#ffffff', 0.9);
      ctx.beginPath();
      ctx.roundRect(b.x - b.r * 0.24, b.y - b.r * 5.4, b.r * 0.48, b.r * 5.6, b.r);
      ctx.fill();
    } else if (b.kind === 'shotgun') {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.fillStyle = withAlpha(b.color, 0.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, b.r * 0.9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(1, 0, 3.4, b.r * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (b.kind === 'frag') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 6);
      ctx.lineTo(b.x + 4, b.y);
      ctx.lineTo(b.x, b.y + 6);
      ctx.lineTo(b.x - 4, b.y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = withAlpha(b.color, 0.5);
      ctx.lineWidth = b.r * 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 22);
      ctx.lineTo(b.x, b.y + 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(1, b.r * 0.75);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 16);
      ctx.lineTo(b.x, b.y + 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEBullets(g: Game) {
  const ctx = g.ctx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of g.ebullets) {
    const r = b.r;
    const sp = glowSprite(b.color);
    ctx.drawImage(sp, b.x - r * 3.2, b.y - r * 3.2, r * 6.4, r * 6.4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.52, 0, TAU);
    ctx.fill();
    if (b.grazed) {
      ctx.strokeStyle = 'rgba(200,245,255,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 1.8, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLasers(g: Game) {
  const ctx = g.ctx;
  for (const l of g.lasers) {
    const a = clamp(l.life / l.max, 0, 1);
    const x2 = l.x + Math.cos(l.angle) * l.len;
    const y2 = l.y + Math.sin(l.angle) * l.len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,60,110,${0.25 * a})`;
    ctx.lineWidth = l.width * 2.1;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.95 * a})`;
    ctx.lineWidth = l.width * 0.55;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,150,180,${0.8 * a})`;
    ctx.lineWidth = l.width;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawArcs(g: Game) {
  const ctx = g.ctx;
  for (const a of g.arcs) {
    const alpha = clamp(a.life / a.max, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = withAlpha(a.color, alpha);
    ctx.lineWidth = a.width;
    ctx.beginPath();
    const seg = 6;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const x = a.x1 + (a.x2 - a.x1) * t;
      const y = a.y1 + (a.y2 - a.y1) * t;
      const nx = -(a.y2 - a.y1);
      const ny = a.x2 - a.x1;
      const nl = Math.hypot(nx, ny) || 1;
      const j = Math.sin(a.seed + i * 2.3) * 7 * Math.sin(t * Math.PI);
      const px = x + (nx / nl) * j;
      const py = y + (ny / nl) * j;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.8})`;
    ctx.lineWidth = a.width * 0.4;
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------- enemies ----------------

function drawEnemies(g: Game) {
  const ctx = g.ctx;
  // 지원선 연결선
  for (const s of g.enemies) {
    if (s.kind !== 'support' || s.hp <= 0) continue;
    for (const e of g.enemies) {
      if (e === s || e.hp <= 0) continue;
      if (Math.hypot(e.x - s.x, e.y - s.y) < 195) {
        ctx.strokeStyle = `rgba(124,247,196,${0.2 + Math.sin(g.time * 6) * 0.1})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    drawEnemy(g, e);
  }
}

function drawEnemy(g: Game, e: Enemy) {
  const ctx = g.ctx;
  const flash = e.flash > 0.05;

  // 저격기 조준 예고
  if (e.kind === 'sniper' && e.aimState !== 'none' && e.y >= e.anchorY - 2) {
    const len = 1100;
    const lock = e.aimState === 'lock';
    ctx.save();
    ctx.strokeStyle = lock ? 'rgba(255,90,110,0.95)' : 'rgba(255,209,102,0.42)';
    ctx.lineWidth = lock ? 2.4 : 1.2;
    ctx.setLineDash(lock ? [] : [9, 8]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.aimAngle) * len, e.y + Math.sin(e.aimAngle) * len);
    ctx.stroke();
    ctx.restore();
  }

  // 지원 버프 보호막
  if (e.buffT > 0) {
    ctx.strokeStyle = `rgba(124,247,196,${0.35 + Math.sin(g.time * 7 + e.id) * 0.12})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 7, 0, TAU);
    ctx.stroke();
  }

  // 소각 불꽃
  if (e.burn > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r + 12);
    rg.addColorStop(0, 'rgba(255,120,50,0.35)');
    rg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 12, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(e.x, e.y);
  switch (e.kind) {
    case 'chaser':
      drawChaser(ctx, flash, Math.sin(e.t * 4 + e.phase) > 0);
      break;
    case 'sniper':
      drawSniper(ctx, e, flash, g.time);
      break;
    case 'shield':
      drawShield(ctx, e, flash, g.time);
      break;
    case 'support':
      drawSupport(ctx, e, flash, g.time);
      break;
    case 'miner':
      drawMiner(ctx, e, flash, g.time);
      break;
    default:
      break;
  }
  ctx.restore();

  // 체력 바 (내구형)
  if ((e.kind === 'shield' || e.kind === 'support' || e.kind === 'miner') && e.hp < e.maxHp) {
    const w = e.r * 2.2;
    const ratio = clamp(e.hp / e.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - w / 2, e.y - e.r - 16, w, 3.5);
    ctx.fillStyle = e.kind === 'shield' ? '#7cd4ff' : e.kind === 'support' ? '#7cf7c4' : '#ff9f43';
    ctx.fillRect(e.x - w / 2, e.y - e.r - 16, w * ratio, 3.5);
  }
}

function drawChaser(ctx: CanvasRenderingContext2D, flash: boolean, thrust: boolean) {
  if (thrust) {
    const fg = ctx.createLinearGradient(0, -14, 0, -30);
    fg.addColorStop(0, 'rgba(200,160,255,0.8)');
    fg.addColorStop(1, 'rgba(120,60,220,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(0, -30 - Math.random() * 8);
    ctx.lineTo(4, -10);
    ctx.closePath();
    ctx.fill();
  }
  const grd = ctx.createLinearGradient(0, -14, 0, 15);
  grd.addColorStop(0, flash ? '#ffffff' : '#d6c2ff');
  grd.addColorStop(1, flash ? '#ffffff' : '#5b2bb8');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(13, -6);
  ctx.lineTo(6, -13);
  ctx.lineTo(-6, -13);
  ctx.lineTo(-13, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,120,200,0.9)';
  ctx.beginPath();
  ctx.arc(0, 2, 3, 0, TAU);
  ctx.fill();
}

function drawSniper(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean, time: number) {
  const lock = e.aimState === 'lock';
  const grd = ctx.createLinearGradient(-14, -14, 14, 14);
  grd.addColorStop(0, flash ? '#ffffff' : '#ffe9a8');
  grd.addColorStop(1, flash ? '#ffffff' : '#a86a00');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 15);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = lock ? '#ff5c7a' : 'rgba(255,220,150,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.rotate(Math.atan2(Math.sin(e.aimAngle), Math.cos(e.aimAngle)) + Math.PI / 2);
  ctx.fillStyle = lock ? '#ff3355' : '#3a2600';
  ctx.fillRect(-2, -22, 4, 12);
  ctx.restore();

  ctx.strokeStyle = `rgba(255,220,150,${0.3 + Math.sin(time * 5) * 0.2})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 18 + Math.sin(time * 3) * 2, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = lock ? '#ff5c7a' : '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, TAU);
  ctx.fill();
}

function drawShield(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean, time: number) {
  const grd = ctx.createLinearGradient(-18, -18, 18, 18);
  grd.addColorStop(0, flash ? '#ffffff' : '#a9e4ff');
  grd.addColorStop(1, flash ? '#ffffff' : '#1f4c8c');
  ctx.fillStyle = grd;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const px = Math.cos(a) * e.r;
    const py = Math.sin(a) * e.r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,230,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = 'rgba(10,20,45,0.7)';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, TAU);
  ctx.fill();

  // 정면 방패 아크
  if (!e.guardDown) {
    ctx.save();
    ctx.rotate(e.shieldFacing);
    const arc = ctx.createLinearGradient(10, 0, 30, 0);
    arc.addColorStop(0, 'rgba(32,227,255,0.35)');
    arc.addColorStop(1, 'rgba(32,227,255,0)');
    ctx.fillStyle = arc;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 13, -0.85, 0.85);
    ctx.arc(0, 0, e.r + 5, 0.85, -0.85, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(190,245,255,${0.55 + Math.sin(time * 6) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 11, -0.8, 0.8);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.strokeStyle = `rgba(255,200,120,${0.4 + Math.sin(time * 12) * 0.3})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 12, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255,220,150,${0.5 + Math.sin(time * 10) * 0.35})`;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, TAU);
    ctx.fill();
  }
}

function drawSupport(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean, time: number) {
  ctx.save();
  ctx.rotate(time * 0.6);
  ctx.strokeStyle = 'rgba(124,247,196,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 5 + i * 4, i * 2.1, i * 2.1 + 1.6);
    ctx.stroke();
  }
  ctx.restore();

  const grd = ctx.createRadialGradient(0, -3, 1, 0, 0, e.r);
  grd.addColorStop(0, flash ? '#ffffff' : '#dcfff2');
  grd.addColorStop(0.55, flash ? '#ffffff' : '#2ecf9c');
  grd.addColorStop(1, flash ? '#ffffff' : '#0c4b3a');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(0, 0, e.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,255,220,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#062a20';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = `rgba(124,247,196,${0.6 + Math.sin(time * 8) * 0.35})`;
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, TAU);
  ctx.fill();
}

function drawMiner(ctx: CanvasRenderingContext2D, e: Enemy, flash: boolean, time: number) {
  const grd = ctx.createLinearGradient(0, -16, 0, 16);
  grd.addColorStop(0, flash ? '#ffffff' : '#ffc78a');
  grd.addColorStop(1, flash ? '#ffffff' : '#8a3d0a');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.roundRect(-e.r, -e.r * 0.7, e.r * 2, e.r * 1.4, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,130,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#2a1000';
  ctx.fillRect(-e.r * 0.55, -3, e.r * 1.1, 6);
  ctx.fillStyle = `rgba(255,120,40,${0.5 + Math.sin(time * 7) * 0.4})`;
  ctx.beginPath();
  ctx.arc(0, e.r * 0.55, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-e.r, e.r * 0.5, 4, 3);
  ctx.fillRect(e.r - 4, e.r * 0.5, 4, 3);
}

// ---------------- mines / asteroids / pickups ----------------

function drawMines(g: Game) {
  const ctx = g.ctx;
  for (const m of g.mines) {
    const urgency = 1 - clamp(m.timer / m.max, 0, 1);
    // 폭발 범위 예고
    ctx.save();
    ctx.strokeStyle = `rgba(255,120,60,${0.18 + urgency * 0.45})`;
    ctx.fillStyle = `rgba(255,90,40,${0.04 + urgency * 0.1})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, 64, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.timer * 2);
    const grd = ctx.createRadialGradient(0, 0, 2, 0, 0, m.r + 4);
    grd.addColorStop(0, m.flash > 0 ? '#ffffff' : '#ffd166');
    grd.addColorStop(1, '#7a2a00');
    ctx.fillStyle = grd;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r = i % 2 === 0 ? m.r : m.r * 0.7;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = `rgba(255,70,50,${0.4 + Math.sin(g.time * 12) * 0.4})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 3 + urgency * 2, 0, TAU);
    ctx.fill();
  }
}

function drawAsteroids(g: Game) {
  const ctx = g.ctx;
  for (const a of g.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    if (a.kind === 'crate') {
      ctx.fillStyle = a.flash > 0 ? '#ffffff' : '#2b4a5a';
      ctx.strokeStyle = '#7cf7c4';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-a.r, -a.r, a.r * 2, a.r * 2, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7cf7c4';
      ctx.fillRect(-a.r * 0.55, -2, a.r * 1.1, 4);
      ctx.fillRect(-2, -a.r * 0.55, 4, a.r * 1.1);
    } else {
      const grd = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, 2, 0, 0, a.r);
      grd.addColorStop(0, a.flash > 0 ? '#ffffff' : '#8b98ad');
      grd.addColorStop(0.6, a.flash > 0 ? '#ffffff' : '#4a5568');
      grd.addColorStop(1, a.flash > 0 ? '#ffffff' : '#20242e');
      ctx.fillStyle = grd;
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * TAU;
        const rr = a.r * (0.78 + Math.sin(i * 2.7 + a.rot) * 0.18);
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,195,215,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(a.r * 0.2, -a.r * 0.1, a.r * 0.28, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPickups(g: Game) {
  const ctx = g.ctx;
  for (const u of g.pickups) {
    const pulse = 1 + Math.sin(u.t * 6) * 0.12;
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.scale(pulse, pulse);
    const color = u.kind === 'hp' ? '#7cf7c4' : '#ffd166';
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 16);
    rg.addColorStop(0, withAlpha(color, 0.5));
    rg.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.fill();
    ctx.fillStyle = color;
    if (u.kind === 'hp') {
      ctx.fillRect(-2, -7, 4, 14);
      ctx.fillRect(-7, -2, 14, 4);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---------------- convoy / elite ----------------

function drawConvoy(g: Game) {
  const c = g.convoy;
  if (!c || c.hp <= 0) return;
  const ctx = g.ctx;
  ctx.save();
  ctx.translate(c.x, c.y);
  if (c.flash > 0.05) ctx.globalAlpha = 1;

  // 엔진
  for (const ox of [-22, 0, 22]) {
    const rg = ctx.createRadialGradient(ox, -28, 0, ox, -28, 16);
    rg.addColorStop(0, 'rgba(255,240,190,0.9)');
    rg.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(ox, -30 - Math.random() * 8, 16, 0, TAU);
    ctx.fill();
  }

  const grd = ctx.createLinearGradient(0, -34, 0, 30);
  grd.addColorStop(0, c.flash > 0.05 ? '#ffffff' : '#3d3350');
  grd.addColorStop(0.5, c.flash > 0.05 ? '#ffffff' : '#1d1730');
  grd.addColorStop(1, '#0d0918');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(-24, -36);
  ctx.lineTo(24, -36);
  ctx.lineTo(32, -14);
  ctx.lineTo(32, 24);
  ctx.lineTo(18, 34);
  ctx.lineTo(-18, 34);
  ctx.lineTo(-32, 24);
  ctx.lineTo(-32, -14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 컨테이너
  ctx.fillStyle = '#4a3a1a';
  ctx.fillRect(-18, -18, 36, 14);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-18, -18, 36, 3);
  ctx.fillStyle = '#2a2410';
  ctx.fillRect(-14, -10, 28, 5);

  // 조종석
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.ellipse(0, 8, 7, 5, 0, 0, TAU);
  ctx.fill();

  ctx.restore();

  // 체력 바
  const w = 76;
  const ratio = clamp(c.hp / c.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(c.x - w / 2, c.y - 52, w, 5);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(c.x - w / 2, c.y - 52, w * ratio, 5);
  ctx.font = '700 9px Orbitron, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,225,160,0.9)';
  ctx.fillText('수송선', c.x, c.y - 58);
  ctx.textAlign = 'left';
}

function drawElite(g: Game) {
  const el = g.elite;
  if (!el || el.hp <= 0) return;
  const ctx = g.ctx;
  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(Math.sin(el.t * 0.8) * 0.06);
  const pr = 1.8;
  const grd = ctx.createLinearGradient(0, -40, 0, 40);
  grd.addColorStop(0, el.flash > 0.05 ? '#ffffff' : '#5c0f24');
  grd.addColorStop(0.5, '#24040d');
  grd.addColorStop(1, '#0b0206');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.lineTo(38, 6);
  ctx.lineTo(30, -26);
  ctx.lineTo(0, -38);
  ctx.lineTo(-30, -26);
  ctx.lineTo(-38, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,92,138,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 측면 포드
  ctx.fillStyle = '#3d0a18';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(s * 32 - 7, -8, 14, 26, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,170,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
  core.addColorStop(0, '#fff2f6');
  core.addColorStop(0.4, '#ff5c8a');
  core.addColorStop(1, 'rgba(255,40,80,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 4, 18, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.ellipse(-13, -10, 5, 3, 0, 0, TAU);
  ctx.ellipse(13, -10, 5, 3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  const w = 96;
  const ratio = clamp(el.hp / el.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(el.x - w / 2, el.y - 58, w, 6);
  ctx.fillStyle = '#ff5c8a';
  ctx.fillRect(el.x - w / 2, el.y - 58, w * ratio, 6);
  ctx.font = '700 9px Orbitron, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9ab5';
  ctx.fillText('ELITE', el.x, el.y - 64);
  ctx.textAlign = 'left';
}

// ---------------- boss ----------------

function drawBoss(g: Game) {
  const b = g.boss;
  if (!b) return;
  const ctx = g.ctx;
  const t = b.t;

  // 조준 예고
  if (b.phase === 'telegraph' && b.attack === 'laser' && b.right.alive) {
    const rt = { x: b.x + 68, y: b.y + 10 };
    const lock = b.phaseT < 0.42;
    ctx.save();
    ctx.strokeStyle = lock ? 'rgba(255,60,110,0.9)' : 'rgba(255,120,150,0.4)';
    ctx.lineWidth = lock ? 2.6 : 1.2;
    ctx.setLineDash(lock ? [] : [10, 7]);
    ctx.beginPath();
    ctx.moveTo(rt.x, rt.y);
    ctx.lineTo(rt.x + Math.cos(b.aimAngle) * 1000, rt.y + Math.sin(b.aimAngle) * 1000);
    ctx.stroke();
    ctx.restore();
  }
  if (b.phase === 'telegraph' && b.attack === 'fan' && b.left.alive) {
    ctx.save();
    ctx.fillStyle = `rgba(255,60,90,${0.1 + Math.sin(t * 20) * 0.05})`;
    ctx.beginPath();
    ctx.moveTo(b.x - 68, b.y + 20);
    ctx.arc(b.x - 68, b.y + 20, 200, 0.5, Math.PI - 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(b.x, b.y);

  // 후광
  const halo = ctx.createRadialGradient(0, 0, 40, 0, 0, 170);
  halo.addColorStop(0, 'rgba(255,40,80,0.16)');
  halo.addColorStop(1, 'rgba(255,40,80,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 170, 0, TAU);
  ctx.fill();

  // 본체
  const grd = ctx.createLinearGradient(0, -52, 0, 44);
  grd.addColorStop(0, b.flash > 0.05 ? '#ffffff' : '#4a1020');
  grd.addColorStop(0.45, b.flash > 0.05 ? '#ffffff' : '#23060f');
  grd.addColorStop(1, '#0b0206');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(-96, -6);
  ctx.lineTo(-74, -34);
  ctx.lineTo(-38, -44);
  ctx.lineTo(0, -56);
  ctx.lineTo(38, -44);
  ctx.lineTo(74, -34);
  ctx.lineTo(96, -6);
  ctx.lineTo(70, 34);
  ctx.lineTo(28, 46);
  ctx.lineTo(-28, 46);
  ctx.lineTo(-70, 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = b.enraged ? 'rgba(255,80,110,0.95)' : 'rgba(255,90,120,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 장갑 패널
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,130,155,0.16)';
  ctx.lineWidth = 1;
  for (const sx of [-58, -20, 20, 58]) {
    ctx.beginPath();
    ctx.moveTo(sx, -54);
    ctx.lineTo(sx, 48);
    ctx.stroke();
  }
  const panel = ctx.createLinearGradient(0, -54, 0, 10);
  panel.addColorStop(0, 'rgba(255,180,195,0.12)');
  panel.addColorStop(1, 'rgba(255,120,150,0)');
  ctx.fillStyle = panel;
  ctx.fillRect(-98, -54, 196, 30);
  ctx.restore();

  // 좌 포대
  drawBossTurret(ctx, -68, 10, b.left, b.left.flash, b.enraged, -1);
  // 우 포대
  drawBossTurret(ctx, 68, 10, b.right, b.right.flash, b.enraged, 1);

  // 코어
  const exposed = !b.left.alive && !b.right.alive;
  const coreR = exposed ? 30 : 22;
  const coreGlow = ctx.createRadialGradient(0, -6, 2, 0, -6, coreR + 18);
  const coreColor = exposed ? '#ffd166' : '#ff3355';
  coreGlow.addColorStop(0, '#fff8f0');
  coreGlow.addColorStop(0.35, coreColor);
  coreGlow.addColorStop(1, withAlpha(coreColor, 0));
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(0, -6, coreR + 18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = exposed ? '#fff4d0' : '#ffe1e7';
  ctx.beginPath();
  ctx.arc(0, -6, coreR * 0.42, 0, TAU);
  ctx.fill();

  if (exposed) {
    ctx.strokeStyle = `rgba(255,209,102,${0.5 + Math.sin(t * 6) * 0.3})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, -6, 34 + i * 9 + Math.sin(t * 4 + i) * 3, 0, TAU);
      ctx.stroke();
    }
  }

  // 하단 엔진
  for (const ex of [-40, 0, 40]) {
    const eg = ctx.createRadialGradient(ex, 44, 0, ex, 44, 14);
    eg.addColorStop(0, 'rgba(255,80,110,0.9)');
    eg.addColorStop(1, 'rgba(255,40,70,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, 44, 14, 0, TAU);
    ctx.fill();
  }

  // 빈틈 표시
  if (b.phase === 'recover') {
    ctx.strokeStyle = `rgba(124,247,196,${0.35 + Math.sin(t * 8) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 105, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(124,247,196,0.9)';
    ctx.font = '700 11px Orbitron, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('빈틈', 0, -74);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawBossTurret(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  part: { hp: number; maxHp: number; alive: boolean; flash: number },
  flash: number,
  enraged: boolean,
  side: number,
) {
  ctx.save();
  ctx.translate(x, y);
  if (!part.alive) {
    ctx.fillStyle = '#170308';
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,70,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,120,80,0.35)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-14 + i * 9, -12);
      ctx.lineTo(-6 + i * 9, 10);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255,120,40,${0.25 + Math.sin(Date.now() / 120) * 0.15})`;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  const grd = ctx.createLinearGradient(0, -22, 0, 22);
  grd.addColorStop(0, flash > 0.05 ? '#ffffff' : '#6b1a2c');
  grd.addColorStop(1, flash > 0.05 ? '#ffffff' : '#2a0812');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.roundRect(-21, -22, 42, 44, 7);
  ctx.fill();
  ctx.strokeStyle = enraged ? 'rgba(255,90,120,0.95)' : 'rgba(255,130,150,0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#1a0509';
  ctx.beginPath();
  ctx.roundRect(-9, 6, 18, 20, 4);
  ctx.fill();
  ctx.fillStyle = side < 0 ? '#ff4d6d' : '#ff9f43';
  ctx.beginPath();
  ctx.arc(0, 14, 4.6, 0, TAU);
  ctx.fill();

  // 체력 바
  const w = 34;
  const ratio = clamp(part.hp / part.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(-w / 2, -30, w, 3);
  ctx.fillStyle = side < 0 ? '#ff4d6d' : '#ff9f43';
  ctx.fillRect(-w / 2, -30, w * ratio, 3);
  ctx.restore();
}

// ---------------- particles / pops ----------------

function drawParticles(g: Game) {
  const ctx = g.ctx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of g.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.glow) {
      const sp = glowSprite(p.color);
      const s = p.size * 3.2;
      ctx.globalAlpha = a * 0.85;
      ctx.drawImage(sp, p.x - s, p.y - s, s * 2, s * 2);
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.8), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPops(g: Game) {
  const ctx = g.ctx;
  ctx.textAlign = 'center';
  for (const p of g.pops) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.font = `800 ${p.size}px "Noto Sans KR", Orbitron, system-ui, sans-serif`;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ---------------- overlays ----------------

function drawOverlays(g: Game) {
  const ctx = g.ctx;
  if (g.redFlash > 0.01) {
    const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.72);
    rg.addColorStop(0, 'rgba(255,40,80,0)');
    rg.addColorStop(1, `rgba(255,30,70,${g.redFlash * 0.45})`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.overdriveFlash > 0.01) {
    ctx.fillStyle = `rgba(255,240,200,${g.overdriveFlash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.flash > 0.01) {
    ctx.fillStyle = `rgba(255,255,255,${g.flash * 0.3})`;
    ctx.fillRect(0, 0, W, H);
  }
}

export type { EnemyKind };
