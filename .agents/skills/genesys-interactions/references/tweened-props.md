# Tweened props and moving platforms

Two tween APIs share one owner, Tween.js through the engine's `world.tweenManager`, plus movers for platforms. None of them is a pawn's locomotion (`genesys-movement`) or a particle effect (`genesys-vfx`).

| Need | API | Source |
| --- | --- | --- |
| Editor-authored move, rotate, or scale on a node, including auto-start | `ENGINE.TweenMovementNode` | `.engine/src/nodes/movement/TweenMovementNode.ts` |
| A tween created from gameplay code | `world.tweenManager.createTween(object).to(...).start(world.tweenManager.getCurrentTime())` | the same file's class comment and `startTween`; manager class `.engine/src/systems/TweenManager.ts` |
| A platform or lift going back and forth between two points (riders are carried, *Riding a moving platform*), online too | `ENGINE.LinearPlatformNode` | `.engine/src/nodes/movement/LinearPlatformNode.ts` |
| Your own mover that players ride (turntable, circle, route), online too | a subclass of `ENGINE.TimeDrivenMoverNode` | `.engine/src/nodes/movement/TimeDrivenMoverNode.ts` |
| A platform following a curve in single player, or a prop nobody rides | `ENGINE.PathMovementNode` | `.engine/src/nodes/movement/PathMovementNode.ts` |

Read `TweenMovementNode.ts` before adding fields. Its header comment is the supported code shape for `world.tweenManager`.

## Time units

- `TweenMovementNode.duration` is in **seconds** (option comment "Duration in seconds"; `startTween` multiplies by 1000).
- `world.tweenManager` tweens use **milliseconds**: `.to(target, 400)` is 0.4 s. The manager advances its own clock by `deltaTime × 1000` each world tick. `getCurrentTime()` returns that clock in ms.
- `DoorNode.animationDuration` is in seconds.
- `world.timerSystem.setTimeout` / `setInterval` take seconds.

The manager only advances while the world ticks, so pause stops tweens, and the world's slow-motion factor scales them.

## `TweenMovementNode`

| Property / option | Default | Notes |
|---|---|---|
| `duration` | `1` s | |
| `targetPosition` | `(0, 0, 0)` | **World** position the root moves to. Not an offset. |
| `targetRotation` | `(0, 0, 0)` | Degrees, applied as world rotation. |
| `targetScale` | `(1, 1, 1)` | World scale. |
| `easing` | `'Cubic.InOut'` | `TweenEasingType`: `Linear`, and `In` / `Out` / `InOut` for `Quadratic`, `Cubic`, `Quartic`, `Quintic`, `Sinusoidal`, `Exponential`, `Circular`, `Elastic`, `Back`, `Bounce` (for example `'Back.Out'`). |
| `loop` | `'NoLoop'` | `'Loop'` snaps back to the start pose and replays. There is no ping-pong; use `PathMovementNode` or a code tween with `yoyo` for back-and-forth. |
| `autoStart` | `false` | Start on `beginPlay`. |

Methods: `startTween()`, `stopTween()`, `resetToStart()`. The start pose is the root's world transform at `beginPlay`. It moves the node's **root** (`getRoot()`), not the node itself. Every target field is applied, so leaving `targetRotation` at 0 rotates the prop to 0, and leaving `targetScale` at 1 rescales it to 1. Set all three to the intended end pose. In the editor, selecting the node draws a debug line and arrow to the target.

