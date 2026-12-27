/** The building: floors, walls, doors, furniture, signs and painted light, all generated from the floor plan. */
import * as THREE from 'three';

import {
  buildWalls, caseSize, DOOR_HEIGHT, DOORS, EXHIBITS, PAD, PROPS, ROOMS, WALL_HEIGHT, WALL_THICKNESS,
} from '../core/layout.js';
import { EXTRACTION } from '../core/tuning.js';

import { writeText } from './lettering.js';
import { LightShapes, Voxels } from './voxels.js';

import type { Box, Room, RoomId } from '../core/layout.js';
import type { Materials } from './voxels.js';

export const COLOR = {
  charcoal: 0x25222e, coal: 0x17151f, ink: 0x0d0c14, slate: 0x353141, gold: 0xffb52e, paleGold: 0xffdc7a, deepGold: 0xb87412,
  violet: 0x8a4dff, lilac: 0xc4a2ff, ice: 0x9ad8ff, amber: 0xff9a1f, red: 0xff2a3c, green: 0x3dffa8,
};

const FLOOR: Record<RoomId, [number, number]> = {
  lobby: [0x2a2635, 0x221f2c], gallery: [0x2e2830, 0x221e27], diamond: [0x23263a, 0x1b1d2e], vault: [0x271f38, 0x1c1729], dock: [0x26272c, 0x1f2024],
};

