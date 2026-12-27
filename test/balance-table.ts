/** Plays many bot heists and prints win rates. Usage: npx tsx test/balance-table.ts [scenario...] */
import { playBot } from './bot.js';

import type { UpgradeLevels } from '../src/core/heist.js';

interface Scenario { targets: string[]; shift: number; upgrades: Partial<UpgradeLevels>; careful?: boolean }

const HALF = { boots: 2, cloak: 2, boost: 2, hands: 2 };
const FULL = { boots: 3, cloak: 3, boost: 3, hands: 3, bag: 3 };
const SCENARIOS: Record<string, Scenario> = {
  modest: { targets: ['coin-b', 'necklace-a', 'coin-a'], shift: 0, upgrades: {} },
  reckless: { targets: ['coin-b', 'necklace-a', 'coin-a'], shift: 0, upgrades: {}, careful: false },
  middle: { targets: ['coin-b', 'mask', 'heart'], shift: 0, upgrades: {} },
  greedy: { targets: ['mask', 'heart', 'crown'], shift: 0, upgrades: {} },
  relic: { targets: ['relic'], shift: 0, upgrades: {} },
  relicRush: { targets: ['relic'], shift: 0, upgrades: {}, careful: false },
  relicUpgraded: { targets: ['relic', 'crown'], shift: 0, upgrades: HALF },
  modestLate: { targets: ['coin-b', 'necklace-a', 'coin-a'], shift: 4, upgrades: HALF },
  relicLate: { targets: ['relic', 'crown'], shift: 4, upgrades: HALF },
  relicMaxed: { targets: ['relic', 'crown', 'heart'], shift: 4, upgrades: FULL },
  relicMaxedJam: { targets: ['relic', 'crown', 'heart'], shift: 4, upgrades: { ...FULL, jammer: 3 } },
};
const RUNS = 12;

for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCENARIOS)) {
  const { targets, shift, upgrades, careful = true } = SCENARIOS[name];
  const notes: string[] = [];
  let wins = 0;
  for (let i = 0; i < RUNS; i++) {
    const { result } = playBot(targets, { careful, shift, upgrades, delay: i * 0.9 });
    if (result.success) wins++;
    notes.push(result.success ? `${result.total}@${result.time.toFixed(0)}s` : `X@${result.time.toFixed(0)}s ${result.reason.replace('Caught by ', '')}`);
  }
  console.log(`${name.padEnd(14)} ${String(wins).padStart(2)}/${RUNS}  ${notes.slice(0, 5).join(' | ')}`);
}
