/** The scene node that owns everything drawn in the museum and mirrors the current heist each frame. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { Heist } from '../core/heist.js';
import { newSave } from '../core/progression.js';
import { DRONES } from '../core/layout.js';

import { Effects } from './effects.js';
import { ExhibitsView } from './exhibits-view.js';
import { buildMuseum, COLOR } from './museum.js';
import { SecurityView } from './security-view.js';
import { createMaterials } from './voxels.js';

import type { Materials } from './voxels.js';

/** Mood per security level: neon colour, how far the room lights turn towards it, and how bright they are. */
const MOOD: { neon: number; blend: number; power: number }[] = [
  { neon: COLOR.violet, blend: 0, power: 1 },
  { neon: 0xb04dff, blend: 0.2, power: 0.95 },
  { neon: COLOR.amber, blend: 0.45, power: 0.9 },
  { neon: 0xff5a1f, blend: 0.65, power: 0.85 },
  { neon: COLOR.red, blend: 0.85, power: 0.8 },
];

const ROOM_LIGHTS: [number, number, number, number, number, number][] = [
  // x, y, z, colour, intensity, reach
  [0, 4.6, 26, 0xffc98a, 60, 17], [0, 4.4, 17.5, 0x9a6bff, 45, 13], [-7, 4.8, 9, 0xffc070, 55, 17], [7, 4.8, -5, 0xffc070, 55, 17],
  [24, 4.8, 3, 0x9ad0ff, 85, 22], [5, 4.4, -28, 0xb27aff, 60, 20], [-7, 4.8, -20, 0xffb060, 60, 18], [18, 4.8, -22, 0xffb060, 55, 17], [-25, 4.6, -5, 0x7dffc8, 85, 22],
];

@ENGINE.GameClass()
export class MuseumStage extends ENGINE.ThreeObjectNode {
  public heist: Heist = new Heist(0, newSave().upgrades);
  /** World position of the thief, or of nobody on the title screen. */
  public readonly player = new THREE.Vector3(0, -50, 0);

  private materials: Materials | null = null;
  private exhibits: ExhibitsView | null = null;
  private security: SecurityView | null = null;
  private effects: Effects | null = null;
  private lights: { light: THREE.PointLight; base: THREE.Color; power: number }[] = [];
  private time = 0;
  private readonly neon = new THREE.Color(COLOR.violet);
  private readonly wanted = new THREE.Color();
  private readonly scratch = new THREE.Vector3();
  private blend = 0;
  private power = 1;

  public show(heist: Heist): void {
    this.heist = heist;
    this.exhibits?.reset();
  }

  public burstAt(exhibitId: string, hex: number, big: boolean): void {
    if (this.exhibits) this.effects?.burst(this.exhibits.positionOf(exhibitId, this.scratch), hex, big ? 60 : 24, big ? 4.6 : 2.8);
  }

  public shockwave(hex: number, reach: number): void {
    this.effects?.shockwave(this.player, hex, reach);
  }

  protected override buildObject(): THREE.Object3D {
    const root = new THREE.Group();
    const materials = createMaterials();
    this.materials = materials;
    this.exhibits = new ExhibitsView(this.heist, materials);
    this.security = new SecurityView(this.heist, DRONES.length, materials);
    this.effects = new Effects(materials);
    root.add(buildMuseum(materials), this.exhibits.root, this.security.root, this.effects.root);

    root.add(new THREE.HemisphereLight(0xc4b4ff, 0x4a3860, 2.7));
    const key = new THREE.DirectionalLight(0xdfd2ff, 2.1);
    key.position.set(14, 30, 12);
    key.target.position.set(1, 0, -1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 70 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.05;
    root.add(key, key.target);
    this.lights = ROOM_LIGHTS.map(([x, y, z, hex, intensity, reach]) => {
      const light = new THREE.PointLight(hex, intensity, reach, 1.6);
      light.position.set(x, y, z);
      root.add(light);
      return { light, base: new THREE.Color(hex), power: intensity };
    });
    return root;
  }

  protected override updateObject(_object: THREE.Object3D, dt: number): void {
    this.time += dt;
    const { heist, time } = this;
    this.exhibits?.update(heist, this.player, dt, time);
    this.security?.update(heist, dt, time);
    this.effects?.update(heist, dt, time);

    const mood = MOOD[heist.level - 1];
    const ease = Math.min(1, dt * 2.2);
    this.neon.lerp(this.wanted.setHex(mood.neon), ease);
    this.blend += (mood.blend - this.blend) * ease;
    this.power += (mood.power - this.power) * ease;
    const jammed = heist.jamLeft > 0;
    const alarm = heist.alarmLeft > 0 || heist.level >= 5;
    const pulse = jammed ? 0.35 + Math.sin(time * 9) * 0.1 : alarm ? 0.65 + Math.sin(time * 6) * 0.35 : 1;
    this.materials?.accent.color.copy(this.neon).multiplyScalar(1.5 * pulse);
    for (const { light, base, power } of this.lights) {
      light.color.copy(base).lerp(this.neon, this.blend);
      light.intensity = power * this.power * (jammed ? 0.4 : alarm ? 0.8 + pulse * 0.35 : 1);
    }
  }
}
