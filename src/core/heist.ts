/**
 * One heist, start to finish: greed, loot, security, exposure, extraction and scoring.
 * It knows nothing about rendering. The game mode feeds it the player's position each frame and shows the events it emits.
 */
import { NO_TALENT } from './crew.js';
import { Guards } from './guards.js';
import { caseSize, doorBox, roomAt } from './layout.js';
import { LOCATIONS } from './locations/index.js';
import { Nav } from './nav.js';
import {
  ARTEFACTS, BONUS, CAMERA, DRONE, EXPOSURE, EXTRACTION, GUARD, LEVEL_NAMES, LEVEL_THRESHOLDS, ONE_MORE, PLAYER, RUN, SHIFTS, UPGRADE_EFFECT,
} from './tuning.js';

import type { Talent } from './crew.js';
import type { GuardState } from './guards.js';
import type { CameraDef, DroneDef, ExhibitDef, LaserDef, Location, Vec2 } from './layout.js';
import type { DistanceField } from './nav.js';
import type { ArtefactDef, ArtefactKind, ShiftDef, UpgradeId } from './tuning.js';

export type UpgradeLevels = Record<UpgradeId, number>;

export interface PlayerInput {
  position: Vec2;
  /** Height of the feet above the floor. */
  feet: number;
  sprinting: boolean;
  moving: boolean;
}

export interface ExhibitState {
  def: ExhibitDef;
  info: ArtefactDef;
  value: number;
  status: 'display' | 'carried' | 'dropped';
  position: Vec2;
  /** Greed is charged once per artefact, so dropping and retaking one is free. */
  greedCharged: boolean;
}

export interface CameraState { def: CameraDef; active: boolean; yaw: number; range: number; sees: boolean }
export interface LaserState { def: LaserDef; active: boolean; on: boolean; warning: boolean; offset: number }
export type DroneMode = 'dormant' | 'booting' | 'patrol' | 'investigate' | 'chase' | 'search' | 'cooling' | 'jammed';
export interface DroneState {
  def: DroneDef; mode: DroneMode; position: Vec2; yaw: number; sees: boolean;
  waypoint: number; unseen: number; bootLeft: number; heat: number; coolLeft: number; searchLeft: number; target: Vec2;
}

export interface Guide { goal: string; marker: { point: Vec2; label: string } | null }

export type HeistEvent =
  | { type: 'steal-start'; exhibit: ExhibitState }
  | { type: 'steal-cancel' }
  | { type: 'stolen'; exhibit: ExhibitState }
  | { type: 'dropped'; exhibit: ExhibitState }
  | { type: 'bag-full'; exhibit: ExhibitState }
  | { type: 'level'; level: number; previous: number }
  | { type: 'spotted'; source: string; place: string }
  | { type: 'laser'; label: string }
  | { type: 'door-warning'; id: string; seconds: number }
  | { type: 'door'; id: string }
  | { type: 'drone-chase'; id: string }
  | { type: 'drone-overheat'; id: string }
  | { type: 'guard-spot' | 'guard-lost'; guard: GuardState }
  | { type: 'jam' }
  | { type: 'extraction-start' }
  | { type: 'extraction-state'; state: 'running' | 'seen' | 'left' }
  | { type: 'one-more-offer'; exhibit: ExhibitState }
  | { type: 'one-more'; exhibit: ExhibitState }
  | { type: 'time-warning'; seconds: number }
  | { type: 'finished'; result: HeistResult };

export interface HeistResult {
  success: boolean;
  reason: string;
  shift: number;
  items: { kind: ArtefactKind; name: string; value: number }[];
  haul: number;
  bonuses: { label: string; amount: number }[];
  total: number;
  time: number;
  timeLeft: number;
  level: number;
  greed: number;
  detections: number;
  perfect: boolean;
  finalSecond: boolean;
  impossible: boolean;
  gotRelic: boolean;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

export function levelForGreed(greed: number): number {
  let level = 1;
  LEVEL_THRESHOLDS.forEach((threshold, i) => { if (greed >= threshold) level = i + 1; });
  return level;
}

export class Heist {
  public readonly location: Location;
  public readonly nav: Nav;
  public readonly shift: ShiftDef;
  public readonly capacity: number;
  public readonly extractionDuration: number;
  public readonly exhibits: ExhibitState[];
  public readonly cameras: CameraState[];
  public readonly lasers: LaserState[];
  public readonly drones: DroneState[];
  private readonly watch: Guards;

