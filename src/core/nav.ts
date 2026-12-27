/** Sight lines and grid pathing over the floor plan. No engine imports. */
import { buildWalls, caseBoxes, DOORS, doorBox, PROPS, ROOMS, SIGHT_HEIGHT } from './layout.js';

import type { Box, Vec2 } from './layout.js';

const MIN_X = Math.min(...ROOMS.map(r => r.minX)) - 1;
const MIN_Z = Math.min(...ROOMS.map(r => r.minZ)) - 1;
const CELL = 0.5;
const COLS = Math.ceil((Math.max(...ROOMS.map(r => r.maxX)) + 1 - MIN_X) / CELL);
const ROWS = Math.ceil((Math.max(...ROOMS.map(r => r.maxZ)) + 1 - MIN_Z) / CELL);
const CLEARANCE = 0.5;

const STEPS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** True when the segment a-b crosses the box (slab test in two dimensions). */
export function segmentHitsBox(a: Vec2, b: Vec2, box: Box, pad = 0): boolean {
  let t0 = 0;
  let t1 = 1;
  const axes: [number, number, number, number][] = [
    [a.x, b.x - a.x, box.x - box.w / 2 - pad, box.x + box.w / 2 + pad],
    [a.z, b.z - a.z, box.z - box.d / 2 - pad, box.z + box.d / 2 + pad],
  ];
  for (const [origin, delta, min, max] of axes) {
    if (Math.abs(delta) < 1e-9) {
      if (origin < min || origin > max) return false;
      continue;
    }
    let near = (min - origin) / delta;
    let far = (max - origin) / delta;
    if (near > far) [near, far] = [far, near];
    t0 = Math.max(t0, near);
    t1 = Math.min(t1, far);
    if (t0 > t1) return false;
  }
  return true;
}

export type DistanceField = Int32Array;

export class Nav {
  /** Everything solid that never moves. */
  public readonly solids: Box[] = [...buildWalls(), ...PROPS, ...caseBoxes()];
  private readonly sightBlockers = this.solids.filter(b => b.h >= SIGHT_HEIGHT);
  private readonly closedDoors = new Set<string>();
  private readonly staticBlocked = new Uint8Array(COLS * ROWS);
  private blocked = new Uint8Array(COLS * ROWS);
  /** Goes up each time a door changes, so cached fields know they are stale. */
  public version = 0;

  constructor() {
    this.stamp(this.staticBlocked, this.solids);
    for (let i = 0; i < this.staticBlocked.length; i++) {
      const p = this.centre(i);
      if (!ROOMS.some(r => p.x > r.minX - 0.1 && p.x < r.maxX + 0.1 && p.z > r.minZ - 0.1 && p.z < r.maxZ + 0.1)) this.staticBlocked[i] = 1;
    }
    this.blocked = this.staticBlocked.slice();
  }

  public setDoorClosed(id: string, closed: boolean): void {
    if (this.closedDoors.has(id) === closed) return;
    if (closed) this.closedDoors.add(id); else this.closedDoors.delete(id);
    this.blocked = this.staticBlocked.slice();
    this.stamp(this.blocked, this.doorBoxes());
    this.version++;
  }

  public isDoorClosed(id: string): boolean {
    return this.closedDoors.has(id);
  }

  public canSee(a: Vec2, b: Vec2): boolean {
    return !this.sightBlockers.some(box => segmentHitsBox(a, b, box)) && !this.doorBoxes().some(box => segmentHitsBox(a, b, box));
  }

  /** Metres from `a` along a unit direction before a wall or tall prop, at most `max`. Used to draw view cones. */
  public sightLength(a: Vec2, direction: Vec2, max: number): number {
    const b = { x: a.x + direction.x * max, z: a.z + direction.z * max };
    if (this.canSee(a, b)) return max;
    let low = 0;
    let high = max;
    for (let i = 0; i < 7; i++) {
      const mid = (low + high) / 2;
      if (this.canSee(a, { x: a.x + direction.x * mid, z: a.z + direction.z * mid })) low = mid; else high = mid;
    }
    return low;
  }

  /** Steps from every reachable cell to the target; -1 where there is no route. */
  public fieldTo(target: Vec2): DistanceField {
    const field = new Int32Array(COLS * ROWS).fill(-1);
    const start = this.nearestOpen(target);
    if (start < 0) return field;
    const queue = [start];
    field[start] = 0;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const cx = cell % COLS;
      const cz = Math.floor(cell / COLS);
      for (const [dx, dz] of STEPS) {
        const next = this.open(cx, cz, dx, dz);
        if (next >= 0 && field[next] < 0) {
          field[next] = field[cell] + 1;
          queue.push(next);
        }
      }
    }
    return field;
  }

  /** Unit direction that follows the field downhill, or null at the target or with no route. */
  public direction(field: DistanceField, from: Vec2): Vec2 | null {
    const cell = this.nearestOpen(from);
    if (cell < 0 || field[cell] <= 0) return null;
    const cx = cell % COLS;
    const cz = Math.floor(cell / COLS);
    let best = -1;
    let bestScore = field[cell] + 0.5;
    for (const [dx, dz] of STEPS) {
      const next = this.open(cx, cz, dx, dz);
      if (next < 0 || field[next] < 0) continue;
      const score = field[next] + (dx !== 0 && dz !== 0 ? 0.1 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = next;
      }
    }
    if (best < 0) return null;
    const to = this.centre(best);
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    return { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  }

  /** Steps left to the field's target from a point, or -1 when the point is blocked or cut off. */
  public stepsLeft(field: DistanceField, p: Vec2): number {
    const cell = Math.floor((p.z - MIN_Z) / CELL) * COLS + Math.floor((p.x - MIN_X) / CELL);
    return this.blocked[cell] ? -1 : field[cell] ?? -1;
  }

  public reachable(from: Vec2, to: Vec2): boolean {
    const cell = this.nearestOpen(from);
    return cell >= 0 && this.fieldTo(to)[cell] >= 0;
  }

  private doorBoxes(): Box[] {
    return DOORS.filter(d => this.closedDoors.has(d.id)).map(doorBox);
  }

  private open(cx: number, cz: number, dx: number, dz: number): number {
    const x = cx + dx;
    const z = cz + dz;
    if (x < 0 || z < 0 || x >= COLS || z >= ROWS || this.blocked[z * COLS + x]) return -1;
    if (dx !== 0 && dz !== 0 && (this.blocked[cz * COLS + x] || this.blocked[z * COLS + cx])) return -1;
    return z * COLS + x;
  }

  private centre(cell: number): Vec2 {
    return { x: MIN_X + (cell % COLS + 0.5) * CELL, z: MIN_Z + (Math.floor(cell / COLS) + 0.5) * CELL };
  }

  private nearestOpen(p: Vec2): number {
    const cx = Math.floor((p.x - MIN_X) / CELL);
    const cz = Math.floor((p.z - MIN_Z) / CELL);
    let best = -1;
    let bestDistance = Infinity;
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const z = cz + dz;
        if (x < 0 || z < 0 || x >= COLS || z >= ROWS || this.blocked[z * COLS + x]) continue;
        const c = this.centre(z * COLS + x);
        const distance = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = z * COLS + x;
        }
      }
    }
    return best;
  }

  private stamp(grid: Uint8Array, boxes: Box[]): void {
    for (let i = 0; i < grid.length; i++) {
      const p = this.centre(i);
      if (boxes.some(b => Math.abs(p.x - b.x) < b.w / 2 + CLEARANCE && Math.abs(p.z - b.z) < b.d / 2 + CLEARANCE)) grid[i] = 1;
    }
  }
}
