/** A simple thief that plays the real simulation, used to check balance. */
import { CREW } from '../src/core/crew.js';
import { Heist } from '../src/core/heist.js';
import { newSave } from '../src/core/progression.js';
import { CAMERA, GUARD, PLAYER } from '../src/core/tuning.js';

import type { CrewId } from '../src/core/crew.js';
import type { HeistEvent, HeistResult, UpgradeLevels } from '../src/core/heist.js';
import type { Location, Vec2 } from '../src/core/layout.js';

export interface BotOptions { careful: boolean; /** Takes the dare on the pad when it is made. */ daring?: boolean; shift?: number; location?: Location; crew?: CrewId; upgrades?: Partial<UpgradeLevels>; delay?: number; onStep?: (heist: Heist, position: Vec2, time: number) => void }

const DT = 1 / 30;

export function playBot(targets: string[], options: BotOptions): { result: HeistResult; events: HeistEvent[]; heist: Heist } {
  const heist = new Heist(options.shift ?? 0, { ...newSave().upgrades, ...options.upgrades }, options.location, CREW[options.crew ?? 'shade'].talent);
  const { spawn: SPAWN, pad: PAD } = heist.location;
  const position: Vec2 = { ...SPAWN };
  const events: HeistEvent[] = [];
  let feet = 0;
  let jump = 0;
  let waited = 0;
  let idle = options.delay ?? 0;
  let field = heist.nav.fieldTo(SPAWN);
  let goalKey = '';
  const queue = [...targets];
  let goal: Vec2 = PAD;
  let route: Vec2[] = [];
  let routeAge = Infinity;
  let landmark: Vec2 = { ...SPAWN };
  let lingering = 0;
  const follow = (): Vec2 | null => {
    // Two equally good ways round can swap places as a camera turns. After dithering for a while, commit to one.
    if (routeAge > (lingering > 4 ? 2.5 : 0.35)) {
      route = plan(heist, field, position, goal);
      routeAge = 0;
    }
    while (route.length > 0 && Math.hypot(route[0].x - position.x, route[0].z - position.z) < 0.3) route.shift();
    if (route.length === 0) return heist.nav.direction(field, position);
    const d = Math.hypot(route[0].x - position.x, route[0].z - position.z);
    return { x: (route[0].x - position.x) / d, z: (route[0].z - position.z) / d };
  };

  for (let step = 0; step < 300 / DT && !heist.result; step++) {
    while (queue.length > 0 && heist.exhibits.find(e => e.def.id === queue[0])!.status === 'carried') queue.shift();
    const target = queue.length > 0 ? heist.exhibits.find(e => e.def.id === queue[0])! : null;
    goal = target ? target.position : PAD;
    routeAge += DT;
    lingering += DT;
    if (Math.hypot(position.x - landmark.x, position.z - landmark.z) > 1.5) {
      landmark = { ...position };
      lingering = 0;
    }
    const key = `${goal.x},${goal.z},${heist.nav.version}`;
    if (key !== goalKey) {
      goalKey = key;
      field = heist.nav.fieldTo(goal);
      routeAge = Infinity;
    }

    let moving = false;
    const chased = heist.drones.some(d => d.mode === 'chase') || heist.guards.some(g => g.mode === 'chase');
    const sprint = heist.seen || chased || heist.level >= 5;
    const speed = PLAYER.walkSpeed * heist.speedFactor * (sprint ? PLAYER.sprintMultiplier : 1);
    idle -= DT;
    const busy = heist.stealing !== null;
    const arrived = target ? heist.nearestExhibit() === target : heist.onPad() && Math.hypot(position.x - PAD.x, position.z - PAD.z) < 1.5;
    if (idle <= 0 && !busy && !arrived) {
      const direction = options.careful && (lingering > 3 || threatNear(heist, position)) ? follow() : heist.nav.direction(field, position);
      if (direction) {
        const ahead = { x: position.x + direction.x * 1.1, z: position.z + direction.z * 1.1 };
        const danger = options.careful && !heist.seen && !chased && waited < 7 && risky(heist, position, ahead);
        if (danger) waited += DT;
        else {
          waited = Math.max(0, waited - DT * 0.5);
          moving = true;
          position.x += direction.x * speed * DT;
          position.z += direction.z * speed * DT;
        }
      }
    }
    if (options.careful && heist.jammerCharges > 0 && heist.exposure > 45) heist.jam();
    if (options.daring && heist.takeDare()) queue.push(heist.oneMore!.exhibit.def.id);
    else if (arrived && !busy) heist.interact();

    // Hop over ankle beams.
    if (options.careful && jump <= 0 && heist.lasers.some(l => l.on && l.def.low && lineGap(heist, l, position) < 0.8)) jump = 0.7;
    jump -= DT;
    feet = jump > 0 ? 1 : 0;

    heist.tick(DT, { position: { ...position }, feet, sprinting: sprint && moving, moving });
    events.push(...heist.drain());
    options.onStep?.(heist, position, step * DT);
  }
  if (!heist.result) throw new Error(`bot got stuck at ${position.x.toFixed(1)},${position.z.toFixed(1)} going for ${queue[0] ?? 'the pad'}`);
  return { result: heist.result, events, heist };
}

