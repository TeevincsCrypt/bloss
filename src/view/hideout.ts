/** The hideout: a loft over the city with a stand for every kind of artefact, and the ones brought home standing on them. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { FRONT_ROW, STAGE_ROW, STANDS } from '../core/hideout.js';
import { ARTEFACTS } from '../core/tuning.js';

import { buildArtefact } from './artefacts.js';
import { importModel } from './imported-artefact.js';
import { writeText } from './lettering.js';
import { COLOR, RARITY_COLOR } from './palette.js';
import { LightShapes, Voxels } from './voxels.js';

import type { Stash } from '../core/hideout.js';
import type { ArtefactKind } from '../core/tuning.js';
import type { PlaceLook } from './kit.js';
import type { Layer, Materials } from './voxels.js';

/** The thief waits at the line-up's spot, which is solid ground; the room is laid out to their left. */
const MIDDLE = 6;
const WALL = 28.6;
const SIDE = 9.4;
const FRONT_Z = 24.4;
const STAGE_Z = 26.7;
const STAGE_TOP = 0.7;

export const HIDEOUT_LIGHTS: PlaceLook['lights'] = [
  [6, 4.8, 23.4, 0xffe2b4, 24, 9], [10.6, 4, 21.8, 0xffd9a0, 20, 9], [1.6, 4, 21.8, 0xffd9a0, 20, 9], [6, 3.8, 20, 0xfff0dc, 22, 10],
  [6, 4.4, 27.6, COLOR.violet, 30, 9], [13.2, 2.2, 26.4, 0xff9a4a, 20, 7], [-1.4, 2.4, 26.6, COLOR.violet, 20, 7], [0, 3, 20.6, 0xffe6c8, 16, 6], [12.6, 2.6, 21, 0xff7a5a, 12, 7],
];

export interface StandView { from: THREE.Vector3; look: THREE.Vector3 }

/** Where a kind stands: its middle, and the height of its top. */
function spot(kind: ArtefactKind): { x: number; z: number; floor: number; top: number } {
  const front = FRONT_ROW.indexOf(kind);
  // The camera looks along +z, so the left of the picture is +x.
  if (front >= 0) return { x: MIDDLE + (3 - front) * 1.55, z: FRONT_Z, floor: 0, top: 0.95 };
  const back = STAGE_ROW.indexOf(kind);
  const top = kind === 'relic' ? 1.05 : 0.85;
  // In the gaps of the front row, so neither hides the other.
  return { x: MIDDLE + [3.9, 2.3, 0, -2.3, -3.9][back], z: STAGE_Z, floor: STAGE_TOP, top: STAGE_TOP + top };
}

export function standView(kind: ArtefactKind, tall: boolean): StandView {
  const { x, z, floor, top } = spot(kind);
  const grand = kind === 'relic' ? 1 : 0;
  const back = (tall ? 4.2 : 3.1) + (floor > 0 ? 0.3 : 0) + grand * (tall ? 2.6 : 1.3);
  // On a wide screen the words are on the left, on a tall one they are underneath.
  const aside = tall ? 0 : 0.62;
  return { from: new THREE.Vector3(x - aside * 0.6, top + 0.75, z - back), look: new THREE.Vector3(x + aside, top + (tall ? -0.25 - grand * 0.1 : 0.38 + grand * 0.3), z) };
}

export function roomView(tall: boolean): StandView {
  return tall ? { from: new THREE.Vector3(5.6, 3.6, 5.5), look: new THREE.Vector3(5.6, -1.2, 25) } : { from: new THREE.Vector3(5.6, 2.9, 14), look: new THREE.Vector3(6.5, 1.75, 25.5) };
}

const SCALE: Partial<Record<ArtefactKind, number>> = { panther: 1.05, anchor: 1, relic: 1.15 };

interface Piece { kind: ArtefactKind; root: THREE.Group; animate?(t: number): void; y: number; lit: THREE.Object3D; empty: THREE.Object3D; fresh: THREE.Object3D }

export class Hideout {
  public readonly root = new THREE.Group();
  private readonly pieces: Piece[] = [];
  private stash: Stash | null = null;
  private fresh: readonly ArtefactKind[] = [];
  private viewed: ArtefactKind | null = null;

