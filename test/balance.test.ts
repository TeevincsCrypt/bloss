import QUnit from 'qunit';

import { playBot } from './bot.js';

import type { UpgradeLevels } from '../src/core/heist.js';

/** Wins out of a few bot runs that start at different moments of the security cycle. The full table is tools/balance.ts. */
function wins(targets: string[], shift = 0, upgrades: Partial<UpgradeLevels> = {}): number {
  let count = 0;
  for (let i = 0; i < 5; i++) if (playBot(targets, { careful: true, shift, upgrades, delay: i * 1.7 }).result.success) count++;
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
