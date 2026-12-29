import QUnit from 'qunit';

import { Heist, levelForGreed } from '../src/core/heist.js';
import { LOCATIONS } from '../src/core/locations/index.js';
import { Nav } from '../src/core/nav.js';
import { newSave, parseSave, Progression } from '../src/core/progression.js';
import { SHIFTS, UPGRADES } from '../src/core/tuning.js';

import { playBot } from './bot.js';

import type { HeistEvent, UpgradeLevels } from '../src/core/heist.js';
import type { Vec2 } from '../src/core/layout.js';
import type { UpgradeId } from '../src/core/tuning.js';

const DT = 1 / 30;
const MUSEUM = LOCATIONS.museum;
const { pad: PAD, spawn: SPAWN } = MUSEUM;
/** The rules are tested in the museum, whichever shift's difficulty is asked for. */
const make = (upgrades: Partial<UpgradeLevels> = {}, shift = 0): Heist => new Heist(shift, { ...newSave().upgrades, ...upgrades }, MUSEUM);

function run(heist: Heist, position: Vec2, seconds: number, extra: { feet?: number; sprinting?: boolean } = {}): HeistEvent[] {
  const events: HeistEvent[] = [];
  for (let t = 0; t < seconds && !heist.result; t += DT) {
    heist.tick(DT, { position, feet: extra.feet ?? 0, sprinting: extra.sprinting ?? false, moving: extra.sprinting ?? false });
    events.push(...heist.drain());
  }
  return events;
}

/** Steals with security switched off, to test greed and loot alone. */
function steal(heist: Heist, id: string): HeistEvent[] {
  const exhibit = heist.exhibits.find(e => e.def.id === id)!;
  const position = { x: exhibit.position.x, z: exhibit.position.z + 1.6 };
  const events: HeistEvent[] = [];
  const step = (): void => {
    heist.exposure = 0;
    heist.tick(DT, { position, feet: 1, sprinting: false, moving: false });
    events.push(...heist.drain());
  };
  step();
  heist.interact();
  for (let i = 0; i < 200 && heist.stealing; i++) step();
  events.push(...heist.drain());
  return events;
}

QUnit.module('map');

for (const location of Object.values(LOCATIONS)) {
  const { name, doors, exhibits, drones, cameras, lasers, spawn, pad } = location;

  QUnit.test(`${name}: every artefact and the pad can be reached at every security level`, assert => {
    for (const level of [1, 3, 5]) {
      const nav = new Nav(location);
      for (const door of doors) if (door.closesAt > 0 && level >= door.closesAt) nav.setDoorClosed(door.id, true);
      const home = nav.fieldTo(spawn);
      const out = nav.fieldTo(pad);
      assert.true(nav.stepsLeft(home, pad) > 60, `the pad is a walk from the start at level ${level}`);
      for (const e of exhibits) {
        assert.true(nav.stepsLeft(home, e) >= 0, `${e.id} from the start at level ${level}`);
        assert.true(nav.stepsLeft(out, e) >= 0, `pad from ${e.id} at level ${level}`);
      }
    }
  });

  QUnit.test(`${name}: drone routes are open, the start is not watched, and everything stands inside its room`, assert => {
    const nav = new Nav(location);
    for (const drone of drones) {
      for (const p of drone.path) assert.true(nav.reachable(p, spawn), drone.id);
      assert.false(drone.path.some(p => location.props.some(b => Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2)), `${drone.id} does not fly into a prop`);
    }
    const heist = new Heist(0, newSave().upgrades, location);
    const events = run(heist, spawn, 30);
    assert.strictEqual(heist.exposure, 0);
    assert.strictEqual(events.length, 0);
    const ids = [...cameras, ...lasers, ...drones, ...exhibits, ...doors].map(d => d.id);
    assert.true(new Set(cameras.map(c => c.id)).size === cameras.length && new Set(exhibits.map(e => e.id)).size === exhibits.length && ids.length > 20);
    assert.strictEqual(drones.length, 4);
    for (const thing of [...cameras, ...lasers.map(l => ({ ...l, x: (l.x1 + l.x2) / 2, z: (l.z1 + l.z2) / 2 })), ...exhibits]) {
      const room = location.rooms.find(r => r.id === thing.room)!;
      assert.true(thing.x > room.minX && thing.x < room.maxX && thing.z > room.minZ && thing.z < room.maxZ, `${thing.id} is in ${thing.room}`);
    }
    for (const e of exhibits) {
      const clash = location.props.find(b => Math.abs(e.x - b.x) < b.w / 2 + 0.6 && Math.abs(e.z - b.z) < b.d / 2 + 0.6);
      assert.strictEqual(clash, undefined, `${e.id} stands clear`);
    }
  });
}

