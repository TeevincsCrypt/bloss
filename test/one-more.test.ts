import QUnit from 'qunit';

import { CREW, CREW_IDS } from '../src/core/crew.js';
import { Heist } from '../src/core/heist.js';
import { newSave } from '../src/core/progression.js';
import { SHIFTS } from '../src/core/tuning.js';

import { playBot } from './bot.js';

import type { Talent } from '../src/core/crew.js';
import type { Vec2 } from '../src/core/layout.js';

const DT = 1 / 30;

function run(heist: Heist, at: Vec2, seconds: number): void {
  for (let t = 0; t < seconds && !heist.result; t += DT) heist.tick(DT, { position: at, feet: 0, sprinting: false, moving: false });
}

/** A heist standing on the pad with one artefact, and no security to get in the way. */
function onPad(shift = 0, talent?: Talent): Heist {
  const heist = new Heist(shift, newSave().upgrades, undefined, talent);
  heist.cameras.length = 0;
  heist.lasers.length = 0;
  heist.drones.length = 0;
  heist.exhibits[0].status = 'carried';
  run(heist, heist.location.pad, 0.1);
  return heist;
}

const offers = (heist: Heist): number => heist.drain().filter(e => e.type === 'one-more-offer').length;

QUnit.module('one more');

QUnit.test('the pad makes the dare once, in every place, for every thief', assert => {
  for (let shift = 0; shift < SHIFTS.length; shift++) {
    for (const crew of CREW_IDS) {
      const heist = onPad(shift, CREW[crew].talent);
      assert.true(heist.dared, `${SHIFTS[shift].name} ${crew}`);
      assert.notStrictEqual(heist.oneMore?.exhibit.def.kind, 'relic');
      assert.strictEqual(offers(heist), 1);
      run(heist, heist.location.spawn, 1);
      assert.false(heist.dared, 'only on the pad');
      run(heist, heist.location.pad, 3);
      assert.strictEqual(offers(heist), 0, 'and it does not nag');
    }
  }
});

QUnit.test('it needs loot, and enough time to be fair', assert => {
  const empty = new Heist(0, newSave().upgrades);
  run(empty, empty.location.pad, 1);
  assert.strictEqual(empty.oneMore, null);
  const late = new Heist(0, newSave().upgrades);
  late.exhibits[0].status = 'carried';
  late.timeLeft = 14;
  run(late, late.location.pad, 1);
  assert.strictEqual(late.oneMore, null);
});

QUnit.test('saying no changes nothing about leaving', assert => {
  const heist = onPad();
  heist.interact();
  assert.ok(heist.extraction);
  assert.true(heist.dared, 'the dare stays up while the countdown runs');
  run(heist, heist.location.pad, 9);
  assert.true(heist.result?.success);
  assert.false(heist.result?.bonuses.some(b => b.label === 'ONE MORE'));
});

QUnit.test('saying yes raises security, and doubles the stake only with the marked artefact', assert => {
  const heist = onPad();
  assert.true(heist.takeDare());
  assert.false(heist.takeDare(), 'once');
  assert.strictEqual(heist.level, 2);
  const stake = heist.exhibits[0].value;
  assert.strictEqual(heist.guide?.marker?.label, 'ONE MORE');
  const { exhibit } = heist.oneMore!;
  const others = heist.exhibits.filter(e => e !== exhibit);
  for (const e of others.slice(1)) e.status = 'carried';
  assert.true(heist.fits(exhibit), 'it fits in a full bag');
  assert.false(heist.fits(others[0]), 'nothing else does');
  for (const e of others.slice(1)) e.status = 'display';

  const beside = { x: exhibit.position.x, z: exhibit.position.z + 1.6 };
  run(heist, beside, 0.1);
  heist.interact();
  run(heist, beside, 4);
  assert.true(heist.doubled);
  assert.strictEqual(heist.guide, null, 'the marker goes back to the exit');
  run(heist, heist.location.pad, 0.1);
  assert.false(heist.dared, 'no second dare');
  heist.interact();
  run(heist, heist.location.pad, 9);
  const result = heist.result!;
  assert.true(result.success);
  assert.strictEqual(result.bonuses.find(b => b.label === 'ONE MORE')?.amount, stake);
});

QUnit.test('loot put down after the dare is not paid twice', assert => {
  const heist = onPad();
  heist.takeDare();
  heist.exhibits[0].status = 'display';
  heist.oneMore!.exhibit.status = 'carried';
  heist.interact();
  run(heist, heist.location.pad, 9);
  assert.true(heist.result?.success);
  assert.strictEqual(heist.result?.bonuses.find(b => b.label === 'ONE MORE')?.amount, 0);
});

QUnit.test('you can change your mind and leave without it', assert => {
  const heist = onPad();
  heist.takeDare();
  heist.interact();
  run(heist, heist.location.pad, 9);
  assert.true(heist.result?.success);
  assert.false(heist.result?.bonuses.some(b => b.label === 'ONE MORE'));
});

QUnit.test('the dare can be won in the first place with no upgrades', assert => {
  let won = 0;
  for (let i = 0; i < 6; i++) {
    const { heist } = playBot(['coin-a', 'cash-a'], { careful: true, daring: true, delay: i * 1.7 });
    if (heist.result?.success && heist.doubled) won++;
  }
  assert.ok(won >= 2, `${won}/6`);
});
