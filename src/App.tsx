import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/audio';
import { Game } from './game/engine';
import type { Card, Hud, Mode, Panel, PathOption, Result, WeaponId } from './game/types';
import { MISSION, MODULES, WEAPONS, WEAPON_ORDER } from './game/types';
import './styles.css';

const INITIAL_HUD: Hud = {
  mode: 'title',
  score: 0,
  best: 0,
  hp: 6,
  maxHp: 6,
  energy: 0,
  energyMax: 100,
  overdrive: false,
  overdriveT: 0,
  dashCharges: 2,
  dashMax: 2,
  dashCd: 1,
  sector: 1,
  sectorTotal: 6,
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

const fmtTime = (s: number) => {
  const sec = Math.max(0, Math.floor(s));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const [hud, setHud] = useState<Hud>(INITIAL_HUD);
  const [screen, setScreen] = useState<Mode>('title');
  const [cards, setCards] = useState<Card[]>([]);
  const [panel, setPanel] = useState<Panel>({ kicker: '', title: '', sub: '' });
  const [paths, setPaths] = useState<PathOption[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [muted, setMuted] = useState(false);
  const [weapon, setWeapon] = useState<WeaponId>('cannon');
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const audio = new AudioEngine();
    audioRef.current = audio;
    setMuted(audio.muted);

    const game = new Game(canvas, audio, {
      onMode: (m) => {
        setScreen(m);
        if (m !== 'upgrade') setCards([]);
        if (m !== 'path') setPaths([]);
      },
      onCards: (c, p) => {
        setCards(c);
        setPanel(p);
      },
      onPaths: (p) => setPaths(p),
      onResult: (r) => setResult(r),
    });
    gameRef.current = game;

    const ro = new ResizeObserver(() => game.resize());
    ro.observe(canvas);
    window.addEventListener('resize', game.resize);
    window.addEventListener('orientationchange', game.resize);
    const onVis = () => window.setTimeout(() => game.resize(), 120);
    document.addEventListener('visibilitychange', onVis);

    if (window.location.hash.includes('qa')) {
      (window as unknown as Record<string, unknown>).__spacepick = { game, audio };
    }

    return () => {
      window.removeEventListener('resize', game.resize);
      window.removeEventListener('orientationchange', game.resize);
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
      game.destroy();
      audio.stopMusic();
      gameRef.current = null;
    };
  }, []);

  // HUD 폴링
  useEffect(() => {
    let raf = 0;
    let lastKey = '';
    const tick = () => {
      const g = gameRef.current;
      if (g) {
        const h = g.hud;
        const b = h.boss;
        const key = [
          h.mode,
          h.score,
          h.best,
          h.hp,
          h.maxHp,
          h.mission,
          h.sector,
          Math.round(h.energy),
          h.overdrive ? Math.round(h.overdriveT * 10) : 0,
          h.dashCharges,
          h.dashMax,
          Math.round(h.progress * 100),
          h.banner,
          h.bannerSub,
          h.bannerTone,
          h.bonus,
          b ? `${Math.ceil(b.left)}|${Math.ceil(b.right)}|${Math.ceil(b.core)}|${b.exposed}|${b.enraged}|${b.phase}` : '',
          h.weapon,
          h.modules.join(','),
          Math.ceil(h.elapsed),
        ].join('~');
        if (key !== lastKey) {
          lastKey = key;
          setHud({ ...h, boss: h.boss ? { ...h.boss } : null, modules: [...h.modules] });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const start = useCallback(() => {
    audioRef.current?.ensure();
    setHint(true);
    gameRef.current?.start(weapon);
  }, [weapon]);

  const restart = useCallback(() => {
    audioRef.current?.ensure();
    gameRef.current?.restart();
  }, []);

  const home = useCallback(() => {
    gameRef.current?.toTitle();
    setResult(null);
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.ensure();
    setMuted(audio.toggleMute());
  }, []);

  const pickUpgrade = useCallback((id: string) => {
    gameRef.current?.chooseCard(id);
  }, []);

  const pickPath = useCallback((id: 'safe' | 'risky') => {
    gameRef.current?.choosePath(id);
  }, []);

  const dash = useCallback(() => {
    audioRef.current?.ensure();
    gameRef.current?.dash();
  }, []);

  const overdrive = useCallback(() => {
    audioRef.current?.ensure();
    gameRef.current?.overdrive();
  }, []);

  const playing = screen !== 'title';
  const energyPct = Math.min(100, (hud.energy / Math.max(1, hud.energyMax)) * 100);
  const odReady = hud.energy >= hud.energyMax && !hud.overdrive;
  const weaponSpec = WEAPONS[hud.weapon];

  useEffect(() => {
    if (screen !== 'running') return;
    const t = window.setTimeout(() => setHint(false), 6000);
    return () => window.clearTimeout(t);
  }, [screen]);

  return (
    <div className="app">
      <div className="frame">
        <canvas ref={canvasRef} className="game-canvas" aria-label="스타 레이드 게임 화면" />
        <div className="scanlines" aria-hidden="true" />
        <div className="vignette" aria-hidden="true" />

        {playing && (
          <div className="hud">
            <div className="hud-top">
              <div className="hud-hp" aria-label={`체력 ${hud.hp} / ${hud.maxHp}`}>
                <span className="hud-label">HULL</span>
                <div className="hp-cells">
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <span key={i} className={`hp-cell ${i < hud.hp ? 'on' : ''}`} />
                  ))}
                </div>
              </div>

              <div className="hud-score">
                <span className="score-value">{hud.score.toLocaleString('ko-KR')}</span>
                <span className="score-label">{fmtTime(hud.elapsed)}</span>
              </div>

              <div className="hud-btns">
                <button className="icon-btn" onClick={toggleMute} aria-label={muted ? '소리 켜기' : '음소거'}>
                  {muted ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
                      <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
                      <path
                        d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </svg>
                  )}
                </button>
                <button
                  className="icon-btn"
                  onClick={() => (screen === 'paused' ? gameRef.current?.resume() : gameRef.current?.pause())}
                  aria-label={screen === 'paused' ? '계속하기' : '일시정지'}
                >
                  {screen === 'paused' ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path d="M8 5l11 7-11 7V5Z" fill="currentColor" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" />
                      <rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="hud-sub">
              <span className="stage-chip">
                {hud.sector > hud.sectorTotal ? 'FINAL' : `SECTOR ${hud.sector}`}
                <em>{hud.missionName}</em>
              </span>
              <span className="weapon-chip" style={{ ['--wc' as string]: weaponSpec.color }}>
                <b>{weaponSpec.icon}</b>
                {weaponSpec.name}
              </span>
              {hud.modules.map((m) => (
                <span key={m} className="mod-chip" style={{ ['--mc' as string]: MODULES[m].color }} title={MODULES[m].name}>
                  {MODULES[m].icon}
                </span>
              ))}
            </div>

            {hud.boss ? (
              <div className="boss-hud">
                <div className="boss-head">
                  <span className="boss-name">DREADNOUGHT</span>
                  <span className={`boss-phase ${hud.boss.enraged ? 'rage' : ''}`}>{hud.boss.phase === 'recover' ? '빈틈' : hud.boss.pattern}</span>
                </div>
                <div className="boss-parts">
                  <div className={`boss-part left ${hud.boss.left <= 0 ? 'dead' : ''}`}>
                    <span className="bp-label">좌 포대</span>
                    <div className="bp-bar">
                      <span style={{ width: `${Math.max(0, (hud.boss.left / hud.boss.leftMax) * 100)}%` }} />
                    </div>
                  </div>
                  <div className={`boss-part core ${hud.boss.exposed ? 'exposed' : ''}`}>
                    <span className="bp-label">코어</span>
                    <div className="bp-bar">
                      <span style={{ width: `${Math.max(0, (hud.boss.core / hud.boss.coreMax) * 100)}%` }} />
                    </div>
                  </div>
                  <div className={`boss-part right ${hud.boss.right <= 0 ? 'dead' : ''}`}>
                    <span className="bp-label">우 포대</span>
                    <div className="bp-bar">
                      <span style={{ width: `${Math.max(0, (hud.boss.right / hud.boss.rightMax) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mission-bar">
                <div className="mission-top">
                  <span className="mission-name">{hud.missionName}</span>
                  <span className="mission-goal">{hud.missionGoal}</span>
                </div>
                <div className="mission-track">
                  <span style={{ width: `${hud.progress * 100}%` }} />
                </div>
              </div>
            )}
          </div>
        )}

        {hud.banner && (screen === 'running' || screen === 'paused') && (
          <div className="banner" key={hud.banner + hud.bannerSub} aria-live="polite">
            <div className={`banner-main ${hud.bannerTone}`}>{hud.banner}</div>
            {hud.bannerSub && <div className="banner-sub">{hud.bannerSub}</div>}
          </div>
        )}

        {screen === 'title' && (
          <div className="screen title-screen">
            <div className="title-mark">
              <span className="title-kicker">ROGUELIKE BULLET HELL</span>
              <h1 className="title-logo">
                STAR<span>RAID</span>
              </h1>
              <p className="title-ko">스타 레이드</p>
            </div>

            <div className="best-card">
              <span>최고 점수</span>
              <strong>{hud.best.toLocaleString('ko-KR')}</strong>
            </div>

            <div className="weapon-pick">
              <p className="pick-label">기본 무기를 고르세요</p>
              <div className="pick-list">
                {WEAPON_ORDER.map((id) => {
                  const w = WEAPONS[id];
                  return (
                    <button
                      key={id}
                      className={`pick-card ${weapon === id ? 'on' : ''}`}
                      style={{ ['--wc' as string]: w.color }}
                      onClick={() => {
                        audioRef.current?.ensure();
                        audioRef.current?.ui();
                        setWeapon(id);
                      }}
                    >
                      <span className="pick-icon">{w.icon}</span>
                      <span className="pick-body">
                        <b>
                          {w.name} <em>{w.en}</em>
                        </b>
                        <small>{w.tagline}</small>
                      </span>
                      <span className="pick-check">{weapon === id ? '선택' : ''}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button className="primary-btn start-btn" onClick={start}>
              <span className="btn-glow" aria-hidden="true" />
              출격
            </button>

            <div className="guide">
              <div className="guide-row">
                <span className="guide-icon">✈️</span>
                <div>
                  <b>드래그로 이동 · 사격은 자동</b>
                  <p>엄지로 끌면 함선이 따라옵니다. 적탄을 스치면 에너지가 모입니다.</p>
                </div>
              </div>
              <div className="guide-grid">
                <div>
                  <b>대시</b>
                  <p>무적 회피 · 2회 충전</p>
                </div>
                <div>
                  <b>과부하</b>
                  <p>에너지 100 · 수동 발동</p>
                </div>
                <div>
                  <b>근접 회피</b>
                  <p>스칠 때 에너지 획득</p>
                </div>
              </div>
            </div>

            <p className="title-foot">
              구역 6개 → 보스 · PC는 Shift/Space 대시, E/Enter 과부하
            </p>
          </div>
        )}

        {screen === 'upgrade' && (
          <div className="screen overlay upgrade-screen">
            <div className="levelup-head">
              <span className="levelup-kicker">{panel.kicker}</span>
              <h2>{panel.title}</h2>
              <p>{panel.sub}</p>
            </div>
            <div className="cards">
              {cards.map((u) => (
                <button
                  key={u.id}
                  className="card"
                  style={{ ['--accent' as string]: u.color }}
                  onClick={() => pickUpgrade(u.id)}
                >
                  <span className="card-icon">{u.icon}</span>
                  <span className="card-name">
                    {u.name}
                    <em className="card-tag">{u.tag}</em>
                  </span>
                  <span className="card-desc">{u.desc}</span>
                  <span className="card-detail">{u.detail}</span>
                  {u.trade && <span className="card-trade">⚠ {u.trade}</span>}
                  {u.note && <span className="card-note">{u.note}</span>}
                  <span className="card-pick">선택</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {screen === 'path' && (
          <div className="screen overlay path-screen">
            <div className="levelup-head">
              <span className="levelup-kicker">다음 구역 선택</span>
              <h2>경로 분기</h2>
              <p>위험과 보상을 확인하고 진로를 정하세요</p>
            </div>
            <div className="path-list">
              {paths.map((p) => (
                <button
                  key={p.id}
                  className="path-card"
                  style={{ ['--accent' as string]: p.color }}
                  onClick={() => pickPath(p.id)}
                >
                  <div className="path-head">
                    <span className="path-icon">{p.icon}</span>
                    <div>
                      <b>{p.title}</b>
                      <small>{p.sub}</small>
                    </div>
                    <span className={`path-tag ${p.id}`}>{p.tag}</span>
                  </div>
                  <div className="path-lists">
                    <ul className="good">
                      {p.rewards.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    <ul className="bad">
                      {p.risks.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="path-mission">
                    다음 구역 · <b>{MISSION[p.mission].name}</b>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {screen === 'paused' && (
          <div className="screen overlay pause-screen">
            <h2 className="overlay-title">PAUSED</h2>
            <p className="overlay-sub">잠시 숨을 고르는 중</p>
            <div className="overlay-btns">
              <button className="primary-btn" onClick={() => gameRef.current?.resume()}>
                계속하기
              </button>
              <button className="ghost-btn" onClick={restart}>
                다시 시작
              </button>
              <button className="ghost-btn" onClick={home}>
                타이틀로
              </button>
            </div>
          </div>
        )}

        {screen === 'gameover' && result && (
          <div className="screen overlay end-screen">
            <div className="end-mark over">GAME OVER</div>
            <p className="end-stage">
              SECTOR {Math.min(result.sector, hud.sectorTotal)} · {WEAPONS[result.weapon].name}
              {result.modules.length > 0 && ` + ${result.modules.map((m) => MODULES[m].name).join('·')}`}
            </p>
            <div className="result-box">
              <div className="result-row">
                <span>최종 점수</span>
                <strong>{result.score.toLocaleString('ko-KR')}</strong>
              </div>
              <div className="result-row">
                <span>최고 점수</span>
                <strong>{result.best.toLocaleString('ko-KR')}</strong>
              </div>
              <div className="result-grid">
                <div>
                  <span>처치</span>
                  <b>{result.kills}</b>
                </div>
                <div>
                  <span>근접 회피</span>
                  <b>{result.graze}</b>
                </div>
                <div>
                  <span>생존</span>
                  <b>{fmtTime(result.time)}</b>
                </div>
              </div>
              {result.newBest && <div className="new-best">NEW RECORD! 🏆</div>}
            </div>
            <div className="overlay-btns">
              <button className="primary-btn" onClick={restart}>
                다시 시작
              </button>
              <button className="ghost-btn" onClick={home}>
                타이틀로
              </button>
            </div>
          </div>
        )}

        {screen === 'clear' && result && (
          <div className="screen overlay end-screen clear">
            <div className="clear-burst" aria-hidden="true" />
            <div className="end-mark clear">MISSION CLEAR</div>
            <p className="end-stage">거대 전함 격침 · 성계가 평화를 되찾았습니다</p>
            <div className="result-box">
              <div className="result-row">
                <span>최종 점수</span>
                <strong>{result.score.toLocaleString('ko-KR')}</strong>
              </div>
              <div className="result-row">
                <span>최고 점수</span>
                <strong>{result.best.toLocaleString('ko-KR')}</strong>
              </div>
              <div className="result-grid">
                <div>
                  <span>처치</span>
                  <b>{result.kills}</b>
                </div>
                <div>
                  <span>근접 회피</span>
                  <b>{result.graze}</b>
                </div>
                <div>
                  <span>클리어</span>
                  <b>{fmtTime(result.time)}</b>
                </div>
              </div>
              {result.newBest && <div className="new-best">NEW RECORD! 🏆</div>}
            </div>
            <div className="overlay-btns">
              <button className="primary-btn" onClick={restart}>
                한 판 더
              </button>
              <button className="ghost-btn" onClick={home}>
                타이틀로
              </button>
            </div>
          </div>
        )}

        {screen === 'running' && (
          <>
            <div className="action-pad">
              <button
                className={`act-btn dash ${hud.dashCharges > 0 ? 'ready' : ''}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  dash();
                }}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="대시"
              >
                <span className="act-glyph">»</span>
                <span className="act-label">대시</span>
                <span className="pips">
                  {Array.from({ length: hud.dashMax }).map((_, i) => (
                    <i key={i} className={i < hud.dashCharges ? 'on' : ''} />
                  ))}
                </span>
              </button>

              <button
                className={`act-btn od ${odReady ? 'ready' : ''} ${hud.overdrive ? 'active' : ''}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  overdrive();
                }}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="과부하"
              >
                <svg className="od-ring" viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="32" cy="32" r="28" className="od-track" />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    className="od-fill"
                    strokeDasharray={`${(energyPct / 100) * 175.9} 175.9`}
                  />
                </svg>
                <span className="act-glyph od-glyph">☢</span>
                <span className="act-label">과부하</span>
                <span className="od-pct">{hud.overdrive ? `${hud.overdriveT.toFixed(1)}s` : `${Math.floor(energyPct)}%`}</span>
              </button>
            </div>

            {hint && (
              <div className="play-hint">
                <span>드래그 이동</span>
                <span>대시로 탄 회피</span>
                <span>근접 회피로 에너지</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
