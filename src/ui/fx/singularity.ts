// Animation de Singularité : implosion, flash blanc, message, puis retour.

import { h } from '../dom';

export function playSingularity(app: HTMLElement, gain: number, reduced: boolean): Promise<void> {
  return new Promise((resolve) => {
    const glitchText = 'SINGULARITÉ ATTEINTE';
    const overlay = h(
      'div.sing-overlay',
      { role: 'status' },
      h('div.void'),
      h('div.hole'),
      h('div.flash'),
      h(
        'div.msg',
        null,
        h('div.big.glitch.now', { 'data-text': glitchText }, glitchText),
        h('div.gain', null, `+${gain} ✦ Fragments de Singularité`),
        h('div.dim', null, 'Réinitialisation de la réalité locale…'),
      ),
    );
    document.body.append(overlay);
    app.classList.add('imploding');
    const total = reduced ? 900 : 3100;
    setTimeout(() => {
      app.classList.remove('imploding');
      overlay.classList.add('leaving');
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, reduced ? 50 : 600);
    }, total);
  });
}
