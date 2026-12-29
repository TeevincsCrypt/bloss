/** What each member of the crew wears. Every outfit has its own outline, so you can tell who it is from behind and far away. */
import * as THREE from 'three';

import { clothGeometry, groupAt, hoodGeometry, lathe, part } from './tailor.js';

import type { CrewId } from '../core/crew.js';
import type { Rig, Vec } from './tailor.js';

export type Cloths = Record<'suit' | 'joints' | 'plate' | 'cloth' | 'gold' | 'glow' | 'leather' | 'skin' | 'hair', THREE.Material>;
type Pin = (bone: string, piece: THREE.Object3D) => void;

export interface Costume {
  cloths: Cloths;
  build: [width: number, height: number];
  /** How freely the trailing piece swings: a scarf is 1, a heavy cape less. */
  sway?: number;
  /** Colour of the body under it, by bone. */
  dye: (bone: string) => number;
  /** Puts the outfit on, and returns the joints of anything that flows behind. */
  dress(rig: Rig, pin: Pin): THREE.Object3D[];
}

interface Dyes { joints: number; plate: number; cloth: number; trim: number; glow: number; skin: number; hair: number }

function dye(d: Dyes): Cloths {
  const both = THREE.DoubleSide;
  return {
    suit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12 }),
    joints: new THREE.MeshStandardMaterial({ color: d.joints, roughness: 0.85 }),
    plate: new THREE.MeshStandardMaterial({ color: d.plate, roughness: 0.36, metalness: 0.5, side: both }),
    cloth: new THREE.MeshStandardMaterial({ color: d.cloth, roughness: 0.85, emissive: d.cloth, emissiveIntensity: 0.14, side: both }),
    gold: new THREE.MeshStandardMaterial({ color: d.trim, roughness: 0.3, metalness: 0.6, emissive: d.trim, emissiveIntensity: 0.22 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(d.glow).multiplyScalar(2.4), side: both }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5b3b28, roughness: 0.8, side: both }),
    skin: new THREE.MeshStandardMaterial({ color: d.skin, roughness: 0.62 }),
    hair: new THREE.MeshStandardMaterial({ color: d.hair, roughness: 0.55, side: both }),
  };
}

/** Body colours for the usual cuts of clothing. */
const outfit = (top: number, sleeves: number, legs: number, hands: number) => (bone: string): number => {
  if (/^(thigh|calf|foot|ball|pelvis)/.test(bone)) return legs;
  if (/^(upperarm|lowerarm)/.test(bone)) return sleeves;
  return /^(hand|index|middle|ring|pinky|thumb)/.test(bone) ? hands : top;
};

const HALF: Vec = [Math.PI / 2, 0, 0];
const ball = (segments = 22): THREE.SphereGeometry => new THREE.SphereGeometry(1, segments, 14);
const ring = (radius: number, thick: number): THREE.TorusGeometry => new THREE.TorusGeometry(radius, thick, 10, 28);
const headOf = (rig: Rig): THREE.Group => groupAt(rig.at('Head').add(new THREE.Vector3(0, 0.1, -0.012)));