QUnit.test('the shifts visit every place, and end with the relic', assert => {
  assert.strictEqual(new Set(SHIFTS.map(s => s.location)).size, 4);
  assert.strictEqual(SHIFTS[0].location, 'prison');
  assert.true(LOCATIONS[SHIFTS[SHIFTS.length - 1].location].exhibits.some(e => e.kind === 'relic'));
});

QUnit.module('greed');

QUnit.test('levels change at 20, 40, 60 and 80', assert => {
  assert.deepEqual([0, 19, 20, 39, 40, 59, 60, 79, 80, 100].map(levelForGreed), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});

QUnit.test('stealing adds value, weight and greed once, and escalates security', assert => {
  const heist = make({ bag: 3 });
  steal(heist, 'coin-a');
  assert.strictEqual(heist.carriedValue, 100);
  assert.strictEqual(heist.greed, 5);
  assert.strictEqual(heist.carriedWeight, 1);
  const events = steal(heist, 'heart');
  assert.strictEqual(heist.greed, 23);
  assert.ok(events.some(e => e.type === 'level' && e.level === 2));
  const cam4 = heist.cameras.find(c => c.def.id === 'cam4')!;
  assert.true(cam4.active, 'a dormant camera woke up');
  heist.dropCheapest();
  assert.strictEqual(heist.carriedValue, 500);
  run(heist, { x: 11, z: 2 }, 0.1);
  steal(heist, 'coin-a');
  assert.strictEqual(heist.greed, 23, 'retaking a dropped artefact costs no greed');
  assert.strictEqual(heist.carried.length, 2, 'and does not duplicate it');
});

QUnit.test('dropped loot does not get in the way of the next case', assert => {
  const heist = make();
  steal(heist, 'heart');
  steal(heist, 'panther');
  const crown = heist.exhibits.find(e => e.def.id === 'crown')!;
  run(heist, { x: crown.position.x, z: crown.position.z + 1.6 }, 0.1, { feet: 1 });
  assert.false(heist.fits(crown), 'the bag is too full for the crown');
  heist.dropCheapest();
  assert.strictEqual(heist.nearestExhibit(), crown, 'the crown is offered, not the heart at your feet');
});

QUnit.test('each level switches on real security', assert => {
  const heist = make({ bag: 3 });
  const count = (): number[] => [heist.cameras.filter(c => c.active).length, heist.lasers.filter(l => l.active).length, heist.drones.filter(d => d.mode !== 'dormant').length];
  const seen = [count()];
  for (const id of ['heart', 'coin-a', 'mask', 'coin-b', 'necklace-a', 'necklace-b', 'coin-c', 'prism-a']) {
    const before = heist.level;
    steal(heist, id);
    if (heist.level !== before) seen.push(count());
  }
  assert.strictEqual(heist.level, 4);
  assert.deepEqual(seen.map(s => s[2]), [0, 0, 0, 2], 'drones wake at HUNTED');
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i][0] + seen[i][1] + seen[i][2] > seen[i - 1][0] + seen[i - 1][1] + seen[i - 1][2], `level ${i + 1} adds security`);
  run(heist, SPAWN, 9);
  assert.true(heist.nav.isDoorClosed('service'), 'the shortcut is sealed');
});

QUnit.test('the relic alone means total lockdown and starts the final clock', assert => {
  const heist = make({}, 1);
  steal(heist, 'relic');
  assert.strictEqual(heist.level, 5);
  assert.ok(heist.timeLeft <= 80);
  assert.strictEqual(heist.drones.filter(d => d.mode !== 'dormant').length, 4);
});

