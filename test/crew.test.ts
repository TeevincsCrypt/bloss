import QUnit from 'qunit';

import { CREW, CREW_IDS } from '../src/core/crew.js';
import { Heist } from '../src/core/heist.js';
import { LOCATIONS } from '../src/core/locations/index.js';
import { newSave, Progression } from '../src/core/progression.js';
import { SHIFTS } from '../src/core/tuning.js';

import { playBot } from './bot.js';

import type { CrewId } from '../src/core/crew.js';

const heist = (crew: CrewId): Heist => new Heist(0, newSave().upgrades, undefined, CREW[crew].talent);

QUnit.module('crew');

QUnit.test('each thief changes exactly what their card says', assert => {
  const shade = heist('shade');
  assert.ok(Math.abs(heist('ruby').speedFactor - 1.12) < 1e-9, 'ruby is faster');
  assert.strictEqual(heist('ruby').capacity, shade.capacity - 2);
  assert.strictEqual(heist('titan').capacity, shade.capacity + 5);
  assert.ok(Math.abs(heist('titan').speedFactor - 0.92) < 1e-9, 'titan is slower');
  assert.strictEqual(heist('pixel').jammerCharges, shade.jammerCharges + 1);
  assert.strictEqual(heist('ace').extractionDuration, shade.extractionDuration + 2);
  const time = (h: Heist): number => {
    const { x, z } = h.exhibits[0].position;
    h.tick(0.01, { position: { x, z: z + 1.6 }, feet: 0, sprinting: false, moving: false });
    h.interact();
    return h.stealing!.duration;
  };
  assert.ok(Math.abs(time(heist('pixel')) / time(shade) - 1.25) < 1e-9, 'pixel steals slower');
});

QUnit.test('ace takes longer to be recognised', assert => {
  const survives = (crew: CrewId): number => {
    const h = new Heist(4, newSave().upgrades, LOCATIONS.museum, CREW[crew].talent);
    for (let i = 0; i < 1800 && !h.result; i++) h.tick(1 / 30, { position: { x: -11.6, z: 12.6 }, feet: 0, sprinting: false, moving: false });
    return h.elapsed;
  };
  assert.ok(survives('ace') > survives('shade'));
});

// One test for each thief, so that `--filter` can run them side by side: each plays sixteen heists.
for (const crew of CREW_IDS) {
  QUnit.test(`${crew} can rob every place the first time they reach it`, assert => {
    const plans: string[][] = [['coin-a', 'keys', 'cash-a'], ['necklace-a', 'ring'], ['cash-a', 'mask', 'heart'], ['coin-b', 'necklace-a', 'coin-a']];
    plans.forEach((targets, shift) => {
      let wins = 0;
      for (let i = 0; i < 4; i++) if (playBot(targets, { careful: true, shift, crew, location: LOCATIONS[SHIFTS[shift].location], upgrades: shift === 0 ? {} : { boots: 1 }, delay: i * 1.7 }).result.success) wins++;
      assert.ok(wins >= 2, `${crew}, shift ${shift + 1}: ${wins}/4`);
    });
  });
}

QUnit.test('the choice is saved, and a save from before there was a choice still loads', assert => {
  const files = new Map<string, string>();
  const store = { getItem: (key: string) => files.get(key) ?? null, setItem: (key: string, value: string) => { files.set(key, value); } };
  const first = new Progression(store);
  assert.strictEqual(first.data.crew, 'shade');
  first.data.crew = 'pixel';
  first.save();
  assert.strictEqual(new Progression(store).data.crew, 'pixel');
  const [key] = [...files.keys()];
  files.set(key, JSON.stringify({ credits: 70, crew: 'nobody' }));
  const old = new Progression(store);
  assert.strictEqual(old.data.crew, 'shade');
  assert.strictEqual(old.data.credits, 70);
});
