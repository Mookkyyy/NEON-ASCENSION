// `npm run balance` : affiche les jalons mesurés par le bot (sans assertion).
import { it } from 'vitest';
import { describe, playCampaign, playRun } from './bot';

it('rapport d\'équilibrage', () => {
  const { milestones } = playRun(110 * 60);
  const c = playCampaign(6);
  process.stdout.write(
    `\n=== Première run ===\n${describe(milestones)}\n\n=== Campagne ===\n` +
      `durées des runs (min) : ${c.durations.map((d) => Math.round(d / 60)).join(', ')}\n` +
      `Fragments par run : ${c.gains.join(', ')}\n` +
      `Noyau de scripts débloqué après la Singularité n° ${c.scriptCoreAfter}\n`,
  );
}, 900_000);
