/** The building kit every place is made from: floors, walls, doors, furniture, buildings and painted light. */
import * as THREE from 'three';

import { buildWalls, caseSize, DOOR_HEIGHT, WALL_HEIGHT, WALL_THICKNESS } from '../core/layout.js';
import { EXTRACTION } from '../core/tuning.js';

import { writeText } from './lettering.js';
import { COLOR, noise } from './palette.js';
import { furniture } from './props.js';
import { LightShapes, Voxels } from './voxels.js';

import type { Box, Location, Room, Vec2 } from '../core/layout.js';
import type { Materials } from './voxels.js';

/** How one place is painted. */
export interface Theme {
  floors: Record<string, [number, number]>;   // two tile colours a room
  wall: number;
  panel: number;
  post: number;
  trim: ['gold' | 'metal', number];
}

/** x, y, z, colour, intensity, reach. Every place has nine, so moving between them never rebuilds a shader. */
export type LightSpec = [number, number, number, number, number, number];
export type Point = [number, number, number];

export interface PlaceScene { root: THREE.Group; animate?(time: number): void; cellDoor?: THREE.Object3D }

/** What a place looks like. Its floor plan is in `core/locations/`. */
export interface PlaceLook {
  build(materials: Materials): PlaceScene;
  lights: LightSpec[];
  /** Colour of the light strips before security wakes up. */
  neon: number;
  sky: { above: number; below: number; ambient: number; moon: number; moonPower: number };
  rain?: boolean;
}

function floor(v: Voxels, room: Room, theme: Theme): void {
  const w = room.maxX - room.minX;
  const d = room.maxZ - room.minZ;
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;
  v.box('matte', cx, -0.11, cz, w, 0.18, d, 0x08070c);
  const [a, b] = theme.floors[room.id];
  for (let x = room.minX; x < room.maxX; x += 2) {
    for (let z = room.minZ; z < room.maxZ; z += 2) {
      const checker = (x - room.minX + z - room.minZ) / 2 % 2 === 0;
      v.box('metal', x + 1, -0.03, z + 1, 1.95, 0.06, 1.95, checker ? a : b, 1.15 + noise(x, z) * 0.35);
    }
  }
  if (room.outdoor || room.id === 'dock') return;
  const [layer, hex] = theme.trim;
  const inset = 1.1;
  for (const s of [-1, 1]) {
    v.box(layer, cx, 0.006, cz + s * (d / 2 - inset), w - inset * 2, 0.012, 0.07, hex);
    v.box(layer, cx + s * (w / 2 - inset), 0.006, cz, 0.07, 0.012, d - inset * 2, hex);
  }
}

function roof(v: Voxels, room: Room): void {
  const w = room.maxX - room.minX;
  const d = room.maxZ - room.minZ;
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;
  v.box('matte', cx, WALL_HEIGHT + 0.15, cz, w, 0.3, d, 0x100e17);
  for (let x = room.minX + 2; x < room.maxX; x += 4) v.box('metal', x, WALL_HEIGHT - 0.2, cz, 0.3, 0.4, d, 0x1d1a27);
  for (let z = room.minZ + 3; z < room.maxZ; z += 6) {
    v.box('metal', cx, WALL_HEIGHT - 0.12, z, w, 0.24, 0.24, 0x1d1a27);
    v.box('accent', cx, WALL_HEIGHT - 0.26, z, w - 2, 0.04, 0.08);
  }
}