Placement: add it to a placed prop with MCP (`action_node(add, className="ENGINE.TweenMovementNode", parentComponentId=<prop>)`, then `setProperties`; see `genesys-mcp-orchestrator`). Trigger it from gameplay by finding the node and calling `startTween()` (for example from a switch's `onActivated`).

## `world.tweenManager`

API: `createTween(obj)` (tracked; auto-removed on complete or stop, also with your own `.onComplete` / `.onStop`; starting it again re-tracks it), `addTween(t)`, `removeTween(t)` (untracks without stopping), `stopTween(t)`, `getCurrentTime()` (ms), `getActiveTweenCount()`, `destroy()`.

A tween from `createTween` runs on the manager's game clock. Pass `world.tweenManager.getCurrentTime()` to `.start()`, as the engine does: the project's lint rule `custom/tween-time-argument` rejects a bare `.start()`. (Without an argument `createTween` tweens still fall back to that clock, as do `.pause()` and `.resume()`.)

Source: .engine/src/nodes/movement/TweenMovementNode.ts (`startTween`), .engine/src/systems/TweenManager.ts — typechecked against 18.1.0-alpha.317
```ts
const state = { y: platform.position.y };
const tween = world.tweenManager.createTween(state)
  .to({ y: state.y + 3 }, 1500)                      // ms
  .easing((k: number) => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
  .onUpdate(() => { platform.position.y = state.y; })
  .onComplete(() => { /* arrived */ })              // the manager still untracks the finished tween
  .start(world.tweenManager.getCurrentTime());     // the manager's game clock (lint requires the argument)
// Cancel: world.tweenManager.stopTween(tween);
```

- A tween handed to `addTween` keeps Tween.js's wall-clock default: start it with `world.tweenManager.getCurrentTime()`, or it starts late or jumps. It is also never auto-removed; call `removeTween` when it finishes.
- `@tweenjs/tween.js` is bundled inside the engine and is not a dependency of the game project, so `import * as TWEEN from '@tweenjs/tween.js'` does not resolve. Pass an easing function `(k: number) => number` as above, or use `TweenMovementNode` with an easing name.
- The header comment's example writes `TWEEN.Easing.Cubic.InOut` and `.start()` with no time. Follow `startTween` instead.

## `PathMovementNode`

| Option | Default | Notes |
|---|---|---|
| `path` | required | `THREE.Curve<THREE.Vector3>` in world space (for example `new THREE.CatmullRomCurve3(points)` or `new THREE.LineCurve3(a, b)`). |
| `speed` | `5` | Units per second along the curve. |
| `loop` | `'NoLoop'` | `'Loop'` wraps to the start; `'PingPong'` reverses at each end. |
| `autoStart` | `false` | |

Methods: `startMovement()`, `stopMovement()`, `isMoving()`, `setProgress(0..1)`.

Each tick it moves the root by the delta to the next curve point. If the root's `PrimitiveNode` is `KinematicPositionBased` or `KinematicVelocityBased`, it also sets the body's linear velocity, which pushes **dynamic** bodies resting on it. Characters standing on it ride along (*Riding a moving platform*). The curve is a code object, so create it in code (a `GAME` platform class) rather than through MCP properties.

Its progress adds up each peer's own frame time, so online the server and each client see it in different places, and a client's correction replay sees it where it is now, not where it was. Use `LinearPlatformNode` or your own `TimeDrivenMoverNode` for anything a player rides in multiplayer.

## `LinearPlatformNode`

Goes back and forth forever between where its root is placed and `endOffset` from there: it waits `pauseAtStart` seconds at the start, moves to the end in `travelTime` seconds, waits `pauseAtEnd` seconds, and moves back. The rotation stays as placed.

| Property | Default | Notes |
|---|---|---|
| `endOffset` | `(0, 3, 0)` | World-space offset of the end point from the placed position. |
| `travelTime` | `2` | Seconds from one end to the other, at constant speed. |
| `pauseAtStart`, `pauseAtEnd` | `0` | Seconds to wait at each end. |
| `startTimeMs` | `0` | Game time in ms the motion is measured from. Give platforms different values to put them out of phase. |

```ts
const lift = ENGINE.MeshNode.create({
  isRoot: true,
  position: new THREE.Vector3(0, -0.25, 0),
  geometry: new THREE.BoxGeometry(3, 0.5, 3),
  material: new THREE.MeshStandardMaterial(),
  physicsOptions: { enabled: true, motionType: ENGINE.PhysicsMotionType.KinematicPositionBased },
});
lift.add(ENGINE.LinearPlatformNode.create({ endOffset: new THREE.Vector3(0, 4, 0), travelTime: 2.5, pauseAtStart: 1, pauseAtEnd: 1 }));
world.add(lift);
```

The pose depends only on the game clock and `startTimeMs`, so every peer computes the same pose at the same game time, and correction replay rewinds it to each replayed move's time. It cannot be started or stopped at runtime. The game mode must start `NetPredictionManager` before play (`genesys-multiplayer`) for the platform to be rewound.

- Give the root a `KinematicPositionBased` body. A body of another motion type moves with the root but is not rewound, and a warning is logged once.
- Do not replicate the root's transform: every peer moves it itself.
- A platform the server spawns at runtime needs the same `startTimeMs` on every peer: pass it in the spawn arguments. Never set it from the time `beginPlay` runs, which differs on a client that joins late.

## Your own mover

Subclass `ENGINE.TimeDrivenMoverNode` and implement `evaluate(time, out)`: `time` is seconds since `startTimeMs`, negative before it, and `out` takes the root's world `position` and `quaternion`. The base class places the root every tick, rewinds it, and registers it for correction replay; the physics step moves its bodies and riders follow them.

```ts
@ENGINE.GameClass()
export class Turntable extends ENGINE.TimeDrivenMoverNode {
  public turnsPerSecond = 0.1;
  private center = new THREE.Vector3();

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    this.getRoot()?.getWorldPosition(this.center);
    return true;
  }

  protected override evaluate(time: number, out: ENGINE.TimeDrivenMoverPose): void {
    out.position.copy(this.center);
    out.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.turnsPerSecond * Math.PI * 2 * time);
  }
}
```

`evaluate` must give the same result for the same `time`: no `deltaTime`, no progress kept between calls, no other changing state. Otherwise peers disagree and replay goes wrong.

## Riding a moving platform

A grounded character's movement node follows the floor it stands on, for classic characters (`CharacterMovementNode`: players and NPCs) and GSS characters (`GSSWalkingMode`, as on `GSSCharacterPawn`) alike. Each step it measures how the floor body moved since the last one, from the body's pose, so prediction and correction replay carry the rider too:

- The rider follows the floor's height at once, up with a rising platform and down with a falling one.
- The floor's sideways motion goes into the step's sweep, so a sliding platform carries the rider and walls still stop it. A rider walks on a stopped platform as on the ground.
- The rider is one physics step behind the drawn platform, about 3 cm at 2 m/s: the floor's body moves in the physics step, after the characters' steps. It never falls further behind.
- A classic character turns with a turning floor. A GSS character does not: both GSS modes take yaw from the player's control rotation.
- A character that jumps or walks off keeps only its own speed, not the floor's: a jump off a sliding platform goes straight up relative to the ground.
- `movement.groundNode` is the body a classic character stands on, or null in the air. `ENGINE.getMovementBase(ctx.custom)` is the moving body a GSS character stands on, or null in the air or on static ground.

The floor needs a kinematic body moved through its node (`LinearPlatformNode`, a `TimeDrivenMoverNode`, `PathMovementNode`, `TweenMovementNode`, or code writing the root's position or rotation). A static body moved by code does not carry riders; give moving floors a kinematic motion type. A platform that jumps further in one step than a ride can move counts as teleported and leaves riders behind. Never write a GSS rider's position to carry it: it snaps back, and its mode already carries it.

## Physics rules

- A **static** body that moves leaves the physics world out of step. Give moving props a kinematic motion type.
- A **dynamic** body is moved by the physics engine. Tweening its transform fights the simulation. Tween a kinematic or non-physics node, or teleport through the physics API (`teleportBody`, `genesys-physics`).
- Never drive the same transform from two sources (a `TweenMovementNode` and code, or a tween and `PathMovementNode`).
- Navmesh bakes ignore kinematic and dynamic geometry, so NPCs do not path onto moving platforms (`genesys-navigation`).

## Bar

The player can see the motion start and finish. A door or lift that pops to its end pose skipped the tween, or got milliseconds where seconds were expected. Motion that matters gets a sound at start and stop (`genesys-audio`).

## Limitations

- A GSS rider keeps facing the same way while a turntable turns under it → both GSS modes set yaw from the player's control rotation every tick → accept it, or turn the camera with the floor in the player controller.
- Other players standing on a moving platform look a little behind it, about 0.3 m at 5 m/s → other players are drawn a short time in the past and the platform in the present → keep platforms slow where players watch each other ride.

## Traps

- Tweens pile up (`getActiveTweenCount()` keeps rising) → tweens added with `addTween` are never auto-removed → `removeTween` when each finishes, or create them with `createTween`.
- A tween added with `addTween` starts late or jumps → its `.start()` with no argument used the wall clock → pass `world.tweenManager.getCurrentTime()`.
- Door or lift pops to the end pose → no tween ran, or `duration` was given in ms to `TweenMovementNode` (1000 = 16 minutes) → seconds on the node, milliseconds in `.to()`.
- Player sinks into a moving platform → the platform was tweened as a static body, or a dynamic body was tweened while simulated → kinematic root plus `LinearPlatformNode` or `PathMovementNode`, or move through `teleportBody` (`genesys-physics`).
- Online, platforms jump or players get corrected near a platform → the platform is a `PathMovementNode` or a tween, which each peer moves on its own clock → use `LinearPlatformNode` or a `TimeDrivenMoverNode` subclass.
- A `TimeDrivenMoverNode` subclass drifts between peers or jumps after a correction → its `evaluate` reads `deltaTime` or keeps state between calls → compute the pose from `time` alone.
- `import * as TWEEN from '@tweenjs/tween.js'` fails to build → it is bundled inside the engine, not a game dependency → use `TweenMovementNode` easing names, or pass an easing function.