QUnit.test('a full bag refuses more loot until something is dropped', assert => {
  const heist = make();
  steal(heist, 'coin-a');
  steal(heist, 'relic');
  const events = steal(heist, 'panther');
  assert.ok(events.some(e => e.type === 'bag-full'));
  assert.strictEqual(heist.carried.length, 2);
});

QUnit.test('walking away cancels a theft', assert => {
  const heist = make();
  const coin = heist.exhibits.find(e => e.def.id === 'coin-a')!;
  run(heist, { x: coin.position.x, z: coin.position.z + 1.6 }, 0.1);
  heist.interact();
  assert.ok(heist.stealing);
  const events = run(heist, { x: 0, z: 10 }, 0.2);
  assert.ok(events.some(e => e.type === 'steal-cancel'));
  assert.strictEqual(heist.carried.length, 0);
});

QUnit.test('a shutter never closes on the player', assert => {
  const heist = make();
  steal(heist, 'relic');
  const doorway = { x: 0, z: -10 };
  for (let i = 0; i < 300; i++) {
    heist.exposure = 0;
    heist.tick(DT, { position: doorway, feet: 0, sprinting: false, moving: false });
  }
  assert.false(heist.nav.isDoorClosed('vault'));
  heist.tick(DT, { position: { x: 0, z: 0 }, feet: 0, sprinting: false, moving: false });
  assert.true(heist.nav.isDoorClosed('vault'));
});

QUnit.module('security');

QUnit.test('standing in a camera view gets you spotted, then caught; pillars hide you', assert => {
  const heist = make({}, 4);
  const events = run(heist, { x: -11.6, z: 12.6 }, 60);
  assert.ok(events.some(e => e.type === 'spotted' && e.source === 'CAM 02'));
  assert.false(heist.result!.success);
  assert.ok(heist.result!.reason.includes('CAM'));
  const nav = new Nav(MUSEUM);
  assert.false(nav.canSee({ x: -13.4, z: 13.4 }, { x: -5.5, z: 6 }), 'behind the pillar');
  assert.true(nav.canSee({ x: -13.4, z: 13.4 }, { x: -9, z: 9 }));
});

QUnit.test('exposure fades once out of sight', assert => {
  const heist = make();
  heist.exposure = 50;
  run(heist, SPAWN, 3);
  assert.ok(heist.exposure < 15 && heist.exposure > 5);
});

QUnit.test('lasers hit walkers, and a jump clears the low ones', assert => {
  const walk = make();
  const at = { x: 17, z: 2 };
  assert.ok(run(walk, at, 16).some(e => e.type === 'laser' && e.label === 'FLOOR SCANNER'));
  const jump = make();
  assert.notOk(run(jump, at, 16, { feet: 1 }).some(e => e.type === 'laser'));
  const gate = make();
  assert.ok(run(gate, { x: 15.2, z: 3 }, 5, { feet: 1 }).some(e => e.type === 'laser' && e.label === 'DIAMOND GATE'), 'gates cannot be jumped');
});

QUnit.test('drones chase, and the jammer blinds everything for five seconds', assert => {
  const heist = make({ jammer: 1 });
  steal(heist, 'relic');
  const at = { x: 0, z: -22 };
  const events = run(heist, at, 12);
  assert.ok(events.some(e => e.type === 'drone-chase'));
  const jammed = make({ jammer: 1 });
  steal(jammed, 'relic');
  assert.true(jammed.jam());
  assert.false(jammed.jam(), 'one charge only');
  jammed.exposure = 0;
  run(jammed, at, 4.8);
  assert.strictEqual(jammed.exposure, 0);
  assert.strictEqual(make().jam(), false, 'no charges without the upgrade');
});

QUnit.module('escape');