/** Small repeatable variation, so tiles are not one flat sheet. */
function noise(x: number, z: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function buildMuseum(materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const v = new Voxels();
  const ceiling = new Voxels();
  const light = new LightShapes();

  for (const room of ROOMS) {
    floor(v, room);
    roof(ceiling, room);
  }
  for (const wall of buildWalls()) dressWall(v, wall);
  doors(v, light);
  for (const prop of PROPS) furniture(v, light, prop);
  pedestals(v, light);
  lobby(v, light);
  gallery(v, light);
  diamond(v, light);
  vault(v, light);
  dock(v, light);

  group.add(v.build(materials), ceiling.build(materials, false), light.build(materials.additive));
  return group;
}

function floor(v: Voxels, room: Room): void {
  const w = room.maxX - room.minX;
  const d = room.maxZ - room.minZ;
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;
  v.box('matte', cx, -0.11, cz, w, 0.18, d, 0x08070c);
  const [a, b] = FLOOR[room.id];
  for (let x = room.minX; x < room.maxX; x += 2) {
    for (let z = room.minZ; z < room.maxZ; z += 2) {
      const checker = (x - room.minX + z - room.minZ) / 2 % 2 === 0;
      v.box('metal', x + 1, -0.03, z + 1, 1.95, 0.06, 1.95, checker ? a : b, 1.15 + noise(x, z) * 0.35);
    }
  }
  if (room.id === 'dock') return;
  const inset = 1.1;
  for (const s of [-1, 1]) {
    v.box('gold', cx, 0.006, cz + s * (d / 2 - inset), w - inset * 2, 0.012, 0.07, COLOR.gold);
    v.box('gold', cx + s * (w / 2 - inset), 0.006, cz, 0.07, 0.012, d - inset * 2, COLOR.gold);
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

function dressWall(v: Voxels, wall: Box): void {
  const alongX = wall.w > wall.d;
  const length = alongX ? wall.w : wall.d;
  const put = (layer: 'matte' | 'metal' | 'gold' | 'accent', at: number, y: number, long: number, h: number, extra: number, hex = 0xffffff, bright = 1): void => {
    const thick = WALL_THICKNESS + extra;
    v.stand(layer, wall.x + (alongX ? at : 0), y, wall.z + (alongX ? 0 : at), alongX ? long : thick, h, alongX ? thick : long, hex, bright);
  };
  put('matte', 0, 0, length, WALL_HEIGHT, 0, COLOR.coal);
  put('metal', 0, 0, length, 0.34, 0.16, COLOR.ink, 1.6);
  put('gold', 0, 0.34, length, 0.05, 0.2, COLOR.gold);
  put('accent', 0, 3.86, length, 0.07, 0.14);
  put('metal', 0, 4.02, length, 0.2, 0.2, COLOR.slate);
  put('gold', 0, 5.5, length, 0.06, 0.18, COLOR.deepGold);
  const count = Math.max(1, Math.round(length / 2.4));
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const at = -length / 2 + step * (i + 0.5);
    put('matte', at, 0.62, step - 0.5, 2.95, 0.08, COLOR.charcoal, 0.9 + noise(wall.x + i, wall.z) * 0.4);
    put('matte', at, 4.4, step - 0.5, 0.9, 0.08, COLOR.charcoal, 0.8);
    if (i > 0) put('metal', at - step / 2, 0.38, 0.2, WALL_HEIGHT - 0.5, 0.22, COLOR.slate);
  }
}

const SIGNS: Record<string, [string, string]> = {
  // [read from the south or east side, read from the north or west side]
  entry: ['', 'LOBBY'], diamond: ['GALLERY', 'DIAMONDS'], vault: ['ROYAL VAULT', 'GALLERY'], inner: ['VAULT', 'DIAMONDS'], exit: ['EXIT', 'GALLERY'], service: ['EXIT', 'VAULT'],
};

function doors(v: Voxels, light: LightShapes): void {
  for (const door of DOORS) {
    const alongX = door.axis === 'x';
    const part = (layer: 'matte' | 'metal' | 'gold' | 'accent', at: number, y: number, long: number, h: number, thick: number, hex = 0xffffff): void => {
      v.stand(layer, door.x + (alongX ? at : 0), y, door.z + (alongX ? 0 : at), alongX ? long : thick, h, alongX ? thick : long, hex);
    };
    const half = door.width / 2;
    part('matte', 0, DOOR_HEIGHT, door.width, WALL_HEIGHT - DOOR_HEIGHT, WALL_THICKNESS, COLOR.coal);
    part('metal', 0, DOOR_HEIGHT + 0.15, door.width + 0.9, 0.75, WALL_THICKNESS + 0.34, COLOR.ink);
    part('gold', 0, DOOR_HEIGHT, door.width + 1.1, 0.14, WALL_THICKNESS + 0.42, COLOR.gold);
    part('gold', 0, DOOR_HEIGHT + 0.9, door.width + 1.1, 0.08, WALL_THICKNESS + 0.42, COLOR.gold);
    for (const s of [-1, 1]) {
      part('metal', s * (half + 0.2), 0, 0.4, DOOR_HEIGHT, WALL_THICKNESS + 0.4, COLOR.slate);
      part('gold', s * (half + 0.44), 0, 0.1, DOOR_HEIGHT, WALL_THICKNESS + 0.46, COLOR.gold);
      part('accent', s * (half - 0.01), 0.1, 0.05, DOOR_HEIGHT - 0.2, 0.12);
    }
    part('metal', 0, -0.05, door.width, 0.055, WALL_THICKNESS + 0.5, 0x3a3546);
    light.pool(door.x, door.z, 2.6, COLOR.violet, 0.22);
    const [near, far] = SIGNS[door.id];
    const out = (WALL_THICKNESS + 0.34) / 2 + 0.03;
    const y = DOOR_HEIGHT + 0.53;
    const hex = door.id === 'exit' || door.id === 'service' ? COLOR.green : COLOR.paleGold;
    if (alongX) {
      writeText(v, near, door.x, y, door.z + out, 0, 0.07, 'glow', hex, 1.3);
      writeText(v, far, door.x, y, door.z - out, Math.PI, 0.07, 'glow', COLOR.lilac, 1.2);
    } else {
      writeText(v, near, door.x + out, y, door.z, Math.PI / 2, 0.07, 'glow', hex, 1.3);
      writeText(v, far, door.x - out, y, door.z, -Math.PI / 2, 0.07, 'glow', COLOR.lilac, 1.2);
    }
  }
}

function furniture(v: Voxels, light: LightShapes, p: Box): void {
  switch (p.kind) {
    case 'pillar':
      v.stand('metal', p.x, 0, p.z, p.w, p.h, p.d, COLOR.slate, 0.8);
      v.stand('matte', p.x, 0, p.z, p.w + 0.24, 0.5, p.d + 0.24, COLOR.ink, 1.5);
      v.stand('gold', p.x, 0.5, p.z, p.w + 0.14, 0.09, p.d + 0.14, COLOR.gold);
      v.stand('gold', p.x, 4.9, p.z, p.w + 0.2, 0.12, p.d + 0.2, COLOR.gold);
      v.stand('matte', p.x, 5.02, p.z, p.w + 0.5, 0.98, p.d + 0.5, COLOR.ink, 1.5);
      for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        v.stand('accent', p.x + sx * (p.w / 2 + 0.02), 0.9, p.z + sz * (p.d / 2 + 0.02), sx ? 0.05 : 0.1, 3.7, sz ? 0.05 : 0.1);
      }
      break;
    case 'desk':
      v.stand('matte', p.x, 0, p.z, p.w, p.h - 0.12, p.d, COLOR.ink, 1.7);
      v.stand('gold', p.x, p.h - 0.12, p.z, p.w + 0.1, 0.12, p.d + 0.1, COLOR.gold);
      v.stand('accent', p.x, 0.2, p.z + p.d / 2, p.w - 0.4, 0.06, 0.05);
      v.box('holo', p.x - 1, p.h + 0.4, p.z, 0.9, 0.55, 0.03, COLOR.violet);
      v.box('holo', p.x + 0.4, p.h + 0.32, p.z, 0.6, 0.4, 0.03, COLOR.ice);
      break;
    case 'scanner':
      v.stand('metal', p.x, 0, p.z, p.w, p.h, p.d, COLOR.ink, 2);
      v.stand('gold', p.x, p.h - 0.1, p.z, p.w + 0.08, 0.1, p.d + 0.08, COLOR.gold);
      v.stand('glow', p.x - Math.sign(p.x) * p.w / 2, 0.3, p.z, 0.05, p.h - 0.7, 0.14, COLOR.green, 1.2);
      break;
    case 'monument':
      v.stand('matte', p.x, 0, p.z, p.w, 0.5, p.d, COLOR.ink, 1.6);
      v.stand('gold', p.x, 0.5, p.z, p.w - 0.1, 0.08, p.d - 0.1, COLOR.gold);
      v.stand('metal', p.x, 0.58, p.z, p.w - 0.5, p.h - 0.58, p.d - 0.5, COLOR.slate);
      v.stand('gold', p.x, p.h - 0.1, p.z, p.w - 0.3, 0.12, p.d - 0.3, COLOR.gold);
      writeText(v, 'BLOSS', p.x, 1.55, p.z + p.d / 2 - 0.22, 0, 0.085, 'gold', COLOR.gold);
      writeText(v, 'BLOSS', p.x, 1.55, p.z - p.d / 2 + 0.22, Math.PI, 0.085, 'gold', COLOR.gold);
      blossom(v, p.x, p.h + 1.5, p.z);
      light.shaft(p.x, p.z, WALL_HEIGHT - 0.2, 0.05, 0.6, 3.1, COLOR.gold, 0.2).pool(p.x, p.z, 4.6, COLOR.gold, 0.4);
      break;
    case 'screen': {
      const face = p.z < -10 ? COLOR.violet : COLOR.ice;
      v.stand('metal', p.x, 0, p.z, p.w, p.h, p.d, COLOR.ink, 2);
      v.stand('gold', p.x, p.h - 0.08, p.z, p.w + 0.1, 0.1, p.d + 0.1, COLOR.gold);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const h = 0.3 + noise(i, p.x) * 1.5;
          v.stand('glow', p.x - p.w / 2 + p.w * (i + 0.75) / 9.6, 0.5, p.z + s * (p.d / 2 + 0.01), p.w / 13, h, 0.04, face, 0.55);
        }
      }
      break;
    }
    case 'crate':
      v.stand('matte', p.x, 0, p.z, p.w, p.h, p.d, 0x34323b, 0.8 + noise(p.x, p.z) * 0.4);
      for (const s of [-1, 1]) {
        v.stand('metal', p.x + s * (p.w / 2 - 0.1), 0, p.z, 0.24, p.h + 0.05, p.d + 0.08, COLOR.ink, 2);
        v.stand('gold', p.x, p.h * 0.62, p.z + s * (p.d / 2), p.w * 0.45, 0.3, 0.05, COLOR.deepGold);
      }
      v.stand('accent', p.x, p.h - 0.3, p.z, p.w + 0.03, 0.06, p.d + 0.03);
      break;
    default:
      break;
  }
}