  public greed = 0;
  public level = 1;
  public exposure = 0;
  public elapsed = 0;
  public timeLeft: number;
  public detections = 0;
  public alarmLeft = 0;
  public jamLeft = 0;
  public jammerCharges: number;
  /** Something is looking at the player right now. */
  public seen = false;
  public seenBy = '';
  public stealing: { exhibit: ExhibitState; progress: number; duration: number } | null = null;
  /** Off the pad the countdown stops; while something watches the player it runs at half speed. */
  public extraction: { left: number; state: 'running' | 'seen' | 'left' } | null = null;
  /** The marked artefact, once the pad has dared the player to go back for it. Taking the dare happens once a heist. */
  public oneMore: { exhibit: ExhibitState; taken: boolean; stake: number } | null = null;
  public result: HeistResult | null = null;

  /** Seconds until each warned shutter drops. */
  public readonly shutters = new Map<string, number>();

  private events: HeistEvent[] = [];
  private offeredOnce = false;
  private nextOffer = 0;
  protected player: PlayerInput = { position: { x: 0, z: 0 }, feet: 0, sprinting: false, moving: false };
  private unseenFor = 0;
  private sightTime = 0;
  private laserCooldown = 0;
  private lastThreat = '';
  private pingLeft: number = DRONE.lockdownPing;
  private lastWarning = Infinity;
  private field: DistanceField | null = null;
  private fieldAge = Infinity;
  private fieldVersion = -1;
  private readonly droneFields = new Map<string, { target: Vec2; version: number; field: DistanceField }>();

  constructor(public readonly shiftIndex: number, private readonly upgrades: UpgradeLevels, location?: Location, private readonly talent: Talent = NO_TALENT, shift?: ShiftDef) {
    this.shift = shift ?? SHIFTS[Math.min(SHIFTS.length - 1, Math.max(0, shiftIndex))];
    this.location = location ?? LOCATIONS[this.shift.location];
    this.nav = new Nav(this.location);
    this.player.position = { ...this.location.spawn };
    this.capacity = PLAYER.baseCapacity + upgrades.bag * UPGRADE_EFFECT.bagPerLevel + talent.bag;
    this.extractionDuration = Math.max(EXTRACTION.minDuration, EXTRACTION.duration - upgrades.boost * UPGRADE_EFFECT.boostPerLevel) + talent.escape;
    this.jammerCharges = upgrades.jammer + talent.jammers;
    this.timeLeft = this.shift.duration;
    this.exhibits = this.location.exhibits.map(def => ({
      def,
      info: ARTEFACTS[def.kind],
      value: Math.round(ARTEFACTS[def.kind].value * this.shift.valueMultiplier),
      status: 'display',
      position: { x: def.x, z: def.z },
      greedCharged: false,
    }));
    this.cameras = this.location.cameras.map(def => ({ def, active: false, yaw: def.yaw, range: 0, sees: false }));
    this.lasers = this.location.lasers.map(def => ({ def, active: false, on: false, warning: false, offset: 0 }));
    this.drones = this.location.drones.slice(0, this.shift.drones).map(def => ({
      def, mode: 'dormant', position: { ...def.path[0] }, yaw: 0, sees: false, waypoint: 1, unseen: 0, bootLeft: DRONE.bootTime, heat: 0, coolLeft: 0, searchLeft: 0, target: { ...def.path[0] },
    }));
    this.watch = new Guards(this.location, this.shift.guards, this.nav, (type, guard) => this.events.push({ type, guard }));
    this.applyLevel();
    this.updateCameras(0);
    this.updateLasers();
  }

  // ---------------------------------------------------------------- queries

  public get carried(): ExhibitState[] { return this.exhibits.filter(e => e.status === 'carried'); }
  public get carriedValue(): number { return this.carried.reduce((sum, e) => sum + e.value, 0); }
  public get carriedWeight(): number { return this.carried.reduce((sum, e) => sum + e.info.weight, 0); }
  public get levelName(): string { return LEVEL_NAMES[this.level - 1]; }

