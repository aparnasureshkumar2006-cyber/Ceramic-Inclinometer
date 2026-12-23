import { loadMutedPref, saveMutedPref } from './state.js';

export class KilnAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = loadMutedPref();
    this.unlocked = false;
    this.lastGradeTick = 0;
    this.lastChime = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);
      this.unlocked = true;
    } catch {
      // Ignore Web Audio failures gracefully
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    saveMutedPref(this.muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _ready() {
    return this.unlocked && this.ctx && this.master && !this.muted && this.ctx.state === 'running';
  }

  playTone(freq, duration = 0.12, type = 'triangle', gainPeak = 0.16, freqEnd = null) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoiseBurst(duration = 0.18, freq = 900, q = 1.6, gainPeak = 0.2) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  playNodeSelect(idx) {
    this.playTone(340 + idx * 65, 0.09, 'sine', 0.12, 420 + idx * 70);
  }

  playGradeTick(speedRatio) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGradeTick < 0.085) return;
    this.lastGradeTick = now;
    this.playTone(135 + speedRatio * 95, 0.045, 'triangle', 0.045 + speedRatio * 0.03, 95);
  }

  playBalanceChime() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastChime < 0.65) return;
    this.lastChime = now;
    this.playTone(880, 0.22, 'sine', 0.075, 920);
  }

  playTransferClink() {
    this.playTone(580, 0.14, 'triangle', 0.2, 410);
    this.playTone(920, 0.22, 'sine', 0.12, 1180);
  }

  playBumperImpact(intensity = 0.6) {
    this.playTone(165, 0.15, 'triangle', 0.22 * intensity, 78);
    this.playNoiseBurst(0.11, 520, 2.2, 0.14 * intensity);
  }

  playCrackTelegraph() {
    this.playNoiseBurst(0.24, 2100, 3.0, 0.08);
  }

  playCrackSnap() {
    this.playNoiseBurst(0.22, 1450, 1.4, 0.24);
    this.playTone(260, 0.18, 'sawtooth', 0.09, 95);
  }

  playScorch() {
    this.playNoiseBurst(0.16, 1800, 2.5, 0.15);
  }

  playShatter() {
    this.playNoiseBurst(0.42, 1650, 0.9, 0.34);
    this.playTone(420, 0.16, 'triangle', 0.18, 120);
    setTimeout(() => this.playTone(690, 0.12, 'square', 0.09, 260), 45);
    setTimeout(() => this.playTone(290, 0.26, 'sawtooth', 0.12, 85), 90);
  }

  playVictory() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      setTimeout(() => {
        this.playTone(f, 0.55, 'sine', 0.14);
        this.playTone(f * 2, 0.32, 'triangle', 0.05);
      }, idx * 95);
    });
  }
}
