/**
 * The player character. It uses the engine's third-person pawn and mannequin animations, but hides the mannequin and
 * hangs a voxel thief on its bones: hood, violet visor, gold-trimmed suit, scarf, and a loot sack that grows with the haul.
 * It is a character of its own rather than the player's avatar, because the game needs a masked thief you can recognise.
 */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { PLAYER } from './core/tuning.js';
import { COLOR } from './view/museum.js';
import { createMaterials, Voxels } from './view/voxels.js';

import type { Materials } from './view/voxels.js';

const FEET = 0.9;             // pawn origin above the floor
const CAMERA_DISTANCE = 4.6;
const SUIT = 0x1d1929;
const SUIT_LIGHT = 0x3a3350;

@ENGINE.GameClass()
export class ThiefPawn extends ENGINE.CharacterPawn {
  private sack: THREE.Object3D | null = null;
  private scarf: THREE.Object3D[] = [];
  private load = 0;
  private clock = 0;
  private stepDistance = 0;
  private readonly lastPosition = new THREE.Vector3();
  private readonly cameraPosition = new THREE.Vector3();
  private readonly chest = new THREE.Vector3();
  /** Called on each footfall; `heavy` runs from 0 to 1 with speed. */
  public onFootstep: ((speed: number) => void) | null = null;

  public override initialize(options?: ENGINE.CharacterPawnOptions): void {
    super.initialize({ ...options, useAvatarAppearance: false });
    this.cameraMaxDistance = 7;
    this.cameraMinDistance = 2.2;
    this.cameraMinPitchDegrees = -62;
    this.cameraMaxPitchDegrees = 22;
    this.cameraCollisionBuffer = 0.25;
  }

  protected override getInitialCameraPositions(): { pivotPosition: THREE.Vector3; cameraPosition: THREE.Vector3 } {
    const pivotPosition = new THREE.Vector3(0, 0.75, 0);
    const cameraPosition = pivotPosition.clone().add(new THREE.Vector3(0, 0.42, 1).setLength(CAMERA_DISTANCE));
    return { pivotPosition, cameraPosition };
  }