  /** Multiplier on walking speed from who is walking, their boots and the weight of the bag. */
  public get speedFactor(): number {
    const load = Math.min(1, this.carriedWeight / this.capacity);
    return this.talent.speed * (1 + this.upgrades.boots * UPGRADE_EFFECT.bootsPerLevel) * (1 - PLAYER.heavyPenalty * load);
  }

  /** What to do next and where, when a story decides that. Null leaves it to the player. */
  public get guide(): Guide | null {
    const dare = this.oneMore;
    if (!dare?.taken || dare.exhibit.status === 'carried') return null;
    return { goal: `Get the ${dare.exhibit.info.name}, or leave without it`, marker: { point: dare.exhibit.position, label: 'ONE MORE' } };
  }

  /** The dare can be taken right now. It never stands in the way of leaving. */
  public get dared(): boolean { return this.oneMore !== null && !this.oneMore.taken && !this.result && this.carried.length > 0 && this.onPad(); }
  /** The marked artefact is in the bag, so escaping pays the stake again. */
  public get doubled(): boolean { return this.oneMore !== null && this.oneMore.taken && this.oneMore.exhibit.status === 'carried'; }

  public onPad(p: Vec2 = this.player.position): boolean { return distance(p, this.location.pad) <= EXTRACTION.radius; }

  /** What the interact key would take. A case in reach comes before loot on the floor, so you can drop one thing and take another. */
  public nearestExhibit(): ExhibitState | null {
    let best: ExhibitState | null = null;
    let bestDistance = Infinity;
    for (const e of this.exhibits) {
      if (e.status === 'carried') continue;
      const d = distance(e.position, this.player.position);
      const rank = d + (e.status === 'dropped' ? 100 : 0);
      if (d <= this.reach(e) && rank < bestDistance) {
        best = e;
        bestDistance = rank;
      }
    }
    return best;
  }

  /** People on a beat. */
  public get guards(): GuardState[] { return this.watch.all; }

  /** The closest drone that is awake, for its hum. */
  public nearestDrone(): { position: Vec2 | null } {
    let position: Vec2 | null = null;
    let best = Infinity;
    for (const drone of this.drones) {
      const d = distance(drone.position, this.player.position);
      if (drone.mode === 'dormant' || d >= best) continue;
      best = d;
      position = drone.position;
    }
    return { position };
  }

  /** The marked artefact always fits: the thief carries it out in their arms. */
  public fits(exhibit: ExhibitState): boolean {
    return (this.oneMore?.taken === true && this.oneMore.exhibit === exhibit) || this.carriedWeight + exhibit.info.weight <= this.capacity;
  }

  public drain(): HeistEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---------------------------------------------------------------- actions

  /** The one interact key: steal what is in reach, or start extraction on the pad. */
  public interact(): void {
    if (this.result) return;
    if (this.stealing) return;
    const exhibit = this.nearestExhibit();
    if (exhibit) {
      if (!this.fits(exhibit)) {
        this.events.push({ type: 'bag-full', exhibit });
        return;
      }
      const duration = exhibit.info.stealTime * this.talent.stealTime * (1 - this.upgrades.hands * UPGRADE_EFFECT.handsPerLevel) * (exhibit.status === 'dropped' ? 0.3 : 1);
      this.stealing = { exhibit, progress: 0, duration };
      this.events.push({ type: 'steal-start', exhibit });
      return;
    }
    if (this.onPad() && !this.extraction && this.carried.length > 0) {
      this.extraction = { left: this.extractionDuration, state: 'running' };
      this.events.push({ type: 'extraction-start' });
      for (const drone of this.drones) {
        if (!['dormant', 'booting', 'jammed'].includes(drone.mode) && distance(drone.position, this.location.pad) < EXTRACTION.pulseRadius) this.stun(drone, EXTRACTION.pulseStun);
      }
      this.summonDrones(this.level >= 5 ? 2 : 1);
    }
  }

  /** The security level the dare would bring. */
  public get dareLevel(): number { return Math.min(5, this.level + ONE_MORE.levels); }

  /** Goes back for the marked artefact. What is in the bag is the stake, and security goes up there and then. */
  public takeDare(): boolean {
    if (!this.dared || this.stealing) return false;
    const dare = this.oneMore!;
    dare.taken = true;
    dare.stake = this.carriedValue;
    this.extraction = null;
    this.raiseGreed(LEVEL_THRESHOLDS[this.dareLevel - 1]);
    this.events.push({ type: 'one-more', exhibit: dare.exhibit });
    return true;
  }