/** The museum's emblem: a gold blossom with a violet heart. */
function blossom(v: Voxels, x: number, y: number, z: number): void {
  for (let petal = 0; petal < 5; petal++) {
    const a = petal / 5 * Math.PI * 2 + Math.PI / 2;
    for (let i = 1; i <= 4; i++) {
      const r = i * 0.27;
      const w = [0, 0.3, 0.46, 0.5, 0.3][i];
      v.box('gold', x + Math.cos(a) * r, y + Math.sin(a) * r, z, w, 0.29, 0.34 - i * 0.03, i === 4 ? COLOR.paleGold : COLOR.gold, 1, [0, 0, a - Math.PI / 2]);
    }
  }
  v.box('glow', x, y, z, 0.34, 0.34, 0.44, COLOR.violet, 1.9, [0, 0, Math.PI / 4]);
}

export const RARITY_COLOR: Record<string, number> = { common: COLOR.paleGold, rare: 0x59b8ff, epic: 0xc07bff, legendary: COLOR.amber, relic: 0xa44bff };

function pedestals(v: Voxels, light: LightShapes): void {
  for (const e of EXHIBITS) {
    const size = caseSize(e.kind);
    v.stand('matte', e.x, 0, e.z, size, 0.16, size, COLOR.ink, 1.8);
    v.stand('metal', e.x, 0.16, e.z, size - 0.16, 0.78, size - 0.16, COLOR.slate);
    v.stand('gold', e.x, 0.94, e.z, size, 0.09, size, COLOR.gold);
    v.stand('accent', e.x, 0.2, e.z, size - 0.12, 0.05, size - 0.12);
    light.pool(e.x, e.z, size * 1.9, COLOR.violet, 0.2);
  }
}

