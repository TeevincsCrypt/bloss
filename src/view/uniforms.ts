/** What the guards wear: a prison officer, a street patrol, a dock worker on watch and a museum attendant. Forward is -z. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { groupAt, lathe, part } from './tailor.js';

import type { Uniform } from '../core/layout.js';
import type { Rig, Vec } from './tailor.js';

interface Cloth { coat: number; shirt: number; legs: number; shoes: number; trim: number; tie: number; skin: number; hair: number }
type Dye = (name: keyof Cloth | 'metal' | 'white' | 'black') => THREE.Material;

interface UniformDef {
  cloth: Cloth;
  build: [width: number, height: number];
  /** Coat tails below the belt, as a smart jacket has. */
  skirt: boolean;
  chest(chest: THREE.Object3D, c: Dye): void;
  head(head: THREE.Object3D, c: Dye): void;
}

export interface DressedGuard { pieces: THREE.Object3D[]; build: [number, number]; dye: (bone: string) => number }

const HALF: Vec = [Math.PI / 2, 0, 0];
const ball = (segments = 14): THREE.SphereGeometry => new THREE.SphereGeometry(1, segments, Math.ceil(segments * 0.6));
const ring = (radius: number, thick: number): THREE.TorusGeometry => new THREE.TorusGeometry(radius, thick, 6, 20);

/** A cap with a raised crown, a band, a shiny peak and a badge. */
function peakedCap(head: THREE.Object3D, c: Dye): void {
  const cap = new THREE.Group();
  cap.position.set(0, 0.062, 0.006);
  cap.rotation.x = -0.07;
  part(cap, lathe([[0.108, -0.012], [0.11, 0.03], [0.116, 0.038], [0.15, 0.072], [0.146, 0.086], [0.09, 0.094], [0.001, 0.096]], 22), c('coat'), [0, 0, 0], [0, 0, 0], [1, 1, 1.12]);
  part(cap, lathe([[0.1125, -0.006], [0.1135, 0.028]], 22), c('trim'), [0, 0, 0], [0, 0, 0], [1, 1, 1.12]);
  part(cap, new THREE.SphereGeometry(1, 18, 6, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * 0.2), c('black'), [0, -0.022, -0.085], [0.3, 0, 0], [0.1, 0.03, 0.095]);
  part(cap, ball(10), c('metal'), [0, 0.05, -0.143], [-0.4, 0, 0], [0.02, 0.024, 0.008]);
  head.add(cap);
}

/** Hair round the back and sides, leaving the face and ears clear. */
function shortHair(head: THREE.Object3D, c: Dye): void {
  part(head, new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), c('hair'), [0, 0.026, 0.014], [0.34, 0, 0], [0.1, 0.116, 0.12]);
  part(head, ball(), c('hair'), [0, 0.01, 0.034], [0, 0, 0], [0.095, 0.108, 0.092]);
}

/** A radio clipped to the shoulder, with its curly lead. */
function radio(chest: THREE.Object3D, c: Dye): void {
  part(chest, new THREE.CapsuleGeometry(0.019, 0.034, 3, 8), c('black'), [0.098, 0.135, -0.137], [-0.35, 0, 0.1], [1, 1, 0.7]);
  part(chest, new THREE.CylinderGeometry(0.004, 0.005, 0.075, 5), c('black'), [0.11, 0.195, -0.125], [-0.1, 0, -0.1]);
}

function collarAndTie(chest: THREE.Object3D, c: Dye): void {
  part(chest, lathe([[0.084, 0.188], [0.072, 0.245]], 18), c('shirt'), [0, 0, 0.004], [-0.1, 0, 0]);
  for (const s of [-1, 1]) part(chest, new THREE.ConeGeometry(0.03, 0.075, 3), c('shirt'), [s * 0.032, 0.196, -0.096], [0.4, 0, s * 2.35], [1, 1, 0.35]);
  part(chest, ball(8), c('tie'), [0, 0.188, -0.106], [0, 0, 0], [0.016, 0.016, 0.012]);
  part(chest, new THREE.ConeGeometry(0.024, 0.17, 4), c('tie'), [0, 0.1, -0.157], [0.28, Math.PI / 4, 0], [1, 1, 0.5]);
}