  /** Puts down the least valuable artefact at the player's feet. */
  public dropCheapest(): void {
    if (this.result || this.stealing) return;
    const cheapest = [...this.carried].sort((a, b) => a.value - b.value)[0];
    if (!cheapest) return;
    cheapest.status = 'dropped';
    cheapest.position = { ...this.player.position };
    this.events.push({ type: 'dropped', exhibit: cheapest });
    if (this.carried.length === 0) this.extraction = null;
  }

  public jam(): boolean {
    if (this.result || this.jammerCharges <= 0 || this.jamLeft > 0) return false;
    this.jammerCharges--;
    this.jamLeft = UPGRADE_EFFECT.jammerDuration;
    this.events.push({ type: 'jam' });
    return true;
  }

  // ---------------------------------------------------------------- tick

  public tick(dt: number, player: PlayerInput): void {
    if (this.result || dt <= 0) return;
    this.player = player;
    this.elapsed += dt;
    this.timeLeft -= dt;
    this.jamLeft = Math.max(0, this.jamLeft - dt);
    this.alarmLeft = Math.max(0, this.alarmLeft - dt);
    this.laserCooldown = Math.max(0, this.laserCooldown - dt);
    this.warnTime();

    this.updateDoors(dt);
    this.updateCameras(dt);
    this.updateLasers();
    this.updateDrones(dt);
    this.watch.update(dt, { player: player.position, loud: player.sprinting && player.moving, sight: this.sightScale, pace: this.shift.droneSpeed });
    this.updateExposure(dt);
    this.updateStealing(dt);
    this.updateExtraction(dt);
    this.updateOffer();

    if (this.result) return;
    if (this.exposure >= EXPOSURE.max) this.fail(`Caught by ${this.lastThreat || 'security'}`);
    else if (this.timeLeft <= 0) this.fail(this.level >= 5 ? 'The lockdown sealed the building' : 'Time ran out and the police sealed the building');
  }

  private reach(e: ExhibitState): number {
    return e.status === 'dropped' ? 1.6 : PLAYER.interactRange + caseSize(e.def.kind) / 2 - 0.6;
  }

  private warnTime(): void {
    for (const mark of [60, 30, 10]) {
      if (this.timeLeft <= mark && this.lastWarning > mark) {
        this.lastWarning = mark;
        this.events.push({ type: 'time-warning', seconds: mark });
      }
    }
  }

  // ---------------------------------------------------------------- greed

  private addGreed(exhibit: ExhibitState): void {
    if (exhibit.greedCharged) return;
    exhibit.greedCharged = true;
    const greed = this.greed + exhibit.info.greed;
    // The relic is wired to the master alarm: it always means Total Lockdown.
    this.raiseGreed(exhibit.def.kind === 'relic' ? Math.max(greed, LEVEL_THRESHOLDS[4]) : greed);
  }

  private raiseGreed(greed: number): void {
    this.greed = Math.min(100, Math.max(this.greed, greed));
    const next = levelForGreed(this.greed);
    if (next === this.level) return;
    const previous = this.level;
    this.level = next;
    if (next === 5) {
      this.timeLeft = Math.min(this.timeLeft, RUN.lockdownDuration);
      this.lastWarning = Math.min(this.lastWarning, this.timeLeft + 0.01);
      this.pingLeft = 4;
    }
    this.applyLevel();
    this.events.push({ type: 'level', level: next, previous });
  }

  private applyLevel(): void {
    for (const camera of this.cameras) camera.active = this.level >= camera.def.minLevel;
    for (const laser of this.lasers) laser.active = this.level + this.shift.laserOffset >= laser.def.minLevel;
    for (const drone of this.drones) {
      if (drone.mode === 'dormant' && this.level > 1 && this.level + this.shift.droneOffset >= drone.def.minLevel) drone.mode = 'booting';
    }
  }