/** Guards for the arms and legs. `bulk` swells them; without shoulders the arms stay slim. */
function limbs(rig: Rig, pin: Pin, c: Cloths, bulk = 1, shoulders = true): void {
  for (const side of ['l', 'r']) {
    if (shoulders) {
      const shoulder = rig.along(`upperarm_${side}`, `lowerarm_${side}`, 0.16);
      part(shoulder, new THREE.SphereGeometry(0.108, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), c.plate, [0, 0.02, 0], [Math.PI, 0, 0], [bulk, 1.25 * bulk, bulk]);
      part(shoulder, ring(0.105, 0.008), c.gold, [0, 0.025, 0], HALF, [bulk, bulk, bulk]);
      pin(`upperarm_${side}`, shoulder);
    }
    const bracer = rig.along(`lowerarm_${side}`, `hand_${side}`, 0.55);
    bracer.scale.set(bulk, 1, bulk);
    part(bracer, lathe([[0.063, -0.09], [0.066, -0.05], [0.054, 0.05], [0.05, 0.085]]), c.plate);
    part(bracer, ring(0.064, 0.007), c.gold, [0, -0.09, 0], HALF);
    part(bracer, ring(0.054, 0.006), c.glow, [0, 0.05, 0], HALF);
    pin(`lowerarm_${side}`, bracer);

    const greave = rig.along(`calf_${side}`, `foot_${side}`, 0.5);
    greave.scale.set(1 + (bulk - 1) * 0.5, 1, 1 + (bulk - 1) * 0.5);
    part(greave, lathe([[0.07, -0.13], [0.084, -0.08], [0.074, 0.04], [0.06, 0.15]]), c.plate);
    part(greave, ring(0.073, 0.008), c.gold, [0, -0.13, 0], HALF);
    pin(`calf_${side}`, greave);

    const ankle = rig.at(`foot_${side}`);
    const toe = rig.at(`ball_${side}`);
    const boot = groupAt(ankle.clone().lerp(toe, 0.45).setY(toe.y));
    boot.rotation.y = Math.atan2(ankle.x - toe.x, ankle.z - toe.z);
    const wide = 1 + (bulk - 1) * 0.6;
    part(boot, ball(16), c.joints, [0, 0.026, -0.02], [0, 0, 0], [0.056 * wide, 0.048 * wide, 0.14]);
    part(boot, new THREE.TorusGeometry(1, 0.075, 6, 26), c.glow, [0, 0, -0.02], HALF, [0.056 * wide, 0.14, 0.1]);
    pin(`foot_${side}`, boot);
  }
}

function belt(rig: Rig, pin: Pin, c: Cloths, pouches = true): void {
  const g = groupAt(rig.at('pelvis').add(new THREE.Vector3(0, 0.075, -0.035)));
  part(g, new THREE.TorusGeometry(0.143, 0.016, 10, 32), c.leather, [0, 0, 0], HALF, [1, 0.76, 1.6]);
  part(g, new THREE.CylinderGeometry(0.04, 0.04, 0.02, 6), c.gold, [0, 0, -0.124], HALF);
  part(g, new THREE.OctahedronGeometry(0.02), c.glow, [0, 0, -0.137]);
  if (pouches) for (const x of [-0.115, 0.115]) part(g, new THREE.CapsuleGeometry(0.028, 0.035, 4, 10), c.leather, [x, -0.03, -0.075]);
  pin('pelvis', g);
}

/** Something hanging in joints that the pawn swings as it runs. */
function trail(rig: Rig, pin: Pin, bone: string, from: THREE.Vector3, count: number, step: number, make: (joint: THREE.Object3D, index: number) => void): THREE.Object3D[] {
  const joints: THREE.Object3D[] = [];
  const root = groupAt(from);
  let parent: THREE.Object3D = root;
  for (let i = 0; i < count; i++) {
    const joint = new THREE.Group();
    joint.position.y = i === 0 ? 0 : -step;
    make(joint, i);
    parent.add(joint);
    joints.push(joint);
    parent = joint;
  }
  pin(bone, root);
  return joints;
}

/** Skin, nose, ears and jaw over the mannequin's blank head. */
function face(head: THREE.Object3D, c: Cloths): void {
  part(head, ball(26), c.skin, [0, 0.008, -0.004], [0, 0, 0], [0.093, 0.125, 0.112]);
  part(head, ball(18), c.skin, [0, -0.062, -0.026], [0, 0, 0], [0.066, 0.062, 0.076]);
  part(head, ball(12), c.skin, [0, -0.012, -0.116], [0.25, 0, 0], [0.013, 0.024, 0.018]);
  for (const s of [-1, 1]) part(head, ball(12), c.skin, [s * 0.093, 0, 0.006], [0, 0, 0], [0.014, 0.03, 0.02]);
}

