// Grille néon en perspective qui défile en fond (canvas). Immobile en mode effets réduits.

export class GridBackground {
  private ctx: CanvasRenderingContext2D;
  private offset = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private last = 0;
  private wasReduced = false;

  constructor(private canvas: HTMLCanvasElement, private isReduced: () => boolean) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.last = -1;
  }

  /** `speed` : vitesse de défilement (augmente un peu avec la production). */
  draw(now: number, speed: number): void {
    const reduced = this.isReduced();
    const first = this.last < 0;
    const dt = first ? 0 : Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (reduced) {
      // Mode réduit : grille immobile, redessinée seulement après un redimensionnement ou un changement de mode.
      if (!first && this.wasReduced) return;
      this.offset = 0;
    } else {
      this.offset = (this.offset + dt * speed) % 1;
    }
    this.wasReduced = reduced;

    const { ctx, w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Dégradé du ciel
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05050c');
    sky.addColorStop(0.55, '#0b0620');
    sky.addColorStop(1, '#14052a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const horizon = h * 0.52;
    // Soleil néon derrière l'horizon
    const sunR = Math.min(w, h) * 0.18;
    const sun = ctx.createRadialGradient(w / 2, horizon, 0, w / 2, horizon, sunR * 2.2);
    sun.addColorStop(0, 'rgba(255, 43, 214, 0.35)');
    sun.addColorStop(0.45, 'rgba(138, 92, 255, 0.12)');
    sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.lineWidth = 1;
    // Lignes horizontales : espacement croissant vers le bas (perspective)
    const rows = 18;
    for (let i = 0; i < rows; i++) {
      const p = (i + this.offset) / rows;
      const y = horizon + Math.pow(p, 2.2) * (h - horizon) * 1.05;
      const a = 0.06 + p * 0.3;
      ctx.strokeStyle = `rgba(0, 240, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Lignes de fuite
    const cols = 26;
    for (let i = -cols; i <= cols; i++) {
      const xBottom = w / 2 + (i / cols) * w * 1.6;
      ctx.strokeStyle = `rgba(255, 43, 214, ${(0.22 - (Math.abs(i) / cols) * 0.14).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(w / 2 + (i / cols) * w * 0.08, horizon);
      ctx.lineTo(xBottom, h);
      ctx.stroke();
    }
    // Ligne d'horizon lumineuse
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}