function dressWall(v: Voxels, wall: Box, theme: Theme): void {
  const alongX = wall.w > wall.d;
  const length = alongX ? wall.w : wall.d;
  const put = (layer: 'matte' | 'metal' | 'gold' | 'accent', at: number, y: number, long: number, h: number, extra: number, hex = 0xffffff, bright = 1): void => {
    const thick = WALL_THICKNESS + extra;
    v.stand(layer, wall.x + (alongX ? at : 0), y, wall.z + (alongX ? 0 : at), alongX ? long : thick, h, alongX ? thick : long, hex, bright);
  };
  const trim = (y: number, h: number, extra: number) => [theme.trim[0], 0, y, length, h, extra, theme.trim[1]] as const;
  put('matte', 0, 0, length, WALL_HEIGHT, 0, theme.wall);
  put('metal', 0, 0, length, 0.34, 0.16, COLOR.ink, 1.6);
  put(...trim(0.34, 0.05, 0.2));
  put('accent', 0, 3.86, length, 0.07, 0.14);
  put('metal', 0, 4.02, length, 0.2, 0.2, theme.post);
  put(...trim(5.5, 0.06, 0.18));
  const count = Math.max(1, Math.round(length / 2.4));
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const at = -length / 2 + step * (i + 0.5);
    put('matte', at, 0.62, step - 0.5, 2.95, 0.08, theme.panel, 0.9 + noise(wall.x + i, wall.z) * 0.4);
    put('matte', at, 4.4, step - 0.5, 0.9, 0.08, theme.panel, 0.8);
    if (i > 0) put('metal', at - step / 2, 0.38, 0.2, WALL_HEIGHT - 0.5, 0.22, theme.post);
  }
}

/** Prison bars, chain-link fence or a ship's railing: things you can see through but not walk through. */
function openWall(v: Voxels, wall: Box): void {
  const alongX = wall.w > wall.d;
  const length = alongX ? wall.w : wall.d;
  const put = (layer: 'matte' | 'metal' | 'accent', at: number, y: number, long: number, h: number, thick: number, hex = 0xffffff, bright = 1): void => {
    v.stand(layer, wall.x + (alongX ? at : 0), y, wall.z + (alongX ? 0 : at), alongX ? long : thick, h, alongX ? thick : long, hex, bright);
  };
  const row = (step: number, make: (at: number) => void): void => {
    const count = Math.max(1, Math.round(length / step));
    for (let i = 0; i <= count; i++) make(-length / 2 + length * i / count);
  };
  if (wall.kind === 'bars') {
    row(0.3, at => put('metal', at, 0, 0.07, WALL_HEIGHT, 0.07, 0x8a93a0));
    for (const [y, h] of [[0, 0.16], [1.5, 0.09], [2.95, 0.34], [4.5, 0.09], [5.7, 0.3]]) put('metal', 0, y, length, h, h > 0.2 ? 0.5 : 0.16, 0x4c5562);
    put('accent', 0, 3.1, length, 0.05, 0.54);
  } else if (wall.kind === 'fence') {
    row(3, at => put('metal', at, 0, 0.14, 4.3, 0.14, 0x59616e));
    for (let y = 0.1; y < 3.7; y += 0.3) put('metal', 0, y, length, 0.025, 0.025, 0x6f7785);
    row(0.34, at => put('metal', at, 0, 0.025, 3.7, 0.025, 0x6f7785));
    for (const y of [3.75, 3.95, 4.15]) put('metal', 0, y, length, 0.04, 0.04, 0xa7afbb);
    put('matte', 0, 0, length, 0.25, 0.3, 0x2d3038);
  } else {
    row(1.8, at => put('metal', at, 0, 0.1, 1.15, 0.1, 0xd9dde6));
    for (const y of [0.4, 0.75, 1.1]) put('metal', 0, y, length, 0.06, 0.06, 0xd9dde6);
    put('metal', 0, 0, length, 0.16, 0.34, 0x8f2f2a);
    put('accent', 0, 1.17, length, 0.03, 0.05);
  }
}

/** Words over each door: read from the south or east side, then from the north or west side. */
export type Signs = Record<string, [string, string]>;

