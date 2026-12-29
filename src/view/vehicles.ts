/** Cars, vans and trucks with curved bodies. A body is a rounded tube whose outline changes along its length; glass, doors and trim are patches lifted off its skin. */
import * as THREE from 'three';

import { COLOR, noise } from './palette.js';

import type { Box } from '../core/layout.js';
import type { Layer, LightShapes, Voxels } from './voxels.js';

/** Along the car (+ is the front): underside, top edge and half width. */
type Station = [at: number, low: number, high: number, half: number];

/** The skin of a body. `turn` runs round the section: 0 is the left side, a quarter is the top. */
class Hull {
  constructor(private readonly stations: Station[], private readonly square: number, private readonly lean = 0) {}

  /** Smooth curve through the stations. */
  private at(x: number): [number, number, number] {
    const s = this.stations;
    let i = 0;
    while (i < s.length - 2 && x < s[i + 1][0]) i++;
    const t = THREE.MathUtils.clamp((x - s[i][0]) / (s[i + 1][0] - s[i][0]), 0, 1);
    const ease = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
    const mix = (k: 1 | 2 | 3): number => s[i][k] + (s[i + 1][k] - s[i][k]) * ease;
    return [mix(1), mix(2), mix(3)];
  }

  public point(x: number, turn: number, lift: number): THREE.Vector3 {
    const [low, high, half] = this.at(x);
    const a = turn * Math.PI * 2;
    const round = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / this.square);
    const up = round(Math.sin(a));
    const side = round(Math.cos(a)) * (half + lift) * (1 - this.lean * Math.max(0, up));
    return new THREE.Vector3(x, (low + high) / 2 + up * ((high - low) / 2 + lift), side);
  }

  /** The turn at which the skin is `share` of the way from the middle to the top (or, below 0, the bottom). */
  public height(share: number): number {
    return Math.asin(Math.sign(share) * Math.abs(share) ** (this.square / 2)) / (Math.PI * 2);
  }

  /** The turn at which the skin is `share` of the way from the centre line to the left side, on top. */
  public across(share: number): number {
    return Math.acos(share ** (this.square / 2)) / (Math.PI * 2);
  }

  public patch(x0: number, x1: number, turn0: number, turn1: number, lift = 0, columns = 10, rows = 6): THREE.BufferGeometry {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= columns; i++) {
      for (let j = 0; j <= rows; j++) {
        const p = this.point(x0 + (x1 - x0) * i / columns, turn0 + (turn1 - turn0) * j / rows, lift);
        positions.push(p.x, p.y, p.z);
        if (i === columns || j === rows) continue;
        const a = i * (rows + 1) + j;
        indices.push(a, a + 1, a + rows + 1, a + 1, a + rows + 2, a + rows + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  /** The closed skin, with flat ends. */
  public body(): THREE.BufferGeometry[] {
    const front = this.stations[0][0];
    const back = this.stations[this.stations.length - 1][0];
    const cap = (x: number, facing: number): THREE.BufferGeometry => {
      const ring = Array.from({ length: 36 }, (_, i) => this.point(x, i / 36, 0));
      const middle = new THREE.Vector3();
      for (const p of ring) middle.addScaledVector(p, 1 / 36);
      const geometry = new THREE.BufferGeometry().setFromPoints([middle, ...ring]);
      geometry.setIndex(ring.flatMap((_, i) => (facing > 0 ? [0, (i + 1) % 36 + 1, i + 1] : [0, i + 1, (i + 1) % 36 + 1])));
      geometry.computeVertexNormals();
      return geometry;
    };
    return [this.patch(front, back, 0, 1, 0, 32, 36), cap(front, 1), cap(back, -1)];
  }
}

interface Kit {
  put(layer: Layer, geometry: THREE.BufferGeometry, hex: number, bright?: number, at?: [number, number, number], turn?: [number, number, number], scale?: [number, number, number]): void;
  /** The same patch on both flanks. */
  sides(layer: Layer, hull: Hull, x0: number, x1: number, low: number, high: number, hex: number, lift?: number, bright?: number): void;
}

const GLASS = 0x0a1322;
const RUBBER = 0x0b0b10;
const PAINTS = [0xc22a4a, 0x2468c8, 0x7a48d8, 0x18a08a, 0xd8dce8];

function wheels(kit: Kit, axles: number[], half: number, radius: number): void {
  const tyre = new THREE.CylinderGeometry(radius, radius, 0.24, 22);
  const shoulder = new THREE.TorusGeometry(radius - 0.035, 0.035, 5, 22);
  const well = new THREE.CylinderGeometry(radius + 0.09, radius + 0.09, 0.3, 20);
  const rim = new THREE.CylinderGeometry(radius * 0.66, radius * 0.6, 0.03, 22);
  const lip = new THREE.TorusGeometry(radius * 0.66, 0.018, 4, 20);
  const spoke = new THREE.BoxGeometry(0.055, radius * 1.2, 0.03);
  const hub = new THREE.SphereGeometry(radius * 0.17, 8, 6);
  for (const x of axles) {
    for (const s of [-1, 1]) {
      const out = s * half;
      kit.put('matte', well, 0x050508, 1, [x, radius + 0.02, out - s * 0.145], [Math.PI / 2, 0, 0]);
      kit.put('matte', tyre, RUBBER, 1, [x, radius, out - s * 0.09], [Math.PI / 2, 0, 0]);
      kit.put('matte', shoulder, RUBBER, 1.2, [x, radius, out + s * 0.03]);
      kit.put('matte', rim, 0x20232c, 1, [x, radius, out + s * 0.03], [s * Math.PI / 2, 0, 0]);
      kit.put('metal', lip, 0xd2d8e4, 1, [x, radius, out + s * 0.042]);
      for (let i = 0; i < 5; i++) kit.put('metal', spoke, 0xc3cad8, 1, [x, radius, out + s * 0.045], [0, 0, i * Math.PI / 5]);
      kit.put('metal', hub, 0xe6ebf4, 1, [x, radius, out + s * 0.055], [0, 0, 0], [1, 1, 0.5]);
    }
  }
}

/** Lamps, plates and mirrors. */
function trim(kit: Kit, front: number, back: number, half: number, y: number, mirrorAt: number, mirrorY: number, paint: number): void {
  const lamp = new THREE.SphereGeometry(1, 14, 8);
  for (const s of [-1, 1]) {
    kit.put('matte', lamp, 0x0b0d14, 1, [front - 0.03, y, s * (half - 0.3)], [0, s * -0.28, 0], [0.08, 0.12, 0.25]);
    kit.put('glow', lamp, 0xfff1d0, 1.9, [front - 0.005, y + 0.005, s * (half - 0.3)], [0, s * -0.28, 0], [0.07, 0.06, 0.2]);
    kit.put('glow', lamp, COLOR.red, 1.7, [back + 0.01, y + 0.08, s * (half - 0.32)], [0, s * 0.2, 0], [0.05, 0.05, 0.24]);
    kit.put('paint', lamp, paint, 0.85, [mirrorAt, mirrorY, s * (half + 0.03)], [0, 0, 0], [0.07, 0.075, 0.11]);
  }
  kit.put('glow', new THREE.BoxGeometry(0.03, 0.025, half * 1.1), COLOR.red, 1.1, [back - 0.005, y + 0.08, 0]);
  for (const [x, s] of [[front, 1], [back, -1]]) kit.put('matte', new THREE.BoxGeometry(0.03, 0.12, 0.42), 0xe8e4d0, 1, [x + s * 0.012, y - 0.2, 0]);
}

/** `sport` sits lower with a wing; `taxi` is yellow with a lamp on its roof. */
function car(kit: Kit, paint: number, kind: 'saloon' | 'sport' | 'taxi'): void {
  const sport = kind === 'sport';
  const roof = sport ? 1.22 : 1.44;
  const belt = sport ? 0.84 : 0.92;
  const body = new Hull([
    [2.16, 0.36, 0.6, 0.72], [2.08, 0.28, belt - 0.2, 0.85], [1.75, 0.24, belt - 0.1, 0.93], [0.85, 0.23, belt - 0.01, 0.95], [-0.9, 0.23, belt + 0.02, 0.95],
    [-1.75, 0.25, belt + 0.01, 0.93], [-2.08, 0.32, belt - 0.07, 0.86], [-2.16, 0.42, belt - 0.16, 0.76],
  ], 3.8);
  const nose = sport ? 0.75 : 0.98;
  const tail = sport ? -1.85 : -1.72;
  const cabin = new Hull([
    [nose, belt - 0.3, belt - 0.04, 0.8], [nose - 0.7, belt - 0.3, roof - 0.07, 0.83], [nose - 1.05, belt - 0.3, roof, 0.83], [-0.75, belt - 0.3, roof - 0.01, 0.83], [-1.2, belt - 0.3, roof - 0.13, 0.82], [tail, belt - 0.3, belt - 0.02, 0.78],
  ], 4.2, 0.2);
  for (const g of body.body()) kit.put('paint', g, paint);
  for (const g of cabin.body()) kit.put('paint', g, paint);
  const wide = cabin.across(0.88);
  kit.put('glass', cabin.patch(nose - 0.08, nose - 0.74, wide, 0.5 - wide, 0.012, 12, 10), GLASS);
  kit.put('glass', cabin.patch(-1.14, tail + 0.12, wide, 0.5 - wide, 0.012, 12, 10), GLASS);
  kit.sides('glass', cabin, nose - 0.42, -0.36, 0.28, 0.8, GLASS);
  kit.sides('glass', cabin, -0.46, -1.24, 0.28, 0.8, GLASS);
  // Doors, sill light, handles, bonnet lines and the grille.
  for (const x of [0.62, -0.41, -1.3]) kit.sides('matte', body, x + 0.009, x - 0.009, -0.7, 0.9, 0x08080c, 0.006);
  for (const x of [-0.2, -1.1]) kit.sides('metal', body, x + 0.09, x - 0.09, 0.5, 0.62, 0xd2d8e4, 0.02);
  kit.sides('accent', body, 0.98, -0.95, -0.84, -0.74, 0xffffff, 0.012);
  for (const s of [-1, 1]) kit.put('matte', new THREE.BoxGeometry(0.9, 0.012, 0.014), 0x08080c, 1, [1.45, belt - 0.055, s * 0.5], [0, s * 0.1, -0.085]);
  kit.put('matte', new THREE.CapsuleGeometry(0.07, 0.75, 4, 12), 0x0b0d14, 1, [2.13, 0.44, 0], [Math.PI / 2, 0, 0], [0.6, 1, 1]);
  trim(kit, 2.15, -2.15, 0.95, belt - 0.3, nose - 0.42, belt + 0.1, paint);
  wheels(kit, [1.36, -1.36], 0.95, 0.35);
  if (sport) {
    kit.put('paint', new THREE.CapsuleGeometry(0.045, 1.4, 4, 12), paint, 0.8, [-1.98, belt + 0.24, 0], [Math.PI / 2, 0, 0], [2.6, 1, 0.55]);
    for (const s of [-1, 1]) kit.put('matte', new THREE.BoxGeometry(0.1, 0.24, 0.03), 0x101018, 1, [-1.96, belt + 0.12, s * 0.5]);
    kit.put('matte', body.patch(2, 0.8, 0.235, 0.265, 0.008), 0xf4f0ff);
  }
  if (kind === 'taxi') {
    kit.put('matte', new THREE.CapsuleGeometry(0.1, 0.36, 4, 12), 0x14121c, 1, [-0.3, roof + 0.05, 0], [Math.PI / 2, 0, 0]);
    kit.put('glow', new THREE.CapsuleGeometry(0.085, 0.36, 4, 12), 0xffe2a0, 1.5, [-0.3, roof + 0.085, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) for (const k of [0, 1]) if ((i + k) % 2) kit.sides('matte', body, 0.95 - i * 0.16, 0.79 - i * 0.16, 0.06 + k * 0.17, 0.23 + k * 0.17, 0x111118, 0.008);
  }
}

function van(kit: Kit, paint: number, height: number): void {
  const body = new Hull([
    [2.46, 0.4, 0.8, 0.9], [2.38, 0.32, 1, 1.02], [1.95, 0.3, 1.2, 1.08], [1.7, 0.3, 1.4, 1.09], [1.15, 0.3, height - 0.28, 1.09], [0.7, 0.3, height - 0.05, 1.09],
    [-2.2, 0.3, height - 0.05, 1.09], [-2.4, 0.33, height - 0.14, 1.06], [-2.46, 0.42, height - 0.3, 0.99],
  ], 6, 0.09);
  for (const g of body.body()) kit.put('paint', g, paint);
  const wide = body.across(0.9);
  kit.put('glass', body.patch(1.74, 1.06, wide, 0.5 - wide, 0.012, 12, 10), GLASS);
  kit.sides('glass', body, 1.34, 0.62, 0.22, 0.78, GLASS);
  for (const x of [1.42, 0.5, -0.95]) kit.sides('matte', body, x + 0.01, x - 0.01, -0.9, 0.92, 0x08080c, 0.006);
  kit.sides('metal', body, 0.72, 0.56, 0, 0.04, 0xd2d8e4, 0.02);
  kit.sides('matte', body, 0.42, -2.1, 0.5, 0.54, 0x08080c, 0.008);
  kit.sides('accent', body, 0.42, -2.1, -0.2, -0.13, 0xffffff, 0.012);
  // Back doors and their windows.
  kit.put('matte', new THREE.BoxGeometry(0.02, height - 0.8, 0.02), 0x08080c, 1, [-2.465, height / 2 + 0.05, 0]);
  for (const s of [-1, 1]) kit.put('glass', new THREE.CapsuleGeometry(0.2, 0.3, 4, 12), GLASS, 1, [-2.45, height - 0.75, s * 0.44], [Math.PI / 2, 0, 0], [0.12, 1, 1.1]);
  kit.put('matte', new THREE.CapsuleGeometry(0.09, 1, 4, 12), 0x0b0d14, 1, [2.42, 0.58, 0], [Math.PI / 2, 0, 0], [0.6, 1, 1]);
  trim(kit, 2.44, -2.46, 1.05, 0.8, 1.5, 1.5, paint);
  wheels(kit, [1.62, -1.55], 1.09, 0.38);
}

/** The prison's armoured transport: a rounded cab, a riveted body and barred windows. */
function transport(kit: Kit, length: number, height: number): void {
  const nose = length / 2 - 0.04;
  const blue = 0x355784;
  const grey = 0x737f90;
  const cab = new Hull([
    [nose, 0.45, 1, 0.98], [nose - 0.1, 0.38, 1.2, 1.09], [nose - 0.5, 0.36, 1.35, 1.12], [nose - 0.95, 0.36, height - 0.45, 1.12], [nose - 1.15, 0.36, height - 0.3, 1.12], [nose - 1.6, 0.36, height - 0.3, 1.12],
  ], 6, 0.08);
  const tail = -length / 2 + 0.04;
  const front = nose - 1.55;
  const box = new Hull([
    [front, 0.5, height - 0.12, 1.08], [front - 0.08, 0.42, height - 0.02, 1.14], [tail + 0.1, 0.42, height - 0.02, 1.14], [tail, 0.5, height - 0.12, 1.08],
  ], 9);
  for (const g of cab.body()) kit.put('paint', g, blue);
  for (const g of box.body()) kit.put('metal', g, grey);
  const wide = cab.across(0.88);
  kit.put('glass', cab.patch(nose - 0.53, nose - 0.96, wide, 0.5 - wide, 0.012, 12, 10), GLASS);
  kit.sides('glass', cab, nose - 0.75, nose - 1.4, 0.2, 0.74, GLASS);
  kit.sides('matte', cab, nose - 0.62, nose - 0.64, -0.8, 0.9, 0x08080c, 0.006);
  kit.sides('paint', box, front - 0.12, tail + 0.12, -0.5, -0.12, blue, 0.01);
  kit.sides('accent', box, front - 0.12, tail + 0.12, -0.06, 0, 0xffffff, 0.014);
  const windows = 3;
  const run = front - tail - 0.5;
  for (let i = 0; i < windows; i++) {
    const x = front - 0.25 - run * (i + 0.5) / windows;
    kit.sides('glass', box, x + 0.3, x - 0.3, 0.3, 0.68, GLASS);
    for (let k = -2; k <= 2; k++) kit.sides('metal', box, x + k * 0.12 + 0.014, x + k * 0.12 - 0.014, 0.28, 0.7, 0xd2d8e4, 0.03);
  }
  const rivet = new THREE.SphereGeometry(0.024, 6, 5);
  for (let i = 0; i <= 14; i++) for (const s of [-1, 1]) for (const y of [0.62, height - 0.2]) kit.put('metal', rivet, 0xb4bfce, 1, [front - 0.15 - run * i / 14, y, s * 1.145]);
  kit.put('matte', new THREE.BoxGeometry(0.02, height - 0.9, 0.02), 0x08080c, 1, [tail - 0.005, height / 2 + 0.1, 0]);
  kit.put('matte', new THREE.CapsuleGeometry(0.12, 1.1, 4, 12), 0x0b0d14, 1, [nose - 0.01, 0.75, 0], [Math.PI / 2, 0, 0], [0.5, 1, 1]);
  // Beacons on the cab.
  for (const s of [-1, 1]) kit.put('glow', new THREE.CapsuleGeometry(0.055, 0.2, 4, 10), s < 0 ? COLOR.red : 0x4f8fff, 1.8, [nose - 1.3, height - 0.27, s * 0.35], [Math.PI / 2, 0, 0]);
  trim(kit, nose - 0.01, tail, 1.08, 0.95, nose - 0.75, 1.5, blue);
  wheels(kit, [nose - 0.72, tail + 0.85], 1.13, 0.43);
}

/** Fills the footprint the floor plan gives it. The long side is the length, and the front points along + of that side. */
export function vehicle(v: Voxels, light: LightShapes, p: Box): void {
  const alongX = p.w > p.d;
  const length = alongX ? p.w : p.d;
  const place = new THREE.Matrix4().makeRotationY(alongX ? 0 : -Math.PI / 2).setPosition(p.x, 0, p.z);
  const local = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const kit: Kit = {
    put(layer, geometry, hex, bright = 1, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) {
      local.compose(new THREE.Vector3(...at), quaternion.setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale)).premultiply(place);
      v.shape(layer, geometry, local, hex, bright);
    },
    sides(layer, hull, x0, x1, low, high, hex, lift = 0.012, bright = 1) {
      const a = hull.height(low);
      const b = hull.height(high);
      kit.put(layer, hull.patch(x0, x1, a, b, lift, 8, 5), hex, bright);
      kit.put(layer, hull.patch(x0, x1, 0.5 - b, 0.5 - a, lift, 8, 5), hex, bright);
    },
  };
  const pick = noise(p.x, p.z);
  const paint = PAINTS[Math.floor(pick * PAINTS.length)];
  if (p.kind === 'truck') transport(kit, length, p.h);
  else if (p.kind === 'van') van(kit, paint, p.h);
  else {
    const kind = (['sport', 'taxi', 'saloon'] as const)[Math.abs(Math.round(p.x + p.z)) % 3];
    car(kit, kind === 'taxi' ? 0xf0ae1c : paint, kind);
  }
  light.pool(p.x + (alongX ? length / 2 + 1.3 : 0), p.z + (alongX ? 0 : length / 2 + 1.3), 1.9, 0xfff1d0, 0.26);
}
