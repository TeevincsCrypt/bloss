/** Blackstone Prison: cold concrete and teal light inside, searchlights and rain outside. */
import { PRISON } from '../../core/locations/prison.js';
import { arrow, buildShell, nightSky, skyline } from '../kit.js';
import { writeText } from '../lettering.js';
import { COLOR, noise } from '../palette.js';
import { Voxels } from '../voxels.js';

import type { PlaceLook, Theme } from '../kit.js';
import type { LightShapes } from '../voxels.js';

const TEAL = 0x3fd0c4;
const THEME: Theme = {
  floors: { cell: [0x3a4048, 0x343a42], block: [0x3d444d, 0x353b44], evidence: [0x35403f, 0x2d3736], warden: [0x4a3226, 0x3e2a20], yard: [0x33363d, 0x2f3239] },
  wall: 0x363c45, panel: 0x454d58, post: 0x59616e, trim: ['metal', 0x8f7a3a],
};

export const PRISON_LOOK: PlaceLook = {
  neon: TEAL,
  rain: true,
  sky: { above: 0x9fb8d8, below: 0x2e3848, ambient: 2.3, moon: 0xbfd2f0, moonPower: 1.7 },
  lights: [
    [0, 3.6, 23, 0xa8d8e8, 26, 9], [-9, 4.8, 13.5, 0xffc98a, 60, 17], [9, 4.8, 13.5, 0xffc98a, 60, 17], [-24, 4.8, 13, 0x8fe0d8, 80, 20],
    [23, 4.6, 14, 0xffb060, 75, 17], [-6, 5, 2, 0x9fc4ff, 60, 20], [12, 5, -2, 0x9fc4ff, 60, 20], [15, 4.6, -15, 0x7dffc8, 75, 19], [-10, 5, -17, 0xffd9a0, 70, 19],
  ],
  build: materials => {
    const root = shell(materials);
    root.add(nightSky(0x070b16, 0x25344d, [-55, 72, -95], materials));
    const door = new Voxels();
    for (let i = 0; i < 9; i++) door.stand('metal', (i - 4) * 0.29, 0.05, 0, 0.08, 3.5, 0.08, 0xaab3c0);
    for (const y of [0.05, 1.2, 1.7, 3.45]) door.stand('metal', 0, y, 0, 2.5, 0.12, 0.14, 0x59616e);
    door.stand('metal', 0.95, 1.25, 0.08, 0.34, 0.5, 0.18, 0x23272e).stand('accent', 0.95, 1.55, 0.18, 0.16, 0.08, 0.04);
    const cellDoor = door.build(materials);
    cellDoor.position.set(0, 0, 20.24);
    root.add(cellDoor);
    return { root, cellDoor };
  },
};

const shell = buildShell(PRISON, THEME, { cell: ['', '117'], evidence: ['EVIDENCE', 'BLOCK A'], warden: ['WARDEN', 'BLOCK A'], yard: ['YARD', 'BLOCK A'], back: ['YARD', 'OFFICE'] }, TEAL, ({ v, far, light }) => {
  cells(v, light);
  // Your cell: a window, a basin, a count of the days, and a picture of what you are here for.
  v.stand('metal', 2.4, 0, 25.4, 0.7, 0.8, 0.6, 0xc4ccd6).stand('metal', 2.4, 0.8, 25.55, 0.7, 0.5, 0.2, 0xc4ccd6);
  v.box('glow', 0.6, 4.1, 25.68, 1.5, 0.9, 0.04, 0x9fc4ff, 0.8);
  for (let i = 0; i < 5; i++) v.box('metal', i * 0.34 - 0.08, 4.1, 25.63, 0.07, 1, 0.07, 0x23272e);
  light.shaft(0.6, 24.2, 4.4, 0.05, 0.5, 1.5, 0x9fc4ff, 0.13).pool(0.4, 23.4, 2.4, 0x9fc4ff, 0.3);
  for (let i = 0; i < 24; i++) v.box('glow', 2.68, 2.3 - Math.floor(i / 8) * 0.3, 22 + (i % 8) * 0.14 + Math.floor(i % 8 / 4) * 0.1, 0.02, 0.2, 0.03, 0xd9e2ee, 0.55);
  v.box('matte', -2.67, 1.9, 22.1, 0.03, 1.3, 0.95, 0x1b0f33).box('glow', -2.64, 1.95, 22.1, 0.03, 0.34, 0.34, COLOR.violet, 1.6, [Math.PI / 4, 0, 0]);
  for (let i = 0; i < 5; i++) v.box('gold', -2.64, 1.62 + Math.abs(i - 2) * 0.05, 21.86 + i * 0.12, 0.03, 0.22, 0.09, COLOR.gold);
  // Block A.
  writeText(v, 'BLOCK A', 0, 4.4, 8.36, 0, 0.13, 'glow', TEAL, 1.2, 0.08);
  for (const x of [-12, -4, 4, 12]) far.box('glow', x, 5.55, 14, 0.5, 0.06, 3.6, 0xfff0d0, 1.25);
  for (const x of [-12, 0, 12]) v.stand('matte', x, 0, 14, 0.14, 0.012, 11, 0xc9a227, 0.7);
  // Warden's office: a rug, a flag, certificates.
  v.stand('matte', 24, 0, 14, 7, 0.02, 5, 0x5a1f2a).stand('gold', 24, 0, 14, 7.2, 0.012, 5.2, COLOR.deepGold);
  for (let i = 0; i < 4; i++) v.box('gold', 20 + i * 2, 2.4, 19.64, 1.2, 0.9, 0.06, COLOR.gold).box('matte', 20 + i * 2, 2.4, 19.6, 1, 0.7, 0.06, 0xe6dfcc);
  light.pool(27, 11.5, 3, COLOR.gold, 0.35);
  // Evidence: cages of confiscated things.
  for (const x of [-31, -26]) for (const z of [7.2, 19]) v.stand('matte', x, 0, z, 1.4, 0.8, 1, 0x7a5a38).stand('matte', x + 0.2, 0.8, z, 0.9, 0.5, 0.8, 0x9a7650);
  writeText(v, 'EVIDENCE', -31.62, 3.2, 13.5, Math.PI / 2, 0.13, 'glow', COLOR.amber, 1.1, 0.08);
  yard(v, far, light);
});