function painting(v: Voxels, x: number, z: number, yaw: number, seed: number): void {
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

function lobby(v: Voxels, light: LightShapes): void {
  // The first thing the player sees: the name over the gate.
  writeText(v, 'BLOSS', 0, 5.16, 14.42, 0, 0.17, 'gold', COLOR.gold, 1, 0.22);
  writeText(v, 'BLOSS', 0, 5.16, 14.33, 0, 0.17, 'glow', COLOR.violet, 1.8, 0.1);
  v.stand('matte', 0, 0, 23, 3.4, 0.015, 15, 0x3b1d6e);
  for (const s of [-1, 1]) {
    v.stand('gold', s * 1.72, 0, 23, 0.09, 0.022, 15, COLOR.gold);
    for (let z = 21; z <= 27; z += 2) {
      v.stand('gold', s * 2.05, 0, z, 0.26, 0.05, 0.26, COLOR.gold);
      v.stand('gold', s * 2.05, 0, z, 0.08, 0.95, 0.08, COLOR.gold);
      if (z < 27) v.box('matte', s * 2.05, 0.78, z + 1, 0.05, 0.08, 1.95, 0x6b2fd0);
    }
    painting(v, s * 9.64, 27, -s * Math.PI / 2, s * 3 + 11);
    painting(v, s * 9.64, 21.5, -s * Math.PI / 2, s * 5 + 17);
    light.pool(s * 8.5, 27, 2.4, COLOR.paleGold, 0.22).pool(s * 8.5, 21.5, 2.4, COLOR.paleGold, 0.22);
  }
  writeText(v, 'DO NOT STEAL', 0, 3, 31.62, Math.PI, 0.13, 'glow', COLOR.violet, 1.4, 0.08);
  light.pool(0, 23, 4.5, COLOR.violet, 0.3).pool(0, 29, 3, COLOR.gold, 0.22);
}

function gallery(v: Voxels, light: LightShapes): void {
  for (const s of [-1, 1]) {
    for (const z of [-4, 7.5]) {
      v.stand('matte', s * 7, 2.5, z + 0.8, 0.9, 2.2, 0.06, 0x4a2490);
      v.stand('gold', s * 7, 2.42, z + 0.8, 1, 0.1, 0.1, COLOR.gold);
      v.box('gold', s * 7, 3.6, z + 0.84, 0.4, 0.4, 0.06, COLOR.gold, 1, [0, 0, Math.PI / 4]);
    }
    painting(v, s * 9, -9.64, 0, s * 7 + 23);
    painting(v, s * 9, 13.64, Math.PI, s * 9 + 31);
    light.pool(s * 9, -8.4, 2.2, COLOR.paleGold, 0.25).pool(s * 9, 12.4, 2.2, COLOR.paleGold, 0.25);
  }
}

function crystals(v: Voxels, x: number, z: number, seed: number): void {
  for (let i = 0; i < 7; i++) {
    const h = 0.6 + noise(seed + i, seed) * 2.1;
    const dx = (noise(seed, i * 3) - 0.5) * 1.1;
    const dz = (noise(i * 7, seed) - 0.5) * 1.1;
    v.box('gem', x + dx, h / 2, z + dz, 0.24, h, 0.24, i % 3 ? COLOR.ice : COLOR.lilac, 1, [dz * 0.35, i, -dx * 0.35]);
  }
}

function diamond(v: Voxels, light: LightShapes): void {
  // Clusters stay tight in the corners, clear of the walkable floor.
  [[33.2, -9.2], [14.9, 13.2], [33.2, 13.2], [33.3, 6]].forEach(([x, z], i) => {
    crystals(v, x, z, i * 4 + 2);
    light.pool(x, z, 3, COLOR.ice, 0.3);
  });
  for (const [r, y] of [[2.1, 5.2], [1.5, 4.7]]) ring(v, 'gold', 25, y, 2, r, 24, 0.14, COLOR.gold);
  light.shaft(25, 2, WALL_HEIGHT, 0.1, 0.9, 2.4, COLOR.ice, 0.09).pool(25, 2, 4, COLOR.ice, 0.35);
  painting(v, 29.5, 13.64, Math.PI, 51);
}

function ring(v: Voxels, layer: 'gold' | 'glow' | 'metal', x: number, y: number, z: number, radius: number, count: number, size: number, hex: number, bright = 1): void {
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    v.box(layer, x + Math.sin(a) * radius, y, z + Math.cos(a) * radius, size, size, radius * Math.PI * 2 / count * 0.92, hex, bright, [0, a + Math.PI / 2, 0]);
  }
}

