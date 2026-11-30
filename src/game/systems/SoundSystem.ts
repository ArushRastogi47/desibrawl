import { FighterId, RoundOutcome } from '../types';

const MUTE_STORAGE_KEY = 'desibrawl_muted';
const BGM_STORAGE_KEY = 'desibrawl_bgm';
const BGM_STEP_MS = 115;

// Raag Bhairav-inspired energetic bazaar melody (Hz, 0 = rest)
const BGM_MELODY_HZ = [
  293.66, 0, 349.23, 392.0,
  440.0, 0, 392.0, 349.23,
  311.13, 0, 349.23, 392.0,
  349.23, 311.13, 293.66, 0,
] as const;

const BGM_BASS_HZ = [
  146.83, 0, 0, 146.83,
  0, 0, 174.61, 0,
  155.56, 0, 0, 146.83,
  0, 110.0, 146.83, 0,
] as const;

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

/**
 * Zero-cost procedural Web Audio synthesizer for retro arcade SFX and
 * optional desi-flavoured chiptune background music.
 */
class SoundSystem {
  private _ctx: AudioContext | null = null;
  private _muted: boolean;
  private _bgmEnabled: boolean;
  private _bgmTimerId: number | null = null;
  private _bgmStep = 0;

  constructor() {
    this._muted = SoundSystem._readBool(MUTE_STORAGE_KEY, false);
    this._bgmEnabled = SoundSystem._readBool(BGM_STORAGE_KEY, true);
  }

