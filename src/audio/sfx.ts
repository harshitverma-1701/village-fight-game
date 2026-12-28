import { createAudio, AudioManager } from '@pillowfort/web-kit/audio';

export class SoundBank {
  private audio: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;
  private loadedTracks = new Set<string>();
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.36,
      sfxVolume: 0.82,
      muteStorageKey: 'afternoon_panchayat_muted',
      defaultSfxMinGapMs: 28,
    });
  }

  async preload(): Promise<void> {
    try {
      const res = await this.audio.load({
        bgm: 'assets/audio/panchayat_bgm.mp3',
        sasur: 'assets/audio/sasur.mp3',
        dekh: 'assets/audio/dekh.mp3',
        dekh_hit: 'assets/audio/dekh_hit.mp3',
        cow_moo_1: 'assets/audio/cow_moo_1.mp3',
        cow_moo_2: 'assets/audio/cow_moo_2.mp3',
        cowbell_1: 'assets/audio/cowbell_1.mp3',
        cowbell_2: 'assets/audio/cowbell_2.mp3',
      });
      for (const k of res.loaded) {
        this.loadedTracks.add(k);
      }
      this.bgmLoaded = this.loadedTracks.has('bgm');
    } catch {
      this.bgmLoaded = false;
    }
  }

  unlockAndStartBgm(): void {
    this.audio.unlock();
    if (this.bgmLoaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 600 });
    }
  }

  playVoice(key: 'sasur' | 'dekh' | 'dekh_hit'): void {
    if (this.audio.isMuted()) return;
    this.audio.unlock();
    if (this.loadedTracks.has(key)) {
      const gap = key === 'dekh' ? 1200 : 500;
      this.audio.playSfx(key, { volume: 1.0, minGapMs: gap });
    }
  }

  playCowMoo(): void {
    if (this.audio.isMuted()) return;
    const ctx = this.audio.context;
    if (!ctx || ctx.state !== 'running') return;
    const key = Math.random() < 0.55 ? 'cow_moo_1' : 'cow_moo_2';
    if (this.loadedTracks.has(key)) {
      this.audio.playSfx(key, {
        volume: 0.22,
        rate: 0.94 + Math.random() * 0.12,
        minGapMs: 4000,
      });
    } else if (this.audio.sfxGain) {
      this.playFallbackCowMoo(ctx, this.audio.sfxGain, ctx.currentTime);
    }
  }

  playCowbell(): void {
    if (this.audio.isMuted()) return;
    const ctx = this.audio.context;
    if (!ctx || ctx.state !== 'running') return;
    const key = Math.random() < 0.6 ? 'cowbell_1' : 'cowbell_2';
    if (this.loadedTracks.has(key)) {
      this.audio.playSfx(key, {
        volume: 0.16,
        rate: 0.93 + Math.random() * 0.14,
        minGapMs: 2500,
      });
    } else if (this.audio.sfxGain) {
      this.playFallbackCowbell(ctx, this.audio.sfxGain, ctx.currentTime);
    }
  }

  toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.8);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  play(name: string): void {
    if (this.audio.isMuted()) return;
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || ctx.state === 'suspended') return;

    const now = ctx.currentTime;

    switch (name) {
      case 'whoosh_broom':
        // Bristly broom swish
        this.playNoiseSweep(ctx, out, now, 0.16, 1800, 420, 0.3);
        this.playTone(ctx, out, now, 'triangle', 280, 120, 0.12, 0.14);
        break;
      case 'whoosh_bamboo':
        // Snappy bamboo cane whip
        this.playNoiseSweep(ctx, out, now, 0.14, 1100, 260, 0.34);
        this.playTone(ctx, out, now, 'sine', 340, 140, 0.12, 0.2);
        break;
      case 'whoosh_heavy':
        this.playNoiseSweep(ctx, out, now, 0.18, 600, 160, 0.34);
        this.playTone(ctx, out, now, 'triangle', 190, 80, 0.16, 0.22);
        break;
      case 'hit_light':
        this.playNoiseSweep(ctx, out, now, 0.09, 1600, 420, 0.4);
        this.playTone(ctx, out, now, 'triangle', 270, 95, 0.1, 0.36);
        break;
      case 'hit_heavy':
        this.playNoiseSweep(ctx, out, now, 0.16, 1200, 180, 0.52);
        this.playTone(ctx, out, now, 'sawtooth', 175, 44, 0.21, 0.44);
        this.playTone(ctx, out, now, 'sine', 100, 36, 0.24, 0.52);
        break;
      case 'block':
        this.playTone(ctx, out, now, 'square', 620, 280, 0.07, 0.22);
        this.playTone(ctx, out, now, 'triangle', 960, 500, 0.05, 0.24);
        this.playNoiseSweep(ctx, out, now, 0.06, 2200, 800, 0.2);
        break;
      case 'stumble':
        // Funny comic slip/stumble wobble
        this.playTone(ctx, out, now, 'sine', 310, 150, 0.14, 0.18);
        this.playTone(ctx, out, now + 0.07, 'triangle', 180, 260, 0.1, 0.14);
        break;
      case 'door_creak':
        // Funny wooden Panchayat door creaking open then slamming shut!
        this.playDoorCreak(ctx, out, now);
        break;
      case 'lauki_throw':
        // Comedic arc throw boing-whoosh
        this.playTone(ctx, out, now, 'sine', 210, 540, 0.18, 0.28);
        this.playNoiseSweep(ctx, out, now, 0.16, 800, 320, 0.24);
        break;
      case 'lauki_splat':
        // Juicy vegetable splat!
        this.playNoiseSweep(ctx, out, now, 0.22, 1400, 190, 0.55);
        this.playTone(ctx, out, now, 'sawtooth', 260, 55, 0.18, 0.38);
        this.playTone(ctx, out, now + 0.04, 'triangle', 480, 110, 0.14, 0.26);
        break;
      case 'cooker_whistle':
        // Iconic shrill Indian pressure cooker whistle ("seeti")!
        this.playCookerWhistle(ctx, out, now);
        break;
      case 'steam_burst':
        // Explosive steam hiss + metallic cooker clank
        this.playNoiseSweep(ctx, out, now, 0.42, 3400, 900, 0.52);
        this.playTone(ctx, out, now, 'square', 520, 160, 0.14, 0.24);
        this.playTone(ctx, out, now, 'sine', 130, 42, 0.26, 0.44);
        break;
      case 'super':
        this.playTone(ctx, out, now, 'sawtooth', 220, 620, 0.26, 0.26);
        this.playTone(ctx, out, now, 'sine', 440, 820, 0.3, 0.28);
        break;
      case 'bell':
        this.playBellStrike(ctx, out, now, 0.34);
        this.playBellStrike(ctx, out, now + 0.18, 0.3);
        break;
      case 'ko':
        this.playTone(ctx, out, now, 'sine', 135, 36, 0.65, 0.58);
        this.playBellStrike(ctx, out, now + 0.04, 0.4);
        this.playNoiseSweep(ctx, out, now, 0.35, 900, 120, 0.38);
        break;
      case 'jump':
        this.playTone(ctx, out, now, 'sine', 190, 360, 0.1, 0.16);
        break;
      case 'land':
        this.playNoiseSweep(ctx, out, now, 0.07, 360, 110, 0.18);
        break;
      case 'ui':
        this.playTone(ctx, out, now, 'triangle', 520, 760, 0.07, 0.22);
        break;
    }
  }

  private playDoorCreak(ctx: AudioContext, out: GainNode, start: number): void {
    // Warbly rusty hinge creak open (0.0s -> 0.42s) + wooden slam shut (0.85s)
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, start);
    osc.frequency.linearRampToValueAtTime(360, start + 0.14);
    osc.frequency.linearRampToValueAtTime(240, start + 0.28);
    osc.frequency.linearRampToValueAtTime(420, start + 0.44);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, start);
    lfoGain.gain.setValueAtTime(38, start);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, start);
    filter.Q.value = 4.2;

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.32, start + 0.05);
    gain.gain.setValueAtTime(0.28, start + 0.36);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.48);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(start);
    lfo.start(start);
    osc.stop(start + 0.5);
    lfo.stop(start + 0.5);

    // Second shorter creak + wooden door slam shut
    this.playTone(ctx, out, start + 0.72, 'sawtooth', 340, 180, 0.16, 0.18);
    this.playNoiseSweep(ctx, out, start + 0.88, 0.1, 480, 90, 0.42);
    this.playTone(ctx, out, start + 0.88, 'sine', 120, 44, 0.12, 0.38);
  }

  private playCookerWhistle(ctx: AudioContext, out: GainNode, start: number): void {
    // High-pitched pressurized steam whistle
    const dur = 0.28;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1950, start);
    osc.frequency.exponentialRampToValueAtTime(2750, start + 0.1);
    osc.frequency.exponentialRampToValueAtTime(2350, start + dur);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(0.24, start + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.02);

    this.playNoiseSweep(ctx, out, start, dur, 3800, 2200, 0.24);
  }

  private playTone(
    ctx: AudioContext,
    out: GainNode,
    start: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    dur: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playNoiseSweep(
    ctx: AudioContext,
    out: GainNode,
    start: number,
    dur: number,
    freqStart: number,
    freqEnd: number,
    peakGain: number
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(freqStart, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  private playBellStrike(ctx: AudioContext, out: GainNode, start: number, peak: number): void {
    const freqs = [780, 1170, 1560, 2110];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, start);
      const amp = peak / (idx + 1.2);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(amp, start + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.55 - idx * 0.08);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  private playFallbackCowMoo(ctx: AudioContext, out: GainNode, start: number): void {
    const dur = 1.4;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, start);
    osc.frequency.linearRampToValueAtTime(142, start + 0.55);
    osc.frequency.linearRampToValueAtTime(104, start + dur);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, start);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.25);
    gain.gain.setValueAtTime(0.095, start + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playFallbackCowbell(ctx: AudioContext, out: GainNode, start: number): void {
    const freqs = [530, 785, 1135];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const amp = 0.075 / (idx + 1.1);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(amp, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.52 - idx * 0.1);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.56);
    });
  }
}
