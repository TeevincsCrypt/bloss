/** Voxel models for every artefact, centred on the origin. The relic also returns the parts that move. */
import * as THREE from 'three';

import { COLOR } from './palette.js';
import { Voxels } from './voxels.js';

import type { ArtefactKind } from '../core/tuning.js';
import type { Materials } from './voxels.js';

export interface ArtefactModel {
  root: THREE.Group;
  /** Moves the parts; `t` is seconds. */
  animate?(t: number): void;
}

const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
const MASK = [
  '..ggggg..', '.ggpgpgg.', 'ggggggggg', 'ggbbgbbgg', 'gbvvgvvbg', 'ggggdgggg', '.gggdggg.', '.ggbbbgg.', '..ggggg..', '...ggg...',
];
const MASK_NOSE = ['.........', '....p....', '....p....', '....p....', '....p....', '....p....', '...ppp...', '.........', '..ppppp..', '....g....'];

export function buildArtefact(kind: ArtefactKind, materials: Materials): ArtefactModel {
  if (kind === 'relic') return buildRelic(materials);
  const v = new Voxels();
  switch (kind) {
    case 'coin': coin(v); break;
    case 'necklace': necklace(v); break;
    case 'mask':
      v.sprite(MASK, 0.095, 0.16, { g: ['gold', COLOR.gold], p: ['gold', COLOR.paleGold], b: ['matte', 0x1a1026], v: ['glow', COLOR.violet, 1.8], d: ['gold', COLOR.deepGold] });
      v.sprite(MASK_NOSE, 0.095, 0.1, { g: ['gold', COLOR.gold], p: ['gold', COLOR.paleGold] }, 0.1);
      break;
    case 'prism':
      for (let i = 0; i < 9; i++) {
        const w = 0.46 - Math.abs(i - 3) * 0.075;
        v.box('gem', 0, (i - 4) * 0.13, 0, w, 0.125, w, i % 2 ? COLOR.violet : COLOR.lilac, 1.2, [0, i * 0.22, 0]);
      }
      v.box('glow', 0, -0.13, 0, 0.14, 0.7, 0.14, COLOR.lilac, 1.4);
      break;
    case 'heart':
      for (const [z, scale] of [[-0.17, 0.78], [0, 1], [0.17, 0.78]]) {
        HEART.forEach((row, r) => [...row].forEach((c, i) => {
          if (c === '1') v.box('gem', (i - 3) * 0.17 * scale, (2.5 - r) * 0.17 * scale, z, 0.17 * scale, 0.17 * scale, 0.17, (i + r) % 2 ? 0xd8f1ff : COLOR.ice, 1.15);
        }));
      }
      v.box('glow', 0, 0.06, 0, 0.3, 0.3, 0.56, COLOR.ice, 1.1, [0, 0, Math.PI / 4]);
      break;
    case 'cash': cash(v); break;
    case 'keys': keys(v); break;
    case 'ring': gemRing(v); break;
    case 'anchor': anchor(v); break;
    case 'panther': panther(v); break;
    case 'crown': crown(v); break;
  }
  return { root: v.build(materials) };
}

function coin(v: Voxels): void {
  for (let x = -4; x <= 4; x++) {
    for (let y = -4; y <= 4; y++) {
      const r = Math.hypot(x, y);
      if (r > 4.3) continue;
      const rim = r > 3.2;
      v.box('gold', x * 0.085, y * 0.085, 0, 0.085, 0.085, rim ? 0.15 : 0.09, rim ? COLOR.paleGold : COLOR.gold);
      if (!rim && (x === 0 || y === 0 || Math.abs(x) === Math.abs(y)) && r < 2.9) v.box('gold', x * 0.085, y * 0.085, 0, 0.08, 0.08, 0.14, COLOR.deepGold);
    }
  }
}

function necklace(v: Voxels): void {
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    v.box('gold', Math.sin(a) * 0.36, Math.cos(a) * 0.42 + 0.08, 0, 0.09, 0.09, 0.09, i % 2 ? COLOR.gold : COLOR.paleGold, 1, [0, 0, -a]);
  }
  v.box('gold', 0, -0.4, 0, 0.3, 0.1, 0.12, COLOR.gold);
  v.box('gem', 0, -0.53, 0.01, 0.22, 0.22, 0.16, COLOR.violet, 1.6, [0, 0, Math.PI / 4]);
  for (const s of [-1, 1]) v.box('gem', s * 0.2, -0.36, 0.01, 0.12, 0.12, 0.12, COLOR.lilac, 1.3, [0, 0, Math.PI / 4]);
}

function cash(v: Voxels): void {
  for (let i = 0; i < 6; i++) {
    const turn = (i % 3 - 1) * 0.07;
    v.box('matte', 0, -0.27 + i * 0.11, 0, 0.78, 0.095, 0.4, i % 2 ? 0x58b06a : 0x468f57, 1.1, [0, turn, 0]).box('gold', 0, -0.27 + i * 0.11, 0, 0.16, 0.1, 0.42, COLOR.gold, 1, [0, turn, 0]);
  }
  v.box('matte', 0.05, 0.4, 0, 0.78, 0.095, 0.4, 0x58b06a, 1.1, [0.1, 0.5, 0.12]).box('gold', 0.05, 0.4, 0, 0.16, 0.1, 0.42, COLOR.gold, 1, [0.1, 0.5, 0.12]);
}

