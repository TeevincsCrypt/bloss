/** Human guards: they walk a beat with a torch, go after a thief they see, run out of breath, and return to the beat. */
import { GUARD } from './tuning.js';

import type { GuardDef, Location, Vec2 } from './layout.js';
import type { DistanceField, Nav } from './nav.js';

export type GuardMode = 'patrol' | 'look' | 'alert' | 'chase' | 'winded' | 'search';

export interface GuardState {
  def: GuardDef;
  mode: GuardMode;
  position: Vec2;
  yaw: number;
  /** How far the torch reaches. */
  range: number;
  sees: boolean;
  /** Seconds left in a mode that ends by itself. */
  left: number;
  waypoint: number;
  unseen: number;
  breath: number;
  /** Seconds before this guard will give chase again. */
  calm: number;
  target: Vec2;
}

export interface GuardSenses {
  player: Vec2;
  /** The thief is running, so a guard close by can hear it. */
  loud: boolean;
  /** Share of the usual sight range. */
  sight: number;
  pace: number;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const angleTo = (a: Vec2, b: Vec2): number => Math.atan2(b.x - a.x, b.z - a.z);

export class Guards {
  public readonly all: GuardState[];
  private readonly routes = new Map<string, { target: Vec2; version: number; field: DistanceField }>();

  /** `report` is told when a guard spots the thief or gives up. */
  constructor(location: Location, count: number, private readonly nav: Nav, private readonly report: (event: 'guard-spot' | 'guard-lost', guard: GuardState) => void) {
    this.all = location.guards.slice(0, count).map(def => ({
      def, mode: 'patrol', position: { ...def.path[0] }, yaw: angleTo(def.path[0], def.path[1]), range: GUARD.range, sees: false, left: 0, waypoint: 1, unseen: 0, breath: GUARD.breath, calm: 0, target: { ...def.path[1] },
    }));
  }

  public update(dt: number, senses: GuardSenses): void {
    for (const guard of this.all) this.step(guard, dt, senses);
  }

  private step(guard: GuardState, dt: number, { player, loud, sight, pace }: GuardSenses): void {
    const { nav } = this;
    guard.left -= dt;
    guard.calm -= dt;
    guard.range = GUARD.range * sight;
    guard.sees = guard.mode !== 'winded' && this.sees(guard, player);
    if (guard.mode !== 'chase') guard.breath = Math.min(GUARD.breath, guard.breath + dt);

    const calm = guard.mode === 'patrol' || guard.mode === 'look' || guard.mode === 'search';
    if (guard.sees && calm && guard.calm <= 0) {
      guard.mode = 'alert';
      guard.left = GUARD.reaction;
      this.report('guard-spot', guard);
    } else if (calm && guard.mode !== 'look' && loud && gap(guard.position, player) < GUARD.hearRange * sight) {
      // A noise makes a guard stop and turn round, no more.
      guard.mode = 'look';
      guard.left = GUARD.lookTime;
      guard.target = { ...player };
    }
    if (guard.sees) guard.target = { ...player };

    switch (guard.mode) {
      case 'patrol': this.walkBeat(guard, dt, pace); break;
      case 'look':
        this.turn(guard, angleTo(guard.position, guard.target), dt, 4);
        if (guard.left <= 0) guard.mode = 'patrol';
        break;
      case 'alert':
        this.turn(guard, angleTo(guard.position, guard.target), dt, 6);
        if (guard.left <= 0) {
          guard.mode = 'chase';
          guard.unseen = 0;
        }
        break;
      case 'chase': {
        guard.unseen = guard.sees ? 0 : guard.unseen + dt;
        guard.breath -= dt;
        if (guard.unseen > 0 && guard.unseen < GUARD.instinct) guard.target = { ...player };
        if (guard.breath <= 0) {
          guard.mode = 'winded';
          guard.left = GUARD.restTime;
          this.report('guard-lost', guard);
        } else if (this.strayed(guard)) this.giveUp(guard);
        else if (guard.unseen > GUARD.loseSightAfter) this.search(guard);
        else if (gap(guard.position, guard.target) > GUARD.reach) {
          if (nav.canSee(guard.position, guard.target) && nav.clearWalk(guard.position, guard.target)) this.walk(guard, angleTo(guard.position, guard.target), GUARD.chaseSpeed * pace, dt);
          else this.routeTo(guard, guard.target, GUARD.chaseSpeed * pace, dt);
        } else this.turn(guard, angleTo(guard.position, guard.target), dt, 6);
        break;
      }
      case 'winded':
        if (guard.left <= 0) {
          guard.mode = 'patrol';
          guard.calm = GUARD.calm;
        }
        break;
      case 'search':
        if (!this.strayed(guard) && gap(guard.position, guard.target) > 1.2 && this.routeTo(guard, guard.target, GUARD.searchSpeed * pace, dt)) {
          guard.left = GUARD.searchTime;
          break;
        }
        guard.yaw = wrap(guard.yaw + dt * 1.5);
        if (guard.left <= 0) guard.mode = 'patrol';
    }
  }

