/** Neon Street: wet asphalt, pink and cyan signs, a jeweller and a bank with buildings piled on top of them. */
import { STREET } from '../../core/locations/street.js';
import { arrow, buildShell, building, nightSky, ring, skyline } from '../kit.js';
import { writeText } from '../lettering.js';
import { COLOR, noise } from '../palette.js';

import type { PlaceLook, Theme } from '../kit.js';
import type { LightShapes, Voxels } from '../voxels.js';

const PINK = 0xff3fa4;
const CYAN = 0x35d6ff;
const THEME: Theme = {
  floors: { alley: [0x2b2b38, 0x272733], avenue: [0x24242f, 0x21212b], jeweller: [0x3a2347, 0x2f1c3b], passage: [0x2d2d3a, 0x282834], bank: [0x3b3a30, 0x302f27], plaza: [0x3a3850, 0x312f45] },
  wall: 0x2a2036, panel: 0x3a2b48, post: 0x4a3a5c, trim: ['metal', 0x8b7fb0],
};

export const STREET_LOOK: PlaceLook = {
  neon: PINK,
  rain: true,
  sky: { above: 0xb0a4ff, below: 0x40264a, ambient: 2.3, moon: 0xc6c4ff, moonPower: 1.5 },
  lights: [
    [0, 4.6, 27, 0xff7ac0, 50, 14], [-17, 4.8, 14, 0xff5fb0, 85, 21], [16, 4.8, 14, 0x5fdcff, 85, 21], [-17, 4.6, -2, 0xffa8dc, 85, 19],
    [16, 4.6, -2, 0xffcf80, 85, 19], [-1, 4.8, -2, 0x8f7aff, 50, 15], [-10, 5, -21, 0x7fb4ff, 75, 21], [13, 4.6, -22, 0x7dffc8, 80, 19], [1, 4.8, 15, 0xffc98a, 60, 18],
  ],
  build: materials => {
    const root = shell(materials);
    root.add(nightSky(0x0b0718, 0x4a2350, [60, 78, -90], materials));
    return { root };
  },
};

const shell = buildShell(STREET, THEME, { jeweller: ['MIDNIGHT', 'STREET'], bank: ['CITY BANK', 'STREET'], 'jeweller-back': ['JEWELS', 'EXIT'], 'bank-back': ['VAULT', 'PLAZA'] }, PINK, ({ v, far, light }) => {
  road(v, light);
  signs(v, light);
  // A shop full of glass, and a bank full of gold.
  for (const x of [-24, -10]) for (const z of [-2, 1]) v.stand('gem', x, 0, z - 4, 0.3, 2.6, 0.3, 0xffc0e6, 0.8);
  ring(v, 'gold', -14.5, 5, -8, 1.8, 22, 0.14, COLOR.gold);
  light.shaft(-14.5, -8, 5.6, 0.05, 0.7, 2.2, PINK, 0.12).pool(-14.5, -8, 3.6, PINK, 0.45);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 7 - layer; i++) v.stand('gold', 27.2, layer * 0.2, -5 + (i - (6 - layer) / 2) * 0.5, 0.62, 0.18, 0.42, layer % 2 ? COLOR.gold : COLOR.paleGold);
  // The round vault door, swung open.
  for (let i = 0; i < 12; i++) v.box('metal', 17, 2, -11.4, 3.6, 0.7, 0.2, 0x8a93a0, 0.9, [0, 0, i / 12 * Math.PI]);
  v.box('gold', 17, 2, -11.2, 1.5, 0.2, 0.2, COLOR.gold).box('gold', 17, 2, -11.2, 0.2, 1.5, 0.2, COLOR.gold);
  light.shaft(24.5, -8, 5.6, 0.05, 0.6, 2, COLOR.gold, 0.12).pool(24.5, -8, 3.4, COLOR.gold, 0.4);
  // Floors above the shops, and a city beyond them.
  building(far, -17, -2, 21.4, 19.4, 13, 3, 6.3, [0xff9ad0, 0xffc77a, 0x9ad8ff], 0x251a33);
  building(far, 16, -2, 23.4, 19.4, 19, 8, 6.3, [0xffc77a, 0x9ad8ff], 0x1c2136);
  for (const s of [-1, 1]) building(far, s * 17.4, 28.6, 25.6, 12, s < 0 ? 17 : 12, s + 12, 0, [0xffc77a, 0x9ad8ff, 0xff9ad0], 0x221a30);
  skyline(far, -32, 32, -34, 36, 9, 16, 46, '', [0xffc77a, 0x9ad8ff, 0xff9ad0, 0xdfe6ff]);
  plaza(v, light);
});

