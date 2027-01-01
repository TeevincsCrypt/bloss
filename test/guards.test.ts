import QUnit from 'qunit';

import { Heist } from '../src/core/heist.js';
import { LOCATIONS } from '../src/core/locations/index.js';
import { Nav } from '../src/core/nav.js';
import { newSave } from '../src/core/progression.js';
import { Prologue } from '../src/core/prologue.js';
import { GUARD, PLAYER, SHIFTS } from '../src/core/tuning.js';

import type { GuardState } from '../src/core/guards.js';
import type { HeistEvent } from '../src/core/heist.js';
import type { Vec2 } from '../src/core/layout.js';

const DT = 1 / 30;
const FAR = { x: 0, z: 23.2 };   // inside the cell

function run(heist: Heist, at: Vec2, seconds: number, sprinting = false): HeistEvent[] {
  for (let t = 0; t < seconds && !heist.result; t += DT) heist.tick(DT, { position: { ...at }, feet: 0, sprinting, moving: sprinting });
  return heist.drain();
}

/** The prison with nobody on duty but the officer, and no machines. */
function prison(upgrades = {}): { heist: Heist; guard: GuardState } {
  const heist = new Heist(0, { ...newSave().upgrades, ...upgrades });
  heist.cameras.length = 0;
  heist.lasers.length = 0;
  heist.drones.length = 0;
  return { heist, guard: heist.guards[0] };
}

const ahead = (g: GuardState, metres: number): Vec2 => ({ x: g.position.x + Math.sin(g.yaw) * metres, z: g.position.z + Math.cos(g.yaw) * metres });
const spots = (events: HeistEvent[]): number => events.filter(e => e.type === 'guard-spot').length;

QUnit.module('guards');

for (const location of Object.values(LOCATIONS)) {
  QUnit.test(`${location.name}: the beats are open and never come near the start`, assert => {
    const nav = new Nav(location);
    assert.ok(location.guards.length >= 1 && location.guards.length <= 2, 'not too many');
    for (const { id, path } of location.guards) {
      path.forEach((p, i) => {
        assert.true(nav.reachable(p, path[(i + 1) % path.length]), `${id} can walk leg ${i}`);
        assert.false(location.props.some(b => Math.abs(p.x - b.x) < b.w / 2 + 0.4 && Math.abs(p.z - b.z) < b.d / 2 + 0.4), `${id} point ${i} is clear`);
      });
    }
    const shift = SHIFTS.findIndex(s => s.location === location.id);
    const heist = new Heist(shift, newSave().upgrades);
    const legs = heist.guards.map(() => new Set<number>());
    for (let t = 0; t < 120; t += DT) {
      heist.tick(DT, { position: location.spawn, feet: 0, sprinting: false, moving: false });
      heist.guards.forEach((g, i) => {
        legs[i].add(g.waypoint);
        if (g.sees) assert.true(false, `${g.def.id} watches the start`);
      });
    }
    legs.forEach((seen, i) => assert.strictEqual(seen.size, location.guards[i].path.length, `${location.guards[i].id} walks the whole beat`));
  });
}

QUnit.test('one in the prison, two elsewhere, none in the opening', assert => {
  assert.deepEqual(SHIFTS.map((_, i) => new Heist(i, newSave().upgrades).guards.length), [1, 2, 2, 2, 2]);
  assert.strictEqual(new Prologue().guards.length, 0);
});

QUnit.test('the torch beam is what sees: in front yes, behind no, through a wall no', assert => {
  const { heist, guard } = prison();
  const front = ahead(guard, 4);
  run(heist, front, 0.2);
  assert.true(guard.sees);
  assert.ok(heist.exposure > 0);
  assert.strictEqual(heist.seenBy, 'PRISON OFFICER');

  const other = prison();
  run(other.heist, ahead(other.guard, -3), 0.3);
  assert.false(other.guard.sees, 'behind');
  run(other.heist, FAR, 0.2);
  assert.false(other.guard.sees, 'in the cell');
});

QUnit.test('a guard runs after the thief, loses them and goes back to the beat', assert => {
  const { heist, guard } = prison();
  const events = run(heist, ahead(guard, 6), 0.3);
  assert.strictEqual(spots(events), 1);
  assert.strictEqual(guard.mode, 'alert', 'surprised first');
  const corner = { x: 22, z: 6 };   // round the barrier
  run(heist, corner, 1.2);
  assert.strictEqual(guard.mode, 'chase');
  const lost = run(heist, FAR, 2);
  assert.strictEqual(lost.filter(e => e.type === 'guard-lost').length, 1);
  run(heist, FAR, 25);
  assert.strictEqual(guard.mode, 'patrol');
  assert.strictEqual(heist.exposure, 0);
});

QUnit.test('a chase ends when the guard is out of breath, and a sprinting thief is faster', assert => {
  const { heist, guard } = prison();
  // Always just ahead of the guard, so never out of sight.
  let rested = false;
  for (let t = 0; t < 9; t += DT) {
    heist.exposure = 0;
    heist.tick(DT, { position: ahead(guard, 4), feet: 0, sprinting: false, moving: true });
    rested ||= guard.mode === 'winded' && !guard.sees;
  }
  assert.true(rested);
  for (const shift of SHIFTS) assert.ok(GUARD.chaseSpeed * shift.droneSpeed < PLAYER.walkSpeed * PLAYER.sprintMultiplier * 0.8);
});

QUnit.test('nobody is chased back to where they started', assert => {
  for (let shift = 0; shift < SHIFTS.length; shift++) {
    const heist = new Heist(shift, newSave().upgrades);
    const { spawn } = heist.location;
    for (const guard of heist.guards) {
      guard.mode = 'chase';
      guard.target = { ...spawn };
    }
    for (let t = 0; t < 40; t += DT) {
      for (const guard of heist.guards) guard.breath = 9;
      heist.exposure = 0;
      heist.tick(DT, { position: spawn, feet: 0, sprinting: false, moving: false });
      for (const guard of heist.guards) if (Math.hypot(guard.position.x - spawn.x, guard.position.z - spawn.z) < 4) assert.true(false, `${guard.def.label} reached the start`);
    }
    heist.guards.forEach(guard => assert.strictEqual(guard.mode, 'patrol', guard.def.label));
  }
});

QUnit.test('running close by turns a guard round, walking does not', assert => {
  const quiet = prison();
  run(quiet.heist, ahead(quiet.guard, -3.5), 0.5);
  assert.strictEqual(quiet.guard.mode, 'patrol');
  const loud = prison();
  run(loud.heist, ahead(loud.guard, -3.5), 0.1, true);
  assert.strictEqual(loud.guard.mode, 'look');
});

QUnit.test('the jammer does nothing to a person', assert => {
  const { heist, guard } = prison({ jammer: 1 });
  assert.true(heist.jam());
  run(heist, ahead(guard, 4), 0.2);
  assert.true(guard.sees);
});