  private sees(guard: GuardState, p: Vec2): boolean {
    const d = gap(guard.position, p);
    if (d > guard.range || !this.nav.canSee(guard.position, p)) return false;
    return d < GUARD.touch || Math.abs(wrap(angleTo(guard.position, p) - guard.yaw)) < GUARD.halfAngle;
  }

  /** Goes to where the thief was last seen and looks round. */
  private search(guard: GuardState): void {
    guard.mode = 'search';
    guard.left = GUARD.searchTime;
    this.report('guard-lost', guard);
  }

  private giveUp(guard: GuardState): void {
    guard.mode = 'patrol';
    guard.left = 0;
    guard.calm = GUARD.calm;
    this.report('guard-lost', guard);
  }

  /** Too far from the beat. Nobody is chased back to where they started. */
  private strayed({ position, def: { path } }: GuardState): boolean {
    return path.every((a, i) => {
      const b = path[(i + 1) % path.length];
      const length = gap(a, b) || 1;
      const along = Math.min(1, Math.max(0, ((position.x - a.x) * (b.x - a.x) + (position.z - a.z) * (b.z - a.z)) / (length * length)));
      return Math.hypot(position.x - a.x - (b.x - a.x) * along, position.z - a.z - (b.z - a.z) * along) > GUARD.leash;
    });
  }

  /** Walks from point to point, stopping at each to shine the torch left and right. */
  private walkBeat(guard: GuardState, dt: number, pace: number): void {
    const { path } = guard.def;
    const next = path[guard.waypoint];
    if (gap(guard.position, next) < 0.7) {
      guard.waypoint = (guard.waypoint + 1) % path.length;
      guard.left = GUARD.pause;
    }
    if (guard.left > 0) {
      this.turn(guard, angleTo(guard.position, path[guard.waypoint]) + Math.sin(guard.left / GUARD.pause * Math.PI * 2) * 0.5, dt, 1.8);
      return;
    }
    // A shutter can cut the beat in two: carry on with the next point.
    if (!this.routeTo(guard, path[guard.waypoint], GUARD.walkSpeed * pace, dt)) guard.waypoint = (guard.waypoint + 1) % path.length;
  }

  private routeTo(guard: GuardState, target: Vec2, speed: number, dt: number): boolean {
    let route = this.routes.get(guard.def.id);
    if (!route || route.version !== this.nav.version || gap(route.target, target) > 0.6) {
      route = { target: { ...target }, version: this.nav.version, field: this.nav.fieldTo(target) };
      this.routes.set(guard.def.id, route);
    }
    const direction = this.nav.direction(route.field, guard.position);
    if (!direction) return false;
    this.walk(guard, Math.atan2(direction.x, direction.z), speed, dt, direction);
    return true;
  }

  private walk(guard: GuardState, yaw: number, speed: number, dt: number, direction = { x: Math.sin(yaw), z: Math.cos(yaw) }): void {
    guard.position.x += direction.x * speed * dt;
    guard.position.z += direction.z * speed * dt;
    this.turn(guard, yaw, dt, 4.5);
  }

  private turn(guard: GuardState, yaw: number, dt: number, rate: number): void {
    const left = wrap(yaw - guard.yaw);
    guard.yaw = wrap(guard.yaw + Math.sign(left) * Math.min(Math.abs(left), dt * rate));
  }
}
