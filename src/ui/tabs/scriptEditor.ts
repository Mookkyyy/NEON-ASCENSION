// Éditeur visuel du Noyau de scripts : SI [condition] ALORS [action], sans code à écrire.

import { GENERATORS } from '../../data/generators';
import {
  addRule,
  CONDITION_LABELS,
  exportRules,
  importRules,
  measure,
  moveRule,
  removeRule,
  scriptSlots,
} from '../../core/automation/scripts';
import { ConditionType, Rule, RuleAction } from '../../core/state';
import { h, Keyed, setClass, setDisabled, setInputValue, setText, View } from '../dom';
import { toggle, UI } from '../ui';

type ActionType = RuleAction['type'];

const ACTION_LABELS: Record<ActionType, string> = {
  buyGen: 'Acheter',
  buyAllUpgrades: 'Acheter toutes les améliorations abordables',
  toggleBuyer: 'Auto-acheteur',
  prestige: 'Déclencher une Singularité',
};

/** Durée (secondes de jeu) pendant laquelle une règle reste allumée après un déclenchement. */
const FIRE_GLOW = 0.6;

function genSelect(label: string): HTMLSelectElement {
  return h('select', { 'aria-label': label }, GENERATORS.map((g, i) => h('option', { value: i }, g.name)));
}

/** Action par défaut quand on change de type. */
function defaultAction(type: ActionType): RuleAction {
  switch (type) {
    case 'buyGen':
      return { type, gen: 0, amount: 1 };
    case 'toggleBuyer':
      return { type, gen: 0, on: true };
    default:
      return { type };
  }
}

