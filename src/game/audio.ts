/**
 * Web Audio 기반 사운드 엔진 — STAR RAID
 * - 무기별 발사음, 명중·폭발·근접 회피·대시·과부하·보스 부위 파괴음을 오실레이터로 합성
 * - 구역/보스별 칩튠 BGM을 스케줄러로 재생
 * - 음소거 설정은 localStorage에 저장
 */

export type TrackId = 'sector1' | 'sector2' | 'boss' | 'boss2' | 'title';

type Note = number | null;

interface Track {
  bpm: number;
  bass: Note[];
  lead: Note[];
  leadType: OscillatorType;
  bassType: OscillatorType;
  leadGain: number;
  hat: number;
}

const N = {
  A2: 45, C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, B5: 83, C6: 84,
};

const TRACKS: Record<TrackId, Track> = {
  title: {
    bpm: 96,
    bassType: 'triangle',
    leadType: 'triangle',
    leadGain: 0.026,
    hat: 0,
    bass: [
      N.A2, null, null, null, null, null, null, null,
      N.F3 - 12, null, null, null, null, null, null, null,
      N.C3, null, null, null, null, null, null, null,
      N.G3 - 12, null, null, null, null, null, null, null,
    ],
    lead: [
      N.A4, null, null, N.C5, null, null, N.E5, null,
      N.F4, null, null, N.A4, null, null, N.C5, null,
      N.E5, null, null, N.G5, null, null, N.E5, null,
      N.D5, null, null, N.B4, null, null, null, null,
    ],
  },
  sector1: {
    bpm: 120,
    bassType: 'triangle',
    leadType: 'square',
    leadGain: 0.026,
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
  sector2: {
    bpm: 140,
    bassType: 'sawtooth',
    leadType: 'triangle',
    leadGain: 0.032,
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
  boss: {
    bpm: 152,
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
  boss2: {
    bpm: 168,
    bassType: 'sawtooth',
    leadType: 'square',
    leadGain: 0.034,
    hat: 1,
    bass: [
      N.E3, N.E3, N.E3, null, N.E3, N.E3, null, N.E3,
      N.C3, N.C3, null, N.C3, N.D3, N.D3, null, N.D3,
      N.E3, N.E3, N.E3, null, N.E3, N.E3, null, N.E3,
      N.B3 - 24, null, N.B3 - 24, null, N.G3, null, N.F3, null,
    ],
    lead: [
      N.E5, N.G5, N.B5, N.E5, N.D5, N.B4, N.G4, N.B4,
      N.C5, N.E5, N.G5, N.C5, N.B4, N.G4, N.E4, N.G4,
      N.D5, N.F5, N.A5, N.D5, N.C5, N.A4, N.F4, N.A4,
      N.B4, N.D5, N.G5, N.B5, N.A5, N.F5, N.D5, N.B4,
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
  private lastGraze = 0;
  private lastShot = 0;

  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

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
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.8;
    this.sfxBus.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.5;
    this.musicBus.connect(this.master);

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
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, t, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  get currentTrack() {
    return this.track;
  }

  get contextState() {
    return this.ctx ? this.ctx.state : 'none';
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
    let guard = 0;
    while (this.nextTime < ctx.currentTime + 0.15 && guard++ < 32) {
      const i = this.step;
      const b = tr.bass[i % tr.bass.length];
      if (b !== null) this.tone(midiToFreq(b), this.nextTime, stepDur * 1.6, tr.bassType, 0.12, this.musicBus, 520);
      const l = tr.lead[i % tr.lead.length];
      if (l !== null) this.tone(midiToFreq(l), this.nextTime, stepDur * 0.85, tr.leadType, tr.leadGain, this.musicBus);
      if (tr.hat > 0 && i % tr.hat === 0) this.hat(this.nextTime, 0.018);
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
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + 0.012);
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
    osc.frequency.setValueAtTime(Math.max(20, from), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, gain), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(freq: number, dur: number, gain: number, type: BiquadFilterType = 'bandpass', q = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // ---------- SFX ----------

  private get on() {
    return !!this.ctx && !!this.sfxBus && !this.muted;
  }

  /** 무기별 발사음 */
  fire(kind: 'cannon' | 'shotgun' | 'rail' | 'od') {
    if (!this.on || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    if (kind === 'cannon') {
      if (now - this.lastShot < 0.028) return;
      this.lastShot = now;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1240, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.032, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(g).connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (kind === 'shotgun') {
      this.noiseBurst(900, 0.16, 0.1, 'bandpass', 0.9);
      this.sweep(220, 80, 0.14, 'triangle', 0.1, this.sfxBus);
    } else if (kind === 'rail') {
      this.sweep(300, 1500, 0.09, 'sawtooth', 0.05, this.sfxBus);
      this.sweep(1400, 180, 0.3, 'square', 0.09, this.sfxBus);
    } else {
      this.sweep(700, 1900, 0.08, 'square', 0.045, this.sfxBus);
    }
  }

  hit() {
    if (!this.on) return;
    this.noiseBurst(1900, 0.06, 0.035, 'bandpass', 1.2);
  }

  graze() {
    if (!this.on || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGraze < 0.05) return;
    this.lastGraze = now;
    this.tone(1560 + Math.random() * 500, now, 0.07, 'sine', 0.035, this.sfxBus);
  }

  dash() {
    if (!this.on || !this.sfxBus) return;
    this.sweep(900, 220, 0.22, 'triangle', 0.09, this.sfxBus);
    this.noiseBurst(2600, 0.18, 0.05, 'highpass');
  }

  overdrive() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    this.sweep(160, 1800, 0.32, 'sawtooth', 0.1, this.sfxBus);
    [72, 76, 79, 84, 88].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + 0.06 + i * 0.055, 0.6, 'square', 0.05, this.sfxBus!);
    });
    this.noiseBurst(600, 0.4, 0.08, 'lowpass');
  }

  explode(big = false) {
    if (!this.on || !this.sfxBus) return;
    this.noiseBurst(big ? 1400 : 2200, big ? 0.5 : 0.26, big ? 0.26 : 0.11, 'lowpass');
    this.sweep(big ? 180 : 300, 60, big ? 0.5 : 0.22, 'sine', big ? 0.2 : 0.09, this.sfxBus);
  }

  playerHit() {
    if (!this.on || !this.sfxBus) return;
    this.sweep(240, 60, 0.32, 'sawtooth', 0.15, this.sfxBus);
    this.noiseBurst(500, 0.2, 0.09, 'lowpass');
  }

  mineBeep() {
    if (!this.on || !this.ctx || !this.sfxBus) return;
    this.tone(1180, this.ctx.currentTime, 0.05, 'square', 0.02, this.sfxBus);
  }

  mineBlast() {
    if (!this.on || !this.sfxBus) return;
    this.noiseBurst(700, 0.45, 0.2, 'lowpass');
    this.sweep(160, 50, 0.4, 'sine', 0.16, this.sfxBus);
  }

  laserCharge() {
    if (!this.on || !this.sfxBus) return;
    this.sweep(200, 900, 1.05, 'sawtooth', 0.03, this.sfxBus);
  }

  laserFire() {
    if (!this.on || !this.sfxBus) return;
    this.sweep(1600, 300, 0.4, 'sawtooth', 0.1, this.sfxBus);
    this.noiseBurst(3200, 0.3, 0.05, 'highpass');
  }

  partBreak() {
    if (!this.on || !this.sfxBus) return;
    this.noiseBurst(900, 0.7, 0.3, 'lowpass');
    this.sweep(240, 40, 0.7, 'sine', 0.24, this.sfxBus);
    this.tone(70, this.ctx!.currentTime + 0.05, 0.5, 'sawtooth', 0.12, this.sfxBus);
  }

  levelUp() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + i * 0.07, 0.22, 'triangle', 0.11, this.sfxBus!);
    });
  }

  upgradePick() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    this.tone(midiToFreq(79), t0, 0.12, 'square', 0.07, this.sfxBus);
    this.tone(midiToFreq(86), t0 + 0.07, 0.16, 'square', 0.05, this.sfxBus);
  }

  missionClear() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + i * 0.11, 0.4, 'triangle', 0.1, this.sfxBus!);
      this.tone(midiToFreq(m + 12), t0 + i * 0.11, 0.25, 'sine', 0.04, this.sfxBus!);
    });
  }

  missionFail() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    [67, 63, 58].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + i * 0.14, 0.3, 'triangle', 0.09, this.sfxBus!);
    });
  }

  bossWarn() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      this.tone(110, t0 + i * 0.42, 0.3, 'sawtooth', 0.14, this.sfxBus);
      this.tone(116.5, t0 + i * 0.42, 0.3, 'sawtooth', 0.1, this.sfxBus);
    }
    this.sweep(520, 90, 1.1, 'square', 0.07, this.sfxBus);
  }

  clear() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    const melody = [72, 76, 79, 84, 79, 84, 88];
    melody.forEach((m, i) => {
      const t = t0 + i * 0.13;
      this.tone(midiToFreq(m), t, 0.34, 'triangle', 0.13, this.sfxBus!);
      this.tone(midiToFreq(m - 12), t, 0.3, 'square', 0.045, this.sfxBus!);
    });
  }

  gameOver() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime;
    [64, 60, 57, 48].forEach((m, i) => {
      this.tone(midiToFreq(m), t0 + i * 0.18, 0.4, 'triangle', 0.12, this.sfxBus!);
    });
    this.explode(true);
  }

  ui() {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    this.tone(880, this.ctx.currentTime, 0.06, 'sine', 0.04, this.sfxBus);
  }
}