  constructor(materials: Materials) {
    this.root.add(buildRoom(materials));
    // Seen from close by, polished gems throw a glare that hides their neighbours.
    const gem = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.3, emissive: 0x2a1a66, emissiveIntensity: 0.6 });
    for (const kind of STANDS) {
      const { x, z, top } = spot(kind);
      const model = buildArtefact(kind, { ...materials, gem });
      const bounds = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
      const scale = SCALE[kind] ?? 1;
      const hex = RARITY_COLOR[ARTEFACTS[kind].rarity];
      const lit = new LightShapes().shaft(x, z, top + 2.6, top, 0.08, 0.5, hex, 0.26).pool(x, z, 0.48, hex, 0.4, top + 0.012).build(materials.additive);
      const empty = new LightShapes().pool(x, z, 0.42, 0x8f86b8, 0.22, top + 0.012).build(materials.additive);
      const fresh = new LightShapes().shaft(x, z, top + 3.4, top, 0.2, 0.62, COLOR.gold, 0.6).build(materials.additive);
      const piece: Piece = { kind, root: model.root, animate: model.animate?.bind(model), y: top + bounds.y * scale / 2 + 0.12, lit, empty, fresh };
      piece.root.position.set(x, piece.y, z);
      piece.root.scale.setScalar(scale);
      this.pieces.push(piece);
      this.root.add(piece.root, lit, empty, fresh);
      void importModel(kind, bounds).then(imported => {
        if (!imported) return;
        imported.position.copy(piece.root.position);
        imported.scale.setScalar(scale);
        this.root.remove(piece.root);
        piece.root = imported;
        piece.animate = undefined;
        this.root.add(imported);
        this.arrange();
      });
    }
    this.arrange();
  }

  /** Puts out what has been stolen, with a gold light on what came home last. */
  public fill(stash: Stash, fresh: readonly ArtefactKind[]): void {
    this.stash = stash;
    this.fresh = fresh;
    this.arrange();
  }

  /** Clears the view of one stand: only its own light shines, and nothing in the front row stands before the stage. */
  public look(kind: ArtefactKind | null): void {
    this.viewed = kind;
    this.arrange();
  }

  private arrange(): void {
    const { viewed } = this;
    const pastFront = viewed !== null && STAGE_ROW.includes(viewed);
    for (const { kind, root, lit, empty, fresh } of this.pieces) {
      const owned = (this.stash?.[kind] ?? 0) > 0 && !(pastFront && FRONT_ROW.includes(kind));
      root.visible = owned;
      lit.visible = owned && (viewed === null || viewed === kind);
      empty.visible = !owned;
      fresh.visible = lit.visible && this.fresh.includes(kind);
    }
  }

  public update(time: number): void {
    this.pieces.forEach(({ kind, root, animate, y, fresh }, i) => {
      if (!root.visible) return;
      animate?.(time);
      root.position.y = y + Math.sin(time * 1.3 + i) * 0.025;
      root.rotation.y = kind === 'panther' || kind === 'anchor' ? 0.4 + Math.sin(time * 0.4) * 0.5 : time * 0.45 + i;
      if (fresh.visible) fresh.scale.y = 1 + Math.sin(time * 3) * 0.04;
    });
  }
}

/** A shape standing on `y`. */
function put(v: Voxels, layer: Layer, geometry: THREE.BufferGeometry, x: number, y: number, z: number, hex: number, bright = 1, turn = 0): void {
  v.shape(layer, geometry, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), hex, bright);
}

