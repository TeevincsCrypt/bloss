import QUnit from 'qunit';

import { CREW, CREW_IDS } from '../src/core/crew.js';
import { Prologue } from '../src/core/prologue.js';

import type { HeistEvent } from '../src/core/heist.js';
import type { Vec2 } from '../src/core/layout.js';

const DT = 1 / 30;

/** Walks to a point along the floor plan; `until` stops it early. */
function walk(job: Prologue, me: Vec2, goal: Vec2, speed: number, stop: number, events: HeistEvent[], until: () => boolean = () => false): void {
  const field = job.nav.fieldTo(goal);
  for (let i = 0; i < 1800 && !job.result && !until() && Math.hypot(me.x - goal.x, me.z - goal.z) > stop; i++) {
    const step = job.nav.direction(field, me);
    if (step) {
      me.x += step.x * speed * DT;
      me.z += step.z * speed * DT;
    }
    job.tick(DT, { position: me, feet: 0, sprinting: speed > 5, moving: true });
    events.push(...job.drain());
  }
}

QUnit.module('opening');

QUnit.test('every thief can take the relic, and none gets out with it', assert => {
  for (const crew of CREW_IDS) {
    const job = new Prologue(CREW[crew].talent);
    const me = { ...job.location.spawn };
    const events: HeistEvent[] = [];
    const relic = job.exhibits.find(e => e.def.kind === 'relic')!;
    walk(job, me, relic.position, 4 * CREW[crew].talent.speed, 2.6, events);
    job.interact();
    for (let i = 0; i < 300 && job.stealing; i++) job.tick(DT, { position: me, feet: 0, sprinting: false, moving: false });
    events.push(...job.drain());
    assert.strictEqual(relic.status, 'carried', crew);
    assert.strictEqual(job.level, 5);
    assert.strictEqual(job.guide.goal, 'RUN!');
    const door = job.location.doors.find(d => d.id === 'service')!;
    walk(job, me, job.location.pad, 7.5, 1, events);
    assert.ok(me.x > door.x, `${crew} never gets through the last door`);
    for (let i = 0; i < 300 && !job.result; i++) job.tick(DT, { position: me, feet: 0, sprinting: false, moving: false });
    events.push(...job.drain());
    assert.false(job.result?.success, 'arrested');
    assert.ok(job.elapsed < 40, `${crew}: over in ${job.elapsed.toFixed(0)} s`);
    assert.strictEqual(events.filter(e => e.type === 'finished').length, 1);
  }
});

QUnit.test('being seen does not end it early, and standing about does not make it last for ever', assert => {
  const job = new Prologue();
  const eye = job.cameras.find(c => c.def.id === 'cam8')!;
  const me = { x: eye.def.x + 3, z: eye.def.z + 3 };
  for (let i = 0; i < 20 / DT; i++) job.tick(DT, { position: me, feet: 0, sprinting: false, moving: false });
  assert.ok(job.exposure > 30, 'they see you');
  assert.strictEqual(job.result, null, 'but the story goes on');
  for (let i = 0; i < 100 / DT && !job.result; i++) job.tick(DT, { position: me, feet: 0, sprinting: false, moving: false });
  assert.false(job.result?.success);
});
