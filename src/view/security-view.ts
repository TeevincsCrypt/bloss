/** Cameras, lasers, drones and shutters, drawn from the live simulation so what you see is exactly what can catch you. */
import * as THREE from 'three';

import { DOOR_HEIGHT } from '../core/layout.js';
import { CAMERA, DRONE, GUARD } from '../core/tuning.js';

import { COLOR } from './palette.js';
import { Voxels } from './voxels.js';

import type { GuardState } from '../core/guards.js';
import type { CameraState, DroneMode, DroneState, Heist, LaserState } from '../core/heist.js';
import type { CameraDef, Door } from '../core/layout.js';
import type { Nav } from '../core/nav.js';
import type { Materials } from './voxels.js';

const SEGMENTS = 16;
const CAMERA_HEIGHT = 3.45;
/** Searchlights look down from the towers. */
const heightOf = (def: CameraDef): number => (def.reach ? 5.4 : CAMERA_HEIGHT);

/** A cone of sight clipped by walls: a bright patch on the floor and a faint volume up to the lens. */
class SightCone {
  public readonly mesh: THREE.Mesh;
  private readonly positions = new Float32Array(SEGMENTS * 2 * 9);
  private readonly colors = new Float32Array(SEGMENTS * 2 * 9);
  private readonly tint = new THREE.Color();
  private readonly rim: { x: number; z: number }[] = Array.from({ length: SEGMENTS + 1 }, () => ({ x: 0, z: 0 }));

  constructor(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  public update(nav: Nav, x: number, y: number, z: number, yaw: number, range: number, halfAngle: number, hex: number, strength: number): void {
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = yaw + (i / SEGMENTS * 2 - 1) * halfAngle;
      const direction = { x: Math.sin(a), z: Math.cos(a) };
      const length = nav.sightLength({ x, z }, direction, range);
      this.rim[i].x = x + direction.x * length;
      this.rim[i].z = z + direction.z * length;
    }
    this.tint.setHex(hex).multiplyScalar(strength);
    const { r, g, b } = this.tint;
    let p = 0;
    let c = 0;
    const push = (px: number, py: number, pz: number, k: number): void => {
      this.positions[p++] = px;
      this.positions[p++] = py;
      this.positions[p++] = pz;
      this.colors[c++] = r * k;
      this.colors[c++] = g * k;
      this.colors[c++] = b * k;
    };
    for (let i = 0; i < SEGMENTS; i++) {
      const u = this.rim[i];
      const w = this.rim[i + 1];
      push(x, 0.05, z, 0.55);
      push(u.x, 0.05, u.z, 1);
      push(w.x, 0.05, w.z, 1);
      push(x, y, z, 0.24);
      push(u.x, 0.06, u.z, 0.1);
      push(w.x, 0.06, w.z, 0.1);
    }
    const { position, color } = this.mesh.geometry.attributes;
    position.needsUpdate = true;
    color.needsUpdate = true;
  }
}

interface CameraRig { head: THREE.Group; cone: SightCone; led: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }
interface DroneRig { root: THREE.Group; cone: SightCone; eye: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; rotors: THREE.Object3D[]; mode: DroneMode; y: number }
interface LaserRig { beams: THREE.Group; material: THREE.MeshBasicMaterial; posts: THREE.Group }

const DRONE_COLOR: Record<DroneMode, number> = {
  dormant: 0x222222, booting: COLOR.amber, patrol: COLOR.ice, investigate: COLOR.amber, chase: COLOR.red, search: COLOR.amber, cooling: 0x35507a, jammed: 0x6a3dff,
};

export class SecurityView {
  public readonly root = new THREE.Group();
  private readonly cameras: CameraRig[] = [];
  private readonly drones: DroneRig[] = [];
  private readonly lasers: LaserRig[] = [];
  private readonly torches: SightCone[] = [];
  private readonly shutters = new Map<string, { panel: THREE.Object3D; warning: THREE.Object3D; drop: number }>();
  private readonly beacons: THREE.Object3D[] = [];
  private readonly dot = new THREE.BoxGeometry(1, 1, 1);

  constructor(heist: Heist, private readonly materials: Materials) {
    for (const camera of heist.cameras) this.cameras.push(this.buildCamera(camera));
    for (const laser of heist.lasers) this.lasers.push(this.buildLaser(laser));
    for (let i = 0; i < heist.location.drones.length; i++) this.drones.push(this.buildDrone());
    for (let i = 0; i < heist.location.guards.length; i++) {
      const torch = new SightCone(materials.additive);
      this.torches.push(torch);
      this.root.add(torch.mesh);
    }
    for (const door of heist.location.doors) {
      if (door.closesAt > 0) this.buildShutter(door);
      if (!door.gap && door.id !== 'service') this.buildBeacon(door.x, door.z);
    }
  }