function vault(v: Voxels, light: LightShapes): void {
  // Bars of gold along the outer walls.
  for (const [x, z, n] of [[-13.2, -24, 5], [-13.2, -19, 4], [23.2, -20, 5], [-2, -33.2, 5], [12, -33.2, 5]] as const) {
    const alongZ = Math.abs(x) > 13;
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < n - layer; i++) {
        const at = (i - (n - layer - 1) / 2) * 0.5;
        v.stand('gold', x + (alongZ ? 0 : at), layer * 0.2, z + (alongZ ? at : 0), alongZ ? 0.62 : 0.42, 0.18, alongZ ? 0.42 : 0.62, layer % 2 ? COLOR.gold : COLOR.paleGold);
      }
    }
  }
  // The relic's dais: rings of light below, a crown of light above.
  ring(v, 'gold', 5, 0.02, -29, 2.9, 36, 0.12, COLOR.gold);
  ring(v, 'glow', 5, 0.02, -29, 3.4, 40, 0.07, COLOR.violet, 1.7);
  ring(v, 'metal', 5, 5.3, -29, 2.3, 24, 0.34, COLOR.ink, 2);
  ring(v, 'glow', 5, 5.1, -29, 2.3, 24, 0.1, COLOR.violet, 2);
  ring(v, 'gold', 5, 4.7, -29, 1.7, 20, 0.14, COLOR.gold);
  light.shaft(5, -29, 5.4, 0.05, 1.7, 3.4, COLOR.violet, 0.13).pool(5, -29, 6.5, COLOR.violet, 0.5);
  light.pool(-9.5, -29, 4, COLOR.gold, 0.35).shaft(-9.5, -29, WALL_HEIGHT, 0.05, 0.7, 2, COLOR.gold, 0.07);
  light.pool(19, -28, 3.6, COLOR.amber, 0.35).shaft(19, -28, WALL_HEIGHT, 0.05, 0.6, 1.8, COLOR.amber, 0.08);
}

