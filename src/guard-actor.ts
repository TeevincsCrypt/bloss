/**
 * The body of a guard: the engine's mannequin in a uniform, walking, running and standing with the engine's clips.
 * It only shows what the rules in `core/guards.ts` decide. Guards are characters of the game, so they never wear an avatar.
 */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { COLOR } from './view/palette.js';
import { lathe, Rig } from './view/tailor.js';
import { dressGuard } from './view/uniforms.js';

import type { GuardState } from './core/guards.js';
import type { Uniform } from './core/layout.js';
import type { DressedGuard } from './view/uniforms.js';

const MODEL_YAW = Math.PI;      // the mannequin is built facing +z
const SEEN_FROM = 34;           // m: further away than this a guard is not drawn
const STRIDE = { Walk: 1.5, Run: 4.3 };   // m/s the clips were made for
type Clip = 'Idle' | 'Walk' | 'Run';

@ENGINE.GameClass()
export class GuardActor extends ENGINE.SceneNode {
  private body: ENGINE.ModelMeshNode | null = null;
  private rig: Rig | null = null;
  private readonly wardrobe = new Map<Uniform, DressedGuard>();
  private wearing: Uniform | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<Clip, THREE.AnimationAction>();
  private readonly cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  private readonly lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe9b8).multiplyScalar(3) }));
  private readonly alert = new THREE.Group();
  private readonly alertPaint = new THREE.MeshBasicMaterial();
  private guard: GuardState | null = null;
  private readonly last = new THREE.Vector3();
  private speed = 0;
  private strideLeft = 0;
  private arm = 0;
  private time = 0;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly swing = new THREE.Quaternion();
  private readonly world = new THREE.Quaternion();
  private readonly parentTurn = new THREE.Quaternion();
  /** Called on each footfall with how hard it lands. */
  public onFootstep: ((running: boolean) => void) | null = null;

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    const body = ENGINE.ModelMeshNode.create({ name: 'GuardBody', modelUrl: ENGINE.DEFAULT_CHARACTER_MODEL_URL, physicsOptions: { enabled: false } });
    body.rotation.y = MODEL_YAW;
    this.body = body;
    this.visible = false;
    this.add(body);
    void body.whenLoaded().then(loaded => { if (loaded && this.getWorld()) this.stitch(body); });
    const mark = new THREE.Mesh(lathe([[0.001, 0.02], [0.03, 0.05], [0.052, 0.27], [0.03, 0.31], [0.001, 0.32]], 12), this.alertPaint);
    this.alert.add(mark, new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8).translate(0, -0.04, 0), this.alertPaint));
    this.alert.visible = false;
    this.add(this.alert);
    return true;
  }

  /** Which guard this body stands in for, or nobody. */
  public play(guard: GuardState | null): void {
    if (guard === this.guard) return;
    this.guard = guard;
    if (!guard) {
      this.visible = false;
      return;
    }
    this.last.set(guard.position.x, 0, guard.position.z);
    this.speed = 0;
    this.wear(guard.def.uniform);
  }

  private stitch(body: ENGINE.ModelMeshNode): void {
    // The body is dyed to match its uniform, so it needs a copy of the shape of its own: the thief uses the same model.
    body.traverse(child => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      child.geometry = (child.geometry as THREE.BufferGeometry).clone();
      child.castShadow = false;
    });
    this.rig = new Rig(body, this);
    for (const skin of this.rig.skins) skin.material = this.cloth;
    this.mixer = new THREE.AnimationMixer(body);
    for (const name of ['Idle', 'Walk', 'Run'] as const) {
      const source = body.getAnimations().find(clip => clip.name === name);
      if (!source) continue;
      const clip = source.clone();
      // The rules move the guard, so the clip must not.
      clip.tracks = clip.tracks.filter(track => track.name !== 'root.position');
      const action = this.mixer.clipAction(clip);
      action.play();
      action.setEffectiveWeight(name === 'Idle' ? 1 : 0);
      this.actions.set(name, action);
    }
    if (this.guard) this.wear(this.guard.def.uniform);
  }

  private wear(uniform: Uniform): void {
    const { rig } = this;
    if (!rig || this.wearing === uniform) return;
    this.wearing = uniform;
    if (!this.wardrobe.has(uniform)) this.wardrobe.set(uniform, dressGuard(rig, uniform));
    for (const [other, { pieces }] of this.wardrobe) for (const piece of pieces) piece.visible = other === uniform;
    const { dye, build, pieces } = this.wardrobe.get(uniform)!;
    rig.paint(dye);
    this.body?.scale.set(build[0], build[1], build[0]);
    const torch = pieces[pieces.length - 1];
    this.lens.position.set(0, 0.122, 0);
    torch.add(this.lens);
  }

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    const { guard, rig, mixer } = this;
    if (!guard || !rig || !mixer || dt <= 0) return;
    this.time += dt;
    const { x, z } = guard.position;
    const moved = Math.hypot(x - this.last.x, z - this.last.z);
    this.last.set(x, 0, z);
    this.position.set(x, 0, z);
    this.rotation.y = guard.yaw + Math.PI;
    const camera = this.getWorld()?.getActiveCamera();
    this.visible = !camera || camera.getWorldPosition(this.from).distanceTo(this.position) < SEEN_FROM;
    if (!this.visible) return;
    this.speed += (Math.min(8, moved / dt) - this.speed) * Math.min(1, dt * 9);
    const { speed } = this;
    const run = Math.min(1, Math.max(0, (speed - 2) / 1.4));
    const walk = Math.min(1, speed / 0.9) * (1 - run);
    this.blend('Run', run, speed / STRIDE.Run);
    this.blend('Walk', walk, speed / STRIDE.Walk);
    this.blend('Idle', Math.max(0, 1 - run - walk), 1);
    mixer.update(dt);

    // The torch arm stays up, whatever the legs do, except while catching breath.
    const tired = guard.mode === 'winded';
    this.arm += ((tired ? 0 : 1) - this.arm) * Math.min(1, dt * 7);
    this.updateWorldMatrix(true, true);
    this.aim(rig.bone('upperarm_r'), rig.bone('lowerarm_r'), 0.3, -0.92, 0.32);
    this.aim(rig.bone('lowerarm_r'), rig.bone('hand_r'), -0.06, 0.02, 1);
    this.aim(rig.bone('hand_r'), rig.bone('middle_01_r'), -0.06, -0.08, 1);
    this.lens.visible = !tired;

    this.strideLeft -= moved;
    if (this.strideLeft <= 0 && speed > 0.4) {
      this.strideLeft = speed > 2.4 ? 1.35 : 0.8;
      this.onFootstep?.(speed > 2.4);
    }

    const shout = guard.mode === 'alert' || guard.mode === 'chase';
    this.alert.visible = shout || guard.mode === 'look';
    this.alertPaint.color.setHex(shout ? COLOR.red : COLOR.amber).multiplyScalar(2);
    this.alert.position.set(0, 2.12 + Math.sin(this.time * 9) * 0.03, 0);
    this.alert.scale.setScalar(guard.mode === 'alert' ? 1.35 : 1);
  }

  private blend(name: Clip, weight: number, rate: number): void {
    const action = this.actions.get(name);
    if (!action) return;
    action.setEffectiveWeight(weight);
    action.setEffectiveTimeScale(Math.max(0.3, rate));
  }

  /** Turns a bone so that the next one lies in a direction given as right, up and ahead of the guard. */
  private aim(bone: THREE.Object3D, next: THREE.Object3D, right: number, up: number, ahead: number): void {
    const { from, to, guard, swing, world, parentTurn } = this;
    bone.getWorldPosition(to);
    next.getWorldPosition(from).sub(to).normalize();
    const yaw = guard!.yaw;
    to.set(Math.sin(yaw) * ahead - Math.cos(yaw) * right, up, Math.cos(yaw) * ahead + Math.sin(yaw) * right).normalize();
    swing.setFromUnitVectors(from, to);
    bone.getWorldQuaternion(world).premultiply(swing);
    bone.parent!.getWorldQuaternion(parentTurn).invert();
    bone.quaternion.slerp(parentTurn.multiply(world), this.arm);
    bone.updateWorldMatrix(false, true);
  }
}