  protected override createMovementNode(): ENGINE.BasePawnMovementNode {
    return ENGINE.CharacterMovementNode.create({
      name: 'MovementNode', maxSpeed: PLAYER.walkSpeed, jumpSpeed: 10.5, maxMidAirJumps: 0, decelerationLambda: 18,
    });
  }

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    const body = this.visualNode;
    if (body instanceof ENGINE.ModelMeshNode) {
      void body.whenLoaded().then(loaded => { if (loaded) this.dress(body); });
    }
    this.getWorldPosition(this.lastPosition);
    return true;
  }

  public get feetHeight(): number { return Math.max(0, this.position.y - FEET); }

  public get movement(): ENGINE.CharacterMovementNode | null {
    return this.movementNode instanceof ENGINE.CharacterMovementNode ? this.movementNode : null;
  }

  /** Share of the bag in use, 0 to 1. The sack on the thief's back swells with it. */
  public setLoad(load: number): void { this.load = load; }

  /** Turns the camera back to its starting angle behind the thief. */
  public resetCamera(): void {
    if (this.cameraPivot) this.cameraPivot.rotation.set(-Math.atan2(0.42, 1), 0, 0);
    if (this.springArm) this.springArm.armLength = CAMERA_DISTANCE;
  }

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    this.clock += dt;
    this.clearView();
    if (this.sack) {
      const wanted = this.load <= 0 ? 0.001 : 0.62 + this.load * 0.75;
      this.sack.scale.setScalar(this.sack.scale.x + (wanted - this.sack.scale.x) * Math.min(1, dt * 7));
      this.sack.visible = this.sack.scale.x > 0.05;
    }
    const position = this.position;
    const travelled = Math.hypot(position.x - this.lastPosition.x, position.z - this.lastPosition.z);
    const speed = dt > 0 ? travelled / dt : 0;
    this.lastPosition.copy(position);
    this.scarf.forEach((part, i) => {
      part.rotation.x = -0.25 - Math.min(1.1, speed * 0.16) * (i === 0 ? 1 : 0.35) + Math.sin(this.clock * (4 + speed) - i * 0.9) * 0.1;
      part.rotation.z = Math.sin(this.clock * 3 - i) * 0.08;
    });
    if (speed > 20) return; // a teleport, not a stride
    if (this.movement?.isGrounded) this.stepDistance += travelled;
    if (this.stepDistance > 1.35 + speed * 0.09) {
      this.stepDistance = 0;
      this.onFootstep?.(speed);
    }
  }

  /** With a wall close behind, the camera has nowhere to go but into the thief. Hide the thief rather than fill the screen with a hood. */
  private clearView(): void {
    const camera = this.getCamera();
    if (!camera || !this.visualNode) return;
    const distance = camera.getWorldPosition(this.cameraPosition).distanceTo(this.getWorldPosition(this.chest));
    this.visualNode.visible = distance > (this.visualNode.visible ? 1.35 : 1.55);
  }

  private dress(body: ENGINE.ModelMeshNode): void {
    const bones = new Map<string, THREE.Object3D>();
    this.updateWorldMatrix(true, true);
    body.traverse(child => {
      if (child instanceof THREE.Mesh) child.visible = false;
      if (child instanceof THREE.Bone) bones.set(child.name, child);
    });
    const toPawn = new THREE.Matrix4().copy(this.matrixWorld).invert();
    const at = (name: string): THREE.Vector3 | null => {
      const bone = bones.get(name);
      return bone ? new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toPawn) : null;
    };
    const materials = createMaterials();

    /** Fixes an object, placed in the pawn's space, to a bone so it follows the animation. */
    const pin = (name: string, object: THREE.Object3D): void => {
      const bone = bones.get(name);
      if (!bone) return;
      object.updateMatrix();
      const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(this.matrixWorld).multiply(object.matrix);
      local.decompose(object.position, object.quaternion, object.scale);
      bone.add(object);
    };

    /** A limb segment from one bone to the next, with a darker joint and an optional gold cuff. */
    const limb = (from: string, to: string, w: number, d: number, hex: number, cuff: boolean): void => {
      const a = at(from);
      const b = at(to);
      if (!a || !b) return;
      const length = a.distanceTo(b);
      const v = new Voxels().box('matte', 0, 0, 0, w, length * 0.96, d, hex);
      if (cuff) v.box('gold', 0, length * 0.34, 0, w * 1.16, 0.035, d * 1.16, COLOR.gold);
      const mesh = v.build(materials);
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      pin(from, mesh);
    };
    for (const side of ['l', 'r']) {
      limb(`upperarm_${side}`, `lowerarm_${side}`, 0.15, 0.16, SUIT, false);
      limb(`lowerarm_${side}`, `hand_${side}`, 0.13, 0.13, SUIT_LIGHT, true);
      limb(`thigh_${side}`, `calf_${side}`, 0.19, 0.2, SUIT, false);
      limb(`calf_${side}`, `foot_${side}`, 0.16, 0.17, SUIT_LIGHT, true);
      const hand = at(`hand_${side}`);
      if (hand) pin(`hand_${side}`, placed(new Voxels().box('matte', 0, 0, 0, 0.12, 0.15, 0.12, 0x0a0910).build(materials), hand));
      const foot = at(`foot_${side}`);
      if (foot) {
        const boot = new Voxels().box('matte', 0, -0.01, -0.06, 0.16, 0.12, 0.3, 0x0a0910).box('glow', 0, -0.06, -0.06, 0.17, 0.025, 0.31, COLOR.violet, 1.6);
        pin(`foot_${side}`, placed(boot.build(materials), foot));
      }
    }

    const pelvis = at('pelvis');
    const neck = at('neck_01');
    if (pelvis && neck) {
      const height = neck.y - pelvis.y;
      const belt = new Voxels().box('matte', 0, 0, 0, 0.36, 0.2, 0.25, SUIT).box('gold', 0, 0.09, 0, 0.38, 0.05, 0.27, COLOR.gold).box('glow', 0, 0.09, -0.14, 0.08, 0.07, 0.02, COLOR.violet, 2);
      pin('pelvis', placed(belt.build(materials), pelvis));
      const chest = new Voxels()
        .box('matte', 0, height * 0.3, 0, 0.33, height * 0.42, 0.22, SUIT).box('matte', 0, height * 0.7, 0, 0.44, height * 0.5, 0.27, SUIT_LIGHT)
        .box('gold', 0.09, height * 0.62, -0.14, 0.045, height * 0.62, 0.02, COLOR.gold, 1, [0, 0, 0.5]) // a sash across the chest
        .box('matte', 0, height * 0.99, 0, 0.36, 0.09, 0.27, 0x5a25c4);                                  // the scarf's collar
      const spine = ['spine_03', 'spine_02', 'spine_01'].find(name => bones.has(name)) ?? 'pelvis';
      pin(spine, placed(chest.build(materials), pelvis));

      // Two tails of violet scarf that lift when the thief runs.
      let parent: THREE.Object3D | null = null;
      for (let i = 0; i < 3; i++) {
        const joint = new THREE.Group();
        joint.add(new Voxels().box('matte', 0, -0.12, 0.02, 0.17 - i * 0.03, 0.25, 0.035, i % 2 ? 0x7b3df0 : 0x5a25c4).build(materials));
        if (parent) {
          joint.position.y = -0.23;
          parent.add(joint);
        } else {
          joint.position.set(-0.07, neck.y, 0.17);
          const holder = new THREE.Group();
          holder.position.copy(joint.position);
          joint.position.set(0, 0, 0);
          holder.add(joint);
          pin(spine, holder);
        }
        this.scarf.push(joint);
        parent = joint;
      }

      const sack = buildSack(materials);
      const hold = new THREE.Group();
      hold.position.set(0.05, pelvis.y + height * 0.45, 0.2);
      hold.add(sack);
      pin(spine, hold);
      sack.scale.setScalar(0.001);
      this.sack = sack;
    }

    const head = at('Head') ?? at('head');
    if (head) {
      const v = new Voxels()
        .box('matte', 0, 0.1, 0.01, 0.27, 0.28, 0.27, 0x0a0910)                                        // face mask
        .box('matte', 0, 0.25, 0.03, 0.33, 0.1, 0.33, SUIT_LIGHT).box('matte', 0, 0.32, 0.07, 0.22, 0.07, 0.24, SUIT_LIGHT)
        .box('matte', 0, 0.36, 0.14, 0.11, 0.06, 0.15, SUIT)                                           // the hood's peak
        .box('matte', 0, 0.1, 0.15, 0.33, 0.3, 0.08, SUIT)
        .box('glow', 0, 0.13, -0.135, 0.23, 0.05, 0.02, COLOR.violet, 3)                               // visor
        .box('gold', 0, 0.205, -0.142, 0.33, 0.025, 0.03, COLOR.gold);
      for (const s of [-1, 1]) v.box('matte', s * 0.15, 0.1, 0.03, 0.05, 0.3, 0.3, SUIT_LIGHT);
      pin(bones.has('Head') ? 'Head' : 'head', placed(v.build(materials), head));
    }
  }
}

function placed(object: THREE.Object3D, position: THREE.Vector3): THREE.Object3D {
  object.position.copy(position);
  return object;
}

function buildSack(materials: Materials): THREE.Object3D {
  const v = new Voxels()
    .box('matte', 0, -0.05, 0.12, 0.42, 0.36, 0.3, 0x3a2b20).box('matte', 0, -0.05, 0.12, 0.34, 0.46, 0.24, 0x46352a).box('matte', 0, -0.05, 0.14, 0.34, 0.28, 0.36, 0x46352a)
    .box('gold', 0, 0.2, 0.12, 0.2, 0.05, 0.2, COLOR.gold).box('matte', 0, 0.26, 0.12, 0.17, 0.09, 0.17, 0x3a2b20)
    .box('gold', 0.08, 0.31, 0.1, 0.1, 0.1, 0.06, COLOR.gold, 1, [0.4, 0.3, 0.5]).box('gold', -0.06, 0.32, 0.14, 0.12, 0.08, 0.08, COLOR.paleGold, 1, [0.2, 0.8, 0.2])
    .box('glow', 0, -0.05, 0.33, 0.12, 0.12, 0.02, COLOR.violet, 1.5, [0, 0, Math.PI / 4]);
  return v.build(materials);
}