const UNIFORMS: Record<Uniform, UniformDef> = {
  // Slate shirt, dark tie, peaked cap, and keys on the belt.
  prison: {
    cloth: { coat: 0x46526b, shirt: 0xb9c4d6, legs: 0x232a3a, shoes: 0x15161c, trim: 0xd9a441, tie: 0x171c28, skin: 0xb9805c, hair: 0x3a2a20 }, build: [1.1, 1.03], skirt: false,
    chest(chest, c) {
      collarAndTie(chest, c);
      radio(chest, c);
      part(chest, ball(10), c('trim'), [-0.085, 0.085, -0.15], [-0.15, 0, 0], [0.02, 0.025, 0.008]);
      for (const s of [-1, 1]) part(chest, new THREE.CapsuleGeometry(0.022, 0.03, 3, 8), c('legs'), [s * 0.082, 0.025, -0.165], [0, 0, Math.PI / 2], [0.8, 1, 0.4]);
    },
    head(head, c) { shortHair(head, c); peakedCap(head, c); },
  },
  // Navy patrol jacket with bright reflective bands.
  police: {
    cloth: { coat: 0x1d2f5c, shirt: 0xdfe6f2, legs: 0x141c33, shoes: 0x0e0f14, trim: 0xe9eef7, tie: 0x0d1220, skin: 0x7d4f35, hair: 0x15110f }, build: [1.08, 1.05], skirt: false,
    chest(chest, c) {
      collarAndTie(chest, c);
      radio(chest, c);
      part(chest, lathe([[0.17, -0.03], [0.184, 0.012]], 24), c('white'), [0, 0, 0.006], [0, 0, 0], [1.045, 1, 0.9]);
      part(chest, ball(10), c('metal'), [-0.085, 0.09, -0.15], [-0.15, 0, 0], [0.021, 0.026, 0.008]);
    },
    head(head, c) { shortHair(head, c); peakedCap(head, c); },
  },
  // A hard hat and a hi-vis waistcoat over a work shirt.
  dock: {
    cloth: { coat: 0xff7a1a, shirt: 0x3c4b57, legs: 0x2f3a46, shoes: 0x5a3c22, trim: 0xf4ffd0, tie: 0x3c4b57, skin: 0xa8694a, hair: 0x6a4428 }, build: [1.2, 1.02], skirt: false,
    chest(chest, c) {
      part(chest, lathe([[0.09, 0.185], [0.078, 0.235]], 18), c('shirt'), [0, 0, 0.004], [-0.1, 0, 0]);
      part(chest, lathe([[0.158, -0.075], [0.17, -0.038]], 24), c('trim'), [0, 0, 0.006], [0, 0, 0], [1.05, 1, 0.91]);
      for (const s of [-1, 1]) part(chest, new THREE.CapsuleGeometry(0.018, 0.2, 3, 8), c('trim'), [s * 0.085, 0.06, -0.158], [-0.1, 0, s * 0.05], [1, 1, 0.35]);
      for (const s of [-1, 1]) part(chest, new THREE.CapsuleGeometry(0.018, 0.2, 3, 8), c('trim'), [s * 0.085, 0.06, 0.17], [0.1, 0, s * 0.05], [1, 1, 0.35]);
      radio(chest, c);
    },
    head(head, c) {
      shortHair(head, c);
      // A full beard.
      part(head, ball(), c('hair'), [0, -0.075, -0.03], [0, 0, 0], [0.074, 0.06, 0.078]);
      part(head, ball(8), c('hair'), [0, -0.041, -0.108], [0, 0, 0], [0.034, 0.011, 0.014]);
      part(head, lathe([[0.152, -0.008], [0.148, 0.004], [0.122, 0.012], [0.116, 0.06], [0.082, 0.102], [0.001, 0.118]], 22), c('coat'), [0, 0.055, 0.004], [-0.06, 0, 0], [1, 1, 1.14]);
      part(head, new THREE.CapsuleGeometry(0.017, 0.15, 3, 8), c('coat'), [0, 0.158, 0.006], HALF, [1.1, 1, 0.8]);
    },
  },
  // Silver hair, glasses, a white moustache and a burgundy blazer.
  museum: {
    cloth: { coat: 0x6b1f35, shirt: 0xf3efe6, legs: 0x22202e, shoes: 0x17131a, trim: 0xe0b04a, tie: 0x1c2340, skin: 0xd9a988, hair: 0xc9c6cf }, build: [1.1, 0.99], skirt: true,
    chest(chest, c) {
      part(chest, ball(), c('shirt'), [0, 0.1, -0.118], [-0.06, 0, 0], [0.055, 0.12, 0.05]);
      collarAndTie(chest, c);
      for (const s of [-1, 1]) part(chest, new THREE.CapsuleGeometry(0.017, 0.14, 3, 8), c('coat'), [s * 0.054, 0.095, -0.158], [-0.22, 0, s * -0.3], [1.3, 1, 0.45]);
      part(chest, ball(10), c('trim'), [-0.098, 0.07, -0.153], [0, 0, 0], [0.024, 0.013, 0.006]);
    },
    head(head, c) {
      shortHair(head, c);
      for (const s of [-1, 1]) {
        part(head, ring(0.024, 0.0035), c('black'), [s * 0.037, 0.016, -0.119], [0, s * -0.25, 0]);
        part(head, ball(8), c('hair'), [s * 0.02, -0.04, -0.112], [0, 0, s * -0.3], [0.024, 0.01, 0.012]);
      }
      part(head, new THREE.CylinderGeometry(0.003, 0.003, 0.026, 5), c('black'), [0, 0.02, -0.122], [0, 0, Math.PI / 2]);
    },
  },
};

