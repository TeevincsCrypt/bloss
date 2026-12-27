/** Slow camera moves through the museum behind the title, and an orbit round the thief behind the result card. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { ThiefPawn } from './thief.js';

type Point = [number, number, number];
/** Each shot keeps its subject right of centre, clear of the menu. */
const SHOTS: { from: Point; to: Point; lookFrom: Point; lookTo: Point }[] = [
  { from: [-1.5, 1.35, 31.5], to: [-1.1, 1.8, 31.1], lookFrom: [-2, 2.5, 18], lookTo: [-1.8, 2.9, 17] },
  { from: [7.6, 2.3, 11.6], to: [4.4, 3.1, 11.8], lookFrom: [-4.5, 2.2, -1], lookTo: [-4.2, 2.3, -1.5] },
  { from: [9.2, 1.8, -22.2], to: [6.2, 2.9, -21.6], lookFrom: [1.4, 2, -30], lookTo: [2, 2.3, -30] },
  { from: [31.6, 2.6, 9.6], to: [30.6, 3.2, 4], lookFrom: [22.2, 1.6, 4.5], lookTo: [21.5, 1.6, -1.5] },
];
const SHOT_TIME = 9;

@ENGINE.GameClass()
export class TitleCamera extends ENGINE.ViewTargetCameraNode {
  private mode: 'off' | 'tour' | 'orbit' = 'off';
  private clock = 0;
  private readonly look = new THREE.Vector3();
  private readonly a = new THREE.Vector3();

  public override initialize(options?: ENGINE.ViewTargetCameraNodeOptions): void {
    super.initialize({ fov: 58, near: 0.1, far: 120, ...options });
  }

  public setMode(mode: 'off' | 'tour' | 'orbit'): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.clock = 0;
    this.setActive(mode !== 'off');
    this.place(0);
  }

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    if (this.mode !== 'off') this.place(dt);
  }

  private place(dt: number): void {
    this.clock += dt;
    if (this.mode === 'tour') {
      const shot = SHOTS[Math.floor(this.clock / SHOT_TIME) % SHOTS.length];
      const t = this.clock % SHOT_TIME / SHOT_TIME;
      this.position.fromArray(shot.from).lerp(this.a.fromArray(shot.to), t);
      this.look.fromArray(shot.lookFrom).lerp(this.a.fromArray(shot.lookTo), t);
    } else if (this.mode === 'orbit') {
      const pawn = this.getWorld()?.getRootNodes(ThiefPawn)[0];
      if (!pawn) return;
      const angle = pawn.rotation.y + Math.PI + 0.5 + this.clock * 0.12;
      this.look.copy(pawn.position).y += 0.3;
      this.position.set(this.look.x + Math.sin(angle) * 2.4, this.look.y + 0.7, this.look.z + Math.cos(angle) * 2.4);
    } else return;
    this.getCamera().lookAt(this.look);
  }
}
