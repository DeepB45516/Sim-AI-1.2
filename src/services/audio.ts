/* Procedural Web Audio: no audio files, no network. Separate music/SFX volumes and mute. */
type Sfx = 'click' | 'collect' | 'alarm' | 'success' | 'error' | 'message' | 'ring' | 'step' | 'open' | 'close' | 'notify';

/** Text captions for sounds that carry meaning (shown in the HUD for accessibility). */
export const SFX_CAPTION: Partial<Record<Sfx, string>> = {
  alarm: '[Security alarm]', ring: '[Phone ringing]', message: '[Message received]', success: '[Success chime]', error: '[Warning tone]'
};

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private vol = { music: 0.35, sfx: 0.7, muted: false };
  private tension = 0;
  private lastPlayed: Record<string, number> = {};

  private ensure() {
    if (this.ctx) return this.ctx;
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.ctx.destination);
    this.apply();
    return this.ctx;
  }
  /** Must be called from a user gesture (browsers block autoplay). */
  unlock() { const c = this.ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }
  setVolumes(music: number, sfx: number, muted: boolean) { this.vol = { music, sfx, muted }; this.apply(); }
  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxGain!.gain.setTargetAtTime(this.vol.muted ? 0 : this.vol.sfx * 0.6, t, 0.05);
    this.musicGain!.gain.setTargetAtTime(this.vol.muted ? 0 : this.vol.music * 0.18, t, 0.3);
  }
  setTension(level: number) { this.tension = Math.max(0, Math.min(1, level)); }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.3, when = 0, out?: GainNode, slide?: number) {
    const c = this.ctx!; const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfxGain!); o.start(t); o.stop(t + dur + 0.05);
  }

  play(name: Sfx | string) {
    const c = this.ensure(); if (!c || this.vol.muted) return;
    const now = performance.now();
    if (now - (this.lastPlayed[name] || 0) < 90) return;
    this.lastPlayed[name] = now;
    switch (name) {
      case 'click': this.tone(880, 0.06, 'triangle', 0.12); break;
      case 'step': this.tone(140, 0.05, 'sine', 0.04); break;
      case 'open': this.tone(520, 0.08, 'sine', 0.15); this.tone(780, 0.1, 'sine', 0.12, 0.06); break;
      case 'close': this.tone(700, 0.08, 'sine', 0.12); this.tone(460, 0.1, 'sine', 0.1, 0.06); break;
      case 'collect': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.18, i * 0.07)); break;
      case 'success': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.18, i * 0.09)); break;
      case 'error': this.tone(220, 0.25, 'sawtooth', 0.12); this.tone(180, 0.3, 'sawtooth', 0.1, 0.15); break;
      case 'message': case 'notify': this.tone(988, 0.09, 'sine', 0.18); this.tone(1318, 0.14, 'sine', 0.16, 0.09); break;
      case 'ring': for (let i = 0; i < 2; i++) { this.tone(440, 0.35, 'sine', 0.16, i * 0.45); this.tone(480, 0.35, 'sine', 0.16, i * 0.45); } break;
      case 'alarm': for (let i = 0; i < 3; i++) this.tone(620, 0.28, 'square', 0.09, i * 0.36, undefined, 880); break;
    }
  }

  /** Calm ambient pad that grows more tense while an incident is active. */
  startMusic() {
    const c = this.ensure(); if (!c || this.musicTimer != null) return;
    const calm = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [196, 247, 330]];
    const tense = [[220, 262, 311], [208, 247, 294], [196, 233, 277], [185, 220, 262]];
    let step = 0;
    const play = () => {
      if (!this.ctx) return;
      const set = this.tension > 0.5 ? tense : calm;
      const chord = set[step % set.length];
      chord.forEach((f, i) => this.tone(f / 2, 3.6, 'sine', 0.22, i * 0.02, this.musicGain!));
      if (this.tension > 0.5 && step % 2 === 0) this.tone(55, 0.6, 'triangle', 0.25, 0, this.musicGain!);
      const arp = chord[(step * 2) % 3] * 2;
      this.tone(arp, 0.5, 'triangle', 0.06, 1.2, this.musicGain!);
      step++;
    };
    play();
    this.musicTimer = window.setInterval(play, 3200);
  }
  stopMusic() { if (this.musicTimer != null) { clearInterval(this.musicTimer); this.musicTimer = null; } }
}

export const audio = new AudioEngine();
