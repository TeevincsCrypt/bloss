/** Everything solid that stands on a floor, drawn to fill exactly the box the floor plan gives it. */
import { WALL_HEIGHT } from '../core/layout.js';

import { writeText } from './lettering.js';
import { COLOR, noise } from './palette.js';

import type { Box } from '../core/layout.js';
import type { LightShapes, Voxels } from './voxels.js';

const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export function furniture(v: Voxels, light: LightShapes, p: Box): void {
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
      v.stand('matte', p.x, 0, p.z, p.w, p.h, p.d, 0x4a4656, 0.8 + noise(p.x, p.z) * 0.4);
      for (const s of [-1, 1]) {
        v.stand('metal', p.x + s * (p.w / 2 - 0.1), 0, p.z, 0.24, p.h + 0.05, p.d + 0.08, COLOR.ink, 2);
        v.stand('gold', p.x, p.h * 0.62, p.z + s * (p.d / 2), p.w * 0.45, 0.3, 0.05, COLOR.deepGold);
      }
      v.stand('accent', p.x, p.h - 0.3, p.z, p.w + 0.03, 0.06, p.d + 0.03);
      break;
    case 'bunk':
      for (const y of [0.4, 1.55]) v.stand('metal', p.x, y, p.z, p.w, 0.1, p.d, 0x59616e).stand('matte', p.x, y + 0.1, p.z, p.w - 0.1, 0.16, p.d - 0.1, 0x7b8496).stand('matte', p.x, y + 0.26, p.z + p.d / 2 - 0.35, p.w - 0.3, 0.1, 0.5, 0xb9c0cc);
      for (const [sx, sz] of CORNERS) v.stand('metal', p.x + sx * (p.w / 2 - 0.05), 0, p.z + sz * (p.d / 2 - 0.05), 0.08, 2.1, 0.08, 0x59616e);
      break;
    case 'tower':
      v.stand('matte', p.x, 0, p.z, p.w, 5.2, p.d, 0x3b414b).stand('metal', p.x, 5.2, p.z, p.w + 1, 0.3, p.d + 1, 0x59616e).stand('matte', p.x, 7.6, p.z, p.w + 1.2, 0.35, p.d + 1.2, 0x23272e);
      v.stand('glow', p.x, 5.9, p.z, p.w - 0.3, 1.1, p.d - 0.3, 0xffc36b, 0.75);
      for (const [sx, sz] of CORNERS) v.stand('metal', p.x + sx * (p.w / 2 - 0.05), 5.5, p.z + sz * (p.d / 2 - 0.05), 0.2, 2.1, 0.2, 0x59616e);
      for (let y = 0.5; y < 5; y += 0.5) v.stand('metal', p.x, y, p.z + p.d / 2 + 0.08, 0.8, 0.06, 0.08, 0x8a93a0);
      break;
    case 'table':
      v.stand('metal', p.x, p.h - 0.1, p.z, p.w, 0.1, p.d - 0.5, 0x7d8794).stand('metal', p.x, 0, p.z, 0.3, p.h - 0.1, 0.3, 0x4c5562);
      for (const s of [-1, 1]) v.stand('metal', p.x, 0.36, p.z + s * (p.d / 2 - 0.12), p.w, 0.08, 0.26, 0x5a6470);
      break;
    case 'shelf': case 'rack': {
      const alongX = p.w > p.d;
      const length = alongX ? p.w : p.d;
      for (let y = 0.15; y < p.h; y += (p.h - 0.2) / 3) v.stand('metal', p.x, y, p.z, p.w, 0.07, p.d, 0x6a7482);
      for (const [sx, sz] of CORNERS) v.stand('metal', p.x + sx * (p.w / 2 - 0.05), 0, p.z + sz * (p.d / 2 - 0.05), 0.09, p.h, 0.09, 0x4c5562);
      for (let i = 0; i < length / 0.75 - 0.5; i++) for (let k = 0; k < 3; k++) {
        const n = noise(i + p.x, k + p.z);
        const at = -length / 2 + 0.5 + i * 0.75;
        v.stand('matte', p.x + (alongX ? at : 0), 0.22 + k * (p.h - 0.2) / 3, p.z + (alongX ? 0 : at), 0.6, 0.35 + n * 0.3, 0.6, [0x9a7650, 0x6f5a45, 0x3f5a78, 0x86543c][Math.floor(n * 40) % 4]);
      }
      break;
    }
    case 'guardpost':
      v.stand('matte', p.x, 0, p.z, p.w, 1.1, p.d, 0x3b414b).stand('holo', p.x, 1.1, p.z, p.w - 0.1, 1.05, p.d - 0.1, 0x59b8c8, 0.5).stand('metal', p.x, 2.15, p.z, p.w + 0.16, 0.25, p.d + 0.16, 0x23272e);
      v.stand('accent', p.x, 1.08, p.z, p.w + 0.04, 0.06, p.d + 0.04);
      break;
    case 'barrier':
      v.stand('matte', p.x, 0, p.z, p.w, p.h, p.d, 0x6d717a, 0.8).stand('matte', p.x, 0, p.z, p.w + 0.2, 0.4, p.d + 0.2, 0x50545d);
      for (let i = 0; i < 4; i++) v.stand('matte', p.x + (p.w > p.d ? (i - 1.5) * p.w / 4 : 0), p.h - 0.4, p.z + (p.w > p.d ? 0 : (i - 1.5) * p.d / 4), p.w > p.d ? p.w / 8 : p.w + 0.04, 0.3, p.w > p.d ? p.d + 0.04 : p.d / 8, 0xe0a010);
      break;
    case 'weights':
      v.stand('metal', p.x, 0.35, p.z, p.w - 1, 0.12, 0.5, 0x8f2f2a).stand('metal', p.x, 0.62, p.z + 0.4, p.w, 0.07, 0.07, 0xa7afbb);
      for (const s of [-1, 1]) v.stand('metal', p.x + s * (p.w / 2 - 0.2), 0.38, p.z + 0.4, 0.2, 0.56, 0.56, 0x15171b, 1.4);
      break;
    case 'truck': case 'van': case 'car': vehicle(v, light, p); break;
    case 'lamp':
      v.stand('metal', p.x, 0, p.z, 0.36, 0.5, 0.36, 0x23232f).stand('metal', p.x, 0.5, p.z, 0.14, 4.6, 0.14, 0x3a3a4a);
      v.stand('metal', p.x, 5, p.z + Math.sign(15 - p.z) * 0.8, 0.16, 0.12, 1.7, 0x3a3a4a).stand('glow', p.x, 4.9, p.z + Math.sign(15 - p.z) * 1.4, 0.34, 0.1, 0.6, 0xffd9a0, 1.9);
      light.shaft(p.x, p.z + Math.sign(15 - p.z) * 1.4, 4.9, 0.05, 0.2, 2.2, 0xffc77a, 0.09).pool(p.x, p.z + Math.sign(15 - p.z) * 1.4, 3, 0xffc77a, 0.36);
      break;
    case 'kiosk':
      v.stand('matte', p.x, 0, p.z, p.w, 1, p.d, 0x4a2c5e).stand('matte', p.x, 1, p.z - 0.6, p.w, 1.4, p.d - 1.2, 0x2a1c38).stand('metal', p.x, 1, p.z, p.w + 0.1, 0.08, p.d + 0.1, 0x8b8fa6);
      for (let i = 0; i < 6; i++) v.stand('matte', p.x - p.w / 2 + (i + 0.5) * p.w / 6, 2.4, p.z, p.w / 6, 0.22, p.d + 0.5, i % 2 ? 0xf0e6ff : 0xe0407a);
      v.stand('glow', p.x, 2.15, p.z + 0.2, p.w - 0.4, 0.16, 0.08, 0xffc77a, 1.4);
      for (let i = 0; i < 5; i++) v.stand('matte', p.x - 1 + i * 0.5, 1.08, p.z + 0.5, 0.34, 0.22 + noise(i, p.x) * 0.2, 0.34, [0xffb52e, 0x3dffa8, 0xff5f8a, 0x59b8ff, 0xf0e6ff][i], 0.7);
      light.pool(p.x, p.z + 1.2, 2.6, 0xff8ac0, 0.3);
      break;
    case 'dumpster':
      v.stand('metal', p.x, 0.15, p.z, p.w, p.h - 0.35, p.d, 0x1f5f52).stand('metal', p.x, p.h - 0.2, p.z, p.w + 0.1, 0.12, p.d + 0.1, 0x174a40).stand('matte', p.x, 0, p.z, p.w - 0.3, 0.15, p.d - 0.3, 0x0a0a0e);
      break;
    case 'counter':
      v.stand('matte', p.x, 0, p.z, p.w, p.h - 0.1, p.d, 0x241c33, 1.3).stand('gold', p.x, p.h - 0.1, p.z, p.w + 0.1, 0.1, p.d + 0.1, COLOR.gold).stand('accent', p.x, 0.12, p.z, p.w + 0.02, 0.06, p.d + 0.02);
      v.stand('metal', p.x + p.w / 4, p.h, p.z, 0.5, 0.35, 0.4, 0x59616e);
      break;
    case 'partition':
      v.stand('matte', p.x, 0, p.z, p.w, p.h, p.d, 0x2a2140, 1.2).stand('gold', p.x, p.h - 0.08, p.z, p.w + 0.1, 0.1, p.d + 0.1, COLOR.gold).stand('accent', p.x, 1.3, p.z, p.w + 0.03, 0.08, p.d + 0.03);
      break;
    case 'fountain':
      v.stand('matte', p.x, 0, p.z, p.w, 0.6, p.d, 0x6a6a86).stand('gem', p.x, 0.6, p.z, p.w - 0.7, 0.06, p.d - 0.7, 0x2f7fc0).stand('matte', p.x, 0.6, p.z, 1, 1.6, 1, 0x7a7a98).stand('matte', p.x, 2.2, p.z, 2, 0.24, 2, 0x8a8aa8).stand('gold', p.x, 2.44, p.z, 0.5, 1, 0.5, COLOR.gold).box('gold', p.x, 3.7, p.z, 0.9, 0.9, 0.9, COLOR.paleGold, 1, [0.6, 0.6, 0]);
      for (const [sx, sz] of CORNERS) v.stand('holo', p.x + sx * 0.85, 0.66, p.z + sz * 0.85, 0.12, 1.56, 0.12, 0x7fd0ff, 0.9);
      light.pool(p.x, p.z, 5, 0x59b8ff, 0.4);
      break;
    case 'hedge':
      for (let i = 0; i < 6; i++) {
        const at = (i - 2.5) / 6;
        v.stand('matte', p.x + (p.w > p.d ? at * p.w : 0), 0.4, p.z + (p.w > p.d ? 0 : at * p.d), p.w > p.d ? p.w / 6 + 0.06 : p.w, p.h - 0.4 + noise(i, p.x) * 0.25, p.w > p.d ? p.d : p.d / 6 + 0.06, 0x1f4a34, 0.8 + noise(i, p.z) * 0.6);
      }
      v.stand('matte', p.x, 0, p.z, p.w + 0.2, 0.42, p.d + 0.2, 0x55556c);
      break;
    case 'container': container(v, p); break;
    case 'pallet':
      v.stand('matte', p.x, 0, p.z, p.w, 0.14, p.d, 0x7a5a38);
      for (const [sx, sz] of CORNERS) for (let y = 0.14; y < p.h - 0.2; y += 0.95) v.stand('matte', p.x + sx * p.w / 4, y, p.z + sz * p.d / 4, p.w / 2 - 0.05, Math.min(0.9, p.h - y), p.d / 2 - 0.05, [0x9a7650, 0x8a6844, 0xa9855c][Math.floor(noise(sx + y, sz + p.x) * 3)]);
      v.stand('metal', p.x, p.h * 0.5, p.z, p.w + 0.03, 0.08, p.d + 0.03, 0xc9ced8);
      break;
    case 'bridge':
      v.stand('matte', p.x, 0, p.z, p.w, 5.8, p.d, 0xd9dde6, 0.75).stand('matte', p.x, 5.8, p.z, p.w + 1.6, 2.4, p.d + 0.8, 0xe6e9f0, 0.75).stand('matte', p.x, 8.2, p.z, p.w + 2, 0.3, p.d + 1.2, 0x8f2f2a);
      v.stand('glow', p.x, 6.7, p.z, p.w + 1.7, 0.8, p.d + 0.9, 0xffd9a0, 0.85).stand('metal', p.x + 1, 8.5, p.z, 0.2, 5, 0.2, 0x8a93a0).stand('glow', p.x + 1, 13.5, p.z, 0.4, 0.4, 0.4, COLOR.red, 2).stand('metal', p.x + 1, 11, p.z, 2.6, 0.14, 0.14, 0x8a93a0);
      for (let i = 0; i < 4; i++) v.stand('glow', p.x - p.w / 2 - 0.02, 2.2, p.z - 2.7 + i * 1.8, 0.06, 0.7, 0.7, 0xffd9a0, 1);
      v.stand('metal', p.x - p.w / 2 - 0.02, 0.1, p.z + 3.2, 0.08, 1.9, 1, 0x59616e);
      break;
    default:
      break;
  }
}