const threatNear = (heist: Heist, p: Vec2): boolean => heist.drones.some(d => awake(d) && Math.hypot(d.position.x - p.x, d.position.z - p.z) < 10)
  || heist.guards.some(g => Math.hypot(g.position.x - p.x, g.position.z - p.z) < 12)
  || heist.cameras.some(c => c.active && Math.hypot(c.def.x - p.x, c.def.z - p.z) < c.range + 3);

const GRID = 0.5;
const SPAN = 180;
const HALF = SPAN / 2;

/** Danger-weighted route (Dijkstra) around view cones, drones and live gates. Returns the next few waypoints. */
function plan(heist: Heist, open: Int32Array, from: Vec2, to: Vec2): Vec2[] {
  const at = (i: number): Vec2 => ({ x: (i % SPAN - HALF) * GRID + 0.25, z: (Math.floor(i / SPAN) - HALF) * GRID + 0.25 });
  const index = (p: Vec2): number => (Math.floor(p.z / GRID) + HALF) * SPAN + Math.floor(p.x / GRID) + HALF;
  const cost = new Float64Array(SPAN * SPAN).fill(Infinity);
  const back = new Int32Array(SPAN * SPAN).fill(-1);
  const start = index(from);
  const drones = heist.drones.filter(awake);
  const cameras = heist.cameras.filter(c => c.active);
  const danger = (p: Vec2): number => {
    let extra = 0;
    for (const d of drones) {
      const gap = Math.hypot(d.position.x - p.x, d.position.z - p.z);
      if (gap < 7) extra += (7 - gap) * 1.3;
    }
    for (const g of heist.guards) {
      const gap = Math.hypot(g.position.x - p.x, g.position.z - p.z);
      if (gap < 4) extra += (4 - gap) * 2;
      if (inBeam(heist, g, p, 0.8)) extra += 4;
    }
    if (Math.hypot(p.x - from.x, p.z - from.z) < 8) for (const c of cameras) if (inCone(heist, c, p, 0.3)) extra += 3;
    return extra;
  };
  const buckets: number[][] = [[start]];
  cost[start] = 0;
  let goal = -1;
  for (let level = 0; level < buckets.length && goal < 0; level++) {
    for (const cell of buckets[level] ?? []) {
      if (Math.floor(cost[cell]) !== level) continue;
      const p = at(cell);
      if (Math.hypot(p.x - to.x, p.z - to.z) < 1.9) { goal = cell; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = cell + dx + dz * SPAN;
        const q = at(next);
        if (heist.nav.stepsLeft(open, q) < 0) continue;
        const total = cost[cell] + 1 + danger(q);
        if (total >= cost[next]) continue;
        cost[next] = total;
        back[next] = cell;
        (buckets[Math.floor(total)] ??= []).push(next);
      }
    }
  }
  const route: Vec2[] = [];
  for (let cell = goal; cell >= 0 && cell !== start; cell = back[cell]) route.unshift(at(cell));
  return route;
}

const awake = (d: Heist['drones'][number]): boolean => d.mode !== 'dormant' && d.mode !== 'booting' && d.mode !== 'jammed' && d.mode !== 'cooling';

function inCone(heist: Heist, camera: Heist['cameras'][number], p: Vec2, margin: number): boolean {
  const d = Math.hypot(p.x - camera.def.x, p.z - camera.def.z);
  const angle = Math.atan2(p.x - camera.def.x, p.z - camera.def.z) - camera.yaw;
  return d < camera.range + margin && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < CAMERA.halfAngle + 0.12 && heist.nav.canSee(camera.def, p);
}

const inBeam = (heist: Heist, g: Heist['guards'][number], p: Vec2, margin: number): boolean => {
  const d = Math.hypot(p.x - g.position.x, p.z - g.position.z);
  const angle = Math.atan2(p.x - g.position.x, p.z - g.position.z) - g.yaw;
  return d < g.range + margin && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < GUARD.halfAngle + 0.15 && heist.nav.canSee(g.position, p);
};

function lineGap(heist: Heist, laser: Heist['lasers'][number], p: Vec2): number {
  const line = heist.laserLine(laser);
  const alongX = line.z1 === line.z2;
  const along = alongX ? p.x : p.z;
  const [from, to] = alongX ? [Math.min(line.x1, line.x2), Math.max(line.x1, line.x2)] : [Math.min(line.z1, line.z2), Math.max(line.z1, line.z2)];
  if (along < from - 0.5 || along > to + 0.5) return Infinity;
  return Math.abs(alongX ? p.z - line.z1 : p.x - line.x1);
}

function risky(heist: Heist, now: Vec2, ahead: Vec2): boolean {
  for (const camera of heist.cameras) {
    if (!camera.active) continue;
    const inside = (p: Vec2): boolean => inCone(heist, camera, p, 0.4);
    if (inside(ahead) && !inside(now)) return true;
  }
  if (heist.guards.some(g => inBeam(heist, g, ahead, 0.6) && !inBeam(heist, g, now, 0.6))) return true;
  return heist.lasers.some(l => (l.on || l.warning) && !l.def.low && lineGap(heist, l, ahead) < 0.7 && lineGap(heist, l, now) >= 0.4);
}