QUnit.test('extraction needs loot, takes time, and pauses off the pad', assert => {
  const heist = make();
  run(heist, PAD, 0.1);
  heist.interact();
  assert.strictEqual(heist.extraction, null, 'nothing to extract');
  steal(heist, 'coin-a');
  run(heist, PAD, 0.1);
  heist.interact();
  run(heist, PAD, 3);
  const left = heist.extraction!.left;
  assert.ok(left > 4.5 && left < 5.5);
  const events = run(heist, { x: -22, z: -6 }, 2);
  assert.ok(events.some(e => e.type === 'extraction-state' && e.state === 'left'));
  assert.strictEqual(heist.extraction!.left, left);
  run(heist, PAD, 6);
  assert.true(heist.result!.success);
  assert.strictEqual(heist.result!.haul, 100);
});

QUnit.test('time running out fails the run', assert => {
  const heist = make();
  run(heist, SPAWN, 241);
  assert.false(heist.result!.success);
  assert.strictEqual(heist.result!.total, 0);
});

QUnit.module('progression');

QUnit.test('a success banks once, a failure takes nothing', assert => {
  const memory = new Map<string, string>();
  const store = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } };
  const progress = new Progression(store);
  const { result } = playBot(['coin-b'], { careful: true, location: MUSEUM });
  assert.true(result.success, result.reason);
  const first = progress.bank(result);
  assert.strictEqual(first.unlocked, 1);
  progress.bank(result);
  assert.strictEqual(progress.data.credits, result.total);
  progress.bank({ ...result, success: false, total: 0 });
  assert.strictEqual(progress.data.credits, result.total);
  assert.strictEqual(new Progression(store).data.credits, result.total, 'it was saved');
  progress.bank({ ...result, shift: 0 });
  assert.strictEqual(progress.data.unlockedShift, 1, 'replaying shift 1 does not unlock shift 3');
});

QUnit.test('damaged or blocked saves never crash', assert => {
  assert.deepEqual(parseSave('{nope'), newSave());
  assert.deepEqual(parseSave('null'), newSave());
  const odd = parseSave('{"credits":-5,"upgrades":{"bag":99,"boots":"x"},"unlockedShift":1e9}');
  assert.strictEqual(odd.credits, 0);
  assert.strictEqual(odd.upgrades.bag, 3);
  assert.strictEqual(odd.upgrades.boots, 0);
  assert.strictEqual(odd.unlockedShift, 4);
  const blocked = new Progression({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
  blocked.save();
  assert.false(blocked.persistent);
});

QUnit.test('upgrades cost credits, stop at the cap, and each one changes play', assert => {
  const progress = new Progression(null);
  assert.false(progress.buy('bag'), 'cannot afford it');
  progress.data.credits = 100000;
  for (const id of Object.keys(UPGRADES) as UpgradeId[]) {
    for (let i = 0; i < 3; i++) assert.true(progress.buy(id));
    assert.false(progress.buy(id), `${id} is capped`);
  }
  const base = make();
  const best = make(progress.data.upgrades);
  assert.ok(best.speedFactor > base.speedFactor, 'boots');
  assert.strictEqual(best.capacity, base.capacity + 9, 'bag');
  assert.ok(best.extractionDuration < base.extractionDuration, 'boost');
  assert.strictEqual(best.jammerCharges, 3, 'jammer');
  assert.ok(best.cameras[0].range < base.cameras[0].range, 'cloak range');
  const survives = (h: Heist): number => { run(h, { x: -11.6, z: 12.6 }, 60); return h.elapsed; };
  assert.ok(survives(make({ cloak: 3 }, 4)) > survives(make({}, 4)), 'cloak fill');
  const time = (h: Heist): number => { const c = h.exhibits[0]; run(h, { x: c.position.x, z: c.position.z + 1.6 }, 0.1); h.interact(); return h.stealing!.duration; };
  assert.ok(time(make({ hands: 3 })) < time(make()), 'hands');
});

QUnit.test('the exit distance still reads true with your back to a wall', assert => {
  const nav = new Nav(MUSEUM);
  const field = nav.fieldTo(PAD);
  const wall = { x: -15, z: -3.5 };
  assert.ok(nav.stepsLeft(field, wall) > 15, `${nav.stepsLeft(field, wall)} steps from the dock door`);
});