/** A curved strip round the front of the face. */
function band(head: THREE.Object3D, material: THREE.Material, y: number, height: number, reach: number, grow = 1): void {
  part(head, new THREE.CylinderGeometry(0.098, 0.096, height, 28, 1, true, Math.PI - reach, reach * 2), material, [0, y, -0.004], [0, 0, 0], [grow, 1, 1.18 * grow]);
}

function eyes(head: THREE.Object3D, material: THREE.Material, y: number, tilt: number, size: Vec = [0.02, 0.01, 0.012]): void {
  for (const s of [-1, 1]) part(head, ball(14), material, [s * 0.037, y, -0.109], [0, s * -0.35, s * tilt], size);
}

/** The phantom: a drawn hood, a band of violet light and a long scarf. */
function shade(): Costume {
  const c = dye({ joints: 0x0e0b16, plate: 0x66559a, cloth: 0x6a2fe0, trim: 0xffb52e, glow: 0xa06bff, skin: 0x0e0b16, hair: 0x372f56 });
  return {
    cloths: c, build: [1, 1], dye: outfit(0x372f56, 0x372f56, 0x372f56, 0x2a2442),
    dress(rig, pin) {
      limbs(rig, pin, c);
      belt(rig, pin, c);
      const neck = rig.at('neck_01');
      const chest = groupAt(neck.clone().add(new THREE.Vector3(0, -0.2, 0.01)));
      // The cowl lies over the shoulders and the scarf wraps the neck above it.
      part(chest, lathe([[0.205, 0.12], [0.2, 0.165], [0.165, 0.215], [0.12, 0.245], [0.085, 0.28]], 28), c.cloth, [0, 0.012, 0.022], [-0.1, 0, 0], [1.06, 1, 0.98]);
      part(chest, new THREE.TorusGeometry(0.088, 0.034, 10, 24), c.cloth, [0, 0.235, 0], [Math.PI / 2 + 0.12, 0, 0]);
      pin('spine_03', chest);
      const head = headOf(rig);
      part(head, hoodGeometry(), c.hair, [0, 0.005, 0.012], [0, 0, 0], [0.128, 0.162, 0.142]);
      part(head, ball(), c.joints, [0, -0.005, -0.006], [0, 0, 0], [0.095, 0.135, 0.112]);
      part(head, new THREE.CylinderGeometry(0.1, 0.098, 0.026, 24, 1, true, Math.PI - 0.95, 1.9), c.glow, [0, 0.012, -0.012], [0, 0, 0], [1, 1, 1.2]);
      pin('Head', head);
      return trail(rig, pin, 'spine_03', neck.add(new THREE.Vector3(-0.05, 0.03, 0.1)), 5, 0.125, (joint, i) => part(joint, clothGeometry(0.15 - i * 0.014, 0.136 - i * 0.014, 0.135), c.cloth));
    },
  };
}

