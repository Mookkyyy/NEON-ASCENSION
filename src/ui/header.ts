// En-tête : titre (glitch) et ressources (Flux, Flux/s, Cycles, Fragments).

import { h, setClass, setText, View } from './dom';
import { UI } from './ui';

export function createHeader(ui: UI): View {
  const res = (cls: string, label: string) => {
    const value = h('div.value', null, '0');
    const el = h('div.res.panel', { class: cls }, h('div.label', null, label), value);
    return { el, value };
  };
  const flux = res('flux', '⚡ Flux');
  const rate = res('rate', 'Flux / s');
  const cycles = res('cycles', '◈ Cycles');
  const frag = res('frag', '✦ Fragments');

  const title = h('h1.glitch', { 'data-text': 'NEON ASCENSION' }, 'NEON ASCENSION');
  const brand = h(
    'div.brand',
    {
      onclick: () => {
        // Succès secret : cliquer sur le titre.
        ui.state.stats.titleClicks++;
        title.classList.remove('now');
        void title.offsetWidth;
        title.classList.add('now');
      },
    },
    title,
    h('span.tagline', null, 'NÉO-KYOTO // 2187 // RÉSEAU DES BAS-FONDS'),
  );
  const el = h('header.top', null, brand, h('div.resources', null, flux.el, rate.el, cycles.el, frag.el));

  return {
    el,
    update() {
      const s = ui.state;
      const r = ui.game.rates;
      setText(flux.value, ui.fmt(s.flux));
      setText(rate.value, `${ui.fmt(r.effective)}/s`);
      setText(cycles.value, ui.fmt(s.cycles));
      setText(frag.value, `${ui.fmt(s.fragments, 0)}`);
      setClass(cycles.el, 'locked', s.cycles === 0 && r.cycles === 0);
      setClass(frag.el, 'locked', s.fragmentsEarned === 0);
    },
  };
}
