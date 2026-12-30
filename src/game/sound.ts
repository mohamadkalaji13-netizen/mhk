export type MusicMood = 'menu' | 'playing' | 'boss' | 'paused' | 'off';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private musicMuted: boolean;
  private lastLaserTime = 0;

  // Background ambient space music state
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicMood: MusicMood = 'menu';
  private musicTimerId: number | null = null;
  private musicStep = 0;

  constructor(initialMuted = false, initialMusicMuted = false) {
    this.muted = initialMuted;
    this.musicMuted = initialMusicMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
    this.syncMusicPlayback();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncMusicPlayback();
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    this.syncMusicPlayback();
    return this.musicMuted;
  }

  public setMusicMood(mood: MusicMood): void {
    if (this.musicMood === mood) return;
    this.musicMood = mood;
    if (mood === 'playing' || mood === 'menu') {
      this.musicStep = 0;
    }
    this.syncMusicPlayback();
  }

  public dispose(): void {
    this.stopMusicTimer();
    if (this.ctx) {
      this.ctx.close().catch(() => {
        // ignore close errors
      });
      this.ctx = null;
      this.musicGain = null;
      this.musicFilter = null;
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (this.muted) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported vibration
    }
  }

  public unlock(): void {
    if (this.muted && this.musicMuted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          this.syncMusicPlayback();
        })
        .catch(() => {
          // Ignore autoplay restrictions before gesture
        });
    } else if (this.ctx && this.ctx.state === 'running') {
      this.syncMusicPlayback();
    }
  }

  private ensureMusicBus(ctx: AudioContext): { gain: GainNode; filter: BiquadFilterNode } {
    if (!this.musicGain || !this.musicFilter) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1050, ctx.currentTime);
      filter.Q.setValueAtTime(0.6, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      filter.connect(gain);
      gain.connect(ctx.destination);
      this.musicFilter = filter;
      this.musicGain = gain;
    }
    return { gain: this.musicGain, filter: this.musicFilter };
  }

  private stopMusicTimer(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private syncMusicPlayback(): void {
    const shouldPlay =
      !this.muted &&
      !this.musicMuted &&
      this.musicMood !== 'off' &&
      this.musicMood !== 'paused';

    if (!this.ctx) return;

    const { gain, filter } = this.ensureMusicBus(this.ctx);
    const now = this.ctx.currentTime;

    if (!shouldPlay || this.ctx.state !== 'running') {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.22);
      if (!shouldPlay) {
        this.stopMusicTimer();
      }
      return;
    }

    const targetGain =
      this.musicMood === 'boss' ? 0.145 : this.musicMood === 'playing' ? 0.13 : 0.095;
    const targetCutoff =
      this.musicMood === 'boss' ? 980 : this.musicMood === 'playing' ? 1280 : 920;

    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(targetGain, now, 0.45);
    filter.frequency.cancelScheduledValues(now);
    filter.frequency.setTargetAtTime(targetCutoff, now, 0.55);

    this.restartMusicScheduler();
  }

  private restartMusicScheduler(): void {
    this.stopMusicTimer();
    const stepMs = this.musicMood === 'boss' ? 280 : this.musicMood === 'playing' ? 320 : 620;
    this.playMusicStep();
    this.musicTimerId = window.setInterval(() => {
      this.playMusicStep();
    }, stepMs);
  }

  private triggerPadChord(ctx: AudioContext, freqs: number[], duration: number, vol: number): void {
    const { filter } = this.ensureMusicBus(ctx);
    const now = ctx.currentTime;

    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      // Subtle detuned shimmer for warm lush space pad texture
      osc.frequency.setValueAtTime(f * (i % 2 === 0 ? 1 : 1.0025), now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol / freqs.length, now + Math.min(0.65, duration * 0.28));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }
  }

  private triggerMusicNote(
    ctx: AudioContext,
    freq: number,
    duration: number,
    vol: number,
    wave: OscillatorType
  ): void {
    const { filter } = this.ensureMusicBus(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(filter);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private playMusicStep(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || this.musicMuted) {
      this.stopMusicTimer();
      return;
    }

    const step = this.musicStep++;

    if (this.musicMood === 'menu') {
      // Calm dreamy space chords (Am9 -> Fmaj7 -> Cmaj7 -> Em7)
      const pads: number[][] = [
        [220.0, 261.63, 329.63, 493.88],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 196.0, 246.94, 293.66],
      ];
      if (step % 8 === 0) {
        this.triggerPadChord(ctx, pads[(step / 8) % pads.length], 5.1, 0.34);
      }
      // Whisper-soft distant starlight chimes
      const chimes = [523.25, 659.25, 783.99, 987.77, 880.0, 659.25];
      if (step % 4 === 2) {
        this.triggerMusicNote(ctx, chimes[(step >> 2) % chimes.length], 1.85, 0.08, 'sine');
      }
      return;
    }

    if (this.musicMood === 'boss') {
      // Subtle heroic minor pulse during Dragon Boss battle (Dm -> Bb -> Gm -> A)
      const bossPads: number[][] = [
        [146.83, 220.0, 261.63, 349.23],
        [116.54, 174.61, 233.08, 293.66],
        [196.0, 233.08, 293.66, 349.23],
        [164.81, 220.0, 277.18, 329.63],
      ];
      const bar = Math.floor(step / 8) % bossPads.length;
      const posInBar = step % 8;
      if (posInBar === 0) {
        this.triggerPadChord(ctx, bossPads[bar], 2.5, 0.36);
      }
      // Warm deep pulse bass on alternating steps
      const bassNotes = [73.42, 58.27, 98.0, 82.41];
      if (posInBar % 2 === 0) {
        this.triggerMusicNote(ctx, bassNotes[bar], 0.32, posInBar === 0 ? 0.3 : 0.2, 'triangle');
      }
      // Tension arpeggio notes
      const chord = bossPads[bar];
      const arpFreq = chord[(posInBar * 3) % chord.length] * 2;
      this.triggerMusicNote(ctx, arpFreq, 0.36, posInBar % 2 === 1 ? 0.1 : 0.065, 'sine');
      return;
    }

    // 'playing': Gentle uplifting deep-space cruise (Am -> F -> C -> G)
    const flightPads: number[][] = [
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 261.63, 329.63],
      [196.0, 246.94, 293.66],
    ];
    const bar = Math.floor(step / 8) % flightPads.length;
    const posInBar = step % 8;

    if (posInBar === 0) {
      this.triggerPadChord(ctx, flightPads[bar], 2.85, 0.34);
    }

    // Soft rhythmic sub-bass heartbeat
    const bassFreqs = [110.0, 87.31, 130.81, 98.0];
    if (posInBar === 0 || posInBar === 4) {
      this.triggerMusicNote(ctx, bassFreqs[bar], 0.48, 0.2, 'sine');
    }

    // Light crystalline arpeggio melody floating above the pads
    const arpPattern = [0, 1, 2, 1, 0, 2, 1, 2];
    const noteBase = flightPads[bar][arpPattern[posInBar]];
    const octave = posInBar === 5 || posInBar === 7 ? 2 : posInBar % 2 === 1 ? 2 : 1;
    this.triggerMusicNote(ctx, noteBase * octave, 0.44, 0.095, 'triangle');
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playStart(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.24);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playLaser(triple = false): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastLaserTime < 0.075) return;
    this.lastLaserTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = triple ? 'sawtooth' : 'triangle';
    const startFreq = triple ? 1120 : 940;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.09);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playRockCrack(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.055);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExplosion(scale: 'small' | 'large' | 'boss' = 'small'): void {
    if (scale === 'boss') this.vibrate([90, 40, 120, 40, 160]);
    else if (scale === 'large') this.vibrate(28);
    else this.vibrate(10);

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = scale === 'boss' ? 0.95 : scale === 'large' ? 0.42 : 0.2;
    const vol = scale === 'boss' ? 0.24 : scale === 'large' ? 0.15 : 0.09;

    // Low boom oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(scale === 'boss' ? 92 : 128, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(scale === 'boss' ? 520 : 380, now);
    lp.frequency.exponentialRampToValueAtTime(60, now + dur);

    oscGain.gain.setValueAtTime(vol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp);
    lp.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Filtered noise roar
    const bufferSize = Math.floor(ctx.sampleRate * Math.min(dur, 0.7));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(scale === 'boss' ? 240 : 420, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + dur * 0.7);
    filter.Q.setValueAtTime(0.7, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.9, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(dur, 0.7));

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  public playBossWarning(): void {
    this.vibrate([50, 60, 50, 60, 80]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.32].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.linearRampToValueAtTime(76, t + 0.24);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playCameraSwitch(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playStar(combo: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const semitones = [0, 2, 4, 7, 9, 12, 14, 16];
    const noteOffset = semitones[Math.min(Math.max(combo - 1, 0), semitones.length - 1)];
    const baseFreq = 523.25 * Math.pow(2, noteOffset / 12);

    const osc = ctx.createOscillator();
    const oscHarmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const hGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, now + 0.09);

    oscHarmonic.type = 'triangle';
    oscHarmonic.frequency.setValueAtTime(baseFreq * 2, now);

    hGain.gain.setValueAtTime(0.038, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    oscHarmonic.connect(hGain);
    hGain.connect(ctx.destination);
    gain.connect(ctx.destination);

    osc.start(now);
    oscHarmonic.start(now);
    osc.stop(now + 0.22);
    oscHarmonic.stop(now + 0.14);
  }

  public playSuperStar(): void {
    this.vibrate(14);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1046.5, 1318.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playNearMiss(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.075);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playSlowMo(): void {
    this.vibrate([12, 20, 18]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.34);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playPowerUp(): void {
    this.vibrate(18);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playShieldBlock(): void {
    this.vibrate(32);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playHit(): void {
    this.vibrate([45, 25, 60]);
    this.playExplosion('large');
  }

  public playWaveUp(): void {
    this.vibrate([15, 25, 15]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25];
    chord.forEach((freq, i) => {
      const start = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playGameOver(): void {
    this.vibrate([70, 40, 120]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 349.23, 293.66, 220];
    notes.forEach((freq, i) => {
      const start = now + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playCoin(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [987.77, 1318.51];
    notes.forEach((freq, i) => {
      const start = now + i * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playMissionComplete(): void {
    this.vibrate([20, 30, 35]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playPurchase(): void {
    this.vibrate(20);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  public playVictory(): void {
    this.vibrate([40, 40, 60, 40, 120]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  public playDragonRoar(): void {
    this.vibrate([80, 40, 120]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep guttural dragon growl
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(108, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.75);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(14, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.75);
    filter.Q.setValueAtTime(1.6, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.82);
    lfo.stop(now + 0.82);
  }

  public playFireBreath(): void {
    this.vibrate([30, 30, 60]);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.95;

    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(860, now + 0.25);
    filter.frequency.exponentialRampToValueAtTime(360, now + dur);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.17, now + 0.14);
    gain.gain.setValueAtTime(0.14, now + 0.62);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }
}
