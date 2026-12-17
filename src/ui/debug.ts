// Mode debug (?debug dans l'URL) : vitesse, ajout de monnaies, déblocage des automatisations, saut de temps.

import { simulateOffline } from '../core/offline';
import { earnFlux } from '../core/actions';
import { TECH } from '../data/tech';
import { h } from './dom';
import { App } from './app';
import { UI } from './ui';

export function isDebug(): boolean {
  return new URLSearchParams(location.search).has('debug');
}

export function mountDebug(ui: UI, app: App): void {
  const g = ui.game;
  const btn = (label: string, fn: () => void) =>
    h('button.btn.small.magenta', {
      onclick: () => {
        fn();
        g.refresh();
      },
    }, label);

  const speedBtns = [1, 10, 100].map((v) =>
    h('button.btn.small', {
      onclick: () => {
        g.speed = v;
        speedBtns.forEach((b, i) => b.classList.toggle('primary', [1, 10, 100][i] === v));
      },
    }, `×${v}`),
  );
  speedBtns[0].classList.add('primary');

  const panel = h(
    'div.debug-panel',
    null,
    h('h3', null, 'DEBUG'),
    h('div.row-inline', null, h('span', null, 'Vitesse'), ...speedBtns),
    h(
      'div.row-inline',
      null,
      btn('+1e6 ⚡', () => earnFlux(g.state, 1e6)),
      btn('×1000 ⚡', () => earnFlux(g.state, Math.max(1000, g.state.flux * 999))),
      btn('+1e12 ⚡', () => earnFlux(g.state, 1e12)),
    ),
    h(
      'div.row-inline',
      null,
      btn('+1000 ◈', () => (g.state.cycles += 1000)),
      btn('+10 ✦', () => {
        g.state.fragments += 10;
        g.state.fragmentsEarned += 10;
      }),
    ),
    h(
      'div.row-inline',
      null,
      btn('Tout débloquer', () => {
        const s = g.state;
        s.stats.totalFlux = Math.max(s.stats.totalFlux, 1e6);
        s.stats.prestiges = Math.max(s.stats.prestiges, 3);
        s.automation.clicker.unlocked = true;
        s.automation.upgradeBuyer.unlocked = true;
        s.generators.forEach((gen, i) => {
          gen.owned = Math.max(gen.owned, 25);
          gen.ai = true;
          s.automation.buyers[i].unlocked = true;
        });
        for (const t of TECH) if (['auto_prestige', 'script_core', 'persistent_ai'].includes(t.id)) s.tech[t.id] = 1;
      }),
      btn('Saut 1 h (hors ligne)', () => {
        const rep = simulateOffline(g.state, 3600, g.ctx);
        app.showOfflineReport(rep);
      }),
    ),
    h('div.row-inline', null, btn('Masquer', () => panel.remove())),
  );
  document.body.append(panel);
  (window as unknown as Record<string, unknown>).__neon = { game: g, ui, app };
}