function doors(v: Voxels, light: LightShapes, { doors: list }: Location, signs: Signs, theme: Theme): void {
  const { trim } = theme;
  for (const door of list) {
    if (door.gap) continue;
    const alongX = door.axis === 'x';
    const part = (layer: 'matte' | 'metal' | 'gold' | 'accent', at: number, y: number, long: number, h: number, thick: number, hex = 0xffffff): void => {
      v.stand(layer, door.x + (alongX ? at : 0), y, door.z + (alongX ? 0 : at), alongX ? long : thick, h, alongX ? thick : long, hex);
    };
    const half = door.width / 2;
    part('matte', 0, DOOR_HEIGHT, door.width, WALL_HEIGHT - DOOR_HEIGHT, WALL_THICKNESS, theme.wall);
    part('metal', 0, DOOR_HEIGHT + 0.15, door.width + 0.9, 0.75, WALL_THICKNESS + 0.34, COLOR.ink);
    part(trim[0], 0, DOOR_HEIGHT, door.width + 1.1, 0.14, WALL_THICKNESS + 0.42, trim[1]);
    part(trim[0], 0, DOOR_HEIGHT + 0.9, door.width + 1.1, 0.08, WALL_THICKNESS + 0.42, trim[1]);
    for (const s of [-1, 1]) {
      part('metal', s * (half + 0.2), 0, 0.4, DOOR_HEIGHT, WALL_THICKNESS + 0.4, COLOR.slate);
      part(trim[0], s * (half + 0.44), 0, 0.1, DOOR_HEIGHT, WALL_THICKNESS + 0.46, trim[1]);
      part('accent', s * (half - 0.01), 0.1, 0.05, DOOR_HEIGHT - 0.2, 0.12);
    }
    part('metal', 0, -0.05, door.width, 0.055, WALL_THICKNESS + 0.5, 0x3a3546);
    light.pool(door.x, door.z, 2.6, COLOR.violet, 0.22);
    const [near, far] = signs[door.id] ?? ['', ''];
    const out = (WALL_THICKNESS + 0.34) / 2 + 0.03;
    const y = DOOR_HEIGHT + 0.53;
    const hex = near === 'EXIT' ? COLOR.green : COLOR.paleGold;
    if (alongX) {
      writeText(v, near, door.x, y, door.z + out, 0, 0.07, 'glow', hex, 1.3);
      writeText(v, far, door.x, y, door.z - out, Math.PI, 0.07, 'glow', COLOR.lilac, 1.2);
    } else {
      writeText(v, near, door.x + out, y, door.z, Math.PI / 2, 0.07, 'glow', hex, 1.3);
      writeText(v, far, door.x - out, y, door.z, -Math.PI / 2, 0.07, 'glow', COLOR.lilac, 1.2);
    }
  }
}

function pedestals(v: Voxels, light: LightShapes, { exhibits }: Location, glow: number): void {
  for (const e of exhibits) {
    const size = caseSize(e.kind);
    v.stand('matte', e.x, 0, e.z, size, 0.16, size, COLOR.ink, 1.8);
    v.stand('metal', e.x, 0.16, e.z, size - 0.16, 0.78, size - 0.16, COLOR.slate);
    v.stand('gold', e.x, 0.94, e.z, size, 0.09, size, COLOR.gold);
    v.stand('accent', e.x, 0.2, e.z, size - 0.12, 0.05, size - 0.12);
    light.pool(e.x, e.z, size * 1.9, glow, 0.2);
  }
}

export function painting(v: Voxels, x: number, z: number, yaw: number, seed: number): void {
  const across = Math.abs(Math.cos(yaw)) > 0.5;
  const nx = Math.sin(yaw);
  const nz = Math.cos(yaw);
  const w = 1.9;
  const y = 2.15;
  v.box('gold', x, y, z, across ? w + 0.24 : 0.12, 1.64, across ? 0.12 : w + 0.24, COLOR.gold);
  const colors = [0x3b1d7a, COLOR.violet, COLOR.gold, 0x7a1d4b, 0x1f3f7a, COLOR.lilac, 0x120c22];
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 4; j++) {
      const at = (i - 2.5) * w / 6;
      const pick = colors[Math.floor(noise(i * 3.1 + seed, j * 5.7 + seed) * colors.length)];
      v.box('matte', x + nx * 0.05 + (across ? at : 0), y + (j - 1.5) * 0.35, z + nz * 0.05 + (across ? 0 : at), across ? w / 6 : 0.1, 0.35, across ? 0.1 : w / 6, pick, 1.2);
    }
  }
}