  private updateDoors(dt: number): void {
    for (const door of this.location.doors) {
      if (door.closesAt === 0 || this.nav.isDoorClosed(door.id)) continue;
      if (this.level < door.closesAt) continue;
      const left = this.shutters.get(door.id);
      if (left === undefined) {
        this.shutters.set(door.id, door.delay);
        this.events.push({ type: 'door-warning', id: door.id, seconds: door.delay });
        continue;
      }
      this.shutters.set(door.id, left - dt);
      if (left - dt > 0) continue;
      const box = doorBox(door);
      const p = this.player.position;
      // Never shut on the player: wait until they are clear of the doorway.
      if (Math.abs(p.x - box.x) < box.w / 2 + 0.9 && Math.abs(p.z - box.z) < box.d / 2 + 0.9) continue;
      this.nav.setDoorClosed(door.id, true);
      this.events.push({ type: 'door', id: door.id });
    }
  }

  // ---------------------------------------------------------------- security

  private get sightScale(): number { return 1 - this.upgrades.cloak * UPGRADE_EFFECT.cloakRangePerLevel; }
  private get fillScale(): number {
    return this.shift.fillMultiplier * this.talent.seen * (1 - this.upgrades.cloak * UPGRADE_EFFECT.cloakFillPerLevel);
  }

  private inCone(from: Vec2, yaw: number, range: number, halfAngle: number): boolean {
    const p = this.player.position;
    const d = distance(from, p);
    if (d > range) return false;
    if (d > 0.8 && Math.abs(wrap(Math.atan2(p.x - from.x, p.z - from.z) - yaw)) > halfAngle) return false;
    return this.nav.canSee(from, p);
  }

  private updateCameras(dt: number): void {
    const i = this.level - 1;
    for (const camera of this.cameras) {
      camera.range = CAMERA.range[i] * this.sightScale * (camera.def.reach ?? 1);
      camera.sees = false;
      if (!camera.active || this.jamLeft > 0) continue;
      sweepPhase.set(camera, (sweepPhase.get(camera) ?? camera.def.phase) + dt * CAMERA.sweepSpeed[i] * this.shift.sweepMultiplier);
      camera.yaw = camera.def.yaw + Math.sin(sweepPhase.get(camera)!) * camera.def.sweep;
      camera.sees = this.inCone(camera.def, camera.yaw, camera.range, CAMERA.halfAngle);
    }
  }

  private updateLasers(): void {
    for (const laser of this.lasers) {
      const { def } = laser;
      const cycle = (((this.elapsed / def.period + def.phase) % 1) + 1) % 1;
      laser.offset = def.mode === 'sweep' ? Math.sin(cycle * Math.PI * 2) * def.travel : 0;
      const powered = laser.active && this.jamLeft <= 0;
      laser.on = powered && (def.mode === 'sweep' || cycle < def.onShare);
      laser.warning = powered && def.mode === 'blink' && cycle > 0.86;
      if (laser.on && this.laserCooldown <= 0 && this.touchesLaser(laser)) {
        this.laserCooldown = EXPOSURE.laserCooldown;
        this.exposure += EXPOSURE.laserHit * this.shift.fillMultiplier;
        this.unseenFor = 0;
        this.lastThreat = `the ${def.label.toLowerCase()} laser`;
        this.events.push({ type: 'laser', label: def.label });
        this.detect(def.label);
      }
    }
  }

  /** Beam position now: its line shifted along its normal. */
  public laserLine(laser: LaserState): { x1: number; z1: number; x2: number; z2: number } {
    const { def, offset } = laser;
    return def.z1 === def.z2
      ? { x1: def.x1, x2: def.x2, z1: def.z1 + offset, z2: def.z2 + offset }
      : { x1: def.x1 + offset, x2: def.x2 + offset, z1: def.z1, z2: def.z2 };
  }

  private touchesLaser(laser: LaserState): boolean {
    if (laser.def.low && this.player.feet > PLAYER.jumpClearance) return false;
    const line = this.laserLine(laser);
    const p = this.player.position;
    const reach = PLAYER.radius * 0.7;
    const inside = line.z1 === line.z2
      ? p.x > Math.min(line.x1, line.x2) - reach && p.x < Math.max(line.x1, line.x2) + reach && Math.abs(p.z - line.z1) < reach
      : p.z > Math.min(line.z1, line.z2) - reach && p.z < Math.max(line.z1, line.z2) + reach && Math.abs(p.x - line.x1) < reach;
    return inside;
  }