/** The runner: a red jacket with a white stripe, a black mask over the eyes, and a high copper ponytail. */
function ruby(): Costume {
  const c = dye({ joints: 0x1a1218, plate: 0xf0e8ec, cloth: 0xd8203f, trim: 0xf4f0f2, glow: 0xff5a78, skin: 0xc98a64, hair: 0xb5421a });
  return {
    cloths: c, build: [0.93, 0.98], dye: outfit(0xb8183a, 0xb8183a, 0x211a26, 0x211a26),
    dress(rig, pin) {
      limbs(rig, pin, c, 0.95, false);
      belt(rig, pin, c, false);
      const neck = rig.at('neck_01');
      const chest = groupAt(neck.clone().add(new THREE.Vector3(0, -0.2, 0.01)));
      // A bandana with its point on the chest, and a turned-up collar.
      part(chest, new THREE.TorusGeometry(0.076, 0.03, 10, 24), c.joints, [0, 0.235, 0], [Math.PI / 2 + 0.15, 0, 0]);
      part(chest, new THREE.ConeGeometry(0.095, 0.15, 4, 1, true), c.joints, [0, 0.15, -0.075], [Math.PI + 0.32, Math.PI / 4, 0], [1, 1, 0.45]);
      part(chest, new THREE.CylinderGeometry(0.115, 0.088, 0.085, 26, 1, true, 0.75 - Math.PI / 2 - 0.7, Math.PI * 2 - 1.5), c.plate, [0, 0.235, 0.018], [0.12, Math.PI / 2, 0]);
      pin('spine_03', chest);
      for (const side of ['l', 'r']) {
        const stripe = rig.along(`upperarm_${side}`, `lowerarm_${side}`, 0.42);
        for (const y of [-0.03, 0.03]) part(stripe, ring(0.06, 0.011), c.plate, [0, y, 0], HALF);
        pin(`upperarm_${side}`, stripe);
      }
      const head = headOf(rig);
      face(head, c);
      band(head, c.joints, 0.022, 0.05, 1.25, 1.07);
      eyes(head, c.glow, 0.022, 0.28, [0.021, 0.0095, 0.013]);
      part(head, ball(10), c.cloth, [0, -0.062, -0.094], [0, 0, 0], [0.02, 0.006, 0.01]);
      // Hair swept back from the brow to the tie, with a fringe on one side.
      part(head, new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), c.hair, [0, 0.02, 0.014], [0.42, 0, 0], [0.108, 0.13, 0.128]);
      part(head, ball(), c.hair, [0, 0.015, 0.045], [0, 0, 0], [0.1, 0.12, 0.088]);
      part(head, ball(14), c.hair, [0.048, 0.092, -0.078], [0.5, 0.3, -0.75], [0.055, 0.022, 0.03]);
      part(head, ball(14), c.hair, [-0.05, 0.094, -0.066], [0.5, -0.3, 0.9], [0.04, 0.02, 0.03]);
      part(head, ring(0.03, 0.014), c.glow, [0, 0.105, 0.115], [0.6, 0, 0]);
      pin('Head', head);
      return trail(rig, pin, 'Head', rig.at('Head').add(new THREE.Vector3(0, 0.205, 0.12)), 5, 0.095, (joint, i) => part(joint, ball(14), c.hair, [0, -0.045, 0.01], [0, 0, 0], [0.047 - Math.abs(i - 1) * 0.009, 0.066, 0.04 - Math.abs(i - 1) * 0.006]));
    },
  };
}