export function ring(v: Voxels, layer: 'gold' | 'glow' | 'metal', x: number, y: number, z: number, radius: number, count: number, size: number, hex: number, bright = 1): void {
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    v.box(layer, x + Math.sin(a) * radius, y, z + Math.cos(a) * radius, size, size, radius * Math.PI * 2 / count * 0.92, hex, bright, [0, a + Math.PI / 2, 0]);
  }
}

/** The hazard ring on the ground and the getaway craft hanging over it. */
function landing(v: Voxels, light: LightShapes, pad: Vec2): void {
  const r = EXTRACTION.radius;
  // Hazard border round the pad.
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    v.box('matte', pad.x + Math.sin(a) * (r + 0.32), 0.012, pad.z + Math.cos(a) * (r + 0.32), 0.42, 0.024, 0.42, i % 2 ? 0xe0a010 : 0x0b0a10, 1, [0, a, 0]);
  }
  ring(v, 'metal', pad.x, 0.03, pad.z, r, 40, 0.09, 0x6a6478);
  // The getaway craft.
  const y = 5.2;
  v.box('metal', pad.x, y, pad.z, 1.9, 0.5, 3.4, COLOR.ink, 1.8);
  v.box('metal', pad.x, y + 0.36, pad.z + 0.3, 1.2, 0.36, 1.9, COLOR.slate);
  v.box('glow', pad.x, y + 0.36, pad.z - 0.72, 1, 0.2, 0.16, COLOR.violet, 1.6);
  v.box('gold', pad.x, y - 0.05, pad.z, 1.96, 0.07, 3.46, COLOR.gold);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    v.box('metal', pad.x + sx * 1.45, y, pad.z + sz * 1.3, 1, 0.16, 1, COLOR.slate);
    v.box('glow', pad.x + sx * 1.45, y - 0.1, pad.z + sz * 1.3, 0.6, 0.05, 0.6, COLOR.green, 1.4);
  }
  light.pool(pad.x, pad.z, r + 2.2, COLOR.green, 0.3);
}

/** Two bars that meet at a tip, painted on the ground and pointing along `yaw`. */
export function arrow(v: Voxels, x: number, z: number, yaw: number, hex = COLOR.green): void {
  for (const s of [-1, 1]) {
    const bar = yaw + s * 0.75;
    v.box('glow', x - Math.sin(bar) * 0.36, 0.01, z - Math.cos(bar) * 0.36, 0.15, 0.02, 0.84, hex, 0.9, [0, bar, 0]);
  }
}

/** Everything a floor plan gives for free. The place then adds its own scenery to `v`, `far` and `light`. */
export function buildShell(location: Location, theme: Theme, signs: Signs, glow: number, extra: (kit: { v: Voxels; far: Voxels; light: LightShapes }) => void): (materials: Materials) => THREE.Group {
  return materials => {
    const group = new THREE.Group();
    const v = new Voxels();
    const far = new Voxels();   // ceilings and distant buildings: drawn, but they cast no shadows
    const light = new LightShapes();
    for (const room of location.rooms) {
      floor(v, room, theme);
      if (!room.outdoor) roof(far, room);
    }
    for (const wall of buildWalls(location)) {
      if (wall.open) openWall(v, wall);
      else dressWall(v, wall, theme);
    }
    doors(v, light, location, signs, theme);
    for (const prop of location.props) furniture(v, light, prop);
    pedestals(v, light, location, glow);
    landing(v, light, location.pad);
    extra({ v, far, light });
    group.add(v.build(materials), far.build(materials, false), light.build(materials.additive));
    return group;
  };
}