/** Cars, vans and trucks. The long side of the footprint is the length. */
function vehicle(v: Voxels, light: LightShapes, p: Box): void {
  const alongX = p.w > p.d;
  const length = alongX ? p.w : p.d;
  const width = alongX ? p.d : p.w;
  const part = (layer: 'matte' | 'metal' | 'glow' | 'accent', at: number, y: number, side: number, long: number, h: number, wide: number, hex = 0xffffff, bright = 1): void => {
    v.stand(layer, p.x + (alongX ? at : side), y, p.z + (alongX ? side : at), alongX ? long : wide, h, alongX ? wide : long, hex, bright);
  };
  const paint = p.kind === 'truck' ? 0x3f5a78 : [0xb23a5e, 0x2f6fb0, 0xd9a02e, 0x7a4fc0, 0x3a8f7a][Math.floor(noise(p.x, p.z) * 5)];
  if (p.kind === 'car') {
    part('metal', 0, 0.3, 0, length, 0.55, width, paint);
    part('metal', -0.2, 0.85, 0, length * 0.55, 0.58, width - 0.24, paint, 0.85);
    part('matte', -0.2, 0.92, 0, length * 0.55 + 0.04, 0.38, width - 0.36, 0x0c0e16);
    part('matte', -0.2, 0.92, 0, length * 0.5, 0.38, width - 0.2, 0x0c0e16);
  } else {
    part('metal', -0.55, 0.45, 0, length - 1.3, p.h - 0.45, width, p.kind === 'truck' ? 0x55606e : paint);
    part('metal', length / 2 - 0.62, 0.45, 0, 1.2, p.h - 0.85, width - 0.1, paint);
    part('matte', length / 2 - 0.5, 1.35, 0, 1.02, 0.6, width - 0.3, 0x0c0e16);
    part('accent', -0.55, p.h * 0.55, 0, length - 1.5, 0.08, width + 0.03);
  }
  for (const at of [-length * 0.32, length * 0.32]) for (const s of [-1, 1]) part('matte', at, 0, s * (width / 2 - 0.12), 0.68, 0.66, 0.26, 0x08080c);
  for (const s of [-1, 1]) {
    part('glow', length / 2, 0.55, s * (width / 2 - 0.3), 0.06, 0.18, 0.36, 0xfff1d0, 1.7);
    part('glow', -length / 2, 0.6, s * (width / 2 - 0.3), 0.06, 0.16, 0.36, COLOR.red, 1.5);
  }
  light.pool(p.x + (alongX ? length / 2 + 1.3 : 0), p.z + (alongX ? 0 : length / 2 + 1.3), 1.9, 0xfff1d0, 0.26);
}