/** The rest of the block: locked cells behind the bars, two floors of them. */
function cells(v: Voxels, light: LightShapes): void {
  for (const side of [-1, 1]) {
    v.stand('matte', side * 9.6, -0.08, 22.2, 12.8, 0.08, 4, 0x2a2f36).stand('matte', side * 9.6, 0, 24.3, 12.8, 6, 0.3, 0x2f353d).stand('metal', side * 9.6, 2.96, 22.2, 12.8, 0.16, 4, 0x3b424c);
    v.stand('matte', side * 9.6, 6, 22.2, 13, 0.3, 4.4, 0x100f16);
    for (let i = 0; i < 4; i++) {
      const x = side * (4.9 + i * 3.2);
      v.stand('matte', x + side * 1.6, 0, 22.2, 0.24, 6, 4, 0x363c45);
      for (const y of [0, 3.1]) {
        v.stand('metal', x - 0.7, y + 0.45, 23, 1, 0.12, 2, 0x59616e).stand('matte', x - 0.7, y + 0.57, 23, 0.9, 0.14, 1.9, 0x6d7686);
        if (noise(i * 3 + y, side + 4) > 0.45) v.box('glow', x + 0.5, y + 2.5, 24.1, 0.6, 0.08, 0.06, 0xffc98a, 0.9);
      }
      light.pool(x, 21.8, 1.3, 0x7fb8c8, 0.16);
    }
  }
}

function yard(v: Voxels, far: Voxels, light: LightShapes): void {
  // A basketball court nobody has the time for.
  for (const [x, z, w, d] of [[4, 1.8, 14, 0.1], [4, -8.2, 14, 0.1], [-3, -3.2, 0.1, 10], [11, -3.2, 0.1, 10]]) v.stand('matte', x, 0, z, w, 0.012, d, 0xb9c0cc);
  // Razor wire along the top of the walls.
  for (let i = 0; i < 60; i++) {
    const x = -15.5 + i * 0.665;
    v.box('metal', x, 6.25, -24, 0.05, 0.6, 0.05, 0xa7afbb, 1, [0, 0, i % 2 ? 0.7 : -0.7]);
    if (i < 48) for (const wx of [-16, 24]) v.box('metal', wx, 6.25, -23.5 + i * 0.665, 0.05, 0.6, 0.05, 0xa7afbb, 1, [i % 2 ? 0.7 : -0.7, 0, 0]);
  }
  writeText(v, 'BLACKSTONE', 4, 4.7, -23.62, 0, 0.2, 'metal', 0xc4ccd6, 1.2, 0.12);
  for (const [x, z] of [[-14, -22], [22, -22]]) {
    light.shaft(x, z + 1.6, 6.4, 0.05, 0.3, 1.8, 0xfff0d0, 0.1);
    far.stand('metal', x, 7.95, z, 0.1, 2.2, 0.1, 0x59616e).stand('glow', x, 10.1, z, 0.3, 0.3, 0.3, COLOR.red, 2);
  }
  // The prison's own upper floors, over the rooms, and the city it is keeping you from.
  far.stand('matte', 0, 6.3, 17, 32.6, 7, 14, 0x2a2f37).stand('matte', -24, 6.3, 13, 16, 4.5, 14, 0x252a31).stand('matte', 23, 6.3, 14, 14, 4.5, 12, 0x252a31);
  for (let i = 0; i < 13; i++) for (const y of [8, 10.6]) far.box('glow', -14.4 + i * 2.4, y, 9.96, 0.8, 1, 0.06, 0xffc98a, noise(i, y) > 0.6 ? 0.9 : 0.12);
  skyline(far, -34, 32, -40, 26, 5, 14, 40, 's', [0xffc77a, 0x9ad8ff, 0xdfe6ff]);
  for (const [x, z, yaw] of [[-1, 4, -0.5], [3, -2.5, -0.9], [8, -9.5, -0.9], [20, 4, 0.2], [18.5, -6, 0.3]]) arrow(v, x, z, yaw + Math.PI);
}
