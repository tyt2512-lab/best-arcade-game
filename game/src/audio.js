// VOID HARVEST — synthesised sound effects. No audio files are shipped: every
// sound is an oscillator or filtered noise burst built with WebAudio, so the game
// loads nothing over the network and works from static files alone.
export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  // The AudioContext is created on the first user gesture; browsers forbid
  // starting one before that, and screenshot mode never gestures at all.
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return false;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.context.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone({ frequency, endFrequency, duration, type = 'sine', volume = 0.5, delay = 0 }) {
    if (!this.ensure() || this.muted) return;
    try {
      const now = this.context.currentTime + delay;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      if (endFrequency !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  noise({ duration, volume = 0.5, lowpass = 1200, delay = 0 }) {
    if (!this.ensure() || this.muted) return;
    try {
      const now = this.context.currentTime + delay;
      const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  shoot() {
    this.tone({ frequency: 880, endFrequency: 220, duration: 0.08, type: 'square', volume: 0.12 });
  }

  explosion(big = false) {
    this.noise({ duration: big ? 0.5 : 0.28, volume: big ? 0.6 : 0.4, lowpass: big ? 900 : 1600 });
    this.tone({ frequency: big ? 160 : 220, endFrequency: 40, duration: big ? 0.45 : 0.25, type: 'sawtooth', volume: 0.3 });
  }

  pickup(multiplier) {
    const base = 520 + Math.min(multiplier, 8) * 60;
    this.tone({ frequency: base, duration: 0.09, type: 'sine', volume: 0.3 });
    this.tone({ frequency: base * 1.5, duration: 0.12, type: 'sine', volume: 0.22, delay: 0.05 });
  }

  dash() {
    this.noise({ duration: 0.18, volume: 0.25, lowpass: 3200 });
  }

  hurt() {
    this.tone({ frequency: 300, endFrequency: 60, duration: 0.4, type: 'sawtooth', volume: 0.45 });
    this.noise({ duration: 0.3, volume: 0.35, lowpass: 800 });
  }

  waveHorn() {
    this.tone({ frequency: 392, duration: 0.16, type: 'triangle', volume: 0.3 });
    this.tone({ frequency: 523, duration: 0.22, type: 'triangle', volume: 0.3, delay: 0.14 });
  }

  gameOver() {
    this.tone({ frequency: 392, duration: 0.3, type: 'triangle', volume: 0.35 });
    this.tone({ frequency: 311, duration: 0.3, type: 'triangle', volume: 0.35, delay: 0.28 });
    this.tone({ frequency: 233, duration: 0.6, type: 'triangle', volume: 0.35, delay: 0.56 });
  }

  nearMiss() {
    this.tone({ frequency: 1200, endFrequency: 1800, duration: 0.07, type: 'sine', volume: 0.15 });
  }
}
