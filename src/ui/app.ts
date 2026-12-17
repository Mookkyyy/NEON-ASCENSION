// Assemblage de l'interface : en-tête, noyau, journal, onglets, notifications.

import { GameEvent } from '../core/context';
import { formatDuration } from '../core/format';
import { OfflineReport } from '../core/offline';
import { TabId, TABS } from '../core/unlocks';
import { ACHIEVEMENTS } from '../data/achievements';
import { createCore } from './core';
import { h, setAttr, setClass, View } from './dom';
import { playSingularity } from './fx/singularity';
import { createHeader } from './header';
import { createJournal } from './journal';
import { createAchievementsTab } from './tabs/achievements';
import { createControlTab } from './tabs/control';
import { createOptionsTab } from './tabs/options';
import { createProductionTab } from './tabs/production';
import { createSingularityTab } from './tabs/singularity';
import { createStatsTab } from './tabs/stats';
import { createTechTab } from './tabs/tech';
import { createUpgradesTab } from './tabs/upgrades';
import { UI } from './ui';

export class App {
  readonly el: HTMLElement;
  private header: View;
  private core: ReturnType<typeof createCore>;
  private journal: View;
  private tabButtons = new Map<TabId, { btn: HTMLButtonElement; dot: HTMLElement }>();
  private views = new Map<TabId, View>();
  private body: HTMLElement;
  private active: TabId = 'production';
  /** Onglets déjà débloqués (pour signaler les nouveaux avec un point jaune). */
  private seenUnlocked = new Set<TabId>();
  private fresh = new Set<TabId>();
  private animating = false;

  constructor(private ui: UI) {
    this.header = createHeader(ui);
    this.core = createCore(ui);
    this.journal = createJournal(ui);
    const nav = h('nav.tabs', { role: 'tablist', 'aria-label': 'Onglets' });
    for (const t of TABS) {
      const dot = h('span.dot.hidden');
      const btn = h('button.tab', { role: 'tab', onclick: () => this.select(t.id) }, t.label, dot);
      nav.append(btn);
      this.tabButtons.set(t.id, { btn, dot });
      if (t.isUnlocked(ui.state)) this.seenUnlocked.add(t.id);
    }
    this.body = h('div.tab-body.panel', { role: 'tabpanel' });
    this.el = h(
      'div.app',
      null,
      this.header.el,
      h('div.layout', null, h('aside.left', null, this.core.el, this.journal.el), h('main.main', null, nav, this.body)),
    );
    ui.game.onEvent((e) => this.onEvent(e));
    this.select('production');
  }

  private createView(id: TabId): View {
    const ui = this.ui;
    switch (id) {
      case 'production':
        return createProductionTab(ui);
      case 'upgrades':
        return createUpgradesTab(ui);
      case 'control':
        return createControlTab(ui);
      case 'singularity':
        return createSingularityTab(ui, (gain) => this.onEvent({ type: 'prestige', gain, auto: false }));
      case 'tech':
        return createTechTab(ui, () => this.views.get('control')?.update());
      case 'achievements':
        return createAchievementsTab(ui);
      case 'stats':
        return createStatsTab(ui);
      case 'options':
        return createOptionsTab(ui);
    }
  }

  select(id: TabId): void {
    this.active = id;
    this.fresh.delete(id);
    this.body.replaceChildren();
    const def = TABS.find((t) => t.id === id)!;
    if (!def.isUnlocked(this.ui.state)) {
      this.body.append(this.deniedView(def.condition));
    } else {
      let v = this.views.get(id);
      if (!v) {
        v = this.createView(id);
        this.views.set(id, v);
      }
      this.body.append(v.el);
      v.update();
    }
  }