export function createScriptEditor(ui: UI): View {
  const sc = () => ui.state.automation.scripts;
  const slotsInfo = h('span.kv');
  const masterSw = toggle('Noyau actif', () => sc().enabled, (v) => (sc().enabled = v));
  const addBtn = h('button.btn.magenta.small', {
    onclick: () => ui.acted(addRule(ui.state) !== null, 'unlock'),
  }, '+ Nouvelle règle');
  const exportBtn = h('button.btn.small', {
    onclick: () => {
      const ta = h('textarea', { readonly: true, 'aria-label': 'Code des règles' });
      ta.value = exportRules(sc().rules);
      ui.modal('Exporter les règles', [h('p.dim', null, 'Copiez ce code pour sauvegarder ou partager vos règles.'), ta], [
        {
          label: 'Copier',
          cls: 'primary',
          onClick: () => {
            void navigator.clipboard?.writeText(ta.value);
            ui.toast('SCRIPTS', 'Code copié.');
          },
        },
        { label: 'Fermer' },
      ]);
      ta.select();
    },
  }, 'Exporter');
  const importBtn = h('button.btn.small', {
    onclick: () => {
      const ta = h('textarea', { 'aria-label': 'Code à importer', placeholder: 'Collez un code de règles…' });
      const err = h('p.red');
      ui.modal('Importer des règles', [h('p.dim', null, 'Les règles actuelles seront remplacées.'), ta, err], [
        { label: 'Annuler' },
        {
          label: 'Importer',
          cls: 'magenta',
          onClick: () => {
            try {
              const n = importRules(ui.state, ta.value);
              ui.toast('SCRIPTS', `${n} règle(s) importée(s).`, 'magenta');
              return true;
            } catch (e) {
              err.textContent = (e as Error).message;
              return false;
            }
          },
        },
      ]);
    },
  }, 'Importer');

  const list = h('div.rules');
  const el = h('div', null, h('div.row-inline', { style: 'margin-bottom:10px' }, masterSw.el, slotsInfo, addBtn, exportBtn, importBtn), list);

  // Structure : identifiants et types des règles (les champs affichés en dépendent) + nombre d'emplacements.
  const key = () =>
    `${scriptSlots(ui.state)}|` + sc().rules.map((r) => `${r.id}:${r.cond.type}:${r.action.type}`).join(',');

  const rows = new Keyed(list, key, (box) => {
    const ups: (() => void)[] = [];
    const rules = sc().rules;
    rules.forEach((rule, idx) => ups.push(buildRule(box, rule, idx, rules.length)));
    for (let i = rules.length; i < scriptSlots(ui.state); i++) {
      box.append(h('div.slot-empty', null, `Emplacement R${i + 1} libre`));
    }
    return () => ups.forEach((f) => f());
  });

  function buildRule(box: HTMLElement, rule: Rule, idx: number, count: number): () => void {
    // On relit la règle par identifiant à chaque fois : l'objet peut être remplacé (import).
    const get = () => sc().rules.find((r) => r.id === rule.id) ?? rule;

    const condSel = h(
      'select',
      { 'aria-label': 'Condition' },
      (Object.keys(CONDITION_LABELS) as ConditionType[]).map((c) => h('option', { value: c }, CONDITION_LABELS[c])),
    );
    condSel.addEventListener('change', () => (get().cond.type = condSel.value as ConditionType));
    const condGen = genSelect('Générateur de la condition');
    condGen.addEventListener('change', () => (get().cond.gen = Number(condGen.value)));
    const condVal = h('input', { type: 'number', min: 0, step: 'any', 'aria-label': 'Seuil' });
    condVal.addEventListener('change', () => (get().cond.value = Math.max(0, Number(condVal.value) || 0)));
    const condNow = h('span.faint');

    const actSel = h(
      'select',
      { 'aria-label': 'Action' },
      (Object.keys(ACTION_LABELS) as ActionType[]).map((a) => h('option', { value: a }, ACTION_LABELS[a])),
    );
    actSel.addEventListener('change', () => (get().action = defaultAction(actSel.value as ActionType)));
    const actGen = genSelect('Générateur de l\'action');
    actGen.addEventListener('change', () => {
      const a = get().action;
      if (a.type === 'buyGen' || a.type === 'toggleBuyer') a.gen = Number(actGen.value);
    });
    const amount = h('select', { 'aria-label': 'Quantité' }, h('option', { value: '1' }, 'x1'), h('option', { value: '10' }, 'x10'), h('option', { value: 'max' }, 'max'));
    amount.addEventListener('change', () => {
      const a = get().action;
      if (a.type === 'buyGen') a.amount = amount.value === 'max' ? 'max' : (Number(amount.value) as 1 | 10);
    });
    const onOff = h('select', { 'aria-label': 'Activer ou désactiver' }, h('option', { value: 'on' }, '→ ACTIVER'), h('option', { value: 'off' }, '→ DÉSACTIVER'));
    onOff.addEventListener('change', () => {
      const a = get().action;
      if (a.type === 'toggleBuyer') a.on = onOff.value === 'on';
    });

    const sw = toggle('', () => get().enabled, (v) => (get().enabled = v));
    const up = h('button.btn.small', { 'aria-label': 'Monter', onclick: () => moveRule(ui.state, rule.id, -1) }, '↑');
    const down = h('button.btn.small', { 'aria-label': 'Descendre', onclick: () => moveRule(ui.state, rule.id, 1) }, '↓');
    const del = h('button.btn.danger.small', { 'aria-label': 'Supprimer', onclick: () => removeRule(ui.state, rule.id) }, '✕');
    setDisabled(up, idx === 0);
    setDisabled(down, idx === count - 1);
    const meta = h('div.meta');

    const ct = rule.cond.type;
    const at = rule.action.type;
    const row = h(
      'div.rule',
      null,
      h('div.idx', null, `R${idx + 1}`, h('span.led')),
      h(
        'div.expr',
        null,
        h('span.kw', null, 'SI'),
        condSel,
        ct === 'genOwned' ? condGen : null,
        ct === 'genOwned' ? h('span', null, '≥') : null,
        condVal,
        condNow,
        h('span.kw', null, 'ALORS'),
        actSel,
        at === 'buyGen' ? amount : null,
        at === 'buyGen' || at === 'toggleBuyer' ? actGen : null,
        at === 'toggleBuyer' ? onOff : null,
      ),
      h('div.tools', null, sw.el, up, down, del),
      meta,
    );
    box.append(row);

    return () => {
      const r = get();
      setInputValue(condSel, r.cond.type);
      setInputValue(condGen, String(r.cond.gen));
      setInputValue(condVal, String(r.cond.value));
      setText(condNow, `(actuel : ${ui.fmt(measure(ui.state, r.cond, ui.game.rates.flux), 1)})`);
      setInputValue(actSel, r.action.type);
      if (r.action.type === 'buyGen') {
        setInputValue(actGen, String(r.action.gen));
        setInputValue(amount, String(r.action.amount));
      } else if (r.action.type === 'toggleBuyer') {
        setInputValue(actGen, String(r.action.gen));
        setInputValue(onOff, r.action.on ? 'on' : 'off');
      }
      sw.sync();
      setClass(row, 'disabled', !r.enabled);
      setClass(row, 'fired', ui.state.time - r.lastFired < FIRE_GLOW);
      setText(meta, `Déclenchée ${r.fires} fois`);
    };
  }

  return {
    el,
    update() {
      masterSw.sync();
      const slots = scriptSlots(ui.state);
      setText(slotsInfo, `${sc().rules.length}/${slots} emplacements`);
      setDisabled(addBtn, sc().rules.length >= slots);
      rows.update();
    },
  };
}