  private updateDrones(dt: number): void {
    const p = this.player.position;
    const speedScale = this.shift.droneSpeed;
    if (this.level >= 5 && this.jamLeft <= 0) {
      this.pingLeft -= dt;
      if (this.pingLeft <= 0) {
        this.pingLeft = DRONE.lockdownPing;
        this.summonDrones(2);
      }
    }
    for (const drone of this.drones) {
      drone.sees = false;
      if (drone.mode === 'dormant') continue;
      if (this.jamLeft > 0) {
        if (drone.mode !== 'booting') drone.mode = 'jammed';
        continue;
      }
      if (drone.mode === 'booting') {
        drone.bootLeft -= dt;
        if (drone.bootLeft > 0) continue;
        drone.mode = 'patrol';
      }
      if (drone.mode === 'cooling') {
        drone.coolLeft -= dt;
        if (drone.coolLeft > 0) continue;
        drone.heat = 0;
        this.startSearch(drone, drone.position);
      }
      if (drone.mode === 'jammed') this.startSearch(drone, drone.position);

      drone.sees = this.inCone(drone.position, drone.yaw, DRONE.viewRange * this.sightScale, DRONE.viewHalfAngle);
      if (drone.sees) {
        if (drone.mode !== 'chase') this.events.push({ type: 'drone-chase', id: drone.def.id });
        drone.mode = 'chase';
        drone.unseen = 0;
        drone.target = { ...p };
      } else if (drone.mode === 'chase') {
        drone.unseen += dt;
        if (drone.unseen > DRONE.loseSightAfter) this.startSearch(drone, drone.target);
        else drone.target = { ...p };
      } else if (this.player.sprinting && this.player.moving && distance(drone.position, p) < DRONE.hearRange * this.sightScale) {
        drone.mode = 'investigate';
        drone.target = { ...p };
      }

      drone.heat = drone.mode === 'chase' ? drone.heat + dt : Math.max(0, drone.heat - dt * 0.7);
      if (drone.heat > DRONE.chaseLimit) {
        this.stun(drone, DRONE.coolTime);
        this.events.push({ type: 'drone-overheat', id: drone.def.id });
        continue;
      }

      switch (drone.mode) {
        case 'chase': {
          const direction = this.nav.canSee(drone.position, p) ? this.straight(drone.position, p) : this.nav.direction(this.playerField(dt), drone.position);
          // Hold just inside grabbing distance instead of sitting on the player.
          if (distance(drone.position, p) > EXPOSURE.grabRange * 0.8) this.fly(drone, direction, DRONE.chaseSpeed[this.level - 1] * speedScale, dt);
          else this.face(drone, this.straight(drone.position, p), dt);
          break;
        }
        case 'investigate':
          if (distance(drone.position, drone.target) < 1.2 || !this.routeTo(drone, drone.target, 3.2 * speedScale, dt)) this.startSearch(drone, drone.position);
          break;
        case 'search':
          if (distance(drone.position, drone.target) > 1.2 && this.routeTo(drone, drone.target, 3 * speedScale, dt)) break;
          drone.yaw += dt * 2.2;
          drone.searchLeft -= dt;
          if (drone.searchLeft <= 0) drone.mode = 'patrol';
          break;
        default: {
          const next = drone.def.path[drone.waypoint];
          if (distance(drone.position, next) < 0.8) drone.waypoint = (drone.waypoint + 1) % drone.def.path.length;
          this.routeTo(drone, drone.def.path[drone.waypoint], DRONE.patrolSpeed * speedScale, dt);
        }
      }
    }
    this.fieldAge += dt;
  }

  private stun(drone: DroneState, seconds: number): void {
    drone.mode = 'cooling';
    drone.coolLeft = seconds;
    drone.sees = false;
  }

  private startSearch(drone: DroneState, where: Vec2): void {
    drone.mode = 'search';
    drone.target = { ...where };
    drone.searchLeft = DRONE.searchTime;
  }

  /** Sends the closest awake drones to where the player is now. */
  protected summonDrones(count: number): void {
    this.drones
      .filter(d => d.mode === 'patrol' || d.mode === 'search')
      .sort((a, b) => distance(a.position, this.player.position) - distance(b.position, this.player.position))
      .slice(0, count)
      .forEach(d => {
        d.mode = 'investigate';
        d.target = { ...this.player.position };
      });
  }

