/** The set for choosing a thief: a police line-up, with a height chart on the wall and a light on whoever is standing there. */
import * as THREE from 'three';

import { writeText } from './lettering.js';
import { COLOR } from './palette.js';
import { LightShapes, Voxels } from './voxels.js';

import type { PlaceLook } from './kit.js';
import type { Materials } from './voxels.js';

/** Where the thief stands. It is inside the first cell, so there is solid ground and nothing in the way. */
export const LINEUP_SPOT = { x: 0, z: 23.2 };
const WALL = 25.4;

export const LINEUP_LIGHTS: PlaceLook['lights'] = [
  [1.9, 3.3, 20.4, 0xfff0dc, 34, 11], [-2.4, 2.6, 21, 0xb08aff, 20, 9], [0, 3.6, 24.7, 0xffc27a, 15, 7], [-2.2, 1.4, 24.7, COLOR.violet, 12, 6], [3.4, 3.2, 23.8, 0x8fb4ff, 14, 8],
  [0, 5, 23, 0xffffff, 0, 1], [0, 5, 23, 0xffffff, 0, 1], [0, 5, 23, 0xffffff, 0, 1], [0, 5, 23, 0xffffff, 0, 1],
];

export function buildLineup(materials: Materials): THREE.Group {
  const v = new Voxels();
  v.stand('matte', 0, -0.1, 22, 30, 0.1, 9, 0x2a2438).stand('matte', 0, 0, WALL + 0.1, 30, 7, 0.2, 0x4d4664);
  v.stand('metal', 0, 0, WALL - 0.02, 30, 0.16, 0.1, 0x1c1828).stand('accent', 0, 0.16, WALL - 0.02, 30, 0.03, 0.06);
  for (let cm = 60; cm <= 260; cm += 10) {
    const long = cm % 20 === 0;
    v.box('matte', 0, cm / 100, WALL - 0.012, 30, long ? 0.022 : 0.009, 0.02, long ? 0xa79cc4 : 0x6f6690, 0.8);
    if (long && cm >= 100) for (const x of [-4.6, -1.35, 1.35, 4.6]) writeText(v, String(cm), x, cm / 100 + 0.085, WALL - 0.02, Math.PI, 0.013, 'matte', 0xf2eaff, 0.95, 0.02);
  }
  writeText(v, 'BLACKSTONE PD', 0, 3.05, WALL - 0.02, Math.PI, 0.034, 'gold', COLOR.gold, 1, 0.03);
  const light = new LightShapes().pool(LINEUP_SPOT.x, LINEUP_SPOT.z, 1.25, 0xfff0dc, 0.3).shaft(LINEUP_SPOT.x, LINEUP_SPOT.z, 4.6, 0.05, 0.25, 1.2, 0xe8dcff, 0.07);
  const mark = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 8, 64), materials.accent);
  mark.rotation.x = Math.PI / 2;
  mark.position.set(LINEUP_SPOT.x, 0.02, LINEUP_SPOT.z);
  const group = v.build(materials);
  group.add(light.build(materials.additive), mark);
  return group;
}
