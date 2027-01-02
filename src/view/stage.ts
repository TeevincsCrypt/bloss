/** The scene node that owns everything drawn in a place and mirrors the current heist each frame. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { Heist } from '../core/heist.js';
import { newSave } from '../core/progression.js';

import { Effects } from './effects.js';
import { ExhibitsView } from './exhibits-view.js';
import { Hideout, HIDEOUT_LIGHTS } from './hideout.js';
import { buildLineup, LINEUP_LIGHTS } from './lineup.js';
import { COLOR } from './palette.js';
import { LOOKS } from './places/index.js';
import { LIGHT, PHONE } from './quality.js';
import { Rain } from './rain.js';
import { SecurityView } from './security-view.js';
import { createMaterials } from './voxels.js';

import type { Stash } from '../core/hideout.js';
import type { LocationId } from '../core/layout.js';
import type { ArtefactKind } from '../core/tuning.js';
import type { PlaceLook, PlaceScene } from './kit.js';
import type { Materials } from './voxels.js';

/** Mood per security level: neon colour, how far the room lights turn towards it, and how bright they are. Level 1 is the place's own. */
const MOOD: { neon: number; blend: number; power: number }[] = [
  { neon: COLOR.violet, blend: 0, power: 1 },
  { neon: 0xb04dff, blend: 0.2, power: 0.95 },
  { neon: COLOR.amber, blend: 0.45, power: 0.9 },
  { neon: 0xff5a1f, blend: 0.65, power: 0.85 },
  { neon: COLOR.red, blend: 0.85, power: 0.8 },
];

interface Place { look: PlaceLook; scene: PlaceScene; group: THREE.Group; exhibits: ExhibitsView; security: SecurityView; effects: Effects }

@ENGINE.GameClass()
export class HeistStage extends ENGINE.ThreeObjectNode {
  public heist: Heist = new Heist(0, newSave().upgrades);
  /** World position of the thief, or of nobody on the title screen. */
  public readonly player = new THREE.Vector3(0, -50, 0);
  /** What the camera is looking at when that is not the thief. */
  public readonly focus = new THREE.Vector3();
  /** 0 to 1: how much of the mains is on. The opening cuts it. */
  private mains = 1;
  /** Seconds since the mains failed, or -1 while they work. */
  private darkFor = -1;
  /** Seconds of lightning left. */
  public lightning = 0;
  private oddFrame = false;
  /** 0 is shut, 1 is open. */
  private cellDoor = 1;
  private cellTarget = 1;

  private readonly root = new THREE.Group();
  private readonly places = new Map<LocationId, Place>();
  private materials: Materials | null = null;
  private place: Place | null = null;
  private lineup: THREE.Group | null = null;
  private hideout: Hideout | null = null;
  private readonly rain = new Rain();
  private readonly ambient = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  private readonly key = new THREE.DirectionalLight(0xffffff, 1);
  private lights: { light: THREE.PointLight; base: THREE.Color; power: number }[] = [];
  private time = 0;
  private readonly neon = new THREE.Color(COLOR.violet);
  private readonly wanted = new THREE.Color();
  private readonly scratch = new THREE.Vector3();
  private blend = 0;
  private power = 1;

  public show(heist: Heist): void {
    this.heist = heist;
    if (this.materials) this.enter(heist.location.id);
    this.place?.exhibits.reset();
  }

  /** Shows the police line-up instead of a place, until the next `show`. */
  public showLineup(): void {
    if (!this.lineup) return;
    this.leavePlaces();
    this.lineup.visible = true;
    this.ambient.color.setHex(0xd8ccff);
    this.ambient.groundColor.setHex(0x3a3050);
    this.key.color.setHex(0xe4dcff);
    this.neon.setHex(COLOR.violet);
    this.arrange(LINEUP_LIGHTS);
    this.setCell(true);
  }

  /** Shows the hideout and what is in it, until the next `show`. */
  public showHideout(stash: Stash, fresh: readonly ArtefactKind[]): void {
    if (!this.hideout) return;
    this.leavePlaces();
    this.hideout.fill(stash, fresh);
    this.hideout.root.visible = true;
    this.ambient.color.setHex(0xd6c0ff);
    this.ambient.groundColor.setHex(0x4a3040);
    this.key.color.setHex(0xc9c2ff);
    this.neon.setHex(COLOR.violet);
    this.arrange(HIDEOUT_LIGHTS);
    this.setCell(true);
  }

  /** Which stand of the hideout is in view, or the whole room. */
  public lookAtStand(kind: ArtefactKind | null): void { this.hideout?.look(kind); }

  private leavePlaces(): void {
    for (const { group } of this.places.values()) group.visible = false;
    if (this.lineup) this.lineup.visible = false;
    if (this.hideout) this.hideout.root.visible = false;
    this.rain.mesh.visible = false;
  }

  /** At the line-up or in the hideout, where no alarm rings and nobody is on duty. */
  public get offDuty(): boolean { return this.lineup?.visible === true || this.hideout?.root.visible === true; }

  /** Light and an open cell, for play; or a locked cell, for the films that open it. */
  public setCell(open: boolean): void {
    this.cellDoor = this.cellTarget = open ? 1 : 0;
    this.mains = 1;
    this.darkFor = -1;
  }

  public openCell(): void { this.cellTarget = 1; }
  public cutPower(): void { this.darkFor = 0; }
  public restorePower(): void { this.darkFor = -1; }

  /** Builds a place before anyone goes there, so that arriving is instant. */
  public prepare(heist: Heist): void {
    if (this.materials) this.placeFor(heist).group.visible = heist.location.id === this.heist.location.id;
  }

