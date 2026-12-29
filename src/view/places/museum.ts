/** The BLOSS Museum: black glass, gold and violet. */
import { WALL_HEIGHT } from '../../core/layout.js';
import { MUSEUM } from '../../core/locations/museum.js';
import { arrow, buildShell, painting, ring } from '../kit.js';
import { writeText } from '../lettering.js';
import { COLOR, noise } from '../palette.js';

import type { PlaceLook, Signs, Theme } from '../kit.js';
import type { LightShapes, Voxels } from '../voxels.js';

const THEME: Theme = {
  floors: {
    lobby: [0x2a2635, 0x221f2c], gallery: [0x2e2830, 0x221e27], diamond: [0x23263a, 0x1b1d2e], vault: [0x271f38, 0x1c1729], dock: [0x26272c, 0x1f2024],
  },
  wall: COLOR.coal, panel: COLOR.charcoal, post: COLOR.slate, trim: ['gold', COLOR.gold],
};
const SIGNS: Signs = {
  entry: ['', 'LOBBY'], diamond: ['GALLERY', 'DIAMONDS'], vault: ['ROYAL VAULT', 'GALLERY'], inner: ['VAULT', 'DIAMONDS'], exit: ['EXIT', 'GALLERY'], service: ['EXIT', 'VAULT'],
};

export const MUSEUM_LOOK: PlaceLook = {
  neon: COLOR.violet,
  sky: { above: 0xc4b4ff, below: 0x4a3860, ambient: 2.7, moon: 0xdfd2ff, moonPower: 2.1 },
  lights: [
    [0, 4.6, 26, 0xffc98a, 60, 17], [0, 4.4, 17.5, 0x9a6bff, 45, 13], [-7, 4.8, 9, 0xffc070, 55, 17], [7, 4.8, -5, 0xffc070, 55, 17],
    [24, 4.8, 3, 0x9ad0ff, 85, 22], [5, 4.4, -28, 0xb27aff, 60, 20], [-7, 4.8, -20, 0xffb060, 60, 18], [18, 4.8, -22, 0xffb060, 55, 17], [-25, 4.6, -5, 0x7dffc8, 85, 22],
  ],
  build: materials => ({ root: shell(materials) }),
};

const shell = buildShell(MUSEUM, THEME, SIGNS, COLOR.violet, ({ v, light }) => {
  lobby(v, light);
  gallery(v, light);
  diamond(v, light);
  vault(v, light);
  // Floor arrows from both doors to the pad.
  for (const [x, z, yaw] of [[-16.5, 1.2, -1.9], [-19.3, 0.6, -1.9], [-22, -2, -2.4], [-17.2, -14.2, -0.9], [-20.2, -10.4, -0.9], [-22.4, -8.4, -1.2]]) arrow(v, x, z, yaw);
  writeText(v, 'EXIT', -31.62, 3, -6, Math.PI / 2, 0.24, 'glow', COLOR.green, 1.3, 0.1);
});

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