/** A building with lit windows on the sides you can see. `base` lifts it on to the roof of a room below. */
export function building(v: Voxels, x: number, z: number, w: number, d: number, h: number, seed: number, base = 0, lit: number[] = [0xffc77a, 0x9ad8ff, 0xff9ad0], hex = 0x1b1a2a): void {
  v.stand('matte', x, base, z, w, h, d, hex, 0.8 + noise(seed, h) * 0.5);
  v.stand('matte', x, base + h, z, w + 0.4, 0.35, d + 0.4, 0x100f18, 1.3);
  const window = (px: number, y: number, pz: number, across: boolean, k: number): void => {
    const n = noise(k + seed, y * 1.7 + seed);
    if (n < 0.56) return;
    v.box('glow', px, y, pz, across ? 0.8 : 0.06, 1, across ? 0.06 : 0.8, lit[Math.floor(n * 97) % lit.length], 0.3 + (n - 0.56) * 1.3);
  };
  for (let y = base + (base ? 1.2 : 7.2); y < base + h - 1; y += 2.1) {
    if (Math.abs(z) + 0.1 > d / 2) for (let i = 0; i < Math.floor(w / 1.7); i++) window(x - w / 2 + 1 + i * 1.7, y, z - Math.sign(z || 1) * (d / 2 + 0.03), true, i);
    if (Math.abs(x) + 0.1 > w / 2) for (let i = 0; i < Math.floor(d / 1.7); i++) window(x - Math.sign(x || 1) * (w / 2 + 0.03), y, z - d / 2 + 1 + i * 1.7, false, i + 40);
  }
}

/** Rows of buildings beyond the walls, on every side that `skip` does not name. */
export function skyline(v: Voxels, minX: number, maxX: number, minZ: number, maxZ: number, seed: number, low = 12, high = 30, skip = '', lit?: number[]): void {
  const put = (x: number, z: number, i: number): void => {
    const h = low + noise(i, seed) * (high - low);
    building(v, x, z, 8 + noise(seed, i) * 4, 8 + noise(i * 3, seed) * 3, h, i + seed, 0, lit);
  };
  let i = 0;
  for (let x = minX - 6; x < maxX + 10; x += 12.5) {
    if (!skip.includes('n')) put(x, minZ - 8 - noise(x, 3) * 3, i++);
    if (!skip.includes('s')) put(x, maxZ + 8 + noise(x, 5) * 3, i++);
  }
  for (let z = minZ + 3; z < maxZ; z += 12.5) {
    if (!skip.includes('w')) put(minX - 8 - noise(z, 7) * 3, z, i++);
    if (!skip.includes('e')) put(maxX + 8 + noise(z, 9) * 3, z, i++);
  }
}

/** A night sky: a dome that glows at the horizon, stars and a moon. */
export function nightSky(top: number, horizon: number, moonAt: Point, materials: Materials): THREE.Group {
  const root = new THREE.Group();
  const geometry = new THREE.SphereGeometry(150, 32, 16);
  const upper = new THREE.Color(top);
  const lower = new THREE.Color(horizon);
  const mixed = new THREE.Color();
  const colors: number[] = [];
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    mixed.copy(lower).lerp(upper, Math.min(1, Math.max(0, geometry.attributes.position.getY(i) / 85)) ** 0.6);
    colors.push(mixed.r, mixed.g, mixed.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  dome.renderOrder = -2;
  const stars = new Voxels();
  for (let i = 0; i < 170; i++) {
    const a = noise(i, 1) * Math.PI * 2;
    const up = 0.18 + noise(i, 2) * 1.2;
    const size = 0.25 + noise(i, 4) * 0.35;
    stars.box('glow', Math.sin(a) * Math.cos(up) * 140, Math.sin(up) * 140, Math.cos(a) * Math.cos(up) * 140, size, size, size, 0xdfe6ff, 0.5 + noise(i, 5));
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(1.25) }));
  moon.position.set(...moonAt);
  root.add(dome, stars.build(materials, false), moon);
  return root;
}