function keys(v: Voxels): void {
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    v.box('gold', Math.sin(a) * 0.26, 0.36 + Math.cos(a) * 0.26, 0, 0.13, 0.08, 0.08, COLOR.gold, 1, [0, 0, -a]);
  }
  [-0.5, 0, 0.5].forEach((lean, k) => {
    const along = (d: number, side = 0): [number, number] => [Math.sin(lean) * d + Math.cos(lean) * side, 0.12 - Math.cos(lean) * d + Math.sin(lean) * side];
    const z = (k - 1) * 0.09;
    const hex = k === 1 ? COLOR.paleGold : COLOR.gold;
    for (const [d, side, w, h] of [[0.08, 0, 0.24, 0.2], [0.42, 0, 0.09, 0.5], [0.52, 0.1, 0.13, 0.08], [0.64, 0.12, 0.17, 0.08]]) {
      const [x, y] = along(d, side);
      v.box('gold', x, y, z, w, h, 0.07, hex, 1, [0, 0, lean]);
    }
    const [x, y] = along(0.08);
    v.box('gem', x, y, z, 0.1, 0.1, 0.1, COLOR.red, 1.4, [0, 0, lean + Math.PI / 4]);
  });
}

function gemRing(v: Voxels): void {
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2;
    v.box('gold', Math.sin(a) * 0.33, Math.cos(a) * 0.33 - 0.14, 0, 0.12, 0.09, 0.15, i % 2 ? COLOR.gold : COLOR.paleGold, 1, [0, 0, -a]);
  }
  for (let i = 0; i < 6; i++) {
    const w = [0.18, 0.34, 0.46, 0.5, 0.42, 0.26][i];
    v.box('gem', 0, 0.24 + i * 0.075, 0, w, 0.07, w, i % 2 ? 0x2f4dff : 0x5f9bff, 1.35, [0, i * 0.12, 0]);
  }
  for (const [x, z] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]]) v.box('gold', x, 0.32, z, 0.06, 0.26, 0.06, COLOR.paleGold);
  v.box('glow', 0, 0.44, 0, 0.12, 0.36, 0.12, 0xaad0ff, 1.6);
}

function anchor(v: Voxels): void {
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    v.box('gold', Math.sin(a) * 0.15, 0.64 + Math.cos(a) * 0.15, 0, 0.1, 0.07, 0.09, COLOR.paleGold, 1, [0, 0, -a]);
  }
  v.box('gold', 0, 0.02, 0, 0.16, 1.06, 0.15, COLOR.gold).box('gold', 0, 0.36, 0, 0.72, 0.12, 0.13, COLOR.paleGold);
  for (const s of [-1, 1]) {
    v.box('gem', s * 0.38, 0.36, 0, 0.14, 0.14, 0.16, 0x5f9bff, 1.4, [0, 0, Math.PI / 4]);
    for (let i = 0; i < 6; i++) {
      const a = i / 5 * 1.25;
      v.box('gold', s * Math.sin(a) * 0.56, 0.06 - Math.cos(a) * 0.6, 0, 0.17, 0.15, 0.15, i % 2 ? COLOR.gold : COLOR.paleGold, 1, [0, 0, s * a]);
    }
    v.box('gold', s * 0.55, -0.04, 0, 0.3, 0.13, 0.13, COLOR.gold, 1, [0, 0, s * 0.8]).box('gold', s * 0.5, -0.16, 0, 0.13, 0.3, 0.13, COLOR.gold, 1, [0, 0, s * 0.3]);
  }
  for (let i = 0; i < 9; i++) v.box('metal', Math.sin(i * 0.9) * 0.13, 0.5 - i * 0.11, Math.cos(i * 0.9) * 0.13, 0.1, 0.06, 0.1, 0xb9c0cc, 1, [0.3, i, 0.4]);
}