function road(v: Voxels, light: LightShapes): void {
  for (let x = -28; x < 30; x += 4) v.stand('matte', x, 0, 15.6, 2, 0.012, 0.16, 0xf0e6c0, 0.9);
  for (const z of [9, 21.1]) v.stand('matte', 0, 0, z, 59, 0.05, 1.5, 0x4b485e).stand('matte', 0, 0, z + (z < 15 ? 0.8 : -0.8), 59, 0.06, 0.14, 0x8b86a4);
  for (let i = 0; i < 7; i++) v.stand('matte', -3.2 + i * 1.05, 0, 15.6, 0.6, 0.014, 7, 0xd9d4e8, 0.85);
  // Puddles hold the colour of whichever sign is nearest.
  for (let i = 0; i < 26; i++) {
    const x = -27 + noise(i, 2) * 54;
    light.pool(x, 10.6 + noise(i, 6) * 9.5, 0.7 + noise(i, 8) * 1.5, x < 0 ? PINK : CYAN, 0.2 + noise(i, 4) * 0.2, 0.02);
  }
  for (let i = 0; i < 5; i++) v.stand('metal', -3.4, 0, 24 + i * 2, 0.5, 0.5 + noise(i, 1) * 0.6, 0.6, 0x3a3a4a);
}

function signs(v: Voxels, light: LightShapes): void {
  const neon = (text: string, x: number, y: number, z: number, yaw: number, cell: number, hex: number): void => {
    const width = text.length * 6 * cell + 0.5;
    const across = Math.abs(Math.sin(yaw)) < 0.5;
    v.box('matte', x - Math.sin(yaw) * 0.08, y, z - Math.cos(yaw) * 0.08, across ? width : 0.1, cell * 9.5, across ? 0.1 : width, 0x0c0a14);
    writeText(v, text, x, y, z, yaw, cell, 'glow', hex, 1.9, 0.07);
    light.pool(x + Math.sin(yaw) * 2, z + Math.cos(yaw) * 2, 3.4, hex, 0.3);
  };
  neon('MIDNIGHT', -17, 5.25, 8.5, 0, 0.13, PINK);
  neon('CITY BANK', 16, 5.25, 8.5, 0, 0.13, COLOR.gold);
  neon('NOODLES', -20, 4.3, 21.5, Math.PI, 0.13, CYAN);
  neon('HOTEL', 19, 4.4, 21.5, Math.PI, 0.17, PINK);
  neon('ARCADE', -8.6, 4.3, 21.5, Math.PI, 0.13, 0x9a5bff);
  neon('OPEN', 8.8, 4.2, 21.5, Math.PI, 0.13, COLOR.green);
  neon('NO PARKING', -5.6, 3.2, 1.5, Math.PI / 2, 0.075, COLOR.amber);
  neon('TAXI', 3.6, 3.6, -9, -Math.PI / 2, 0.12, CYAN);
  // Shop windows set into the far pavement.
  for (const [x, w, hex] of [[-20, 6.4, CYAN], [-8.6, 5, 0x9a5bff], [8.8, 4.4, COLOR.green], [19, 6, PINK]] as const) {
    v.box('glow', x, 1.9, 21.64, w, 1.9, 0.05, hex, 0.24);
    for (let i = 0; i <= 4; i++) v.box('metal', x - w / 2 + i * w / 4, 1.9, 21.6, 0.1, 2, 0.08, 0x3a3a4a);
  }
  // Display windows either side of the shop doors.
  for (const [x, hex] of [[-23.5, PINK], [-10.5, PINK], [9.5, COLOR.gold], [23, COLOR.gold]] as const) v.box('glow', x, 2, 8.36, 4.6, 2, 0.05, hex, 0.26).box('metal', x, 3.1, 8.4, 4.9, 0.14, 0.14, 0x8b7fb0).box('metal', x, 0.9, 8.4, 4.9, 0.14, 0.14, 0x8b7fb0);
}

function plaza(v: Voxels, light: LightShapes): void {
  for (const [x, z] of [[-20.5, -14], [-20.5, -30.5], [22.5, -30.5], [2, -30.8]]) {
    v.stand('matte', x, 0, z, 1.2, 0.6, 1.2, 0x55556c).stand('matte', x, 0.6, z, 0.24, 1.8, 0.24, 0x4a3020).box('matte', x, 3, z, 1.9, 1.5, 1.9, 0x274f3a).box('matte', x, 3.9, z, 1.2, 0.8, 1.2, 0x33664a);
    for (let i = 0; i < 6; i++) v.box('glow', x + (noise(i, x) - 0.5) * 1.9, 2.5 + noise(i, z) * 1.6, z + (noise(z, i) > 0.5 ? 0.98 : -0.98), 0.08, 0.08, 0.08, 0xffd9a0, 1.8);
  }
  writeText(v, 'NEON PLAZA', 0, 4.4, -31.62, 0, 0.2, 'glow', CYAN, 1.5, 0.1);
  light.pool(0, -29.5, 7, CYAN, 0.25);
  for (const [x, z, yaw] of [[-1, 2, 0], [-1, -9, 0], [2, -14.2, -0.9], [20, -14.5, 0.5]]) arrow(v, x, z, yaw + Math.PI);
}
