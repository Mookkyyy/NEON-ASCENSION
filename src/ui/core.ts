// Noyau d'énergie central : clic manuel, particules, nombres flottants, pulsation selon la production.

import { click } from '../core/actions';
import { h, setStyle, setText, View } from './dom';
import { Particles } from './fx/particles';
import { UI } from './ui';

const MAX_FLOATS = 14;

export function createCore(ui: UI): View & { frame(dt: number): void } {
  const canvas = h('canvas.core-fx');
  const heart = h('span.ring.heart');
  const orb = h(
    'button.orb',
    { 'aria-label': 'Récolter du Flux (clic sur le noyau)', type: 'button' },
    h('span.ring.r1'),
    h('span.ring.r2'),
    h('span.ring.r3'),
    heart,
  );
  const stage = h('div.core-stage', null, orb, canvas);
  const clickVal = h('b');
  const valueEl = h('div.core-value', null, 'Clic : ', clickVal);
  const rateEl = h('div.core-rate');
  const clickerEl = h('div.core-value');
  const el = h('section.core-panel.panel', null, h('h2', null, 'Noyau d\'énergie'), stage, valueEl, clickerEl, rateEl);

  let particles: Particles | null = null;
  let floats = 0;

  const doClick = (x: number, y: number) => {
    const gain = click(ui.state, 1, true, ui.game.rates);
    ui.game.refresh();
    ui.sfx.play('click');
    orb.classList.remove('hit');
    void orb.offsetWidth;
    orb.classList.add('hit');
    if (ui.reduced) return;
    particles ??= new Particles(canvas);
    // Le canvas déborde de 40 px autour de la scène.
    particles.burst(x + 40, y + 40, 9);
    if (floats < MAX_FLOATS) {
      floats++;
      const f = h('span.float', { style: `left:${x}px;top:${y - 10}px` }, `+${ui.fmt(gain)}`);
      stage.append(f);
      setTimeout(() => {
        f.remove();
        floats--;
      }, 900);
    }
  };

  orb.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = stage.getBoundingClientRect();
    doClick(e.clientX - r.left, e.clientY - r.top);
  });
  // Clavier (Entrée / Espace) : clic au centre.
  orb.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      const r = stage.getBoundingClientRect();
      doClick(r.width / 2, r.height / 2);
    }
  });
  window.addEventListener('resize', () => particles?.resize());

  return {
    el,
    update() {
      const r = ui.game.rates;
      setText(clickVal, `+${ui.fmt(r.clickValue)} ⚡`);
      setText(clickerEl, r.clickerSpeed > 0 ? `Drone-cliqueur : ${r.clickerSpeed} clics/s` : '');
      setText(rateEl, `${ui.fmt(r.flux)} ⚡/s de production`);
      // Plus la production est forte, plus le noyau pulse vite (2,4 s → 0,45 s).
      const p = Math.max(0.45, 2.4 - 0.16 * Math.log10(r.effective + 1));
      setStyle(el, '--pulse', `${p.toFixed(2)}s`);
    },
    frame(dt: number) {
      if (particles?.active) particles.step(dt);
    },
  };
}
