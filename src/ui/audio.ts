// Sons synthétisés avec la Web Audio API. Coupés par défaut (Options → Son).

type SoundName = 'click' | 'buy' | 'unlock' | 'deny' | 'singularity' | 'achievement';

export class Sfx {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastClick = 0;

  constructor(private enabled: () => boolean, private volume: () => number) {}

  private ensure(): AudioContext | null {
    if (!this.enabled()) return null;
    if (!this.ac) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ac = new Ctor();
      this.master = this.ac.createGain();
      this.master.connect(this.ac.destination);
    }
    if (this.ac.state === 'suspended') void this.ac.resume();
    this.master!.gain.value = 0.25 * this.volume();
    return this.ac;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number): void {
    const ac = this.ac!;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  play(name: SoundName): void {
    const ac = this.ensure();
    if (!ac) return;
    switch (name) {
      case 'click': {
        // Limité pour ne pas saturer quand on clique très vite.
        const now = performance.now();
        if (now - this.lastClick < 45) return;
        this.lastClick = now;
        this.tone(880 + Math.random() * 120, 0.06, 'square', 0.12, 0, 440);
        break;
      }
      case 'buy':
        this.tone(520, 0.08, 'triangle', 0.25);
        this.tone(780, 0.1, 'triangle', 0.2, 0.05);
        break;
      case 'unlock':
        [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.16, 'sawtooth', 0.12, i * 0.07));
        break;
      case 'achievement':
        [660, 990].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.25, i * 0.09));
        break;
      case 'deny':
        this.tone(180, 0.12, 'square', 0.12, 0, 120);
        break;
      case 'singularity':
        this.tone(1200, 1.4, 'sawtooth', 0.2, 0, 40);
        this.tone(60, 1.8, 'sine', 0.4, 1.3, 30);
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.18, 1.5 + i * 0.08));
        break;
    }
  }
}
