/** Plays many bot heists and prints win rates. Usage: npx tsx test/balance-table.ts [scenario...] */
import { LOCATIONS } from '../src/core/locations/index.js';
import { SHIFTS } from '../src/core/tuning.js';

import { playBot } from './bot.js';

import type { UpgradeLevels } from '../src/core/heist.js';
import type { LocationId } from '../src/core/layout.js';

interface Scenario { targets: string[]; shift: number; at?: LocationId; upgrades: Partial<UpgradeLevels>; careful?: boolean }

const HALF = { boots: 2, cloak: 2, boost: 2, hands: 2 };
const FULL = { boots: 3, cloak: 3, boost: 3, hands: 3, bag: 3 };
const ONE = { boots: 1, bag: 1 };
const SCENARIOS: Record<string, Scenario> = {
  prisonModest: { targets: ['coin-a', 'cash-a', 'necklace'], shift: 0, upgrades: {} },
  prisonReckless: { targets: ['coin-a', 'cash-a', 'necklace'], shift: 0, upgrades: {}, careful: false },
  prisonGreedy: { targets: ['coin-b', 'keys', 'mask', 'panther'], shift: 0, upgrades: {} },
  streetModest: { targets: ['necklace-a', 'cash-a'], shift: 1, upgrades: ONE },
  streetReckless: { targets: ['necklace-a', 'cash-a'], shift: 1, upgrades: ONE, careful: false },
  streetGreedy: { targets: ['ring', 'crown', 'cash-c', 'mask'], shift: 1, upgrades: ONE },
  streetTwo: { targets: ['mask', 'cash-c', 'crown'], shift: 1, upgrades: ONE },
  streetUpgraded: { targets: ['ring', 'crown', 'cash-c', 'mask'], shift: 1, upgrades: HALF },
  harbourModest: { targets: ['cash-a', 'mask', 'cash-b'], shift: 2, upgrades: ONE },
  harbourReckless: { targets: ['cash-a', 'mask', 'cash-b'], shift: 2, upgrades: ONE, careful: false },
  harbourGreedy: { targets: ['heart', 'anchor', 'coin-b'], shift: 2, upgrades: ONE },
  museumModest: { targets: ['coin-b', 'necklace-a', 'coin-a'], shift: 3, upgrades: HALF },
  museumRelic: { targets: ['relic'], shift: 3, upgrades: HALF },
  museumRelicRush: { targets: ['relic'], shift: 3, upgrades: HALF, careful: false },
  finaleModest: { targets: ['coin-b', 'necklace-a', 'coin-a'], shift: 4, upgrades: HALF },
  finaleRelic: { targets: ['relic', 'crown'], shift: 4, upgrades: HALF },
  finaleMaxed: { targets: ['relic', 'crown', 'heart'], shift: 4, upgrades: FULL },
  finaleMaxedJam: { targets: ['relic', 'crown', 'heart'], shift: 4, upgrades: { ...FULL, jammer: 3 } },
};
const RUNS = 12;

for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCENARIOS)) {
  const { targets, shift, at, upgrades, careful = true } = SCENARIOS[name];
  const notes: string[] = [];
  let wins = 0;
  for (let i = 0; i < RUNS; i++) {
    const { result } = playBot(targets, { careful, shift, upgrades, location: LOCATIONS[at ?? SHIFTS[shift].location], delay: i * 0.9 });
    if (result.success) wins++;
    notes.push(result.success ? `${result.total}@${result.time.toFixed(0)}s` : `X@${result.time.toFixed(0)}s ${result.reason.replace('Caught by ', '')}`);
  }
  console.log(`${name.padEnd(14)} ${String(wins).padStart(2)}/${RUNS}  ${notes.slice(0, 5).join(' | ')}`);
}
