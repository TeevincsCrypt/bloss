/**
 * The player character: the engine's third-person pawn and animations, with its mannequin dressed as the crew member you picked.
 * The camera turns freely and the body turns towards wherever it is moving. The sack on the thief's back grows with the haul.
 * It is a character of its own rather than the player's avatar, because the game needs a masked thief you can recognise.
 */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { PLAYER } from './core/tuning.js';
import { Wardrobe } from './view/thief-model.js';

import type { CrewId } from './core/crew.js';

const FEET = 0.9;             // pawn origin above the floor
const CAMERA_DISTANCE = 4.6;
const MODEL_YAW = Math.PI;    // the mannequin is built facing +z
const TURN_RATE = 13;         // how quickly the body swings round

@ENGINE.GameClass()
export class ThiefPawn extends ENGINE.CharacterPawn {
  private sack: THREE.Object3D | null = null;
  private scarf: THREE.Object3D[] = [];
  private sway = 1;
  private wardrobe: Wardrobe | null = null;
  private crew: CrewId = 'shade';
  /** Set while the thief is on show: the way the body faces, whatever it is doing. */
  public pose: number | null = null;
  private load = 0;
  private facing = 0;
  private interest: { x: number; z: number } | null = null;
  private readonly ahead = new THREE.Vector3();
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
      void body.whenLoaded().then(loaded => {
        if (!loaded) return;
        this.wardrobe = new Wardrobe(body, this);
        this.wear(this.crew);
      });
    }
    this.getWorldPosition(this.lastPosition);
    return true;
  }

  /** Changes who the player is. Works at any time, even before the body has loaded. */
  public wear(crew: CrewId): void {
    this.crew = crew;
    if (!this.wardrobe || !this.visualNode) return;
    const { sack, scarf, build, sway } = this.wardrobe.wear(crew);
    if (this.sack && this.sack !== sack) sack.scale.copy(this.sack.scale);
    this.sack = sack;
    this.scarf = scarf;
    this.sway = sway;
    this.visualNode.scale.set(build[0], build[1], build[0]);
  }

  public get feetHeight(): number { return Math.max(0, this.position.y - FEET); }

  public get movement(): ENGINE.CharacterMovementNode | null {
    return this.movementNode instanceof ENGINE.CharacterMovementNode ? this.movementNode : null;
  }

  /** Share of the bag in use, 0 to 1. The sack on the thief's back swells with it. */
  public setLoad(load: number): void { this.load = load; }

  /** Turns the camera back to its starting angle behind the thief, and the thief to face the same way. */
  public resetCamera(): void {
    this.facing = this.cameraYaw();
    this.interest = null;
    if (this.cameraPivot) this.cameraPivot.rotation.set(-Math.atan2(0.42, 1), 0, 0);
    if (this.springArm) this.springArm.armLength = CAMERA_DISTANCE;
  }

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    this.clock += dt;
    this.turnBody(dt);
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
      // A heavy cape hangs straight down though the back leans.
      part.rotation.x = (i === 0 ? (1 - this.sway) * 0.42 : 0) + this.sway * (Math.sin(this.clock * (3.5 + speed) - i * 0.8) * 0.09 - (i === 0 ? 0.2 + Math.min(1, speed * 0.16) : 0.04 + Math.min(0.1, speed * 0.015)));
      part.rotation.z = Math.sin(this.clock * 3 - i) * 0.08 * this.sway;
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
    if (this.pose !== null) {
      this.visualNode.visible = true;
      return;
    }
    const distance = camera.getWorldPosition(this.cameraPosition).distanceTo(this.getWorldPosition(this.chest));
    this.visualNode.visible = distance > (this.visualNode.visible ? 1.35 : 1.55);
  }

  /** The way the body should look when it stands still, such as at the case being robbed. Null leaves it as it was. */
  public faceWhenStill(point: { x: number; z: number } | null): void {
    this.interest = point;
  }

  /** The engine animates from this. Speeds are given relative to the body, so it runs forwards whichever way it goes. */
  public override getPlanarLocomotion(): { forward: number; right: number; grounded: boolean } {
    const { forward, right, grounded } = super.getPlanarLocomotion();
    const lean = this.facing - this.cameraYaw();
    return { forward: forward * Math.cos(lean) - right * Math.sin(lean), right: forward * Math.sin(lean) + right * Math.cos(lean), grounded };
  }

  /** The pawn itself always points where the camera looks. Only the body turns, towards wherever the thief is going. */
  private turnBody(dt: number): void {
    if (!this.visualNode || !this.sack) return;
    const yaw = this.cameraYaw();
    if (this.pose !== null) {
      this.facing = this.pose;
      this.visualNode.rotation.y = MODEL_YAW + this.facing - yaw;
      return;
    }
    const { forward, right } = super.getPlanarLocomotion();
    let wanted = this.facing;
    if (Math.hypot(forward, right) > 0.4) wanted = yaw + Math.atan2(-right, forward);
    else if (this.interest) wanted = Math.atan2(this.position.x - this.interest.x, this.position.z - this.interest.z);
    const gap = Math.atan2(Math.sin(wanted - this.facing), Math.cos(wanted - this.facing));
    this.facing += gap * (1 - Math.exp(-TURN_RATE * dt));
    this.visualNode.rotation.y = MODEL_YAW + this.facing - yaw;
  }

  private cameraYaw(): number {
    const ahead = this.ahead.set(0, 0, -1).applyQuaternion(this.quaternion);
    return Math.atan2(-ahead.x, -ahead.z);
  }
}
