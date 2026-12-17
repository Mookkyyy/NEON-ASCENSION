// Onglet Statistiques.

import { formatDuration } from '../../core/format';
import { aiCount } from '../../core/state';
import { h, setText, View } from '../dom';
import { UI } from '../ui';

export function createStatsTab(ui: UI): View {
  const dl = h('dl.stat-list');
  const el = h('div', null, h('div.tab-head', null, h('h2', null, 'Statistiques')), dl);

  const rows: [string, () => string][] = [
    ['Flux gagné au total', () => `${ui.fmt(ui.state.stats.totalFlux)} ⚡`],
    ['Flux gagné cette run', () => `${ui.fmt(ui.state.stats.runFlux)} ⚡`],
    ['Production actuelle', () => `${ui.fmt(ui.game.rates.flux)} ⚡/s`],
    ['Valeur d\'un clic', () => `${ui.fmt(ui.game.rates.clickValue)} ⚡`],
    ['Multiplicateur global', () => `×${ui.fmt(ui.game.rates.globalMult, 2)}`],
    ['Bonus des Fragments', () => `×${ui.fmt(ui.game.rates.fragmentMult, 2)}`],
    ['Bonus des succès', () => `×${ui.fmt(ui.game.rates.achievementMult, 2)}`],
    ['Production de Cycles', () => `${ui.fmt(ui.game.rates.cycles, 2)} ◈/s`],
    ['Clics manuels', () => ui.fmt(ui.state.stats.manualClicks, 0)],
    ['Clics du drone', () => ui.fmt(ui.state.stats.autoClicks, 0)],
    ['Générateurs achetés (total)', () => ui.fmt(ui.state.stats.generatorsBought, 0)],
    ['IA gestionnaires assignées', () => `${aiCount(ui.state)}/10`],
    ['Durée de la run', () => formatDuration(ui.state.stats.runTime)],
    ['Temps de jeu total', () => formatDuration(ui.state.stats.totalTime)],
    ['Singularités', () => String(ui.state.stats.prestiges)],
    ['Fragments gagnés au total', () => `${ui.fmt(ui.state.fragmentsEarned, 0)} ✦`],
    ['Meilleur gain de Singularité', () => `${ui.state.stats.bestPrestigeGain} ✦`],
    ['Singularité la plus rapide', () => (ui.state.stats.fastestPrestige ? formatDuration(ui.state.stats.fastestPrestige) : '—')],
    ['Règles de script déclenchées', () => ui.fmt(ui.state.stats.ruleFires, 0)],
    ['Plus longue absence', () => (ui.state.stats.longestOffline ? formatDuration(ui.state.stats.longestOffline) : '—')],
  ];
  const values = rows.map(([label, get]) => {
    const dd = h('dd');
    dl.append(h('div', null, h('dt', null, label), dd));
    return () => setText(dd, get());
  });

  return { el, update: () => values.forEach((f) => f()) };
}
