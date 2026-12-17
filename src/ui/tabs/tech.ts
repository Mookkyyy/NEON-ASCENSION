// Onglet Technologies : arbre de bonus permanents, payé en Fragments.

import { buyTech, techCost, techStatus } from '../../core/actions';
import { techLevel } from '../../core/state';
import { BRANCH_NAMES, TECH, TECH_BY_ID, TechBranch } from '../../data/tech';
import { h, setClass, setDisabled, setText, View } from '../dom';
import { UI } from '../ui';

export function createTechTab(ui: UI, onUnlock: () => void): View {
  const cols = h('div.tech-cols');
  const balance = h('span.kv');
  const el = h('div', null, h('div.tab-head', null, h('h2', null, 'Arbre de technologies'), balance), cols);
  const updaters: (() => void)[] = [];

  (Object.keys(BRANCH_NAMES) as TechBranch[]).forEach((branch) => {
    const col = h('div.tech-col', null, h('h3', null, BRANCH_NAMES[branch]));
    cols.append(col);
    for (const t of TECH.filter((x) => x.branch === branch)) {
      const lvl = h('span.lvl');
      const req = h('div.req');
      const btn = h('button.btn.magenta.small', {
        onclick: () => {
          const ok = buyTech(ui.state, t.id);
          ui.acted(ok, 'unlock');
          if (ok) onUnlock();
        },
      });
      const node = h('div.tech-node', null, h('div.name', null, h('span', null, t.name), lvl), h('div.dim', null, t.desc), req, btn);
      col.append(node);
      updaters.push(() => {
        const s = ui.state;
        const st = techStatus(s, t.id);
        const cost = techCost(s, t.id);
        setText(lvl, `${techLevel(s, t.id)}/${t.costs.length}`);
        const reqs: string[] = [];
        if (st === 'locked') {
          for (const r of t.requires ?? []) if (techLevel(s, r) < 1) reqs.push(`Requiert « ${TECH_BY_ID[r].name} »`);
          if ((t.minPrestiges ?? 0) > s.stats.prestiges) reqs.push(`Requiert ${t.minPrestiges} Singularités (${s.stats.prestiges})`);
        }
        setText(req, reqs.join(' · '));
        setClass(node, 'maxed', st === 'maxed');
        setClass(node, 'locked', st === 'locked');
        const afford = st === 'available' && cost !== null && s.fragments >= cost;
        setClass(node, 'afford', afford);
        setClass(btn, 'hidden', st === 'maxed');
        setText(btn, cost === null ? '' : `Acquérir — ${cost} ✦`);
        setDisabled(btn, !afford);
      });
    }
  });

  return {
    el,
    update() {
      setText(balance, `Solde : ${ui.fmt(ui.state.fragments, 0)} ✦`);
      updaters.forEach((f) => f());
    },
  };
}
