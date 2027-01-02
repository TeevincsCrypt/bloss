import QUnit from 'qunit';

import { Heist } from '../src/core/heist.js';
import { collected, firstShiftWith, newStash, STANDS } from '../src/core/hideout.js';
import { LOCATIONS } from '../src/core/locations/index.js';
import { newSave, parseSave, Progression } from '../src/core/progression.js';
import { ARTEFACTS, SHIFTS } from '../src/core/tuning.js';

import type { HeistResult } from '../src/core/heist.js';
import type { KeyValueStore } from '../src/core/progression.js';
import type { ArtefactKind } from '../src/core/tuning.js';

QUnit.module('hideout');

function memory(): KeyValueStore {
  const kept = new Map<string, string>();
  return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, value); } };
}

const result = (kinds: ArtefactKind[], success = true): HeistResult => ({
  success, reason: '', shift: 0, items: kinds.map(kind => ({ kind, name: ARTEFACTS[kind].name, value: 1 })), haul: 1, bonuses: [], total: 1, time: 30, timeLeft: 9, level: 1, greed: 1,
  detections: 0, perfect: false, finalSecond: false, impossible: false, gotRelic: kinds.includes('relic'),
});

QUnit.test('there is one stand for every kind, and each kind can be found', assert => {
  assert.deepEqual([...STANDS].sort(), Object.keys(ARTEFACTS).sort());
  for (const kind of STANDS) {
    const shift = SHIFTS[firstShiftWith(kind)] as typeof SHIFTS[number] | undefined;
    assert.true(shift !== undefined && LOCATIONS[shift.location].exhibits.some(e => e.kind === kind), kind);
  }
});

QUnit.test('an escape fills the stands once and the save keeps them', assert => {
  const store = memory();
  const progress = new Progression(store);
  const first = result(['coin', 'coin', 'mask']);
  assert.deepEqual(progress.bank(first).fresh, ['coin', 'mask']);
  assert.deepEqual(progress.bank(first).fresh, [], 'the same heist is not counted twice');
  assert.deepEqual(progress.bank(result(['coin', 'crown'])).fresh, ['crown']);
  const { stash } = new Progression(store).data;
  assert.strictEqual(stash.coin, 3);
  assert.strictEqual(collected(stash), 3);
});

QUnit.test('a failed heist brings nothing home', assert => {
  const progress = new Progression(memory());
  assert.deepEqual(progress.bank(result(['crown'], false)).fresh, []);
  assert.strictEqual(collected(progress.data.stash), 0);
});

QUnit.test('old and damaged saves load', assert => {
  const old = JSON.parse(JSON.stringify(newSave())) as Record<string, unknown>;
  delete old.stash;
  Object.assign(old, { credits: 900, records: { heists: 4, relics: 2 } });
  const save = parseSave(JSON.stringify(old));
  assert.strictEqual(save.credits, 900);
  assert.strictEqual(save.stash.relic, 2, 'Relics were always counted');
  assert.strictEqual(collected(save.stash), 1);
  assert.deepEqual(parseSave('{"stash":{"coin":-3,"mask":"x","bogus":4}}').stash, newStash());
  assert.deepEqual(parseSave('{"stash":7}').stash, newStash());
});

QUnit.test('a real heist says what kind each piece was', assert => {
  const heist = new Heist(0, newSave().upgrades);
  const [exhibit] = heist.exhibits;
  const DT = 1 / 30;
  const at = (x: number, z: number): void => {
    for (const quiet of [heist.cameras, heist.lasers, heist.drones, heist.guards]) quiet.length = 0;
    heist.tick(DT, { position: { x, z }, feet: 0, sprinting: false, moving: false });
  };
  at(exhibit.def.x, exhibit.def.z + 1.2);
  heist.interact();
  for (let t = 0; t < 4; t += DT) at(exhibit.def.x, exhibit.def.z + 1.2);
  const { pad } = heist.location;
  at(pad.x, pad.z);
  heist.interact();
  for (let t = 0; t < 12 && !heist.result; t += DT) at(pad.x, pad.z);
  assert.true(heist.result?.success);
  assert.deepEqual(heist.result?.items.map(i => i.kind), [exhibit.def.kind]);
});
