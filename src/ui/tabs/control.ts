// Onglet Centre de contrôle IA : toutes les automatisations.

import {
  aiCost,
  assignAI,
  buyerSpeedCost,
  canAssignAI,
  canUnlockClicker,
  canUnlockUpgradeBuyer,
  clickerLevelCost,
  setBuyer,
  unlockBuyer,
  unlockClicker,
  unlockUpgradeBuyer,
  upgradeBuyerSpeed,
  upgradeClicker,
} from '../../core/actions';
import { isAutoPrestigeUnlocked } from '../../core/automation/autoPrestige';
import { buyerInterval, isBuyerActive } from '../../core/automation/generatorBuyers';
import { isScriptCoreUnlocked } from '../../core/automation/scripts';
import { prestigeGain } from '../../core/prestige';
import { AutoPrestigeMode, BuyMode } from '../../core/state';
import { AI_MANAGER, CLICKER, GEN_BUYERS, UPGRADE_BUYER } from '../../data/automations';
import { GENERATORS } from '../../data/generators';
import { h, Keyed, setClass, setDisabled, setInputValue, setText, View } from '../dom';
import { toggle, UI } from '../ui';
import { createScriptEditor } from './scriptEditor';

function section(title: string, desc: string): { el: HTMLElement; head: HTMLElement; body: HTMLElement } {
  const head = h('div.section-head', null, h('h2', null, title));
  const body = h('div');
  const el = h('section.section', null, head, h('p.section-desc', null, desc), body);
  return { el, head, body };
}

