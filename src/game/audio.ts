/**
 * Web Audio 기반 사운드 엔진.
 * - 효과음(레이저·유도탄·피격·폭발·레벨업·보스 등장·클리어)을 오실레이터로 합성
 * - 스테이지마다 다른 칩튠 BGM을 스케줄러로 재생
 * - 음소거 설정은 localStorage에 저장
 */

export type TrackId = 'stage1' | 'stage2' | 'stage3' | 'boss';

type Note = number | null;

interface Track {
  bpm: number;
  bass: Note[];
  lead: Note[];
  leadType: OscillatorType;
  bassType: OscillatorType;
  leadGain: number;
  hat: number; // hi-hat 간격(스텝 단위, 0이면 없음)
}

const N = {
  A2: 45, C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, B5: 83, C6: 84,
};

const TRACKS: Record<TrackId, Track> = {
  // stage 1 — 느긋한 A 마이너, 넓게 뻗는 우주
  stage1: {
    bpm: 118,
    bassType: 'triangle',
    leadType: 'square',
    leadGain: 0.028,
    hat: 2,
    bass: [
      N.A2, null, null, null, N.A2, null, null, null,
      N.F3 - 12, null, null, null, N.F3 - 12, null, null, null,
      N.C3, null, null, null, N.C3, null, null, null,
      N.G3 - 12, null, null, null, N.G3 - 12, null, null, N.B3 - 12,
    ],
    lead: [
      N.A4, null, N.C5, null, N.E5, null, N.C5, null,
      N.F4, null, N.A4, null, N.C5, null, N.A4, null,
      N.C5, null, N.E5, null, N.G5, null, N.E5, null,
      N.B4, null, N.D5, null, N.G5, null, N.D5, null,
    ],
  },
  // stage 2 — 조금 빨라진 D 마이너, 성운 지대
  stage2: {
    bpm: 132,
    bassType: 'sawtooth',
    leadType: 'triangle',
    leadGain: 0.034,
    hat: 2,
    bass: [
      N.D3, null, N.D3, null, N.D3, null, N.A2, null,
      N.F3 - 12, null, N.F3 - 12, null, N.C3, null, N.C3, null,
      N.E3 - 12, null, N.E3 - 12, null, N.E3 - 12, null, N.B3 - 24, null,
      N.C3, null, N.C3, null, N.G3 - 12, null, N.A2, null,
    ],
    lead: [
      N.D5, N.F5, N.A5, N.F5, N.D5, null, N.A4, null,
      N.C5, N.E5, N.G5, N.E5, N.C5, null, N.A4, null,
      N.B4, N.D5, N.F5, N.D5, N.B4, null, N.G4, null,
      N.C5, N.E5, N.G5, N.A5, N.G5, null, N.E5, null,
    ],
  },
  // stage 3 — 급박한 하모닉 마이너, 자폭 지대
  stage3: {
    bpm: 146,
    bassType: 'sawtooth',
    leadType: 'square',
    leadGain: 0.03,
    hat: 1,
    bass: [
      N.E3, null, N.E3, N.E3, null, N.E3, null, N.E3,
      N.C3, null, N.C3, N.C3, null, N.C3, null, N.B3 - 24,
      N.D3, null, N.D3, N.D3, null, N.D3, null, N.D3,
      N.B3 - 24, null, N.B3 - 24, null, N.E3, null, N.G3, null,
    ],
    lead: [
      N.E5, N.G5, N.B5, N.E5, N.D5, N.B4, N.G4, N.B4,
      N.C5, N.E5, N.G5, N.C5, N.B4, N.G4, N.E4, N.G4,
      N.D5, N.F5, N.A5, N.D5, N.C5, N.A4, N.F4, N.A4,
      N.B4, N.D5, N.G5, N.B5, N.A5, N.F5, N.D5, N.B4,
    ],
  },
  // boss — 몰아치는 반음 진행
  boss: {
    bpm: 154,
    bassType: 'sawtooth',
    leadType: 'square',
    leadGain: 0.032,
    hat: 1,
    bass: [
      N.C3, N.C3, null, N.C3, N.C3, null, N.C3, N.C3,
      N.E3 - 12, N.E3 - 12, null, N.E3 - 12, N.E3 - 12, null, N.G3 - 12, N.G3 - 12,
      N.A2, N.A2, null, N.A2, N.A2, null, N.A2, N.A2,
      N.B3 - 24, N.B3 - 24, null, N.B3 - 24, N.E3, null, N.G3, null,
    ],
    lead: [
      N.C5, null, N.D5, N.E5, null, N.G5, N.E5, null,
      N.A4, null, N.B4, N.C5, null, N.E5, N.C5, null,
      N.A4, N.C5, N.E5, N.A5, N.G5, N.E5, N.C5, N.A4,
      N.B4, N.D5, N.G5, N.B5, N.A5, N.G5, N.D5, N.B4,
    ],
  },
};

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const MUTE_KEY = 'spacepick.muted.v1';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private track: TrackId | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;

  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  /** 사용자 제스처 안에서 호출해야 오디오가 열린다. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.55;
    this.musicBus.connect(this.master);

    // 노이즈 버퍼 (폭발·피격·하이햇)
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      /* noop */
    }
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, t, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ---------- BGM ----------

  playTrack(id: TrackId) {
    this.ensure();
    if (!this.ctx) return;
    if (this.track === id && this.timer !== null) return;
    this.stopMusicInternal();
    this.track = id;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(this.schedule, 25);
    this.schedule();
  }

  stopMusic() {
    this.stopMusicInternal();
    this.track = null;
  }

  private stopMusicInternal() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedule = () => {
    const ctx = this.ctx;
    if (!ctx || !this.track || !this.musicBus) return;
    const tr = TRACKS[this.track];
    const stepDur = 60 / tr.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.15) {
      const i = this.step;
      const b = tr.bass[i % tr.bass.length];
      if (b !== null) this.tone(midiToFreq(b), this.nextTime, stepDur * 1.6, tr.bassType, 0.12, this.musicBus, 520);
      const l = tr.lead[i % tr.lead.length];
      if (l !== null) this.tone(midiToFreq(l), this.nextTime, stepDur * 0.85, tr.leadType, tr.leadGain, this.musicBus);
      if (tr.hat > 0 && i % tr.hat === 0) this.hat(this.nextTime, 0.02);
      this.nextTime += stepDur;
      this.step++;
    }
  };

  private hat(time: number, gain: number) {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.musicBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.start(time);
    src.stop(time + 0.06);
  }

  private tone(
    freq: number,
    time: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    dest: AudioNode,
    lowpass?: number,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    let node: AudioNode = osc;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private sweep(from: number, to: number, dur: number, type: OscillatorType, gain: number, dest: AudioNode) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // ---------- SFX ----------

  private get sfxOn() {
    return !!this.ctx && !!this.sfxBus && !this.muted;
  }

  shoot() {
    if (!this.sfxOn || !this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  missile() {
    if (!this.sfxOn || !this.ctx || !this.sfxBus) return;
    this.sweep(620, 240, 0.16, 'triangle', 0.05, this.sfxBus);
  }

  hit() {
    if (!this.sfxOn || !this.ctx || !this.sfxBus || !this.noise) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.08);
  }

  explode(big = false) {
    if (!this.sfxOn || !this.ctx || !this.sfxBus || !this.noise) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(big ? 1600 : 2400, t);
    f.frequency.exponentialRampToValueAtTime(160, t + (big ? 0.5 : 0.26));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(big ? 0.28 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.55 : 0.3));
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + (big ? 0.6 : 0.35));
    this.sweep(big ? 180 : 300, 60, big ? 0.5 : 0.22, 'sine', big ? 0.22 : 0.1, this.sfxBus);
  }

  playerHit() {
    if (!this.sfxOn || !this.ctx || !this.sfxBus) return;
    this.sweep(220, 70, 0.3, 'sawtooth', 0.16, this.sfxBus);
  }

  levelUp() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + i * 0.075, 0.22, 'triangle', 0.12, this.sfxBus!, undefined);
      this.tone(midiToFreq(m + 12), t0 + i * 0.075, 0.16, 'sine', 0.05, this.sfxBus!, undefined);
    });
  }

  upgradePick() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    this.tone(midiToFreq(79), t0, 0.12, 'square', 0.08, this.sfxBus);
    this.tone(midiToFreq(86), t0 + 0.07, 0.16, 'square', 0.06, this.sfxBus);
  }

  bossWarn() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      this.tone(110, t0 + i * 0.42, 0.3, 'sawtooth', 0.14, this.sfxBus);
      this.tone(116.5, t0 + i * 0.42, 0.3, 'sawtooth', 0.1, this.sfxBus);
    }
    this.sweep(520, 90, 1.1, 'square', 0.08, this.sfxBus);
  }

  bossDash() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    this.sweep(900, 120, 0.35, 'sawtooth', 0.1, this.sfxBus);
  }

  clear() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    const melody = [72, 76, 79, 84, 79, 84, 88];
    melody.forEach((m, i) => {
      const t = t0 + i * 0.13;
      this.tone(midiToFreq(m), t, 0.34, 'triangle', 0.14, this.sfxBus!);
      this.tone(midiToFreq(m - 12), t, 0.3, 'square', 0.05, this.sfxBus!);
    });
  }

  gameOver() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    [64, 60, 57, 48].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + i * 0.18, 0.4, 'triangle', 0.13, this.sfxBus!);
    });
    this.explode(true);
  }

  ui() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    this.tone(880, this.ctx.currentTime, 0.06, 'sine', 0.05, this.sfxBus);
  }
}
