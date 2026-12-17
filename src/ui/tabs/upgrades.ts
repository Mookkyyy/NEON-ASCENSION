// Onglet Améliorations : achats uniques, triés par prix.

import { availableUpgrades, buyAllUpgrades, buyUpgrade } from '../../core/actions';
import { GENERATORS } from '../../data/generators';
import { UPGRADES, UpgradeDef } from '../../data/upgrades';
import { h, Keyed, setClass, setDisabled, setText, View } from '../dom';
import { UI } from '../ui';

export function effectText(u: UpgradeDef): string {
  const e = u.effect;
  switch (e.type) {
    case 'genMult':
      return `${GENERATORS[e.gen].name} ×${e.mult}`;
    case 'globalMult':
      return `Production globale ×${e.mult}`;
    case 'clickAdd':
      return `Clic +${e.value}`;
    case 'clickMult':
      return `Clic ×${e.mult}`;
    case 'clickPct':
      return `Clic +${Math.round(e.value * 100)} % du Flux/s`;
    case 'cycleMult':
      return `Cycles ×${e.mult}`;
  }
}

export function createUpgradesTab(ui: UI): View {
  const buyAll = h('button.btn.small', {
    onclick: () => {
      const n = buyAllUpgrades(ui.state).length;
      ui.acted(n > 0);
    },
  }, 'Tout acheter');
  const grid = h('div.card-grid');
  const empty = h('p.dim', null, 'Aucune amélioration disponible pour l\'instant. Achetez des générateurs pour en débloquer.');
  const boughtCount = h('span');
  const chips = h('div.chips');
  const bought = h('details.bought', null, h('summary', null, 'Installées (', boughtCount, ')'), chips);
  const el = h('div', null, h('div.tab-head', null, h('h2', null, 'Améliorations'), buyAll), empty, grid, bought);

  const cards = new Keyed(grid, () => availableUpgrades(ui.state).map((u) => u.id).join(','), (box) => {
    const ups: (() => void)[] = [];
    for (const u of availableUpgrades(ui.state)) {
      const btn = h('button.btn', {
        onclick: () => ui.acted(buyUpgrade(ui.state, u.id)),
      }, h('span.cost', null, `${ui.fmt(u.cost)} ⚡`));
      const card = h('div.card', null, h('div.title', null, u.name), h('div.effect', null, effectText(u)), h('div.desc', null, u.desc), btn);
      box.append(card);
      ups.push(() => {
        const can = ui.state.flux >= u.cost;
        setDisabled(btn, !can);
        setClass(card, 'affordable', can);
      });
    }
    return () => ups.forEach((f) => f());
  });

  const boughtList = new Keyed(chips, () => String(Object.keys(ui.state.upgrades).length), (box) => {
    for (const u of UPGRADES) if (ui.state.upgrades[u.id]) box.append(h('span.chip', { title: effectText(u) }, u.name));
  });

  return {
    el,
    update() {
      cards.update();
      boughtList.update();
      const avail = grid.childElementCount;
      setClass(empty, 'hidden', avail > 0);
      setDisabled(buyAll, !availableUpgrades(ui.state).some((u) => u.cost <= ui.state.flux));
      setText(boughtCount, Object.keys(ui.state.upgrades).length);
    },
  };
}
