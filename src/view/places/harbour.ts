/** Pier 9: sodium lamps on wet steel, a wall of containers, and a cargo ship on black water. */
import { HARBOUR } from '../../core/locations/harbour.js';
import { arrow, buildShell, nightSky, skyline } from '../kit.js';
import { writeText } from '../lettering.js';
import { COLOR, noise } from '../palette.js';
import { Voxels } from '../voxels.js';

import type { PlaceLook, Theme } from '../kit.js';
import type { LightShapes } from '../voxels.js';

const BLUE = 0x3f8fff;
const SODIUM = 0xffa040;
const THEME: Theme = {
  floors: { quay: [0x3a3d42, 0x34373c], yard: [0x3b3e43, 0x35383d], warehouse: [0x45484c, 0x3c3f44], deck: [0x3a5a52, 0x34524b] },
  wall: 0x2e3a4a, panel: 0x3a4a5e, post: 0x55687f, trim: ['metal', 0xc98a2a],
};

export const HARBOUR_LOOK: PlaceLook = {
  neon: BLUE,
  sky: { above: 0xa4c0e8, below: 0x3a3a48, ambient: 2.4, moon: 0xcfe0ff, moonPower: 1.9 },
  lights: [
    [0, 4.8, 27, SODIUM, 60, 16], [-14, 5.4, 11, SODIUM, 95, 23], [6, 5.4, 9, SODIUM, 95, 23], [-8, 5, -2, 0x9fc4ff, 60, 18],
    [25, 5, 13, 0xffe0b0, 85, 20], [27, 5, 0, 0xffe0b0, 75, 18], [-19, 4.6, -22, 0x7dffc8, 85, 20], [0, 5.2, -19, 0xbcd4ff, 80, 21], [15, 5.2, -22, 0xffc77a, 80, 19],
  ],
  build: materials => {
    const root = shell(materials);
    root.add(nightSky(0x060a18, 0x2a3c5c, [-20, 66, -118], materials));
    // Moonlight on the swell: thin bars that slide past each other.
    const waves = [new Voxels(), new Voxels()].map((v, k) => {
      for (let i = 0; i < 90; i++) {
        const z = -34 - noise(i, k + 2) ** 1.5 * 95;
        const spread = 8 + (-34 - z) * 0.35;
        const glitter = i < 55;
        const x = glitter ? -8 + (noise(i, k + 5) - 0.5) * spread * 1.6 : (noise(i, k + 5) - 0.5) * 190;
        v.box('glow', x, -2.32, z, 1.4 + noise(i, 9) * 4, 0.03, 0.12, glitter ? 0xffe9c8 : 0x4a78b0, glitter ? 0.75 : 0.3);
      }
      const group = v.build(materials, false);
      root.add(group);
      return group;
    });
    return { root, animate: time => { waves.forEach((wave, k) => { wave.position.x = Math.sin(time * 0.35 + k * 2.4) * 2.2; }); } };
  },
};