  public update(heist: Heist, dt: number, time: number): void {
    heist.cameras.forEach((camera, i) => this.updateCamera(heist, camera, this.cameras[i], time));
    heist.lasers.forEach((laser, i) => this.updateLaser(heist, laser, this.lasers[i], time));
    this.drones.forEach((rig, i) => this.updateDrone(heist, heist.drones[i] as DroneState | undefined, rig, dt, time));
    this.torches.forEach((torch, i) => this.updateTorch(heist, heist.guards[i] as GuardState | undefined, torch, time));
    for (const [id, shutter] of this.shutters) {
      const closed = heist.nav.isDoorClosed(id);
      shutter.drop += ((closed ? 1 : 0) - shutter.drop) * Math.min(1, dt * (closed ? 9 : 30));
      shutter.panel.position.y = DOOR_HEIGHT * (1 - shutter.drop);
      shutter.panel.visible = shutter.drop > 0.01;
      shutter.warning.visible = !closed && heist.shutters.has(id) && Math.sin(time * 14) > 0;
    }
    const alarm = heist.alarmLeft > 0 || heist.level >= 5;
    this.beacons.forEach((beacon, i) => {
      beacon.visible = alarm;
      beacon.rotation.y = time * 4 + i;
    });
  }

  private buildCamera(state: CameraState): CameraRig {
    const { def } = state;
    // A bracket bolted to the wall, and a head that turns.
    const mount = new Voxels().box('metal', def.x, heightOf(def) + 0.36, def.z, 0.22, 0.5, 0.22, COLOR.slate).build(this.materials);
    const head = new Voxels()
      .box('metal', 0, 0, 0.08, 0.34, 0.3, 0.62, COLOR.ink, 2.2).box('gold', 0, 0.17, 0.08, 0.36, 0.05, 0.64, COLOR.gold)
      .box('matte', 0, 0, 0.42, 0.24, 0.22, 0.08, 0x050508).build(this.materials);
    const led = new THREE.Mesh(this.dot, new THREE.MeshBasicMaterial({ color: COLOR.violet }));
    led.scale.set(0.13, 0.13, 0.06);
    led.position.set(0, 0, 0.48);
    head.add(led);
    head.position.set(def.x, heightOf(def), def.z);
    if (def.reach) head.scale.setScalar(2.1);
    const cone = new SightCone(this.materials.additive);
    this.root.add(mount, head, cone.mesh);
    return { head, cone, led };
  }

  private updateCamera(heist: Heist, camera: CameraState, rig: CameraRig, time: number): void {
    const live = camera.active && heist.jamLeft <= 0;
    rig.head.rotation.set(live ? 0.42 : 0.9, camera.yaw, 0, 'YXZ');
    rig.cone.mesh.visible = live;
    const hex = !live ? 0x14101c : camera.sees ? COLOR.red : heist.level >= 4 ? 0xff5a2a : heist.level >= 3 ? COLOR.amber : COLOR.lilac;
    rig.led.material.color.setHex(hex).multiplyScalar(live ? 2.2 : 1);
    if (live) {
      const strength = camera.sees ? 0.62 + Math.sin(time * 18) * 0.12 : 0.3;
      rig.cone.update(heist.nav, camera.def.x, heightOf(camera.def), camera.def.z, camera.yaw, camera.range, CAMERA.halfAngle, hex, strength);
    }
  }