  public burstAt(exhibitId: string, hex: number, big: boolean): void {
    if (this.place) this.place.effects.burst(this.place.exhibits.positionOf(exhibitId, this.scratch), hex, big ? 60 : 24, big ? 4.6 : 2.8);
  }

  public shockwave(hex: number, reach: number): void {
    this.place?.effects.shockwave(this.player, hex, reach);
  }

  protected override buildObject(): THREE.Object3D {
    const { root, key } = this;
    this.materials = createMaterials();
    key.position.set(14, 30, 12);
    key.target.position.set(1, 0, -1);
    key.castShadow = !LIGHT;
    // Shadows are about half of what is drawn. Phones get a smaller map, drawn every other frame.
    key.shadow.mapSize.setScalar(PHONE ? 1024 : 2048);
    key.shadow.autoUpdate = !PHONE;
    Object.assign(key.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 75 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.05;
    root.add(this.ambient, key, key.target, this.rain.mesh);
    this.lights = LOOKS.museum.lights.map(() => {
      const light = new THREE.PointLight(0xffffff, 1, 10, 1.6);
      root.add(light);
      return { light, base: new THREE.Color(), power: 1 };
    });
    this.lineup = buildLineup(this.materials);
    this.lineup.visible = false;
    this.hideout = new Hideout(this.materials);
    this.hideout.root.visible = false;
    root.add(this.lineup, this.hideout.root);
    this.enter(this.heist.location.id);
    return root;
  }

  private placeFor(heist: Heist): Place {
    const { id } = heist.location;
    const known = this.places.get(id);
    if (known) return known;
    const materials = this.materials!;
    const look = LOOKS[id];
    const group = new THREE.Group();
    const place: Place = {
      look, group, scene: look.build(materials), exhibits: new ExhibitsView(heist, materials), security: new SecurityView(heist, materials), effects: new Effects(materials, heist.location.pad),
    };
    group.add(place.scene.root, place.exhibits.root, place.security.root, place.effects.root);
    this.places.set(id, place);
    this.root.add(group);
    return place;
  }

  private enter(id: LocationId): void {
    const place = this.placeFor(this.heist);
    if (place === this.place && !this.offDuty) return;
    this.place = place;
    this.leavePlaces();
    for (const [other, { group }] of this.places) group.visible = other === id;
    const { sky, lights, neon, rain } = place.look;
    this.ambient.color.setHex(sky.above);
    this.ambient.groundColor.setHex(sky.below);
    this.key.color.setHex(sky.moon);
    this.arrange(lights);
    this.neon.setHex(neon);
    this.blend = 0;
    this.power = 1;
    this.rain.mesh.visible = rain === true;
  }

  private arrange(lights: PlaceLook['lights']): void {
    this.lights.forEach((entry, i) => {
      const [x, y, z, hex, intensity, reach] = lights[i];
      entry.light.position.set(x, y, z);
      entry.light.distance = reach;
      entry.base.setHex(hex);
      entry.power = intensity;
    });
  }

  protected override updateObject(_object: THREE.Object3D, dt: number): void {
    const { heist, place } = this;
    if (!place) return;
    this.time += dt;
    this.oddFrame = !this.oddFrame;
    if (PHONE && this.oddFrame) this.key.shadow.needsUpdate = true;
    const { time } = this;
    this.cellDoor += Math.min(dt * 1.1, Math.max(-dt * 1.1, this.cellTarget - this.cellDoor));
    if (this.darkFor < 0) this.mains = Math.min(1, this.mains + dt * 0.45);
    else {
      this.darkFor += dt;
      this.mains = this.darkFor < 0.75 ? Math.sin(this.darkFor * 47) > 0.1 ? 0.8 : 0.1 : 0;
    }
    const { sky } = place.look;
    place.exhibits.update(heist, this.player, dt, time);
    place.security.update(heist, dt, time);
    place.effects.update(heist, dt, time);
    place.scene.animate?.(time);
    if (place.scene.cellDoor) place.scene.cellDoor.position.x = this.cellDoor * 2.5;
    if (this.rain.mesh.visible) this.rain.update(heist.location, this.player.y > -10 ? this.player : this.focus, dt);

    const { offDuty } = this;
    if (this.hideout?.root.visible) this.hideout.update(time);
    const mood = MOOD[offDuty ? 0 : heist.level - 1];
    const ease = Math.min(1, dt * 2.2);
    this.neon.lerp(this.wanted.setHex(offDuty ? COLOR.violet : heist.level === 1 ? place.look.neon : mood.neon), ease);
    this.blend += (mood.blend - this.blend) * ease;
    this.power += (mood.power - this.power) * ease;
    this.lightning = Math.max(0, this.lightning - dt);
    const flash = this.lightning > 0 && Math.sin(time * 55) > -0.3 ? 4 * this.lightning : 0;
    this.ambient.intensity = sky.ambient * (0.25 + 0.75 * this.mains) + flash;
    this.key.intensity = sky.moonPower + flash * 2;
    const jammed = !offDuty && heist.jamLeft > 0;
    const alarm = !offDuty && (heist.alarmLeft > 0 || heist.level >= 5);
    const pulse = jammed ? 0.35 + Math.sin(time * 9) * 0.1 : alarm ? 0.65 + Math.sin(time * 6) * 0.35 : 1;
    this.materials?.accent.color.copy(this.neon).multiplyScalar(1.5 * pulse * (0.08 + 0.92 * this.mains));
    for (const { light, base, power } of this.lights) {
      light.color.copy(base).lerp(this.neon, this.blend);
      light.intensity = power * this.power * this.mains * (jammed ? 0.4 : alarm ? 0.8 + pulse * 0.35 : 1);
    }
  }
}
