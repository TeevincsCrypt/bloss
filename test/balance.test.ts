import QUnit from 'qunit';

import { LOCATIONS } from '../src/core/locations/index.js';
import { SHIFTS } from '../src/core/tuning.js';

import { playBot } from './bot.js';

import type { UpgradeLevels } from '../src/core/heist.js';

/** Wins out of a few bot runs that start at different moments of the security cycle. The full table is tools/balance.ts. */
function wins(targets: string[], shift = 0, upgrades: Partial<UpgradeLevels> = {}, location = LOCATIONS.museum): number {
  let count = 0;
  for (let i = 0; i < 5; i++) if (playBot(targets, { careful: true, shift, upgrades, location, delay: i * 1.7 }).result.success) count++;
  return count;
}

QUnit.module('balance');

QUnit.test('a modest haul is safe', assert => {
  assert.ok(wins(['coin-b', 'necklace-a', 'coin-a']) >= 4);
});

QUnit.test('the relic is dangerous but possible on the first shift with no upgrades', assert => {
  const count = wins(['relic']);
  assert.ok(count >= 1, `${count}/5`);
});

QUnit.test('every place can be robbed and escaped the first time you reach it', assert => {
  const plans: [string[], number][] = [[['coin-a', 'keys', 'cash-a'], 0], [['necklace-a', 'ring'], 1], [['cash-a', 'mask', 'heart'], 2]];
  plans.forEach(([targets, shift]) => {
    const count = wins(targets, shift, shift === 0 ? {} : { boots: 1 }, LOCATIONS[SHIFTS[shift].location]);
    assert.ok(count >= 3, `shift ${shift + 1}: ${count}/5`);
  });
});