const soft = (w: number, h: number, d: number, r = 0.08): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 3, r);
const drum = (top: number, bottom: number, h: number, sides = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(top, bottom, h, sides);

function buildRoom(materials: Materials): THREE.Group {
  const v = new Voxels();
  const light = new LightShapes();
  const wide = SIDE * 2;

  // Floorboards, a rug, and brick on three sides.
  v.stand('matte', MIDDLE, -0.12, 17, wide + 8, 0.1, 26, 0x241a20);
  for (let i = 0; i < 24; i++) v.stand('matte', MIDDLE - SIDE + 0.4 + i * 0.8, -0.02, 17, 0.77, 0.02, 24, 0x4a3038, 0.85 + (i * 7 % 5) * 0.09);
  put(v, 'matte', drum(3.4, 3.4, 0.02, 48), MIDDLE, 0.012, 21.4, 0x3a1f5c);
  put(v, 'matte', new THREE.TorusGeometry(3.05, 0.035, 6, 64).rotateX(Math.PI / 2), MIDDLE, 0.02, 21.4, COLOR.gold, 0.7);
  v.stand('matte', MIDDLE, 0, WALL + 0.1, wide, 6.4, 0.2, 0x33233a);
  for (let row = 0; row < 20; row++) {
    const y = 0.16 + row * 0.32;
    for (let i = 0; i < 26; i++) {
      const x = MIDDLE - SIDE + 0.36 + i * 0.735 + (row % 2) * 0.3;
      if (x > MIDDLE + SIDE - 0.3 || (Math.abs(x - MIDDLE) < 5.3 && y > 1.5 && y < 4.35)) continue;
      v.box('matte', x, y, WALL - 0.015, 0.69, 0.28, 0.05, 0x6a3f4c, 0.72 + (i * 13 + row * 7) % 6 * 0.07);
    }
  }
  for (const s of [-1, 1]) {
    v.stand('matte', MIDDLE + s * SIDE, 0, 23, 0.2, 6.4, 11.4, 0x3d2836);
    for (const z of [19, 22.2, 25.4]) put(v, 'metal', drum(0.11, 0.11, 6.4, 14), MIDDLE + s * (SIDE - 0.25), 3.2, z, 0x2a2733);
  }

  // The window over the city.
  v.box('glow', MIDDLE, 2.95, WALL - 0.01, 10.4, 2.8, 0.03, 0x141a44, 0.8);
  put(v, 'glow', new THREE.CircleGeometry(0.34, 32).rotateY(Math.PI), MIDDLE + 3.7, 3.75, WALL - 0.04, 0xfff1d6, 1.2);
  for (let i = 0; i < 19; i++) {
    const h = 0.55 + (i * 37 % 11) / 11 * 1.35;
    const x = MIDDLE - 4.95 + i * 0.55;
    v.stand('matte', x, 1.55, WALL - 0.05, 0.5, h, 0.03, 0x0c0a18);
    for (let k = 0; k < h / 0.17 - 1; k++) for (const s of [-0.13, 0, 0.13]) if ((i * 5 + k * 3 + s * 100) % 4 > 1) v.box('glow', x + s, 1.7 + k * 0.17, WALL - 0.07, 0.06, 0.08, 0.01, [0xffc77a, 0x9ad8ff, 0xff9ad0][(i + k) % 3], 0.75);
  }
  for (let i = 0; i <= 6; i++) v.box('metal', MIDDLE - 5.2 + i * 10.4 / 6, 2.95, WALL - 0.12, 0.09, 2.9, 0.1, 0x1c1926);
  for (const y of [1.52, 2.95, 4.38]) v.box('metal', MIDDLE, y, WALL - 0.12, 10.5, 0.1, 0.12, 0x1c1926);
  writeText(v, 'HOME SWEET HEIST', MIDDLE, 5.1, WALL - 0.12, Math.PI, 0.072, 'glow', 0xff5fb0, 1.7, 0.04);

  // The stage for the best pieces, with a lit lip.
  put(v, 'matte', soft(11.6, STAGE_TOP, 2.9, 0.06), MIDDLE, STAGE_TOP / 2, STAGE_Z + 0.25, 0x2b2038);
  v.box('accent', MIDDLE, STAGE_TOP - 0.08, STAGE_Z - 1.215, 11.4, 0.035, 0.03);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) put(v, 'matte', soft(1.3, 0.35 * (2 - i), 0.5, 0.04), MIDDLE + s * 6.5, 0.175 * (2 - i), STAGE_Z - 0.6 + i * 0.5, 0x372a48);
  }

  for (const kind of STANDS) {
    const { x, z, floor, top } = spot(kind);
    const h = top - floor;
    const grand = kind === 'relic';
    const r = grand ? 0.66 : 0.48;
    put(v, 'matte', drum(r * 0.86, r * 0.96, h - 0.12), x, floor + h / 2 - 0.02, z, grand ? 0x3a2260 : 0x31273f);
    put(v, 'metal', drum(r * 1.05, r * 1.12, 0.1), x, floor + 0.05, z, 0x1b1724);
    put(v, 'gold', drum(r, r * 0.9, 0.07), x, top - 0.035, z, COLOR.gold, 0.9);
    put(v, 'gold', soft(0.42, 0.13, 0.03, 0.012), x, floor + h * 0.62, z - r * 0.92, COLOR.deepGold);
  }

  // Lived in: a sofa, a crate for a table, a safe, a lamp, plants, and the plan for the next job.
  const sofa = (x: number, z: number, turn: number): void => {
    const at = (dx: number, dz: number): [number, number] => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
    const cushion = (w: number, h: number, d: number, dx: number, y: number, dz: number, hex: number): void => {
      const [px, pz] = at(dx, dz);
      put(v, 'matte', soft(w, h, d, Math.min(h, d) * 0.36), px, y, pz, hex, 1, turn);
    };
    cushion(2.5, 0.36, 1, 0, 0.26, 0, 0x5b1f4a);
    for (const dx of [-0.58, 0.58]) { cushion(1.12, 0.26, 0.86, dx, 0.52, -0.05, 0x7c2c64); cushion(1.1, 0.62, 0.28, dx, 0.84, 0.38, 0x7c2c64); }
    for (const dx of [-1.28, 1.28]) cushion(0.3, 0.66, 1, dx, 0.4, 0, 0x5b1f4a);
    cushion(0.46, 0.42, 0.2, -0.85, 0.82, 0.14, COLOR.gold);
  };
  sofa(13.6, 23.4, -Math.PI / 2 + 0.15);
  put(v, 'matte', drum(0.62, 0.62, 0.07), 12.05, 0.47, 23.3, 0x6b4630);
  put(v, 'metal', drum(0.06, 0.06, 0.44, 12), 12.05, 0.23, 23.3, 0x1b1724);
  put(v, 'metal', drum(0.34, 0.36, 0.04), 12.05, 0.02, 23.3, 0x1b1724);
  put(v, 'paint', drum(0.06, 0.05, 0.12, 14), 11.85, 0.57, 23.1, 0xf2eaff);
  for (let i = 0; i < 5; i++) put(v, 'matte', soft(0.26, 0.05, 0.13, 0.012), 12.2, 0.53 + i * 0.052, 23.45, 0x5fae7a, 0.9 + i % 2 * 0.15, 0.3 + i * 0.12);

  put(v, 'metal', soft(1.15, 1.35, 1, 0.07), 14.2, 0.69, 26.9, 0x39404f);
  put(v, 'metal', soft(0.96, 1.14, 0.06, 0.03), 14.2, 0.69, 26.38, 0x4b5467);
  put(v, 'gold', new THREE.TorusGeometry(0.16, 0.028, 8, 28), 14.1, 0.74, 26.3, COLOR.gold);
  for (let i = 0; i < 3; i++) put(v, 'gold', drum(0.016, 0.016, 0.34, 8).rotateZ(i * Math.PI / 3), 14.1, 0.74, 26.3, COLOR.paleGold);

  put(v, 'metal', drum(0.24, 0.26, 0.04), 14.3, 0.02, 21.2, 0x1b1724);
  put(v, 'metal', drum(0.02, 0.02, 1.75, 10), 14.3, 0.9, 21.2, 0x1b1724);
  put(v, 'glow', drum(0.17, 0.33, 0.36), 14.3, 1.85, 21.2, 0xffb878, 0.95);
  light.pool(14.3, 21.2, 1.9, 0xffb070, 0.35);
  for (const [x, z, size] of [[-0.9, 27.6, 1.15], [14.6, 19.6, 0.9]]) {
    put(v, 'matte', drum(0.3 * size, 0.22 * size, 0.5 * size), x, 0.25 * size, z, 0xa4502f);
    for (let i = 0; i < 13; i++) {
      const turn = i * 2.4;
      const lean = 0.25 + i % 4 * 0.2;
      const leaf = new THREE.SphereGeometry(1, 10, 6).scale(0.09 * size, 0.52 * size, 0.022 * size).translate(0, 0.5 * size, 0).rotateX(lean).rotateY(turn);
      put(v, 'matte', leaf, x, 0.46 * size, z, 0x2f8f5b, 0.75 + i % 3 * 0.2);
    }
  }

  // The plan on the side wall: photographs joined by red string.
  const board = MIDDLE - SIDE + 0.16;
  v.box('matte', board, 2.3, 23.8, 0.06, 1.7, 2.5, 0x8a5c3a);
  const pins: [number, number][] = [[2.8, 22.95], [1.9, 23.3], [2.75, 23.8], [1.85, 24.3], [2.75, 24.65]];
  pins.forEach(([y, z], i) => {
    v.box('matte', board + 0.045, y, z, 0.015, 0.42, 0.34, 0xe9e2f2).box('glow', board + 0.055, y + 0.03, z, 0.012, 0.28, 0.27, [0x3a5f8a, 0xa0407a, 0x2c7a78, 0x6a48b0, 0xb5812e][i], 0.8);
    const next = pins[i + 1] as [number, number] | undefined;
    if (next) v.box('matte', board + 0.075, (y + next[0]) / 2, (z + next[1]) / 2, 0.012, 0.016, Math.hypot(next[0] - y, next[1] - z), 0xe0304a, 1.3, [Math.atan2(y - next[0], next[1] - z), 0, 0]);
  });

  // Bulbs on a wire across the room.
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const x = MIDDLE - SIDE + 0.3 + t * (wide - 0.6);
    const y = 6 - Math.sin(t * Math.PI * 3) ** 2 * 0.45;
    put(v, 'glow', new THREE.SphereGeometry(0.055, 10, 8), x, y - 0.06, 24.9, 0xffd28a, 1.5);
  }
  light.pool(0, 23.2, 1.3, 0xfff0dc, 0.3);
  const group = v.build(materials);
  group.add(light.build(materials.additive));
  return group;
}