  private playerField(dt: number): DistanceField {
    if (!this.field || this.fieldAge > 0.3 || this.fieldVersion !== this.nav.version) {
      this.field = this.nav.fieldTo(this.player.position);
      this.fieldAge = -dt;
      this.fieldVersion = this.nav.version;
    }
    return this.field;
  }

  private routeTo(drone: DroneState, target: Vec2, speed: number, dt: number): boolean {
    let cached = this.droneFields.get(drone.def.id);
    if (!cached || cached.version !== this.nav.version || distance(cached.target, target) > 0.1) {
      cached = { target: { ...target }, version: this.nav.version, field: this.nav.fieldTo(target) };
      this.droneFields.set(drone.def.id, cached);
    }
    const direction = this.nav.direction(cached.field, drone.position);
    if (!direction) return false;
    this.fly(drone, direction, speed, dt);
    return true;
  }

  private straight(a: Vec2, b: Vec2): Vec2 {
    const d = distance(a, b) || 1;
    return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
  }

  private fly(drone: DroneState, direction: Vec2 | null, speed: number, dt: number): void {
    if (!direction) return;
    drone.position.x += direction.x * speed * dt;
    drone.position.z += direction.z * speed * dt;
    this.face(drone, direction, dt);
  }

  private face(drone: DroneState, direction: Vec2, dt: number): void {
    const turn = wrap(Math.atan2(direction.x, direction.z) - drone.yaw);
    drone.yaw = wrap(drone.yaw + Math.sign(turn) * Math.min(Math.abs(turn), dt * 5));
  }

  // ---------------------------------------------------------------- exposure

  private updateExposure(dt: number): void {
    const i = this.level - 1;
    let fill = 0;
    let source = '';
    let strongest = 0;
    const consider = (rate: number, label: string): void => {
      fill += rate;
      if (rate > strongest) {
        strongest = rate;
        source = label;
      }
    };
    for (const camera of this.cameras) if (camera.sees) consider(CAMERA.fill[i] * (this.player.sprinting ? EXPOSURE.sprintFactor : 1), camera.def.label);
    for (const drone of this.drones) {
      if (!drone.sees) continue;
      const gap = distance(drone.position, this.player.position);
      const closeness = 1 - 0.85 * Math.min(1, gap / DRONE.viewRange);
      consider(gap < EXPOSURE.grabRange ? EXPOSURE.grabRate : DRONE.fill[i] * closeness, drone.def.label);
    }
    for (const guard of this.watch.all) {
      if (!guard.sees) continue;
      const gap = distance(guard.position, this.player.position);
      consider(gap < EXPOSURE.grabRange ? GUARD.grab : GUARD.fill * (1 - 0.85 * Math.min(1, gap / GUARD.range)), guard.def.label);
    }
    this.seen = fill > 0;
    this.seenBy = source;
    if (this.seen) {
      // Several watchers add up, but never past what one drone grab does.
      this.exposure += Math.min(fill, EXPOSURE.grabRate) * this.fillScale * dt;
      this.unseenFor = 0;
      this.lastThreat = source;
      const before = this.sightTime;
      this.sightTime += Math.min(fill, EXPOSURE.grabRate) * this.fillScale * dt;
      if (before < EXPOSURE.spottedAt && this.sightTime >= EXPOSURE.spottedAt) this.detect(source);
    } else {
      this.unseenFor += dt;
      if (this.unseenFor > EXPOSURE.decayDelay) {
        this.exposure = Math.max(0, this.exposure - EXPOSURE.decayRate * dt);
        this.sightTime = 0;
      }
    }
    this.exposure = Math.min(EXPOSURE.max, this.exposure);
  }

  private detect(source: string): void {
    this.detections++;
    this.alarmLeft = EXPOSURE.alarmDuration;
    this.events.push({ type: 'spotted', source, place: roomAt(this.location, this.player.position)?.name ?? this.location.name });
    this.summonDrones(1);
  }

  // ---------------------------------------------------------------- stealing and escape

  private updateStealing(dt: number): void {
    const s = this.stealing;
    if (!s) return;
    if (distance(s.exhibit.position, this.player.position) > this.reach(s.exhibit) + 0.35) {
      this.stealing = null;
      this.events.push({ type: 'steal-cancel' });
      return;
    }
    s.progress += dt / s.duration;
    if (s.progress < 1) return;
    this.stealing = null;
    s.exhibit.status = 'carried';
    this.events.push({ type: 'stolen', exhibit: s.exhibit });
    this.addGreed(s.exhibit);
  }