const PAINT = [0xb2402f, 0x2f6f8f, 0xc98a2a, 0x3a7a55, 0x6a4a8f, 0x8a8f9a];

function container(v: Voxels, p: Box): void {
  const alongX = p.w > p.d;
  const length = alongX ? p.w : p.d;
  const floors = Math.round(p.h / 2.6);
  for (let k = 0; k < floors; k++) {
    const y = k * 2.6;
    const hex = PAINT[Math.floor(noise(p.x + k * 7, p.z) * PAINT.length)];
    v.stand('matte', p.x, y + 0.06, p.z, p.w - 0.1, 2.48, p.d - 0.1, hex, 0.85);
    for (let i = 0; i < 14; i++) {
      const at = (i - 6.5) * length / 14.5;
      v.stand('matte', p.x + (alongX ? at : 0), y + 0.2, p.z + (alongX ? 0 : at), alongX ? 0.2 : p.w, 2.2, alongX ? p.d : 0.2, hex, 0.7);
    }
    for (const [sx, sz] of CORNERS) v.stand('metal', p.x + sx * (p.w / 2 - 0.07), y, p.z + sz * (p.d / 2 - 0.07), 0.16, 2.6, 0.16, hex, 0.6);
    for (const yy of [0, 2.46]) v.stand('metal', p.x, y + yy, p.z, p.w, 0.14, p.d, hex, 0.55);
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