/** The muscle: a welder's mask with a burning slot, a barrel of chest armour and shoulders like cannonballs. */
function titan(): Costume {
  const c = dye({ joints: 0x17181a, plate: 0x7d8790, cloth: 0xc4601c, trim: 0xd8892c, glow: 0xff7a1f, skin: 0x7a4a32, hair: 0x23262a });
  return {
    cloths: c, build: [1.2, 1.08], dye: outfit(0x4a5a3a, 0x7a4a32, 0x3a4032, 0x1c1c1e),
    dress(rig, pin) {
      limbs(rig, pin, c, 1.42);
      belt(rig, pin, c);
      const neck = rig.at('neck_01');
      const chest = groupAt(neck.clone().add(new THREE.Vector3(0, -0.2, 0.01)));
      part(chest, lathe([[0.135, -0.17], [0.16, -0.08], [0.196, 0.03], [0.2, 0.1], [0.165, 0.165], [0.1, 0.2]], 30), c.plate, [0, 0, 0.012], [0, 0, 0], [1.02, 1, 0.86]);
      part(chest, ring(0.142, 0.012), c.gold, [0, -0.165, 0.012], HALF, [1.02, 0.86, 1]);
      part(chest, new THREE.TorusGeometry(0.105, 0.036, 10, 26), c.joints, [0, 0.2, 0.012], HALF);
      // Hazard-orange straps, rivets and a furnace in the middle.
      for (const s of [-1, 1]) {
        part(chest, new THREE.CapsuleGeometry(0.022, 0.21, 4, 10), c.cloth, [s * 0.088, 0.04, -0.152], [-0.12, 0, s * 0.12], [1, 1, 0.55]);
        for (const y of [-0.09, 0.1]) part(chest, ball(10), c.gold, [s * 0.088, y, -0.168 + Math.abs(y) * 0.12], [0, 0, 0], [0.014, 0.014, 0.01]);
      }
      part(chest, ring(0.04, 0.012), c.gold, [0, 0.03, -0.165]);
      part(chest, ball(16), c.glow, [0, 0.03, -0.16], [0, 0, 0], [0.034, 0.034, 0.014]);
      pin('spine_03', chest);
      for (const side of ['l', 'r']) {
        const fist = groupAt(rig.at(`hand_${side}`).lerp(rig.at(`middle_01_${side}`), 0.55));
        part(fist, ball(16), c.joints, [0, 0, 0], [0, 0, 0], [0.056, 0.05, 0.058]);
        pin(`hand_${side}`, fist);
      }
      const head = headOf(rig);
      part(head, ball(26), c.skin, [0, 0.008, 0.006], [0, 0, 0], [0.1, 0.13, 0.115]);
      part(head, new THREE.SphereGeometry(1, 32, 22, Math.PI * 0.92, Math.PI * 1.16, Math.PI * 0.12, Math.PI * 0.8), c.plate, [0, -0.012, -0.002], [0, 0, 0], [0.13, 0.165, 0.148]);
      band(head, c.joints, 0.03, 0.062, 0.85, 1.33);
      band(head, c.glow, 0.03, 0.026, 0.72, 1.36);
      for (const s of [-1, 1]) {
        part(head, new THREE.CylinderGeometry(0.032, 0.032, 0.03, 18), c.gold, [s * 0.13, 0.03, 0.02], [0, 0, Math.PI / 2]);
        for (let i = 0; i < 3; i++) part(head, new THREE.CapsuleGeometry(0.0045, 0.03, 3, 8), c.joints, [s * (0.02 + i * 0.022), -0.075, -0.139 + i * 0.007]);
      }
      part(head, ring(0.112, 0.012), c.cloth, [0, 0.035, 0.012], HALF, [1.05, 1.1, 1]);
      part(head, new THREE.CapsuleGeometry(0.02, 0.12, 4, 10), c.hair, [0, 0.142, 0.02], HALF, [0.9, 1, 1.5]);
      pin('Head', head);
      return [];
    },
  };
}

