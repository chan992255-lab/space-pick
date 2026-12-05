import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/audio';
import { Game } from './game/engine';
import type { Hud, Mode, Result, Upgrade } from './game/types';
import './styles.css';

const INITIAL_HUD: Hud = {
  mode: 'title',
  score: 0,
  best: 0,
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

const STAGE_NAME: Record<number, string> = {
  1: '보랏빛 성계',
  2: '청록 성운',
  3: '진홍 소행성대',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const [hud, setHud] = useState<Hud>(INITIAL_HUD);
  const [screen, setScreen] = useState<Mode>('title');
  const [choices, setChoices] = useState<Upgrade[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const audio = new AudioEngine();
    audioRef.current = audio;
    setMuted(audio.muted);

    const game = new Game(canvas, audio, {
      onMode: (m) => {
        setScreen(m);
        if (m !== 'upgrade') setChoices([]);
      },
      onUpgrade: (c) => setChoices(c),
      onGameOver: (r) => setResult(r),
      onClear: (r) => setResult(r),
    });
    gameRef.current = game;

    const ro = new ResizeObserver(() => game.resize());
    ro.observe(canvas);
    window.addEventListener('resize', game.resize);
    window.addEventListener('orientationchange', game.resize);

    if (window.location.hash.includes('qa')) {
      (window as unknown as Record<string, unknown>).__spacepick = { game, audio };
    }

    return () => {
      window.removeEventListener('resize', game.resize);
      window.removeEventListener('orientationchange', game.resize);
      ro.disconnect();
      game.destroy();
      audio.stopMusic();
      gameRef.current = null;
    };
  }, []);

  // HUD 폴링 (값이 바뀔 때만 리렌더)
  useEffect(() => {
    let raf = 0;
    let lastKey = '';
    const tick = () => {
      const g = gameRef.current;
      if (g) {
        const h = g.hud;
        const key = `${h.mode}|${h.score}|${h.best}|${h.hp}|${h.maxHp}|${h.stage}|${h.level}|${Math.round(
          h.stageProgress * 100,
        )}|${Math.ceil(h.bossHp)}|${h.bossMax}|${h.banner}|${h.bannerSub}`;
        if (key !== lastKey) {
          lastKey = key;
          setHud({ ...h });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const start = useCallback(() => {
    const audio = audioRef.current;
    audio?.ensure();
    gameRef.current?.start();
  }, []);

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

  const pause = useCallback(() => {
    gameRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    gameRef.current?.resume();
  }, []);

  const pickUpgrade = useCallback((id: string) => {
    gameRef.current?.chooseUpgrade(id);
  }, []);

  const playing = screen !== 'title';

  return (
    <div className="app">
      <div className="frame">
        <canvas ref={canvasRef} className="game-canvas" aria-label="스페이스픽 게임 화면" />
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
                <span className="score-label">SCORE</span>
              </div>

              <div className="hud-btns">
                <button className="icon-btn" onClick={toggleMute} aria-label={muted ? '소리 켜기' : '음소거'}>
                  {muted ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path
                        d="M4 9v6h4l5 4V5L8 9H4Z"
                        fill="currentColor"
                      />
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
                  onClick={screen === 'paused' ? resume : pause}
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

            {hud.bossMax > 0 && (
              <div className="boss-hud" aria-hidden="true">
                <div className="boss-hud-head">
                  <span>BOSS</span>
                  <span>
                    {Math.ceil(hud.bossHp)} / {hud.bossMax}
                  </span>
                </div>
                <div className="boss-hud-bar">
                  <span style={{ width: `${Math.max(0, (hud.bossHp / hud.bossMax) * 100)}%` }} />
                </div>
              </div>
            )}

            <div className="hud-sub">
              <span className="stage-chip">
                STAGE {hud.stage} <em>{STAGE_NAME[hud.stage] ?? '보스 성역'}</em>
              </span>
              <span className="lv-chip">LV {hud.level}</span>
            </div>

            {hud.bossMax === 0 && (
              <div className="stage-progress" aria-hidden="true">
                <span style={{ width: `${hud.stageProgress * 100}%` }} />
              </div>
            )}
          </div>
        )}

        {hud.banner && screen === 'running' && (
          <div className="banner" key={hud.banner + hud.bannerSub} aria-live="polite">
            <div className={`banner-main ${hud.banner === 'WARNING' ? 'warn' : ''}`}>{hud.banner}</div>
            {hud.bannerSub && <div className="banner-sub">{hud.bannerSub}</div>}
          </div>
        )}

        {screen === 'title' && (
          <div className="screen title-screen">
            <div className="title-mark">
              <span className="title-kicker">ROGUELIKE SHOOTER</span>
              <h1 className="title-logo">
                SPACE<span>PICK</span>
              </h1>
              <p className="title-ko">스페이스픽</p>
              <p className="title-desc">
                3개의 성계를 돌파하고 보스를 격파하세요.
                <br />
                100점마다 강화 카드로 함선을 키웁니다.
              </p>
            </div>

            <div className="best-card">
              <span>최고 점수</span>
              <strong>{hud.best.toLocaleString('ko-KR')}</strong>
            </div>

            <button className="primary-btn start-btn" onClick={start}>
              <span className="btn-glow" aria-hidden="true" />
              게임 시작
            </button>

            <div className="guide">
              <div className="guide-row">
                <span className="guide-icon">✈️</span>
                <div>
                  <b>드래그로 이동</b>
                  <p>화면을 끌면 함선이 따라옵니다 · 사격은 자동</p>
                </div>
              </div>
              <div className="weapons">
                <div className="weapon">
                  <span className="w-icon laser" />
                  <b>레이저</b>
                  <p>0.2초마다 직선 연사</p>
                </div>
                <div className="weapon">
                  <span className="w-icon missile" />
                  <b>유도탄</b>
                  <p>가장 가까운 적 추적</p>
                </div>
                <div className="weapon">
                  <span className="w-icon shield" />
                  <b>궤도 방패</b>
                  <p>주위를 돌며 적 제거</p>
                </div>
              </div>
            </div>

            <p className="title-foot">STAGE 1 · 2 · 3 → BOSS · 최고 기록은 이 기기에 저장됩니다</p>
          </div>
        )}

        {screen === 'upgrade' && (
          <div className="screen overlay upgrade-screen">
            <div className="levelup-head">
              <span className="levelup-kicker">SCORE {hud.score.toLocaleString('ko-KR')}</span>
              <h2>LEVEL UP!</h2>
              <p>강화 카드 1개를 선택하세요 · 게임은 잠시 멈춰 있습니다</p>
            </div>
            <div className="cards">
              {choices.map((u) => (
                <button
                  key={u.id}
                  className="card"
                  style={{ ['--accent' as string]: u.color }}
                  onClick={() => pickUpgrade(u.id)}
                >
                  <span className="card-icon">{u.icon}</span>
                  <span className="card-name">{u.name}</span>
                  <span className="card-desc">{u.desc}</span>
                  <span className="card-pick">선택</span>
                </button>
              ))}
            </div>
            <p className="upgrade-foot">LV {hud.level} · 다음 강화까지 {100 - (hud.score % 100)}점</p>
          </div>
        )}

        {screen === 'paused' && (
          <div className="screen overlay pause-screen">
            <h2 className="overlay-title">PAUSED</h2>
            <p className="overlay-sub">잠시 숨을 고르는 중</p>
            <div className="overlay-btns">
              <button className="primary-btn" onClick={resume}>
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
              STAGE {result.stage} · LV {result.level} 도달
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
            <div className="end-mark clear">STAGE CLEAR</div>
            <p className="end-stage">보스 함선 격파! 우주가 평화를 되찾았습니다</p>
            <div className="result-box">
              <div className="result-row">
                <span>최종 점수</span>
                <strong>{result.score.toLocaleString('ko-KR')}</strong>
              </div>
              <div className="result-row">
                <span>최고 점수</span>
                <strong>{result.best.toLocaleString('ko-KR')}</strong>
              </div>
              {result.newBest && <div className="new-best">NEW RECORD! 🏆</div>}
            </div>
            <div className="overlay-btns">
              <button className="primary-btn" onClick={restart}>
                한 번 더
              </button>
              <button className="ghost-btn" onClick={home}>
                타이틀로
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
