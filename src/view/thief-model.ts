/** Dresses the engine's mannequin as the thief: fitted suit, sculpted hood, glowing visor, curved guards, scarf and loot sack. Forward is -z. */
import * as THREE from 'three';

import { COLOR } from './palette.js';

export interface ThiefLook {
  sack: THREE.Object3D;
  /** Scarf joints from the neck down. */
  scarf: THREE.Object3D[];
}

const SUIT = 0x372f56;
const JOINTS = 0x0e0b16;
const PLATE = 0x66559a;
const CLOTH = 0x6a2fe0;

function createLookMaterials(): Record<'suit' | 'joints' | 'plate' | 'cloth' | 'gold' | 'glow' | 'leather', THREE.Material> {
  return {
    suit: new THREE.MeshStandardMaterial({ color: SUIT, roughness: 0.5, metalness: 0.15 }),
    joints: new THREE.MeshStandardMaterial({ color: JOINTS, roughness: 0.85 }),
    plate: new THREE.MeshStandardMaterial({ color: PLATE, roughness: 0.36, metalness: 0.5 }),
    cloth: new THREE.MeshStandardMaterial({ color: CLOTH, roughness: 0.85, emissive: 0x2a0d70, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
    gold: new THREE.MeshStandardMaterial({ color: COLOR.gold, roughness: 0.3, metalness: 0.6, emissive: 0x6b4000, emissiveIntensity: 0.7 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.violet).multiplyScalar(2.6) }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5b3b28, roughness: 0.8, side: THREE.DoubleSide }),
  };
}

type Vec = [number, number, number];

function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: Vec = [0, 0, 0], rotation: Vec = [0, 0, 0], scale: Vec = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

const lathe = (points: [number, number][], segments = 20): THREE.LatheGeometry => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** A hood: a sphere open at the face, drawn back to a soft point. */
function hoodGeometry(): THREE.BufferGeometry {
  const opening = 0.95;
  const geometry = new THREE.SphereGeometry(1, 28, 18, Math.PI * 1.5 + opening, Math.PI * 2 - opening * 2, 0, Math.PI * 0.8);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const back = Math.max(0, z) * Math.max(0, y + 0.1);
    const brow = Math.max(0, -z) * Math.max(0, y);
    position.setXYZ(i, x * (1 - back * 0.45), y + back * 0.22, z + back * 0.55 - brow * 0.28);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** One length of scarf, curved across its width and narrowing towards `bottom`. */
function clothGeometry(top: number, bottom: number, length: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, length, 6, 3);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) - length / 2;
    const width = top + (bottom - top) * (-y / length);
    position.setXYZ(i, x * width, y, Math.cos(x * Math.PI) * width * 0.22);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** `body` must stand in its unturned pose, and `space` is the pawn that carries it. */