function dock(v: Voxels, light: LightShapes): void {
  const r = EXTRACTION.radius;
  // Hazard border round the pad.
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    v.box('matte', PAD.x + Math.sin(a) * (r + 0.32), 0.012, PAD.z + Math.cos(a) * (r + 0.32), 0.42, 0.024, 0.42, i % 2 ? 0xe0a010 : 0x0b0a10, 1, [0, a, 0]);
  }
  ring(v, 'metal', PAD.x, 0.03, PAD.z, r, 40, 0.09, 0x6a6478);
  // The getaway craft, waiting under the open roof hatch.
  const y = 5.2;
  v.box('metal', PAD.x, y, PAD.z, 1.9, 0.5, 3.4, COLOR.ink, 1.8);
  v.box('metal', PAD.x, y + 0.36, PAD.z + 0.3, 1.2, 0.36, 1.9, COLOR.slate);
  v.box('glow', PAD.x, y + 0.36, PAD.z - 0.72, 1, 0.2, 0.16, COLOR.violet, 1.6);
  v.box('gold', PAD.x, y - 0.05, PAD.z, 1.96, 0.07, 3.46, COLOR.gold);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    v.box('metal', PAD.x + sx * 1.45, y, PAD.z + sz * 1.3, 1, 0.16, 1, COLOR.slate);
    v.box('glow', PAD.x + sx * 1.45, y - 0.1, PAD.z + sz * 1.3, 0.6, 0.05, 0.6, COLOR.green, 1.4);
  }
  light.pool(PAD.x, PAD.z, r + 2.2, COLOR.green, 0.3);
  // Floor arrows from both doors to the pad.
  for (const [x, z, yaw] of [[-16.5, 1.2, -1.9], [-19.3, 0.6, -1.9], [-22, -2, -2.4], [-17.2, -14.2, -0.9], [-20.2, -10.4, -0.9], [-22.4, -8.4, -1.2]]) {
    // Two bars that meet at the tip, which points along `yaw`.
    for (const s of [-1, 1]) {
      const bar = yaw + s * 0.75;
      v.box('glow', x - Math.sin(bar) * 0.36, 0.01, z - Math.cos(bar) * 0.36, 0.15, 0.02, 0.84, COLOR.green, 0.9, [0, bar, 0]);
    }
  }
  writeText(v, 'EXIT', -31.62, 3, -6, Math.PI / 2, 0.24, 'glow', COLOR.green, 1.3, 0.1);
}
