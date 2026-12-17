// Onglet Singularité : aperçu en direct du gain et bouton de prestige.

import { prestige } from '../../core/actions';
import { formatDuration } from '../../core/format';
import { fluxForNextFragment, prestigeGain } from '../../core/prestige';
import { FRAGMENT_BONUS } from '../../core/production';
import { h, setDisabled, setText, View } from '../dom';
import { UI } from '../ui';

export function createSingularityTab(ui: UI, onPrestige: (gain: number) => void): View {
  const box = (label: string) => {
    const value = h('div.value');
    const sub = h('div.sub');
    return { el: h('div.stat-box', null, h('div.label', null, label), value, sub), value, sub };
  };
  const gain = box('Gain si Singularité maintenant');
  const bonus = box('Bonus actuel des Fragments');
  const run = box('Run en cours');

  const btn = h('button.btn.magenta.big', {
    onclick: () => {
      const g = prestigeGain(ui.state);
      if (g < 1) return ui.sfx.play('deny');
      ui.confirm(
        'Déclencher la Singularité ?',
        `Vous gagnerez ${g} ✦. Flux, Cycles, générateurs, améliorations et IA gestionnaires seront remis à zéro. Les Fragments, technologies, succès et automatisations débloquées sont conservés.`,
        'Effondrer la réalité',
        () => {
          const got = prestige(ui.state);
          if (got > 0) onPrestige(got);
        },
      );
    },
  }, 'Déclencher la Singularité');

  const el = h(
    'div',
    null,
    h('div.tab-head', null, h('h2', null, 'Singularité')),
    h(
      'p.section-desc',
      null,
      'Faites s\'effondrer votre empire sur lui-même pour en extraire des Fragments de Singularité. Chaque Fragment gagné donne +2 % de production pour toujours, et les Fragments se dépensent dans l\'arbre de technologies. Gain = ⌊√(Flux de la run ÷ 10¹²)⌋.',
    ),
    h('div.sing-hero', null, gain.el, bonus.el, run.el),
    btn,
  );

  return {
    el,
    update() {
      const s = ui.state;
      const g = prestigeGain(s);
      setText(gain.value, `+${g} ✦`);
      setText(gain.sub, `Prochain ✦ à ${ui.fmt(fluxForNextFragment(s))} ⚡ de run (actuel : ${ui.fmt(s.stats.runFlux)})`);
      setText(bonus.value, `+${ui.fmt(s.fragmentsEarned * FRAGMENT_BONUS * 100, 0)} %`);
      setText(bonus.sub, `${ui.fmt(s.fragmentsEarned, 0)} ✦ gagnés au total · après : +${ui.fmt((s.fragmentsEarned + g) * FRAGMENT_BONUS * 100, 0)} %`);
      setText(run.value, formatDuration(s.stats.runTime));
      setText(run.sub, `Singularités : ${s.stats.prestiges} · meilleur gain : ${s.stats.bestPrestigeGain} ✦`);
      setDisabled(btn, g < 1);
    },
  };
}