  private updateExtraction(dt: number): void {
    const e = this.extraction;
    if (!e) return;
    const state = !this.onPad() ? 'left' : this.seen ? 'seen' : 'running';
    if (state !== e.state) {
      e.state = state;
      this.events.push({ type: 'extraction-state', state });
    }
    if (state === 'left') return;
    e.left -= dt * (state === 'seen' ? EXTRACTION.seenSpeed : 1);
    if (e.left <= 0) this.succeed();
  }

  /** The first time the thief reaches the pad with loot, one artefact still on display is marked: the best there is time for. */
  private updateOffer(): void {
    if (this.result || !this.onPad() || this.carried.length === 0 || this.oneMore?.taken || this.elapsed < this.nextOffer) return;
    if (this.oneMore?.exhibit.status === 'display') return;
    const exhibit = this.temptation();
    this.oneMore = exhibit && { exhibit, taken: false, stake: 0 };
    this.nextOffer = this.elapsed + 1;
    if (!exhibit || this.offeredOnce) return;
    this.offeredOnce = true;
    this.events.push({ type: 'one-more-offer', exhibit });
  }

  /** Never the Relic: that is a heist of its own. */
  private temptation(): ExhibitState | null {
    const field = this.nav.fieldTo(this.location.pad);
    const time = (this.dareLevel >= 5 ? Math.min(this.timeLeft, RUN.lockdownDuration) : this.timeLeft) - this.extractionDuration - ONE_MORE.spareTime;
    const there = (e: ExhibitState): number => {
      const steps = this.nav.stepsLeft(field, e.position);
      return steps < 0 ? Infinity : steps * 0.5 * 2 / (ONE_MORE.pace * this.speedFactor) + e.info.stealTime * this.talent.stealTime;
    };
    return this.exhibits.filter(e => e.status === 'display' && e.def.kind !== 'relic' && there(e) < time)
      .sort((a, b) => b.value - a.value || there(b) - there(a))[0] ?? null;
  }

  protected push(event: HeistEvent): void { this.events.push(event); }

  private finish(success: boolean, reason: string): void {
    const items = this.carried.map(e => ({ kind: e.def.kind, name: e.info.name, value: e.value }));
    const haul = this.carriedValue;
    const baseHaul = this.carried.reduce((sum, e) => sum + e.info.value, 0);
    const perfect = success && this.detections === 0 && items.length >= RUN.perfectMinItems;
    const finalSecond = success && this.timeLeft <= RUN.finalSecond;
    const impossible = success && baseHaul >= RUN.impossibleHaul;
    const bonuses: { label: string; amount: number }[] = [];
    if (success) {
      const add = (label: string, share: number): void => { if (share > 0) bonuses.push({ label, amount: Math.round(haul * share) }); };
      if (this.detections === 0) add(perfect ? 'PERFECT HEIST' : 'STEALTH BONUS', BONUS.stealth);
      add('GREED BONUS', BONUS.greedByLevel[this.level - 1]);
      if (finalSecond) add('FINAL SECOND', BONUS.finalSecond);
      if (impossible) add('IMPOSSIBLE HAUL', BONUS.impossible);
      if (this.doubled) bonuses.push({ label: 'ONE MORE', amount: Math.min(this.oneMore!.stake, haul - this.oneMore!.exhibit.value) });
    }
    this.result = {
      success, reason, items, haul, bonuses, perfect, finalSecond, impossible,
      shift: this.shiftIndex,
      total: success ? haul + bonuses.reduce((sum, b) => sum + b.amount, 0) : 0,
      time: this.elapsed,
      timeLeft: Math.max(0, this.timeLeft),
      level: this.level,
      greed: this.greed,
      detections: this.detections,
      gotRelic: this.carried.some(e => e.def.kind === 'relic'),
    };
    this.events.push({ type: 'finished', result: this.result });
  }

  private succeed(): void { this.finish(true, 'Extracted'); }
  protected fail(reason: string): void { this.finish(false, reason); }
}

/** Sweep clocks live here so a camera keeps its place when security speeds it up. */
const sweepPhase = new WeakMap<CameraState, number>();