  private static _readBool(key: string, fallback: boolean): boolean {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return raw === '1';
    } catch {
      return fallback;
    }
  }

  private static _writeBool(key: string, value: boolean): void {
    try {
      window.localStorage.setItem(key, value ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  get muted(): boolean {
    return this._muted;
  }

  get bgmEnabled(): boolean {
    return this._bgmEnabled;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    SoundSystem._writeBool(MUTE_STORAGE_KEY, muted);
    if (muted) {
      this.stopBgm();
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  setBgmEnabled(enabled: boolean): void {
    this._bgmEnabled = enabled;
    SoundSystem._writeBool(BGM_STORAGE_KEY, enabled);
    if (!enabled) {
      this.stopBgm();
    }
  }

  toggleBgm(): boolean {
    this.setBgmEnabled(!this._bgmEnabled);
    return this._bgmEnabled;
  }

  /** Lazily creates and resumes AudioContext on user gesture. */
  unlock(): void {
    const ctx = this._ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  startBgm(): void {
    if (this._muted || !this._bgmEnabled) return;
    if (this._bgmTimerId !== null) return;
    if (typeof window === 'undefined') return;

    this._bgmStep = 0;
    this._bgmTimerId = window.setInterval(() => {
      this._tickBgm();
    }, BGM_STEP_MS);
  }

  stopBgm(): void {
    if (this._bgmTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this._bgmTimerId);
      this._bgmTimerId = null;
    }
  }

  private _tickBgm(): void {
    const ctx = this._ready();
    if (!ctx || !this._bgmEnabled) return;

    const step = this._bgmStep % 16;
    this._bgmStep += 1;

    // Dholak bass pulse
    const bassFreq = BGM_BASS_HZ[step];
    if (bassFreq > 0) {
      this._playTone(ctx, 'triangle', bassFreq, bassFreq * 0.72, 0.09, 0.04);
    }

    // Tabla rim accent on offbeats
    if (step % 4 === 2) {
      this._playNoiseBurst(ctx, 0.025, 2200, 0.018);
    }

    // Sitar/synth lead
    const melFreq = BGM_MELODY_HZ[step];
    if (melFreq > 0) {
      this._playTone(ctx, 'square', melFreq, melFreq * 0.99, 0.095, 0.022);
    }
  }

  private _ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this._ctx) {
      const w = window as AudioWindow;
      const Ctor = window.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return null;
      try {
        this._ctx = new Ctor();
      } catch {
        return null;
      }
    }
    return this._ctx;
  }

  private _ready(): AudioContext | null {
    if (this._muted) return null;
    const ctx = this._ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  }

  playJump(): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playTone(ctx, 'square', 220, 480, 0.09, 0.075);
  }

  playDash(): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playNoiseBurst(ctx, 0.07, 1600, 0.06);
    this._playTone(ctx, 'triangle', 260, 150, 0.07, 0.06);
  }

  playWhoosh(heavy: boolean): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playNoiseBurst(ctx, heavy ? 0.12 : 0.08, heavy ? 900 : 1400, 0.07);
  }

  playSweep(): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playNoiseBurst(ctx, 0.12, 720, 0.08);
    this._playTone(ctx, 'sawtooth', 190, 95, 0.11, 0.06);
  }

  playSpecial(): void {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep dhol/gong impact + shimmering rising arcade flash arpeggio
    this._playTone(ctx, 'triangle', 140, 46, 0.24, 0.2);
    this._playNoteAt(ctx, now, 'square', 440, 0.08, 0.1);
    this._playNoteAt(ctx, now + 0.05, 'square', 659.25, 0.08, 0.11);
    this._playNoteAt(ctx, now + 0.1, 'square', 880.0, 0.12, 0.12);
    this._playNoteAt(ctx, now + 0.15, 'triangle', 1318.5, 0.18, 0.11);
  }

  playSpecialErupt(fighterId: FighterId): void {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (fighterId) {
      case 'raju':
        // Rising dragon uppercut roar
        this._playTone(ctx, 'sawtooth', 210, 740, 0.24, 0.14);
        this._playNoiseBurst(ctx, 0.22, 1900, 0.11);
        break;
      case 'shera':
        // Heavy dholak seismic slam
        this._playTone(ctx, 'triangle', 180, 38, 0.28, 0.22);
        this._playNoiseBurst(ctx, 0.24, 650, 0.15);
        break;
      case 'meera':
        // Twin swift lathi whistle arcs
        this._playNoteAt(ctx, now, 'triangle', 680, 0.09, 0.11);
        this._playNoteAt(ctx, now + 0.07, 'triangle', 960, 0.11, 0.12);
        this._playNoiseBurst(ctx, 0.18, 2400, 0.1);
        break;
      case 'chacha':
        // Kettle steam cyclone hiss + twin chime
        this._playNoiseBurst(ctx, 0.28, 2800, 0.11);
        this._playTone(ctx, 'square', 520, 980, 0.2, 0.09);
        break;
    }
  }

  playHit(heavy: boolean): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playTone(
      ctx,
      'sawtooth',
      heavy ? 180 : 240,
      heavy ? 55 : 80,
      heavy ? 0.14 : 0.1,
      heavy ? 0.16 : 0.12,
    );
    this._playNoiseBurst(ctx, heavy ? 0.11 : 0.07, 1100, heavy ? 0.14 : 0.1);
  }

  playBlock(): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playTone(ctx, 'triangle', 680, 420, 0.08, 0.12);
    this._playTone(ctx, 'square', 980, 620, 0.05, 0.05);
  }

  playCombo(comboCount: number): void {
    if (comboCount < 2) return;
    const ctx = this._ready();
    if (!ctx) return;
    const base = Math.min(880, 440 + comboCount * 80);
    this._playTone(ctx, 'square', base, base * 1.25, 0.09, 0.07);
  }

  playKo(): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playTone(ctx, 'sawtooth', 260, 42, 0.44, 0.22);
    this._playNoiseBurst(ctx, 0.28, 700, 0.18);
  }

  playRoundStart(): void {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playNoteAt(ctx, now, 'square', 440, 0.09, 0.1);
    this._playNoteAt(ctx, now + 0.1, 'square', 660, 0.14, 0.12);
  }

  playTimerTick(): void {
    const ctx = this._ready();
    if (!ctx) return;
    this._playTone(ctx, 'square', 880, 880, 0.05, 0.05);
  }

  playRoundEnd(outcome: RoundOutcome): void {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (outcome === 'win') {
      this._playNoteAt(ctx, now, 'square', 523.25, 0.1, 0.11);
      this._playNoteAt(ctx, now + 0.11, 'square', 659.25, 0.1, 0.11);
      this._playNoteAt(ctx, now + 0.22, 'square', 783.99, 0.22, 0.12);
    } else if (outcome === 'loss') {
      this._playNoteAt(ctx, now, 'sawtooth', 311.13, 0.14, 0.1);
      this._playNoteAt(ctx, now + 0.15, 'sawtooth', 261.63, 0.14, 0.1);
      this._playNoteAt(ctx, now + 0.3, 'sawtooth', 196.0, 0.26, 0.11);
    } else {
      this._playNoteAt(ctx, now, 'triangle', 440, 0.12, 0.1);
      this._playNoteAt(ctx, now + 0.14, 'triangle', 440, 0.18, 0.1);
    }
  }

  private _playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      now + durationSec,
    );

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  private _playNoteAt(
    ctx: AudioContext,
    startTime: number,
    type: OscillatorType,
    freq: number,
    durationSec: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec);
  }

  private _playNoiseBurst(
    ctx: AudioContext,
    durationSec: number,
    cutoffHz: number,
    volume: number,
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + durationSec);
  }
}

export const soundSystem = new SoundSystem();
