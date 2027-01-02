/** The film camera: plays a list of shots, or circles the thief behind the result card. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { ThiefPawn } from './thief.js';

import type { Room } from './core/layout.js';
import type { Shot } from './cinematics.js';

const FOV = 58;
const WALL_GAP = 0.35;   // how close the player's camera comes to a wall
const ease = (t: number): number => t * t * (3 - 2 * t);

@ENGINE.GameClass()
export class CinemaCamera extends ENGINE.ViewTargetCameraNode {
  /** The room the thief starts in. The player's camera shortens its arm only once it is live, so the last shot works that out here. */
  public startRoom: Room | null = null;
  private shots: Shot[] = [];
  private index = 0;
  private clock = 0;
  private looping = false;
  private orbiting = false;
  private aim: { from: THREE.Vector3; look: THREE.Vector3; fov: number } | null = null;
  private onShot: ((shot: Shot) => void) | null = null;
  private onDone: (() => void) | null = null;
  private readonly look = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();

  public override initialize(options?: ENGINE.ViewTargetCameraNodeOptions): void {
    super.initialize({ fov: FOV, near: 0.1, far: 420, ...options });
  }

  /** Plays the shots in order. A looping list never finishes; any other hands over to `onDone` once. */
  public run(shots: Shot[], onShot: (shot: Shot) => void, onDone: (() => void) | null = null): void {
    this.shots = shots;
    this.aim = null;
    this.index = 0;
    this.clock = 0;
    this.orbiting = false;
    this.looping = onDone === null;
    this.onShot = onShot;
    this.onDone = onDone;
    this.setActive(true);
    this.cut();
  }

  public orbit(): void {
    this.stop();
    this.orbiting = true;
    this.clock = 0;
    this.setActive(true);
    this.place();
  }

  /** Glides to a view and stays there. The first one is a cut. */
  public glide(from: THREE.Vector3, look: THREE.Vector3, fov: number): void {
    const cut = this.aim === null;
    if (cut) this.stop();
    this.aim = { from, look, fov };
    if (cut) {
      this.position.copy(from);
      this.look.copy(look);
      this.setActive(true);
    }
  }

  public stop(): void {
    this.shots = [];
    this.onDone = null;
    this.orbiting = false;
    this.aim = null;
    this.setActive(false);
  }

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    this.clock += dt;
    if (this.aim) {
      const ease = 1 - Math.exp(-dt * 5.5);
      this.position.lerp(this.aim.from, ease);
      this.look.lerp(this.aim.look, ease);
      const camera = this.getCamera();
      this.lens(camera, this.aim.fov);
      camera.rotation.set(0, 0, 0);
      camera.lookAt(this.look);
      return;
    }
    const shot = this.shots[this.index];
    if (shot && this.clock >= shot.seconds) {
      this.clock -= shot.seconds;
      this.index++;
      if (this.index >= this.shots.length) {
        if (!this.looping) {
          const done = this.onDone;
          this.stop();
          done?.();
          return;
        }
        this.index = 0;
      }
      this.cut();
      return;
    }
    this.place();
  }

  private cut(): void {
    this.onShot?.(this.shots[this.index]);
    this.place();
  }

  private place(): void {
    const camera = this.getCamera();
    const pawn = this.orbiting || this.shots[this.index]?.settle ? this.getWorld()?.getRootNodes(ThiefPawn)[0] : undefined;
    if (this.orbiting) {
      if (!pawn) return;
      const angle = pawn.rotation.y + Math.PI + 0.5 + this.clock * 0.12;
      this.look.copy(pawn.position).y += 0.3;
      this.position.set(this.look.x + Math.sin(angle) * 2.4, this.look.y + 0.7, this.look.z + Math.cos(angle) * 2.4);
      this.lens(camera, FOV);
      camera.lookAt(this.look);
      return;
    }
    const shot = this.shots[this.index];
    if (!shot) return;
    const t = this.clock / shot.seconds;
    this.position.fromArray(shot.from).lerp(this.a.fromArray(shot.to), t);
    this.look.fromArray(shot.lookFrom).lerp(this.a.fromArray(shot.lookTo), t);
    let fov = shot.fov ?? FOV;
    const own = pawn?.getCamera();
    const join = own ? ease(Math.min(1, Math.max(0, (t - 0.35) / 0.6))) : 0;
    if (own && pawn) this.position.lerp(this.playerView(pawn, own), join);
    camera.rotation.set(0, 0, 0);
    camera.lookAt(this.look);
    if (own) {
      camera.quaternion.slerp(own.getWorldQuaternion(this.turn), join);
      if (own instanceof THREE.PerspectiveCamera) fov += (own.fov - fov) * join;
    }
    this.lens(camera, fov);
  }

  private playerView(pawn: ThiefPawn, own: THREE.Camera): THREE.Vector3 {
    const eye = own.getWorldPosition(this.a);
    const room = this.startRoom;
    if (!room) return eye;
    const { x, z } = pawn.position;
    const y = pawn.position.y + 0.75;
    const reach = (from: number, to: number, min: number, max: number): number => (to > max ? (max - from) / (to - from) : to < min ? (min - from) / (to - from) : 1);
    const share = Math.max(0, Math.min(1, reach(x, eye.x, room.minX + WALL_GAP, room.maxX - WALL_GAP), reach(z, eye.z, room.minZ + WALL_GAP, room.maxZ - WALL_GAP)));
    return eye.set(x + (eye.x - x) * share, y + (eye.y - y) * share, z + (eye.z - z) * share);
  }

  private lens(camera: THREE.Camera, fov: number): void {
    if (!(camera instanceof THREE.PerspectiveCamera) || Math.abs(camera.fov - fov) < 0.01) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