export function dressThief(body: THREE.Object3D, space: THREE.Object3D): ThiefLook {
  const look = createLookMaterials();
  const bones = new Map<string, THREE.Object3D>();
  space.updateWorldMatrix(true, true);
  body.traverse(child => {
    if (child instanceof THREE.Bone) bones.set(child.name, child);
    if (child instanceof THREE.SkinnedMesh) child.material = child.name.endsWith('_2') ? look.joints : look.suit;
  });
  const toSpace = new THREE.Matrix4().copy(space.matrixWorld).invert();
  const at = (name: string): THREE.Vector3 => {
    const bone = bones.get(name);
    if (!bone) throw new Error(`The mannequin has no bone called ${name}`);
    return new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toSpace);
  };
  /** Fixes an object, placed in the pawn's space, to a bone so it follows the animation. */
  const pin = (name: string, object: THREE.Object3D): void => {
    const bone = bones.get(name)!;
    object.updateMatrix();
    const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(space.matrixWorld).multiply(object.matrix);
    local.decompose(object.position, object.quaternion, object.scale);
    bone.add(object);
  };
  const group = (position: THREE.Vector3): THREE.Group => {
    const g = new THREE.Group();
    g.position.copy(position);
    return g;
  };
  /** A group between two bones with +y running from the first to the second. */
  const along = (from: string, to: string, share: number): THREE.Group => {
    const a = at(from);
    const b = at(to);
    const g = group(a.clone().lerp(b, share));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return g;
  };

  for (const side of ['l', 'r']) {
    const shoulder = along(`upperarm_${side}`, `lowerarm_${side}`, 0.16);
    part(shoulder, new THREE.SphereGeometry(0.108, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), look.plate, [0, 0.02, 0], [Math.PI, 0, 0], [1, 1.25, 1]);
    part(shoulder, new THREE.TorusGeometry(0.105, 0.008, 8, 24), look.gold, [0, 0.025, 0], [Math.PI / 2, 0, 0]);
    pin(`upperarm_${side}`, shoulder);

    const bracer = along(`lowerarm_${side}`, `hand_${side}`, 0.55);
    part(bracer, lathe([[0.063, -0.09], [0.066, -0.05], [0.054, 0.05], [0.05, 0.085]]), look.plate);
    part(bracer, new THREE.TorusGeometry(0.064, 0.007, 8, 20), look.gold, [0, -0.09, 0], [Math.PI / 2, 0, 0]);
    part(bracer, new THREE.TorusGeometry(0.054, 0.006, 8, 20), look.glow, [0, 0.05, 0], [Math.PI / 2, 0, 0]);
    pin(`lowerarm_${side}`, bracer);

    const greave = along(`calf_${side}`, `foot_${side}`, 0.5);
    part(greave, lathe([[0.07, -0.13], [0.084, -0.08], [0.074, 0.04], [0.06, 0.15]]), look.plate);
    part(greave, new THREE.TorusGeometry(0.073, 0.008, 8, 22), look.gold, [0, -0.13, 0], [Math.PI / 2, 0, 0]);
    pin(`calf_${side}`, greave);

    const ankle = at(`foot_${side}`);
    const ball = at(`ball_${side}`);
    const boot = group(ankle.clone().lerp(ball, 0.45).setY(ball.y));
    boot.rotation.y = Math.atan2(ankle.x - ball.x, ankle.z - ball.z);
    part(boot, new THREE.SphereGeometry(1, 16, 10), look.joints, [0, 0.026, -0.02], [0, 0, 0], [0.056, 0.048, 0.14]);
    part(boot, new THREE.TorusGeometry(1, 0.075, 6, 26), look.glow, [0, 0, -0.02], [Math.PI / 2, 0, 0], [0.056, 0.14, 0.1]);
    pin(`foot_${side}`, boot);
  }

  const pelvis = at('pelvis');
  const neck = at('neck_01');
  const belt = group(pelvis.clone().add(new THREE.Vector3(0, 0.075, -0.035)));
  part(belt, new THREE.TorusGeometry(0.143, 0.016, 10, 32), look.leather, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 0.76, 1.6]);
  part(belt, new THREE.CylinderGeometry(0.04, 0.04, 0.02, 6), look.gold, [0, 0, -0.124], [Math.PI / 2, 0, 0]);
  part(belt, new THREE.OctahedronGeometry(0.02), look.glow, [0, 0, -0.137]);
  for (const x of [-0.125, 0.125]) part(belt, new THREE.CapsuleGeometry(0.028, 0.035, 4, 10), look.leather, [x * 0.92, -0.03, -0.075]);
  pin('pelvis', belt);

  const chest = group(neck.clone().add(new THREE.Vector3(0, -0.2, 0.01)));
  // The cowl lies over the shoulders and the scarf wraps the neck above it.
  part(chest, lathe([[0.205, 0.12], [0.2, 0.165], [0.165, 0.215], [0.12, 0.245], [0.085, 0.28]], 28), look.cloth, [0, 0.012, 0.022], [-0.1, 0, 0], [1.06, 1, 0.98]);
  part(chest, new THREE.TorusGeometry(0.088, 0.034, 10, 24), look.cloth, [0, 0.235, 0], [Math.PI / 2 + 0.12, 0, 0]);
  pin('spine_03', chest);

  const scarf: THREE.Object3D[] = [];
  const knot = group(neck.clone().add(new THREE.Vector3(-0.05, 0.03, 0.1)));
  let parent: THREE.Object3D = knot;
  for (let i = 0; i < 5; i++) {
    const joint = new THREE.Group();
    joint.position.y = i === 0 ? 0 : -0.125;
    part(joint, clothGeometry(0.15 - i * 0.014, 0.136 - i * 0.014, 0.135), look.cloth);
    parent.add(joint);
    scarf.push(joint);
    parent = joint;
  }
  pin('spine_03', knot);

  const head = group(at('Head').add(new THREE.Vector3(0, 0.1, -0.012)));
  part(head, hoodGeometry(), look.suit, [0, 0.005, 0.012], [0, 0, 0], [0.128, 0.162, 0.142]).material = Object.assign(look.suit.clone(), { side: THREE.DoubleSide });
  // The visor is a band of light wrapped round the eyes, edged in gold.
  part(head, new THREE.CylinderGeometry(0.1, 0.098, 0.026, 24, 1, true, Math.PI - 0.95, 1.9), look.glow, [0, 0.012, -0.012], [0, 0, 0], [1, 1, 1.2]).material = Object.assign(look.glow.clone(), { side: THREE.DoubleSide });
  part(head, new THREE.SphereGeometry(1, 20, 14), look.joints, [0, -0.005, -0.006], [0, 0, 0], [0.095, 0.135, 0.112]);
  pin('Head', head);

  const hold = group(new THREE.Vector3(0.05, pelvis.y + (neck.y - pelvis.y) * 0.5, 0.21));
  const sack = buildSack(look);
  sack.scale.setScalar(0.001);
  hold.add(sack);
  pin('spine_02', hold);
  return { sack, scarf };
}

function buildSack(look: ReturnType<typeof createLookMaterials>): THREE.Object3D {
  const sack = new THREE.Group();
  const bag = new THREE.Group();
  bag.position.set(0, -0.04, 0.1);
  bag.rotation.z = -0.12;
  sack.add(bag);
  part(bag, lathe([[0.001, -0.23], [0.11, -0.22], [0.185, -0.15], [0.205, -0.04], [0.17, 0.08], [0.095, 0.17], [0.06, 0.2], [0.09, 0.25], [0.105, 0.275]], 22), look.leather, [0, 0, 0], [0, 0, 0], [1, 1, 0.86]);
  part(bag, new THREE.TorusGeometry(0.066, 0.015, 8, 20), look.gold, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
  // Loot poking out of the neck.
  part(bag, new THREE.CylinderGeometry(0.055, 0.055, 0.016, 18), look.gold, [0.035, 0.29, 0], [1.2, 0.3, 0.4]);
  part(bag, new THREE.CylinderGeometry(0.048, 0.048, 0.016, 18), look.gold, [-0.045, 0.285, 0.02], [1.4, -0.5, -0.5]);
  part(bag, new THREE.OctahedronGeometry(0.042), look.glow, [0, 0.31, -0.03], [0.2, 0.4, 0]);
  part(bag, new THREE.CylinderGeometry(0.05, 0.05, 0.012, 4), look.glow, [0, -0.03, 0.178], [Math.PI / 2, 0, 0]);
  return sack;
}