const shell = buildShell(HARBOUR, THEME, { warehouse: ['CUSTOMS', 'YARD'], loading: ['CARGO', 'YARD'], crew: ['WAREHOUSE', 'SHIP'] }, BLUE, ({ v, far, light }) => {
  // The sea, the quay's edge and the ship's hull.
  far.box('metal', 0, -2.6, -60, 320, 0.4, 260, 0x0b1a2c, 1.1);
  v.box('matte', 5, -1.5, 8.2, 64, 2.6, 28.2, 0x2a2d33).box('matte', 1, -1.5, -18.2, 59, 2.7, 24.6, 0x6e2622).box('matte', 1, -0.35, -18.2, 59.3, 0.3, 24.9, 0xd9dde6);
  // Main gangway.
  v.stand('metal', -10, 0, -6, 6, 0.06, 1.8, 0xc9ced8);
  for (const s of [-1, 1]) v.stand('metal', -10 + s * 3.1, 0, -6, 0.14, 1.2, 1.8, SODIUM);
  for (const s of [-1, 1]) v.stand('metal', s * 3.2, 0, 22, 0.3, 4.6, 0.5, 0xc98a2a);
  v.box('matte', 0, 4.9, 22, 7.2, 0.9, 0.3, 0x14202e);
  writeText(v, 'PIER 9', 0, 4.9, 22.2, 0, 0.11, 'glow', SODIUM, 1.7, 0.06);
  // Lamp posts, painted lanes.
  for (const [x, z] of [[-24.8, 13.5], [-24.8, -1], [14.8, 7], [6, 21], [-14, 21]]) {
    v.stand('metal', x, 0, z, 0.24, 6.2, 0.24, 0x55606e).stand('glow', x, 6.2, z, 0.9, 0.16, 0.5, SODIUM, 1.9);
    light.shaft(x, z, 6.2, 0.05, 0.3, 3, SODIUM, 0.08).pool(x, z, 3.8, SODIUM, 0.32);
  }
  for (let i = 0; i < 14; i++) v.stand('matte', 5.2, 0, -5 + i * 2, 0.14, 0.012, 1.2, 0xc9a227);
  for (const x of [20, 25, 30]) far.box('glow', x + 1, 5.55, 8, 0.4, 0.06, 20, 0xffe9c8, 0.9);
  writeText(v, 'CUSTOMS', 35.62, 3.2, 8, -Math.PI / 2, 0.16, 'glow', SODIUM, 1.1, 0.08);
  ship(v, light);
  crane(far);
  // Other ships at anchor, and the city across the water behind you.
  for (const [x, z, w] of [[-70, -95, 34], [62, -84, 40], [10, -130, 30]]) {
    far.stand('matte', x, -2.4, z, w, 4, 6, 0x141c2a).stand('matte', x + w * 0.36, 1.6, z, 4, 6, 5, 0x1d2738);
    for (let i = 0; i < 8; i++) far.box('glow', x - w / 2 + i * w / 8, 2.2, z + 3.1, 0.4, 0.4, 0.1, i % 3 ? 0xffd9a0 : COLOR.red, 1.3);
  }
  far.stand('matte', 26, 6.3, 8, 20.6, 1.4, 28.6, 0x232d3a);
  skyline(far, -30, 40, -6, 36, 21, 14, 40, 'n', [0xffc77a, 0x9ad8ff, 0xdfe6ff]);
});

function ship(v: Voxels, light: LightShapes): void {
  for (const x of [-24, -14, 8, 18]) for (const z of [-28.6]) v.stand('metal', x, 0, z, 0.5, 0.6, 0.5, 0xd9dde6).stand('metal', x, 0.6, z, 0.8, 0.14, 0.8, 0xd9dde6);
  // Life rings on the rail, string lights overhead.
  for (const x of [-22, -5, 12, 27]) for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    v.box('matte', x + Math.cos(a) * 0.36, 0.85 + Math.sin(a) * 0.36, -29.7, 0.3, 0.17, 0.1, i % 2 ? 0xf2f2f2 : 0xe04a2a, 1, [0, 0, a + Math.PI / 2]);
  }
  for (let i = 0; i < 26; i++) v.box('glow', -26 + i * 1.9, 5.3 + Math.cos((i % 13 - 6) / 6 * 1.4) * -0.7, -18, 0.14, 0.14, 0.14, i % 2 ? 0xffd9a0 : 0x9ad8ff, 1.7);
  for (const x of [-26, 0]) v.stand('metal', x, 0, -18, 0.2, 5.4, 0.2, 0xd9dde6);
  light.pool(13.5, -22, 4, COLOR.gold, 0.42).shaft(13.5, -22, 6, 0.05, 0.7, 2.2, COLOR.gold, 0.1);
  for (const [x, z, yaw] of [[-10, -3.5, 0], [-12, -9.5, -0.6], [-15.5, -16, -0.6], [21, -9, -1.4]]) arrow(v, x, z, yaw + Math.PI);
}

/** The gantry crane that loads the ship, too big to fit on screen. */
function crane(v: Voxels): void {
  for (const x of [-29.5, -23]) for (const z of [-4.5, 24]) v.stand('metal', x, z < 0 ? -2 : 0, z, 0.9, 24, 0.9, SODIUM, 0.7);
  for (const z of [-4.5, 24]) v.stand('metal', -26.2, 14, z, 7, 0.8, 0.6, SODIUM, 0.7);
  for (const x of [-28, -24.6]) v.stand('metal', x, 22, -4, 0.7, 1, 74, SODIUM, 0.75);
  for (let i = 0; i < 18; i++) v.box('metal', -26.3, 22.5, -39 + i * 4.2, 4.6, 0.2, 0.2, SODIUM, 0.6, [0, i % 2 ? 0.7 : -0.7, 0]);
  v.stand('matte', -26.3, 20, -20, 3, 1.8, 2.4, 0xe6e9f0).stand('metal', -26.3, 12, -20, 0.1, 8, 0.1, 0x23272e).stand('matte', -26.3, 9.4, -20, 2.4, 2.6, 6, 0xc98a2a, 0.85);
  for (const z of [-41, 33]) v.stand('glow', -26.3, 23.4, z, 0.5, 0.5, 0.5, COLOR.red, 2.2);
}