/** The hacker: small, with a teal bob, round goggles, cat-ear headphones and a pack with its own aerials. */
function pixel(): Costume {
  const c = dye({ joints: 0x10161c, plate: 0xb9cfd2, cloth: 0xf0b428, trim: 0xff6fae, glow: 0x3ff0e0, skin: 0xe8b48c, hair: 0x1fc4b0 });
  return {
    cloths: c, build: [0.96, 0.9], dye: outfit(0xf0b428, 0xf0b428, 0x1f5a70, 0x162028),
    dress(rig, pin) {
      limbs(rig, pin, c, 1.08, false);
      belt(rig, pin, c);
      const neck = rig.at('neck_01');
      const chest = groupAt(neck.clone().add(new THREE.Vector3(0, -0.2, 0.01)));
      // A yellow hoodie: a thick rolled hood, cords and a lit badge.
      part(chest, new THREE.TorusGeometry(0.098, 0.042, 12, 26), c.cloth, [0, 0.215, 0.012], [Math.PI / 2 + 0.25, 0, 0], [1.1, 1.25, 1]);
      for (const s of [-1, 1]) part(chest, new THREE.CapsuleGeometry(0.006, 0.09, 4, 8), c.plate, [s * 0.035, 0.105, -0.196], [-0.12, 0, s * 0.06]);
      part(chest, ball(14), c.glow, [0, 0.02, -0.196], [0, 0, 0], [0.034, 0.026, 0.012]);
      // A computer on the back.
      const pack = new THREE.Group();
      pack.position.set(0, 0.02, 0.2);
      part(pack, new THREE.CapsuleGeometry(0.075, 0.1, 6, 16), c.plate, [0, 0, 0], [0, 0, 0], [1.25, 1, 0.55]);
      part(pack, new THREE.CapsuleGeometry(0.01, 0.09, 4, 8), c.glow, [0, 0.02, 0.043], [0, 0, Math.PI / 2]);
      for (const s of [-1, 1]) {
        part(pack, new THREE.CylinderGeometry(0.004, 0.006, 0.24, 8), c.joints, [s * 0.07, 0.17, 0], [0, 0, s * -0.22]);
        part(pack, ball(10), c.glow, [s * 0.097, 0.288, 0], [0, 0, 0], [0.013, 0.013, 0.013]);
      }
      chest.add(pack);
      pin('spine_03', chest);
      const head = headOf(rig);
      face(head, c);
      part(head, ball(10), c.gold, [0, -0.064, -0.094], [0, 0, 0], [0.013, 0.005, 0.01]);
      // The bob: a rounded cap, cheeks of hair and a straight fringe.
      part(head, new THREE.SphereGeometry(1, 32, 18, Math.PI * 1.5 + 0.82, Math.PI * 2 - 1.64, 0, Math.PI * 0.72), c.hair, [0, 0.012, 0.01], [0, 0, 0], [0.122, 0.142, 0.134]);
      part(head, new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), c.hair, [0, 0.014, 0.004], [-0.16, 0, 0], [0.123, 0.144, 0.142]);
      for (const s of [-1, 1]) {
        part(head, ring(0.032, 0.0085), c.joints, [s * 0.041, 0.016, -0.114], [0, s * -0.28, 0]);
        part(head, ball(16), c.glow, [s * 0.041, 0.016, -0.108], [0, s * -0.28, 0], [0.028, 0.028, 0.01]);
        // Headphones, with ears on the band.
        part(head, new THREE.CylinderGeometry(0.044, 0.05, 0.036, 22), c.plate, [s * 0.13, 0.002, 0.008], [0, 0, s * -Math.PI / 2]);
        part(head, ring(0.03, 0.006), c.glow, [s * 0.149, 0.002, 0.008], [0, Math.PI / 2, 0]);
        part(head, new THREE.ConeGeometry(0.038, 0.075, 4, 1), c.gold, [s * 0.074, 0.166, 0.008], [0, Math.PI / 4, s * -0.42], [1, 1, 0.6]);
      }
      part(head, new THREE.TorusGeometry(0.134, 0.011, 10, 30, Math.PI), c.plate, [0, 0.008, 0.008], [0, 0, 0], [1, 1.12, 1.6]);
      pin('Head', head);
      return [];
    },
  };
}