function panther(v: Voxels): void {
  const g = COLOR.gold;
  const dark = COLOR.deepGold;
  const p = COLOR.paleGold;
  // A long, low stalk: chest down, hips up, tail curling over the back.
  v.box('gold', -0.1, 0.02, 0, 0.95, 0.3, 0.32, g).box('gold', 0.42, -0.02, 0, 0.36, 0.38, 0.38, p).box('gold', -0.5, 0.07, 0, 0.34, 0.4, 0.38, g);
  v.box('gold', 0.66, 0.1, 0, 0.26, 0.24, 0.24, g).box('gold', 0.84, 0.14, 0, 0.28, 0.27, 0.3, p).box('gold', 1.02, 0.07, 0, 0.14, 0.14, 0.18, g);
  for (const s of [-1, 1]) {
    v.box('gold', 0.78, 0.32, s * 0.11, 0.09, 0.11, 0.08, dark);
    v.box('glow', 0.985, 0.18, s * 0.08, 0.03, 0.045, 0.07, COLOR.violet, 2.4);
    v.box('gold', 0.5, -0.32, s * 0.13, 0.14, 0.36, 0.13, g).box('gold', 0.56, -0.48, s * 0.13, 0.25, 0.08, 0.15, p);
    v.box('gold', -0.52, -0.28, s * 0.14, 0.17, 0.4, 0.14, g).box('gold', -0.46, -0.48, s * 0.14, 0.27, 0.08, 0.15, p);
  }
  ([[-0.72, 0.2], [-0.84, 0.3], [-0.93, 0.44], [-0.94, 0.58], [-0.86, 0.68]] as const).forEach(([x, y], i) => v.box('gold', x, y, 0, 0.14, 0.14, 0.12 - i * 0.01, i === 4 ? p : dark));
}

function crown(v: Voxels): void {
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const x = Math.sin(a) * 0.42;
    const z = Math.cos(a) * 0.42;
    v.box('gold', x, -0.2, z, 0.17, 0.2, 0.09, COLOR.gold, 1, [0, a, 0]);
    v.box('gold', x, -0.32, z, 0.18, 0.06, 0.12, COLOR.paleGold, 1, [0, a, 0]);
    const tall = i % 2 === 0;
    v.box('gold', x, tall ? 0.08 : -0.04, z, 0.11, tall ? 0.42 : 0.18, 0.08, tall ? COLOR.gold : COLOR.paleGold, 1, [0, a, 0]);
    if (tall) v.box(i % 4 ? 'gem' : 'glow', x * 1.02, 0.34, z * 1.02, 0.13, 0.13, 0.13, i % 4 ? COLOR.lilac : COLOR.red, 1.3, [0, a, Math.PI / 4]);
    if (i % 4 === 0) v.box('glow', x * 1.12, -0.2, z * 1.12, 0.1, 0.1, 0.06, COLOR.violet, 1.7, [0, a, 0]);
  }
  v.box('matte', 0, -0.12, 0, 0.62, 0.3, 0.62, 0x3b1470);
}

/** An obsidian cube on its corner, held in a breathing five-petal blossom, inside two shard rings turning opposite ways. */
function buildRelic(materials: Materials): ArtefactModel {
  const root = new THREE.Group();
  const tilt: [number, number, number] = [Math.PI / 4, 0, Math.atan(1 / Math.SQRT2)];

  const core = new Voxels();
  core.box('gem', 0, 0, 0, 0.62, 0.62, 0.62, 0x1a0d33, 1, tilt);
  // Light escapes along the three axes of the cube.
  for (const [w, h, d] of [[0.68, 0.15, 0.15], [0.15, 0.68, 0.15], [0.15, 0.15, 0.68]]) core.box('glow', 0, 0, 0, w, h, d, 0xb45cff, 2.4, tilt);
  core.box('glow', 0, 0.76, 0, 0.08, 0.36, 0.08, 0xe6c8ff, 1.8);
  const heart = core.build(materials);
  heart.position.y = 0.26;
  root.add(heart);

  const petals: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const v = new Voxels();
    // Built pointing up from a hinge under the core.
    [0.2, 0.34, 0.42, 0.4, 0.28, 0.14].forEach((w, k) => {
      const y = 0.12 + k * 0.17;
      const out = 0.12 + Math.sin(k / 5 * Math.PI) * 0.16;
      v.box('gold', 0, y, out, w, 0.17, 0.07, k > 3 ? COLOR.paleGold : COLOR.gold);
      v.box('glow', 0, y, out + 0.045, 0.05, 0.13, 0.02, COLOR.violet, 2);
    });
    const petal = v.build(materials);
    const arm = new THREE.Group();
    arm.rotation.y = i / 5 * Math.PI * 2;
    arm.position.y = -0.52;
    arm.add(petal);
    root.add(arm);
    petals.push(petal);
  }

  const rings = [0.98, 1.2].map((radius, k) => {
    const v = new Voxels();
    const count = 9 + k * 4;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const long = i % 3 === 0;
      v.box(long ? 'gold' : 'gem', Math.sin(a) * radius, 0, Math.cos(a) * radius, long ? 0.09 : 0.07, long ? 0.26 : 0.12, 0.09, long ? COLOR.paleGold : 0x9a55ff, 1.3, [0.3, a, 0.5]);
    }
    const ring = v.build(materials, false);
    root.add(ring);
    return ring;
  });

  return {
    root,
    animate(t: number): void {
      heart.rotation.y = t * 0.7;
      petals.forEach((petal, i) => { petal.rotation.x = 0.86 + Math.sin(t * 1.1 + i * 0.25) * 0.2; });
      rings[0].rotation.set(0.42, t * 0.9, 0);
      rings[1].rotation.set(-0.3, -t * 0.55, 0.22);
    },
  };
}
