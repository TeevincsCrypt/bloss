/**
 * The opening: the Relic job that put the thief in prison, played rather than watched. Nobody can lose it early and nobody
 * can win it. It is over in under a minute: take the Relic, run, and have every door slam in your face.
 */
import { NO_TALENT } from './crew.js';
import { distance, Heist } from './heist.js';
import { MUSEUM } from './locations/museum.js';
import { newSave } from './progression.js';

import type { Talent } from './crew.js';
import type { Guide, PlayerInput } from './heist.js';
import type { Location } from './layout.js';
import type { ShiftDef } from './tuning.js';

/** The museum on the night of the job. The doors answer to the story here, not to the security level. */
const NIGHT: Location = { ...MUSEUM, goal: 'Take the BLOSS Relic.', spawn: { x: 0, z: -7 }, doors: MUSEUM.doors.map(door => ({ ...door, closesAt: 0 })) };
const JOB: ShiftDef = {
  name: 'THE RELIC JOB', location: 'museum', blurb: '', valueMultiplier: 1, fillMultiplier: 0.6, sweepMultiplier: 0.9, laserOffset: 0, droneOffset: 0, droneSpeed: 0.9, drones: 4, guards: 0, duration: 100,
};

/** Room in the bag for whatever a curious player grabs on the way. */
const SPARE_BAG = 12;
const SLAM_AT = 5.8;        // m from the last way out when it shuts
const SLAM_AFTER = 13;      // s after the theft when it shuts anyway
const CORNERED = 3.4;       // s between the last door and the arrest
/** The most the detection bar can reach before the end is due. */
const CLOSE_CALL = 62;

export class Prologue extends Heist {
  private readonly wayOut = NIGHT.doors.find(door => door.id === 'service')!;
  private ranFor = -1;
  private corneredFor = -1;

  constructor(talent: Talent = NO_TALENT) {
    super(0, newSave().upgrades, NIGHT, { ...talent, bag: talent.bag + SPARE_BAG }, JOB);
  }

  public override get guide(): Guide {
    if (this.corneredFor >= 0) return { goal: 'No way out', marker: null };
    if (this.ranFor >= 0) return { goal: 'RUN!', marker: { point: this.wayOut, label: 'EXIT' } };
    return { goal: 'Steal the BLOSS Relic', marker: { point: this.relic.position, label: 'RELIC' } };
  }

  /** There is no leaving without the Relic, and none with it. */
  public override onPad(): boolean { return false; }

  public override tick(dt: number, player: PlayerInput): void {
    if (this.result) return;
    this.exposure = Math.min(this.exposure, CLOSE_CALL);
    this.timeLeft = Math.max(this.timeLeft, 0.5);
    super.tick(dt, player);
    if (this.corneredFor >= 0) {
      this.corneredFor += dt;
      this.exposure = Math.max(this.exposure, Math.min(99, this.corneredFor / CORNERED * 100));
      if (this.corneredFor >= CORNERED) this.fail('Every door shut at once');
    } else if (this.ranFor >= 0) {
      this.ranFor += dt;
      if (this.ranFor > SLAM_AFTER || distance(player.position, this.wayOut) < SLAM_AT) this.corner();
    } else if (this.relic.status === 'carried') {
      this.ranFor = 0;
      this.slam('vault', 'inner');
    } else if (this.timeLeft <= 1) this.corner();
  }

  private get relic(): Heist['exhibits'][number] { return this.exhibits.find(e => e.def.kind === 'relic')!; }

  private corner(): void {
    this.corneredFor = 0;
    this.slam('service', 'vault', 'inner', 'exit', 'diamond', 'entry');
    this.summonDrones(4);
  }

  private slam(...ids: string[]): void {
    for (const id of ids) {
      const door = NIGHT.doors.find(d => d.id === id)!;
      // Never shut on the player.
      if (this.nav.isDoorClosed(id) || distance(this.player.position, door) < 1.8) continue;
      this.nav.setDoorClosed(id, true);
      this.push({ type: 'door', id });
    }
  }
}