const MATERIALS = {
  cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05, side: THREE.DoubleSide }),
};

/** Joins everything on one bone into a single coloured mesh, so a whole uniform is about a dozen draws. */
function sew(piece: THREE.Group, shadow: boolean): THREE.Group {
  piece.updateMatrixWorld(true);
  const back = piece.matrixWorld.clone().invert();
  const geometries: THREE.BufferGeometry[] = [];
  piece.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const geometry = (child.geometry as THREE.BufferGeometry).applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld));
    geometry.deleteAttribute('uv');
    const { color } = child.material as THREE.MeshBasicMaterial;
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometries.push(geometry);
  });
  const mesh = new THREE.Mesh(mergeGeometries(geometries), MATERIALS.cloth);
  mesh.castShadow = shadow;
  piece.clear();
  piece.add(mesh);
  return piece;
}

/** Dresses a mannequin. The pieces follow its bones from then on. */
export function dressGuard(rig: Rig, uniform: Uniform): DressedGuard {
  const { cloth, build, skirt, chest: dressChest, head: dressHead } = UNIFORMS[uniform];
  const made = new Map<string, THREE.Material>();
  const c: Dye = name => {
    const known = made.get(name);
    if (known) return known;
    const material = new THREE.MeshBasicMaterial({ color: name === 'metal' ? 0xdfe4ee : name === 'white' ? 0xf4f8ff : name === 'black' ? 0x101116 : cloth[name] });
    made.set(name, material);
    return material;
  };
  const pieces: THREE.Object3D[] = [];
  const pin = (bone: string, piece: THREE.Group, shadow = false): void => {
    rig.pin(bone, sew(piece, shadow));
    pieces.push(piece);
  };
  const sleeves = uniform === 'dock' ? 'shirt' : 'coat';

  const chest = groupAt(rig.at('neck_01').add(new THREE.Vector3(0, -0.2, 0.01)));
  part(chest, lathe([[0.132, -0.2], [0.15, -0.1], [0.176, 0.02], [0.178, 0.09], [0.15, 0.155], [0.084, 0.2]], 24), c('coat'), [0, 0, 0.006], [0, 0, 0], [1.03, 1, 0.9]);
  dressChest(chest, c);
  pin('spine_03', chest, true);

  const hips = groupAt(rig.at('pelvis').add(new THREE.Vector3(0, 0.03, 0)));
  part(hips, lathe([[0.15, -0.07], [0.148, 0], [0.138, 0.07], [0.13, 0.13]], 20), c(skirt ? 'coat' : 'legs'), [0, 0, 0], [0, 0, 0], [1.05, 1, 0.88]);
  if (skirt) part(hips, lathe([[0.168, -0.14], [0.15, -0.05]], 20), c('coat'), [0, 0, 0], [0, 0, 0], [1.05, 1, 0.92]);
  else {
    part(hips, ring(0.142, 0.015), c('black'), [0, 0.065, 0], HALF, [1.05, 0.9, 1.5]);
    part(hips, new THREE.CapsuleGeometry(0.016, 0.016, 3, 8), c('metal'), [0, 0.065, -0.135], [0, 0, Math.PI / 2], [1, 1, 0.5]);
    for (const [x, z] of [[-0.13, -0.05], [0.14, 0.02], [0.1, 0.1]]) part(hips, new THREE.CapsuleGeometry(0.022, 0.04, 3, 8), c('black'), [x, 0.03, z]);
    for (let i = 0; i < 3; i++) part(hips, new THREE.CapsuleGeometry(0.005, 0.045, 2, 5), c('metal'), [-0.15, -0.02, -0.02 + i * 0.012], [0.15 * i, 0, 0.1]);
  }
  pin('pelvis', hips);

  for (const side of ['l', 'r']) {
    const upper = rig.along(`upperarm_${side}`, `lowerarm_${side}`, 0.5);
    part(upper, lathe([[0.07, -0.16], [0.078, -0.11], [0.068, 0], [0.06, 0.15]], 14), c(sleeves));
    part(upper, ball(12), c(sleeves), [0, -0.13, 0], [0, 0, 0], [0.078, 0.07, 0.078]);
    if (uniform === 'police') part(upper, ring(0.068, 0.009), c('white'), [0, 0.02, 0], HALF);
    pin(`upperarm_${side}`, upper);

    const lower = rig.along(`lowerarm_${side}`, `hand_${side}`, 0.45);
    part(lower, lathe([[0.058, -0.13], [0.062, -0.06], [0.052, 0.06], [0.05, 0.11]], 14), c(sleeves));
    part(lower, lathe([[0.047, 0.1], [0.045, 0.13]], 14), c('shirt'));
    pin(`lowerarm_${side}`, lower);

    const thigh = rig.along(`thigh_${side}`, `calf_${side}`, 0.5);
    part(thigh, lathe([[0.1, -0.2], [0.102, -0.1], [0.088, 0.08], [0.078, 0.22]], 14), c('legs'));
    pin(`thigh_${side}`, thigh, true);

    const calf = rig.along(`calf_${side}`, `foot_${side}`, 0.5);
    part(calf, lathe([[0.076, -0.22], [0.08, -0.1], [0.073, 0.06], [0.072, 0.18]], 14), c('legs'));
    if (uniform === 'dock') part(calf, lathe([[0.078, -0.02], [0.076, 0.03]], 14), c('trim'));
    pin(`calf_${side}`, calf, true);

    const ankle = rig.at(`foot_${side}`);
    const toe = rig.at(`ball_${side}`);
    const shoe = groupAt(ankle.clone().lerp(toe, 0.45).setY(toe.y));
    shoe.rotation.y = Math.atan2(ankle.x - toe.x, ankle.z - toe.z);
    part(shoe, ball(), c('shoes'), [0, 0.024, -0.02], [0, 0, 0], [0.056, 0.05, 0.142]);
    part(shoe, ball(10), c('shoes'), [0, 0.05, 0.045], [0, 0, 0], [0.05, 0.055, 0.06]);
    pin(`foot_${side}`, shoe);
  }

  const head = groupAt(rig.at('Head').add(new THREE.Vector3(0, 0.1, -0.012)));
  part(head, ball(22), c('skin'), [0, 0.008, -0.004], [0, 0, 0], [0.093, 0.125, 0.112]);
  part(head, ball(16), c('skin'), [0, -0.062, -0.026], [0, 0, 0], [0.068, 0.062, 0.076]);
  part(head, ball(10), c('skin'), [0, -0.012, -0.116], [0.25, 0, 0], [0.014, 0.024, 0.018]);
  part(head, ball(8), c('tie'), [0, -0.062, -0.0995], [0, 0, 0], [0.022, 0.003, 0.004]);
  for (const s of [-1, 1]) {
    part(head, ball(8), c('skin'), [s * 0.093, 0, 0.006], [0, 0, 0], [0.014, 0.03, 0.02]);
    part(head, ball(8), c('white'), [s * 0.037, 0.016, -0.1055], [0, s * -0.35, 0], [0.016, 0.0095, 0.007]);
    part(head, ball(8), c('black'), [s * 0.036, 0.016, -0.1115], [0, s * -0.35, 0], [0.007, 0.0085, 0.004]);
    part(head, new THREE.CapsuleGeometry(0.0055, 0.026, 2, 6), c('hair'), [s * 0.038, 0.04, -0.1075], [0, s * -0.35, Math.PI / 2 + s * 0.16]);
  }
  dressHead(head, c);
  pin('Head', head, true);

  // The torch, held along the forearm.
  const torch = rig.along('lowerarm_r', 'hand_r', 1.28);
  part(torch, new THREE.CylinderGeometry(0.02, 0.018, 0.13, 10), c('black'), [0, 0.02, 0]);
  part(torch, new THREE.CylinderGeometry(0.034, 0.022, 0.045, 12), c('black'), [0, 0.1, 0]);
  pin('hand_r', torch);

  const skin = new Set(['hand', 'index', 'middle', 'ring', 'pinky', 'thumb', 'neck', 'Head']);
  return {
    pieces, build,
    dye: bone => (skin.has(bone.split('_')[0]) ? cloth.skin : /^(thigh|calf|foot|ball|pelvis)/.test(bone) ? cloth.legs : /^(upperarm|lowerarm)/.test(bone) ? cloth[sleeves] : cloth.coat),
  };
}