/** The illusionist: a top hat, a white half mask, a waxed moustache and a cape lined in red. */
function ace(): Costume {
  const c = dye({ joints: 0x0c0c12, plate: 0xf2ecdf, cloth: 0xa3122b, trim: 0xe8b64c, glow: 0xffd27a, skin: 0x9a6242, hair: 0x15151d });
  return {
    cloths: c, build: [0.97, 1.05], sway: 0.3, dye: outfit(0x23243a, 0x23243a, 0x191a28, 0xf2ecdf),
    dress(rig, pin) {
      limbs(rig, pin, c, 0.94, false);
      belt(rig, pin, c, false);
      const neck = rig.at('neck_01');
      const chest = groupAt(neck.clone().add(new THREE.Vector3(0, -0.2, 0.01)));
      // Shirt front, buttons, bow tie and the cape's high collar.
      part(chest, ball(24), c.plate, [0, 0.085, -0.142], [-0.06, 0, 0], [0.052, 0.13, 0.064]);
      for (let i = 0; i < 3; i++) part(chest, ball(10), c.gold, [0, 0.12 - i * 0.05, -0.204 + Math.abs(i - 1) * 0.004], [0, 0, 0], [0.0095, 0.0095, 0.007]);
      for (const s of [-1, 1]) part(chest, new THREE.ConeGeometry(0.03, 0.062, 14), c.cloth, [s * 0.036, 0.222, -0.158], [0, 0, s * Math.PI / 2], [1.25, 1.2, 0.6]);
      part(chest, ball(10), c.gold, [0, 0.222, -0.166], [0, 0, 0], [0.013, 0.013, 0.012]);
      part(chest, new THREE.CylinderGeometry(0.17, 0.098, 0.15, 28, 1, true, -1.75, 3.5), c.hair, [0, 0.262, 0.018], [0.1, 0, 0]);
      part(chest, new THREE.CylinderGeometry(0.163, 0.093, 0.145, 28, 1, true, -1.72, 3.44), c.cloth, [0, 0.262, 0.012], [0.1, 0, 0]);
      part(chest, lathe([[0.2, 0.11], [0.196, 0.16], [0.16, 0.21], [0.1, 0.24]], 28), c.hair, [0, 0, 0.026], [-0.1, 0, 0], [1.04, 1, 0.92]);
      for (const s of [-1, 1]) part(chest, ball(12), c.gold, [s * 0.075, 0.178, -0.125], [0, 0, 0], [0.018, 0.018, 0.01]);
      pin('spine_03', chest);
      const head = headOf(rig);
      face(head, c);
      eyes(head, c.joints, 0.018, 0, [0.013, 0.007, 0.01]);
      // The mask covers one side of the face, with a lens for the eye.
      part(head, new THREE.SphereGeometry(1, 24, 18, Math.PI * 1.5 - 1.12, 1.12, Math.PI * 0.25, Math.PI * 0.36), c.plate, [0, 0.008, -0.006], [0, 0, 0], [0.102, 0.132, 0.121]);
      part(head, ring(0.022, 0.0055), c.gold, [-0.04, 0.02, -0.117], [0, 0.35, 0]);
      part(head, ball(14), c.glow, [-0.04, 0.02, -0.112], [0, 0.35, 0], [0.018, 0.018, 0.008]);
      for (const s of [-1, 1]) part(head, new THREE.TorusGeometry(0.021, 0.0062, 8, 14, Math.PI * 0.85), c.hair, [s * 0.021, -0.038, -0.108], [0, s * -0.2, s > 0 ? Math.PI * 1.05 : Math.PI * 1.1]);
      part(head, ball(), c.hair, [0, 0.032, 0.026], [0, 0, 0], [0.099, 0.108, 0.1]);
      const hat = new THREE.Group();
      hat.position.set(0.006, 0.1, 0.004);
      hat.rotation.set(0.1, 0, -0.1);
      part(hat, lathe([[0.001, 0.215], [0.108, 0.213], [0.114, 0.205], [0.1, 0.1], [0.1, 0.012], [0.118, 0], [0.168, 0.008], [0.182, 0.026], [0.176, 0.018], [0.11, -0.012], [0.098, -0.03]], 34), c.hair, [0, 0, 0], [0, 0, 0], [1, 1, 1.1]);
      part(hat, lathe([[0.1025, 0.012], [0.1025, 0.05]], 32), c.cloth, [0, 0, 0], [0, 0, 0], [1, 1, 1.1]);
      part(hat, new THREE.CapsuleGeometry(0.004, 0.056, 3, 8), c.gold, [0.075, 0.06, -0.083], [0, 0.7, -0.2]);
      head.add(hat);
      pin('Head', head);
      const lining = (joint: THREE.Object3D, i: number): void => {
        const cut = clothGeometry(0.36 + i * 0.045, 0.405 + i * 0.045, 0.185);
        part(joint, cut, c.hair, [0, 0, 0.004]);
        part(joint, cut, c.cloth, [0, 0, -0.006], [0, 0, 0], [0.98, 1, 1]);
      };
      return trail(rig, pin, 'spine_03', neck.add(new THREE.Vector3(0, 0.01, 0.105)), 5, 0.175, lining);
    },
  };
}

export const COSTUMES: Record<CrewId, () => Costume> = { shade, ruby, titan, pixel, ace };
