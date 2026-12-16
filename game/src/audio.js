// All sound is synthesised at runtime with WebAudio — no samples, no network, no assets.
// The page creates the context lazily after the first click or key press (autoplay policy).
export class OrreryAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.tickClock = 0;
    this.heartClock = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(this.ctx.destination);
      this.#startDrone();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  toggleMuted() {
    return this.setMuted(!this.muted);
  }

  #startDrone() {
    const c = this.ctx;
    const bus = c.createGain();
    bus.gain.value = 0.05;
    bus.connect(this.master);
    this.droneGain = bus;

    // Low midnight bed: two slightly detuned sines under a gentle low-pass.
    const lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 360;
    lowpass.Q.value = 0.6;
    lowpass.connect(bus);

    const frequencies = [
      [55, 'sine', 0.55],
      [82.41, 'triangle', 0.2],
      [110.4, 'sine', 0.13],
    ];
    for (const [f, type, g] of frequencies) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.value = f;
      gain.gain.value = g;
      osc.connect(gain).connect(lowpass);
      osc.start();
    }

    // A slow LFO makes the room breathe without calling attention to itself.
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(bus.gain);
    lfo.start();
  }

  #noise(duration = 0.12, { type = 'lowpass', frequency = 900, q = 0.8, gain = 0.03, attack = 0.004, slideTo = null } = {}) {
    const c = this.ctx;
    if (!this.noiseBuffer) {
      const len = Math.floor(c.sampleRate * 0.5);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    const src = c.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), c.currentTime + duration);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, c.currentTime);
    env.gain.linearRampToValueAtTime(gain, c.currentTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    src.connect(filter).connect(env).connect(this.master);
    src.start();
    src.stop(c.currentTime + duration + 0.03);
  }

  tone(freq, duration = 0.2, { type = 'sine', gain = 0.05, attack = 0.008, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + duration);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
  }

  click() {
    if (!this.ensure()) return;
    this.tone(660, 0.07, { type: 'triangle', gain: 0.035, slideTo: 880 });
  }

  select() {
    if (!this.ensure()) return;
    this.tone(392, 0.12, { type: 'triangle', gain: 0.04 });
    this.tone(587.33, 0.18, { type: 'sine', gain: 0.035, delay: 0.06 });
  }

  deny() {
    if (!this.ensure()) return;
    this.tone(164.8, 0.14, { type: 'triangle', gain: 0.045, slideTo: 138 });
    this.tone(123.5, 0.2, { type: 'sine', gain: 0.04, delay: 0.08 });
  }

  footstep(mode = 'walk', onCarpet = false) {
    if (!this.ensure() || this.muted) return;
    const soft = onCarpet ? 0.55 : 1;
    const volume = (mode === 'sprint' ? 0.042 : mode === 'creep' ? 0.012 : 0.026) * soft;
    const cutoff = mode === 'creep' ? 360 : mode === 'sprint' ? 880 : 620;
    this.#noise(mode === 'sprint' ? 0.085 : 0.065, { type: 'lowpass', frequency: cutoff, gain: volume, slideTo: 180 });
    if (mode === 'sprint') this.tone(74, 0.055, { type: 'sine', gain: 0.02 });
  }

  pickup() {
    if (!this.ensure()) return;
    const notes = [659.25, 830.61, 987.77, 1318.51];
    notes.forEach((f, i) => this.tone(f, 0.34, { type: 'sine', gain: 0.055 - i * 0.007, delay: i * 0.065 }));
    this.tone(2637, 0.2, { type: 'triangle', gain: 0.018, delay: 0.08 });
  }

  seal() {
    if (!this.ensure()) return;
    [1174.66, 1479.98, 1760].forEach((f, i) => this.tone(f, 0.45, { type: 'sine', gain: 0.035, delay: i * 0.055 }));
    this.tone(880, 0.5, { type: 'sine', gain: 0.022, delay: 0.02 });
  }

  echoThrow() {
    if (!this.ensure()) return;
    this.tone(980, 0.12, { type: 'sine', gain: 0.035, slideTo: 1540 });
  }

  echoLand() {
    if (!this.ensure()) return;
    this.tone(1480, 0.55, { type: 'sine', gain: 0.06 });
    this.tone(2220, 0.36, { type: 'sine', gain: 0.028, delay: 0.012 });
    this.tone(740, 0.22, { type: 'triangle', gain: 0.028 });
    this.#noise(0.08, { type: 'highpass', frequency: 2400, gain: 0.012 });
  }

  suspicious() {
    if (!this.ensure()) return;
    this.tone(392, 0.16, { type: 'triangle', gain: 0.04, slideTo: 440 });
    this.tone(523.25, 0.22, { type: 'sine', gain: 0.035, delay: 0.12, slideTo: 554 });
  }

  noticed() {
    if (!this.ensure()) return;
    this.tone(330, 0.1, { type: 'triangle', gain: 0.03, slideTo: 349.23 });
  }

  alert() {
    if (!this.ensure()) return;
    this.tone(392, 0.22, { type: 'sawtooth', gain: 0.035, slideTo: 523.25 });
    this.tone(523.25, 0.22, { type: 'square', gain: 0.018, slideTo: 659.25, delay: 0.12 });
    this.tone(880, 0.32, { type: 'triangle', gain: 0.04, delay: 0.22 });
  }

  hide() {
    if (!this.ensure()) return;
    this.#noise(0.16, { type: 'lowpass', frequency: 420, gain: 0.04, slideTo: 160 });
  }

  lever(active) {
    if (!this.ensure()) return;
    this.tone(active ? 130.8 : 98, 0.3, { type: 'sawtooth', gain: 0.03, slideTo: active ? 196 : 78 });
    this.tone(active ? 523.25 : 392, 0.4, { type: 'sine', gain: 0.035, delay: 0.1 });
    this.#noise(0.06, { type: 'bandpass', frequency: 1800, gain: 0.035, q: 3 });
  }

  caught() {
    if (!this.ensure()) return;
    this.tone(110, 0.9, { type: 'sawtooth', gain: 0.055, slideTo: 55 });
    this.tone(207.65, 0.6, { type: 'triangle', gain: 0.04, slideTo: 155.56 });
    this.#noise(0.5, { type: 'lowpass', frequency: 500, gain: 0.05, slideTo: 100 });
  }

  victory(stars = 3) {
    if (!this.ensure()) return;
    const progression = [261.63, 329.63, 392, 523.25, 659.25, 783.99];
    progression.forEach((f, i) => {
      this.tone(f, 1.3, { type: 'sine', gain: 0.045 - i * 0.003, delay: i * 0.1 });
      this.tone(f * 2, 0.9, { type: 'triangle', gain: 0.014, delay: i * 0.1 + 0.03 });
    });
    if (stars >= 2) this.tone(1046.5, 1.6, { type: 'sine', gain: 0.035, delay: 0.72 });
    if (stars >= 3) this.tone(1318.51, 1.6, { type: 'sine', gain: 0.03, delay: 0.88 });
    this.tone(65.41, 1.8, { type: 'sine', gain: 0.07 });
  }

  /** Soft clock tick while exploring; a quicker pulse when wardens are suspicious or hunting. */
  tick(dt, tension = 0) {
    if (!this.ctx || this.muted) return;
    this.tickClock += dt;
    const interval = tension > 0 ? 0.46 : 0.92;
    if (this.tickClock >= interval) {
      this.tickClock %= interval;
      const g = tension > 0 ? 0.018 : 0.012;
      this.#noise(0.028, { type: 'bandpass', frequency: tension > 0 ? 1800 : 1350, q: 5, gain: g });
    }
    if (tension >= 2) {
      this.heartClock += dt;
      if (this.heartClock >= 0.42) {
        this.heartClock = 0;
        this.tone(58, 0.12, { type: 'sine', gain: 0.05, slideTo: 44 });
        this.tone(52, 0.1, { type: 'sine', gain: 0.034, slideTo: 40, delay: 0.16 });
      }
    } else {
      this.heartClock = 0;
    }
  }
}