export function createControlTab(ui: UI): View {
  const el = h('div');
  const updaters: (() => void)[] = [];

  // ------------------------------------------------------------ 1. Drone-cliqueur
  {
    const sec = section(CLICKER.name, CLICKER.desc);
    el.append(sec.el);
    const k = new Keyed(sec.body, () => String(ui.state.automation.clicker.unlocked), (box) => {
      const c = ui.state.automation.clicker;
      if (!c.unlocked) {
        const info = h('span');
        const btn = h('button.btn.primary', { onclick: () => ui.acted(unlockClicker(ui.state), 'unlock') }, `Activer — ${ui.fmt(CLICKER.unlockCost)} ⚡`);
        box.append(h('div.lockbox', null, info, btn));
        return () => {
          const ok = canUnlockClicker(ui.state);
          setText(info, ok ? 'Drone prêt à être déployé.' : `Condition : gagner ${ui.fmt(CLICKER.unlockTotalFlux)} ⚡ au total (${ui.fmt(ui.state.stats.totalFlux)}).`);
          setDisabled(btn, !ok || ui.state.flux < CLICKER.unlockCost);
        };
      }
      const sw = toggle('Actif', () => ui.state.automation.clicker.enabled, (v) => {
        ui.state.automation.clicker.enabled = v;
        ui.game.refresh();
      });
      const speed = h('span.kv');
      const lvlBtn = h('button.btn.violet.small', { onclick: () => ui.acted(upgradeClicker(ui.state)) });
      box.append(h('div.row-inline', null, sw.el, speed, lvlBtn));
      return () => {
        sw.sync();
        const r = ui.game.rates;
        const lvl = ui.state.automation.clicker.level;
        setText(speed, `Vitesse : ${r.clickerSpeed || CLICKER.speeds[lvl]} clics/s (niv. ${lvl + 1}/${CLICKER.speeds.length})${r.clickerSpeed > CLICKER.speeds[lvl] ? ' avec overclock' : ''}`);
        const cost = clickerLevelCost(ui.state);
        setText(lvlBtn, cost === null ? 'Vitesse max' : `Accélérer — ${ui.fmt(cost)} ◈`);
        setDisabled(lvlBtn, cost === null || ui.state.cycles < cost);
      };
    });
    updaters.push(() => k.update());
  }

  // ------------------------------------------------------------ 2. IA gestionnaires
  {
    const sec = section(
      'IA gestionnaires',
      `Une IA par générateur (dès ${AI_MANAGER.ownedRequired} unités). Production du générateur ×${AI_MANAGER.prodMult}, production de Cycles ◈, et accès à son auto-acheteur.`,
    );
    el.append(sec.el);
    const grid = h('div.ai-grid');
    sec.body.append(grid);
    const cards = GENERATORS.map((g, i) => {
      const status = h('div.kv');
      const btn = h('button.btn.small', { onclick: () => ui.acted(assignAI(ui.state, i), 'unlock') });
      const card = h('div.ai-card', null, h('div.ai-name', null, `${AI_MANAGER.names[i]} // ${g.name}`), status, btn);
      grid.append(card);
      return () => {
        const s = ui.state;
        const st = s.generators[i];
        setClass(card, 'on', st.ai);
        setClass(card, 'locked', !st.ai && st.owned < AI_MANAGER.ownedRequired);
        setClass(btn, 'hidden', st.ai);
        if (st.ai) {
          setText(status, `ASSIGNÉE · ×${AI_MANAGER.prodMult} · +${ui.fmt(AI_MANAGER.cyclesPerTier * (i + 1), 2)} ◈/s (base)`);
        } else if (st.owned < AI_MANAGER.ownedRequired) {
          setText(status, `Requiert ${AI_MANAGER.ownedRequired} unités (${st.owned}).`);
        } else {
          setText(status, 'Disponible.');
        }
        setText(btn, `Assigner — ${ui.fmt(aiCost(i))} ⚡`);
        setDisabled(btn, !canAssignAI(s, i) || s.flux < aiCost(i));
      };
    });
    const cyc = h('p.kv');
    sec.body.append(cyc);
    updaters.push(() => {
      cards.forEach((f) => f());
      setText(cyc, `Production de Cycles : ${ui.fmt(ui.game.rates.cycles, 2)} ◈/s`);
    });
  }

  // ------------------------------------------------------------ 3. Auto-acheteurs de générateurs
  {
    const sec = section(
      GEN_BUYERS.name,
      'Achètent les générateurs à votre place. Mode, réserve minimale de Flux et priorité réglables un par un. Une IA doit être assignée au générateur.',
    );
    el.append(sec.el);
    const speedInfo = h('span.kv');
    const speedBtn = h('button.btn.violet.small', { onclick: () => ui.acted(upgradeBuyerSpeed(ui.state)) });
    sec.head.append(h('div.row-inline', null, speedInfo, speedBtn));
    const table = h('div.buyer-table');
    sec.body.append(table);
    const k = new Keyed(table, () => ui.state.generators.map((g, i) => `${g.ai ? 1 : 0}${ui.state.automation.buyers[i].unlocked ? 1 : 0}`).join(''), (box) => {
      const ups: (() => void)[] = [];
      let shown = 0;
      GENERATORS.forEach((g, i) => {
        const s = ui.state;
        const b = s.automation.buyers[i];
        if (!b.unlocked && !s.generators[i].ai) return;
        shown++;
        if (!b.unlocked) {
          const cost = GEN_BUYERS.unlockCost(i);
          const btn = h('button.btn.violet.small', { onclick: () => ui.acted(unlockBuyer(ui.state, i), 'unlock') }, `Débloquer — ${ui.fmt(cost)} ◈`);
          box.append(h('div.buyer-row', null, h('div', null, h('b', null, g.name)), btn));
          ups.push(() => setDisabled(btn, ui.state.cycles < cost));
          return;
        }
        const sw = toggle('', () => ui.state.automation.buyers[i].enabled, (v) => setBuyer(ui.state, i, { enabled: v }));
        const mode = h(
          'select',
          { 'aria-label': `Mode d'achat ${g.name}` },
          h('option', { value: 'x1' }, 'x1'),
          h('option', { value: 'x10' }, 'x10'),
          h('option', { value: 'milestone' }, 'Prochain palier'),
        );
        mode.addEventListener('change', () => setBuyer(ui.state, i, { mode: mode.value as BuyMode }));
        const reserve = h('input', { type: 'range', min: 0, max: Math.round(GEN_BUYERS.maxReserve * 100), step: 5, 'aria-label': `Réserve ${g.name}` });
        const reserveTxt = h('span.kv');
        reserve.addEventListener('input', () => setBuyer(ui.state, i, { reserve: Number(reserve.value) / 100 }));
        const prio = h('input.prio', { type: 'number', min: 1, max: 99, 'aria-label': `Priorité ${g.name}` });
        prio.addEventListener('change', () => setBuyer(ui.state, i, { priority: Number(prio.value) || 1 }));
        const name = h('div', null, h('b', null, g.name));
        const row = h(
          'div.buyer-row',
          null,
          name,
          sw.el,
          h('label', null, h('span.lbl', null, 'Mode'), mode),
          h('label', null, h('span.lbl', null, 'Réserve'), h('span.reserve', null, reserve, reserveTxt)),
          h('label', null, h('span.lbl', null, 'Priorité'), prio),
        );
        box.append(row);
        ups.push(() => {
          const bb = ui.state.automation.buyers[i];
          sw.sync();
          setInputValue(mode, bb.mode);
          setInputValue(reserve, String(Math.round(bb.reserve * 100)));
          setText(reserveTxt, `${Math.round(bb.reserve * 100)} %`);
          setInputValue(prio, String(bb.priority));
          setClass(row, 'inactive', !isBuyerActive(ui.state, i));
        });
      });
      if (shown === 0) {
        box.append(h('div.lockbox', null, 'Assignez une IA gestionnaire à un générateur pour débloquer son auto-acheteur (payé en Cycles ◈).'));
      }
      return () => ups.forEach((f) => f());
    });
    updaters.push(() => {
      k.update();
      const any = ui.state.automation.buyers.some((b) => b.unlocked);
      setClass(speedBtn, 'hidden', !any);
      setClass(speedInfo, 'hidden', !any);
      setText(speedInfo, `Un passage toutes les ${buyerInterval(ui.state)} s`);
      const c = buyerSpeedCost(ui.state);
      setText(speedBtn, c === null ? 'Vitesse max' : `Accélérer — ${ui.fmt(c)} ◈`);
      setDisabled(speedBtn, c === null || ui.state.cycles < c);
    });
  }

  // ------------------------------------------------------------ 4. Auto-acheteur d'améliorations
  {
    const sec = section(UPGRADE_BUYER.name, 'Achète les améliorations disponibles : la moins chère d\'abord, ou la plus rentable (meilleur gain de Flux/s pour le prix).');
    el.append(sec.el);
    const k = new Keyed(sec.body, () => String(ui.state.automation.upgradeBuyer.unlocked), (box) => {
      const ub = () => ui.state.automation.upgradeBuyer;
      if (!ub().unlocked) {
        const info = h('span');
        const btn = h('button.btn.violet', { onclick: () => ui.acted(unlockUpgradeBuyer(ui.state), 'unlock') }, `Débloquer — ${ui.fmt(UPGRADE_BUYER.unlockCost)} ◈`);
        box.append(h('div.lockbox', null, info, btn));
        return () => {
          const ok = canUnlockUpgradeBuyer(ui.state);
          setText(info, ok ? 'Module disponible.' : `Condition : ${UPGRADE_BUYER.aisRequired} IA gestionnaires assignées en même temps.`);
          setDisabled(btn, !ok || ui.state.cycles < UPGRADE_BUYER.unlockCost);
        };
      }
      const sw = toggle('Actif', () => ub().enabled, (v) => (ub().enabled = v));
      const mode = h('select', { 'aria-label': 'Stratégie' }, h('option', { value: 'cheapest' }, 'La moins chère'), h('option', { value: 'roi' }, 'La plus rentable'));
      mode.addEventListener('change', () => (ub().mode = mode.value as 'cheapest' | 'roi'));
      box.append(h('div.row-inline', null, sw.el, h('span.kv', null, 'Stratégie :'), mode));
      return () => {
        sw.sync();
        setInputValue(mode, ub().mode);
      };
    });
    updaters.push(() => k.update());
  }

  // ------------------------------------------------------------ 5. Auto-Singularité
  {
    const sec = section('Auto-Singularité', 'Déclenche une Singularité dès que la condition choisie est remplie (au moins 1 ✦ et 10 s de run).');
    el.append(sec.el);
    const k = new Keyed(sec.body, () => String(isAutoPrestigeUnlocked(ui.state)), (box) => {
      if (!isAutoPrestigeUnlocked(ui.state)) {
        box.append(h('div.lockbox', null, 'Requiert la technologie « Auto-Singularité » (arbre de technologies, 8 ✦).'));
        return;
      }
      const ap = () => ui.state.automation.autoPrestige;
      const sw = toggle('Actif', () => ap().enabled, (v) => (ap().enabled = v));
      const mode = h(
        'select',
        { 'aria-label': 'Condition' },
        h('option', { value: 'gain' }, 'Gain ≥ X ✦'),
        h('option', { value: 'percent' }, 'Gain ≥ X % des ✦ gagnés'),
        h('option', { value: 'time' }, 'Durée de run ≥ X min'),
      );
      mode.addEventListener('change', () => (ap().mode = mode.value as AutoPrestigeMode));
      const val = h('input', { type: 'number', min: 0, step: 1, 'aria-label': 'Valeur X' });
      val.addEventListener('change', () => (ap().value = Math.max(0, Number(val.value) || 0)));
      const now = h('span.kv');
      box.append(h('div.row-inline', null, sw.el, mode, h('span.kv', null, 'X ='), val, now));
      return () => {
        sw.sync();
        setInputValue(mode, ap().mode);
        setInputValue(val, String(ap().value));
        setText(now, `Gain actuel : ${prestigeGain(ui.state)} ✦`);
      };
    });
    updaters.push(() => k.update());
  }

  // ------------------------------------------------------------ 6. Noyau de scripts
  {
    const sec = section('Noyau de scripts', 'Règles SI [condition] ALORS [action], évaluées dans l\'ordre à chaque tick. Une règle s\'allume quand elle se déclenche.');
    el.append(sec.el);
    let editor: View | null = null;
    const k = new Keyed(sec.body, () => String(isScriptCoreUnlocked(ui.state)), (box) => {
      if (!isScriptCoreUnlocked(ui.state)) {
        editor = null;
        box.append(h('div.lockbox', null, 'Requiert 3 Singularités et la technologie « Noyau de scripts » (25 ✦).'));
        return;
      }
      editor = createScriptEditor(ui);
      box.append(editor.el);
      return () => editor?.update();
    });
    updaters.push(() => k.update());
  }

  return {
    el,
    update() {
      updaters.forEach((f) => f());
    },
  };
}
