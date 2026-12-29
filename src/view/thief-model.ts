/** Dresses the engine's mannequin as whichever thief the player picks, and keeps the outfits already made. */
import * as THREE from 'three';

import { COSTUMES } from './costumes.js';
import { groupAt, lathe, part, Rig } from './tailor.js';

import type { CrewId } from '../core/crew.js';
import type { Cloths, Costume } from './costumes.js';

export interface ThiefLook {
  sack: THREE.Object3D;
  /** Joints of whatever flows behind the thief, from the top down: a scarf, a ponytail or a cape. */
  scarf: THREE.Object3D[];
  /** Width and height compared with the mannequin. */
  build: [width: number, height: number];
  sway: number;
}

interface Outfit { look: ThiefLook; pieces: THREE.Object3D[]; cloths: Cloths; dye: Costume['dye'] }

export class Wardrobe {
  private readonly rig: Rig;
  private readonly made = new Map<CrewId, Outfit>();

  constructor(body: THREE.Object3D, space: THREE.Object3D) {
    this.rig = new Rig(body, space);
  }

  public wear(id: CrewId): ThiefLook {
    const outfit = this.made.get(id) ?? this.make(id);
    for (const [other, { pieces }] of this.made) for (const piece of pieces) piece.visible = other === id;
    this.rig.paint(outfit.dye);
    for (const skin of this.rig.skins) skin.material = skin.name.endsWith('_2') ? outfit.cloths.joints : outfit.cloths.suit;
    return outfit.look;
  }

  private make(id: CrewId): Outfit {
    const { rig } = this;
    const { cloths, build, sway = 1, dye, dress } = COSTUMES[id]();
    const pieces: THREE.Object3D[] = [];
    const pin = (bone: string, piece: THREE.Object3D): void => {
      rig.pin(bone, piece);
      pieces.push(piece);
    };
    const scarf = dress(rig, pin);
    const pelvis = rig.at('pelvis');
    const hold = groupAt(new THREE.Vector3(0.05, pelvis.y + (rig.at('neck_01').y - pelvis.y) * 0.5, 0.21));
    const sack = buildSack(cloths);
    sack.scale.setScalar(0.001);
    hold.add(sack);
    pin('spine_02', hold);
    const outfit = { look: { sack, scarf, build, sway }, pieces, cloths, dye };
    this.made.set(id, outfit);
    return outfit;
  }
}

function buildSack(look: Cloths): THREE.Object3D {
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
