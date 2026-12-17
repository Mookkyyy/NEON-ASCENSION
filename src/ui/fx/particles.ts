// Particules au clic sur le noyau (canvas superposé), en blend additif.

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

const COLORS = ['#00f0ff', '#ff2bd6', '#8a5cff', '#ffffff'];
const MAX_PARTICLES = 220;

export class Particles {
  private ctx: CanvasRenderingContext2D;
  private list: Particle[] = [];
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.floor(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(r.height * this.dpr));
  }

  /** Gerbe de particules en (x, y), coordonnées CSS relatives au canvas. */
  burst(x: number, y: number, count = 10): void {
    for (let i = 0; i < count && this.list.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 180;
      const max = 0.4 + Math.random() * 0.5;
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: max,
        max,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        size: 1 + Math.random() * 2.2,
      });
    }
  }

  get active(): boolean {
    return this.list.length > 0;
  }

  step(dt: number): void {
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width / dpr, this.canvas.height / dpr);
    if (this.list.length === 0) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.list = this.list.filter((p) => p.life > 0);
  }
}
