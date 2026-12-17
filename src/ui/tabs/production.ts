// Onglet Production : les 10 générateurs, achat x1 / x10 / x100 / Max.

import { buyGenerator, isGeneratorVisible, purchasePreview } from '../../core/actions';
import { milestonesReached, nextMilestone, previousMilestone } from '../../core/formulas';
import { milestoneBase } from '../../core/production';
import { BuyAmount } from '../../core/state';
import { GENERATORS } from '../../data/generators';
import { h, Keyed, setClass, setDisabled, setStyle, setText, View } from '../dom';
import { UI } from '../ui';

const AMOUNTS: { v: BuyAmount; label: string }[] = [
  { v: 1, label: 'x1' },
  { v: 10, label: 'x10' },
  { v: 100, label: 'x100' },
  { v: 'max', label: 'MAX' },
];

export function createProductionTab(ui: UI): View {
  const seg = h('div.seg', { role: 'group', 'aria-label': 'Quantité à acheter' });
  const segBtns = AMOUNTS.map((a) => {
    const b = h('button', {
      onclick: () => {
        ui.state.options.buyAmount = a.v;
      },
    }, a.label);
    seg.append(b);
    return { b, v: a.v };
  });

  const list = h('div.gen-list');
  const head = h('div.tab-head', null, h('h2', null, 'Générateurs'), h('div.row-inline', null, h('span.hint', null, 'Acheter :'), seg));
  const el = h('div', null, head, list);

  // Nombre de générateurs visibles = clé de structure : on reconstruit quand un nouveau palier apparaît.
  const visibleCount = () => GENERATORS.filter((_, i) => isGeneratorVisible(ui.state, i)).length;

  const rows = new Keyed(list, () => String(visibleCount()), (box) => {
    const n = visibleCount();
    const updaters: (() => void)[] = [];
    for (let i = 0; i < n; i++) updaters.push(buildRow(box, i));
    if (n < GENERATORS.length) {
      box.append(
        h(
          'div.gen-row.teaser',
          null,
          h('div.gen-icon', null, '?'),
          h('div', null, h('div.gen-name', null, 'SIGNAL NON IDENTIFIÉ'), h('div.gen-desc', null, `Achetez un ${GENERATORS[n - 1].name} pour décrypter le palier suivant.`)),
        ),
      );
    }
    return () => updaters.forEach((u) => u());
  });

  function buildRow(box: HTMLElement, i: number): () => void {
    const g = GENERATORS[i];
    const owned = h('span.owned');
    const aiBadge = h('span.badge.ai', null, 'IA');
    const multBadge = h('span.badge.mult');
    const stats = h('div.gen-stats');
    const barFill = h('div.bar-fill');
    const msLabel = h('div.gen-stats');
    const btnLabel = h('span');
    const btnCost = h('span.cost');
    const btn = h('button.btn.gen-buy', {
      onclick: () => {
        const amt = ui.state.options.buyAmount;
        const n = buyGenerator(ui.state, i, amt);
        ui.acted(n > 0);
      },
    }, btnLabel, btnCost);
    const row = h(
      'div.gen-row',
      null,
      h('div.gen-icon', { 'aria-hidden': 'true' }, g.glyph, owned),
      h(
        'div',
        null,
        h('div.gen-name', null, g.name, aiBadge, multBadge),
        h('div.gen-desc', null, g.desc),
        stats,
        h('div.bar', null, barFill),
        msLabel,
      ),
      btn,
    );
    box.append(row);

    return () => {
      const s = ui.state;
      const st = s.generators[i];
      const r = ui.game.rates;
      setText(owned, st.owned);
      setClass(aiBadge, 'hidden', !st.ai);
      const ms = milestonesReached(st.owned);
      setClass(multBadge, 'hidden', ms === 0);
      setText(multBadge, `paliers ×${ui.fmt(Math.pow(milestoneBase(s), ms))}`);
      const each = g.baseProd * r.genMult[i];
      const share = r.flux > 0 ? (r.genProd[i] / r.flux) * 100 : 0;
      setText(stats, `${ui.fmt(each)}/s chacun · ${ui.fmt(r.genProd[i])}/s au total · ${share.toFixed(1)} %`);
      const next = nextMilestone(st.owned);
      const prev = previousMilestone(st.owned);
      setStyle(barFill, 'width', `${(((st.owned - prev) / (next - prev)) * 100).toFixed(1)}%`);
      setText(msLabel, `Prochain palier : ${st.owned}/${next} → production ×${milestoneBase(s)}`);

      const amt = s.options.buyAmount;
      const p = purchasePreview(s, i, amt);
      const can = p.count > 0 && p.cost <= s.flux;
      setText(btnLabel, amt === 'max' ? `Acheter ×${p.count}` : `Acheter ×${p.count}`);
      setText(btnCost, `${ui.fmt(p.cost)} ⚡`);
      setDisabled(btn, !can);
      setClass(row, 'affordable', can);
    };
  }

  return {
    el,
    update() {
      for (const b of segBtns) setClass(b.b, 'on', ui.state.options.buyAmount === b.v);
      rows.update();
    },
  };
}