  private deniedView(condition: string): HTMLElement {
    const code = `ERR_0x${Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
    return h(
      'div.denied',
      null,
      h('div.big.glitch', { 'data-text': 'ACCÈS REFUSÉ' }, 'ACCÈS REFUSÉ'),
      h('p.dim', null, 'Ce module est verrouillé par le pare-feu de la mégapole.'),
      h('div.cond', null, `CONDITION : ${condition}`),
      h('div.code', null, `${code} // Revenez quand vous aurez les autorisations.`),
    );
  }

  private onEvent(e: GameEvent): void {
    const ui = this.ui;
    switch (e.type) {
      case 'achievement': {
        const a = ACHIEVEMENTS.find((x) => x.id === e.id);
        if (a) {
          ui.toast('SUCCÈS DÉBLOQUÉ', `${a.name} (+${Math.round(a.bonus * 100)} %)`);
          ui.sfx.play('achievement');
        }
        break;
      }
      case 'prestige':
        if (!this.animating) {
          this.animating = true;
          ui.sfx.play('singularity');
          // Une Singularité automatique ne doit pas bloquer le jeu : animation plus courte.
          playSingularity(this.el, e.gain, ui.reduced || e.auto).then(() => (this.animating = false));
        }
        // Les Singularités automatiques sont déjà dans le journal (moteur d'automatisation).
        if (!e.auto) ui.game.ctx.journal.push(ui.state.time, 'player', `Singularité : +${e.gain} ✦`);
        ui.game.refresh();
        ui.game.save();
        // Les onglets dépendent de l'état : on les reconstruit.
        this.views.clear();
        this.select(this.active);
        break;
      case 'ruleFired':
      case 'unlock':
        break;
    }
  }

  /** Rendu d'une image : seulement l'onglet actif est mis à jour. */
  render(dt: number): void {
    const s = this.ui.state;
    this.header.update();
    this.core.update();
    this.core.frame(dt);
    this.journal.update();
    for (const t of TABS) {
      const tb = this.tabButtons.get(t.id)!;
      const unlocked = t.isUnlocked(s);
      if (unlocked && !this.seenUnlocked.has(t.id)) {
        this.seenUnlocked.add(t.id);
        this.fresh.add(t.id);
        this.ui.toast('ACCÈS ACCORDÉ', `Nouvel onglet : ${t.label}`, 'magenta');
        this.ui.sfx.play('unlock');
        // L'onglet actif était bloqué : on affiche son contenu.
        if (t.id === this.active) this.select(t.id);
      }
      setClass(tb.btn, 'locked', !unlocked);
      setClass(tb.btn, 'active', t.id === this.active);
      setAttr(tb.btn, 'aria-selected', t.id === this.active ? 'true' : 'false');
      setClass(tb.dot, 'hidden', !this.fresh.has(t.id));
    }
    const def = TABS.find((t) => t.id === this.active)!;
    if (def.isUnlocked(s)) this.views.get(this.active)?.update();
  }

  showOfflineReport(rep: OfflineReport): void {
    const ui = this.ui;
    const row = (k: string, v: string) => [h('dt', null, k), h('dd', null, v)];
    const capped = rep.simulated < rep.away;
    ui.modal(
      'Rapport de veille',
      [
        h('p.dim', null, `Absence : ${formatDuration(rep.away)}. Vos systèmes ont tourné à ${Math.round(rep.efficiency * 100)} % de rendement.`),
        h('p.yellow', { style: 'font-size:0.85rem', class: capped ? undefined : 'hidden' }, `Plafond atteint : seules ${formatDuration(rep.simulated)} ont été simulées.`),
        h(
          'dl.report',
          null,
          row('Flux récolté', `+${ui.fmt(rep.flux)} ⚡`),
          row('Cycles produits', `+${ui.fmt(rep.cycles)} ◈`),
          row('Générateurs achetés par les IA', ui.fmt(rep.generators, 0)),
          row('Améliorations achetées', ui.fmt(rep.upgrades, 0)),
          rep.prestiges > 0 ? row('Singularités automatiques', String(rep.prestiges)) : null,
          rep.prestiges > 0 ? row('Fragments gagnés', `+${rep.fragments} ✦`) : null,
        ),
        h('p.faint', { style: 'font-size:0.75rem;margin-top:10px' }, `Simulation en ${rep.steps} pas de ${Math.round(rep.simulated / Math.max(1, rep.steps))} s.`),
      ],
      [{ label: 'Reprendre le travail', cls: 'primary' }],
    );
  }
}