  private buildLaser(laser: LaserState): LaserRig {
    const { def } = laser;
    const material = new THREE.MeshBasicMaterial({ color: COLOR.red });
    const beams = new THREE.Group();
    const alongX = def.z1 === def.z2;
    const length = alongX ? Math.abs(def.x2 - def.x1) : Math.abs(def.z2 - def.z1);
    const heights = def.low ? [0.3] : [0.35, 0.85, 1.35, 1.85, 2.4];
    for (const y of heights) {
      const beam = new THREE.Mesh(this.dot, material);
      beam.position.set((def.x1 + def.x2) / 2, y, (def.z1 + def.z2) / 2);
      beam.scale.set(alongX ? length : 1, 1, alongX ? 1 : length);
      beam.userData.alongX = alongX;
      beams.add(beam);
    }
    if (def.low) {
      // A stripe under the beam shows where it is from a high camera.
      const stripe = new THREE.Mesh(this.dot, new THREE.MeshBasicMaterial({ color: COLOR.red, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
      stripe.position.set((def.x1 + def.x2) / 2, 0.03, (def.z1 + def.z2) / 2);
      stripe.scale.set(alongX ? length : 0.8, 0.02, alongX ? 0.8 : length);
      stripe.userData.stripe = true;
      beams.add(stripe);
    }
    const post = new Voxels();
    for (const [x, z] of [[def.x1, def.z1], [def.x2, def.z2]]) {
      post.stand('metal', x, 0, z, 0.22, def.low ? 0.5 : 2.7, 0.22, COLOR.ink, 2.4);
      post.stand('gold', x, def.low ? 0.5 : 2.7, z, 0.26, 0.06, 0.26, COLOR.gold);
    }
    const posts = post.build(this.materials);
    this.root.add(beams, posts);
    return { beams, material, posts };
  }

  private updateLaser(heist: Heist, laser: LaserState, rig: LaserRig, time: number): void {
    const line = heist.laserLine(laser);
    const dx = line.x1 - laser.def.x1;
    const dz = line.z1 - laser.def.z1;
    rig.beams.position.set(dx, 0, dz);
    rig.posts.position.set(dx, 0, dz);
    rig.posts.visible = laser.active;
    const warning = !laser.on && laser.warning;
    rig.beams.visible = laser.on || (warning && Math.sin(time * 40) > 0);
    const thick = laser.on ? 0.055 + Math.sin(time * 30) * 0.012 : 0.015;
    for (const beam of rig.beams.children) {
      if (beam.userData.stripe) continue;
      if (beam.userData.alongX) {
        beam.scale.y = thick;
        beam.scale.z = thick;
      } else {
        beam.scale.x = thick;
        beam.scale.y = thick;
      }
    }
    rig.material.color.setHex(COLOR.red).multiplyScalar(laser.on ? 2.6 : 1);
  }

  private buildDrone(): DroneRig {
    const root = new Voxels()
      .box('metal', 0, 0, 0, 0.62, 0.26, 0.74, COLOR.ink, 2.4).box('metal', 0, 0.17, -0.04, 0.42, 0.12, 0.5, COLOR.slate)
      .box('gold', 0, 0.03, 0, 0.66, 0.05, 0.78, COLOR.gold).box('matte', 0, -0.02, 0.38, 0.4, 0.2, 0.06, 0x040406)
      .box('metal', 0, 0, 0, 1.34, 0.07, 0.1, COLOR.slate, 1, [0, Math.PI / 4, 0]).box('metal', 0, 0, 0, 1.34, 0.07, 0.1, COLOR.slate, 1, [0, -Math.PI / 4, 0])
      .box('metal', -0.17, -0.2, 0.1, 0.06, 0.18, 0.3, COLOR.slate).box('metal', 0.17, -0.2, 0.1, 0.06, 0.18, 0.3, COLOR.slate)
      .build(this.materials);
    const rotors: THREE.Object3D[] = [];
    for (const [x, z] of [[0.48, 0.48], [0.48, -0.48], [-0.48, 0.48], [-0.48, -0.48]]) {
      const rotor = new Voxels().box('metal', 0, 0, 0, 0.56, 0.02, 0.07, 0x8f88a6).box('gold', 0, 0, 0, 0.09, 0.08, 0.09, COLOR.gold).build(this.materials, false);
      rotor.position.set(x, 0.1, z);
      root.add(rotor);
      rotors.push(rotor);
    }
    const eye = new THREE.Mesh(this.dot, new THREE.MeshBasicMaterial({ color: COLOR.ice }));
    eye.scale.set(0.3, 0.09, 0.06);
    eye.position.set(0, -0.01, 0.42);
    root.add(eye);
    const cone = new SightCone(this.materials.additive);
    this.root.add(root, cone.mesh);
    return { root, cone, eye, rotors, mode: 'dormant', y: 5.2 };
  }

  private updateDrone(heist: Heist, drone: DroneState | undefined, rig: DroneRig, dt: number, time: number): void {
    const awake = drone !== undefined && drone.mode !== 'dormant';
    rig.root.visible = awake;
    rig.cone.mesh.visible = false;
    if (!awake) {
      rig.y = 5.2;
      return;
    }
    rig.mode = drone.mode;
    const down = drone.mode === 'cooling' || drone.mode === 'jammed';
    // Drones wake up by dropping out of the ceiling.
    const height = drone.mode === 'booting' ? 4.6 : down ? DRONE.hoverHeight - 0.75 : DRONE.hoverHeight;
    rig.y += (height - rig.y) * Math.min(1, dt * 2.4);
    rig.root.position.set(drone.position.x, rig.y + Math.sin(time * 3 + drone.position.x) * 0.06, drone.position.z);
    rig.root.rotation.set(drone.mode === 'chase' ? 0.24 : 0.06, drone.yaw, down ? Math.sin(time * 9) * 0.16 : Math.sin(time * 2) * 0.04, 'YXZ');
    for (const rotor of rig.rotors) rotor.rotation.y += dt * (down ? 4 : 34);
    const hex = DRONE_COLOR[drone.mode];
    rig.eye.material.color.setHex(hex).multiplyScalar(down ? 0.6 : 2.4);
    if (drone.mode === 'booting' || down) return;
    rig.cone.mesh.visible = true;
    rig.cone.update(heist.nav, drone.position.x, rig.y, drone.position.z, drone.yaw, DRONE.viewRange, DRONE.viewHalfAngle, hex, drone.sees ? 0.5 : 0.22);
  }

  private updateTorch(heist: Heist, guard: GuardState | undefined, torch: SightCone, time: number): void {
    torch.mesh.visible = guard !== undefined && guard.mode !== 'winded';
    if (!guard || !torch.mesh.visible) return;
    const hex = guard.sees ? COLOR.red : guard.mode === 'patrol' ? 0xffdc9a : COLOR.amber;
    // From the torch itself, held out to the right.
    const x = guard.position.x + Math.sin(guard.yaw) * 0.6 - Math.cos(guard.yaw) * 0.2;
    const z = guard.position.z + Math.cos(guard.yaw) * 0.6 + Math.sin(guard.yaw) * 0.2;
    torch.update(heist.nav, x, 1.2, z, guard.yaw, guard.range - 0.6, GUARD.halfAngle, hex, guard.sees ? 0.62 + Math.sin(time * 18) * 0.12 : 0.42);
  }

  private buildShutter(door: Door): void {
    const alongX = door.axis === 'x';
    const panel = new Voxels();
    for (let i = 0; i < 9; i++) {
      const y = 0.2 + i * 0.4;
      panel.box('metal', 0, y, 0, alongX ? door.width : 0.24 + (i % 2) * 0.06, 0.38, alongX ? 0.24 + (i % 2) * 0.06 : door.width, i % 2 ? COLOR.slate : COLOR.ink, 1.8);
    }
    panel.box('glow', 0, 1.8, 0, alongX ? door.width - 0.5 : 0.34, 0.1, alongX ? 0.34 : door.width - 0.5, COLOR.red, 2);
    const mesh = panel.build(this.materials);
    const warning = new THREE.Mesh(this.dot, new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.red).multiplyScalar(2.4) }));
    warning.scale.set(alongX ? door.width : 0.9, 0.09, alongX ? 0.9 : door.width);
    warning.position.set(door.x, DOOR_HEIGHT - 0.08, door.z);
    mesh.position.set(door.x, DOOR_HEIGHT, door.z);
    this.root.add(mesh, warning);
    this.shutters.set(door.id, { panel: mesh, warning, drop: 0 });
  }

  /** A red searchlight that sweeps over each doorway while the alarm rings. */
  private buildBeacon(x: number, z: number): void {
    const cone = new THREE.ConeGeometry(0.75, 4.4, 14, 1, true).translate(0, -2.2, 0).rotateZ(1.15);
    const colors = new Float32Array(cone.attributes.position.count * 3);
    for (let i = 0; i < cone.attributes.position.count; i++) {
      const fade = Math.max(0, 1 - Math.hypot(cone.attributes.position.getX(i), cone.attributes.position.getY(i)) / 3.9);
      colors.set([fade * 0.8, fade * 0.05, fade * 0.08], i * 3);
    }
    cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const beacon = new THREE.Group();
    const other = new THREE.Mesh(cone, this.materials.additive);
    other.rotation.y = Math.PI;
    beacon.add(new THREE.Mesh(cone, this.materials.additive), other);
    beacon.position.set(x, 5.7, z);
    beacon.visible = false;
    this.root.add(beacon);
    this.beacons.push(beacon);
  }
}
