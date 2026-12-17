// Onglet Succès.

import { achievementBonus } from '../../core/production';
import { ACHIEVEMENTS } from '../../data/achievements';
import { h, setClass, setText, View } from '../dom';
import { UI } from '../ui';

export function createAchievementsTab(ui: UI): View {
  const summary = h('span.kv');
  const grid = h('div.ach-grid');
  const el = h('div', null, h('div.tab-head', null, h('h2', null, 'Succès'), summary), grid);

  const cards = ACHIEVEMENTS.map((a) => {
    const name = h('div.name');
    const desc = h('div');
    const card = h('div.ach', null, name, desc, h('div.bonus', null, `+${Math.round(a.bonus * 100)} % de production`));
    grid.append(card);
    return () => {
      const got = !!ui.state.achievements[a.id];
      setClass(card, 'got', got);
      const hidden = a.secret && !got;
      setText(name, hidden ? '??? (secret)' : a.name);
      setText(desc, hidden ? 'Un succès caché. Fouillez un peu.' : a.desc);
    };
  });

  return {
    el,
    update() {
      const n = ACHIEVEMENTS.filter((a) => ui.state.achievements[a.id]).length;
      setText(summary, `${n}/${ACHIEVEMENTS.length} · bonus total +${Math.round(achievementBonus(ui.state) * 100)} %`);
      cards.forEach((f) => f());
    },
  };
}
