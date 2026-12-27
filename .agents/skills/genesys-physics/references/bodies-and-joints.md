# Bodies, joints, collision ignore, and the character controller

Engine physics lives under `.engine/src/physics/`: `PhysicsEngine.ts` (public types and the
`IPhysicsEngine` interface), `BasePhysicsEngine.ts` (shared logic; node, joint, and body bookkeeping),
`IPhysicsVehicle.ts` (vehicle contract), `PhysicsTypes.ts` (motion types, collision mesh types), and
`implementations/RapierPhysics.ts` (Rapier, the default backend), `implementations/JoltPhysics.ts` (Jolt, the
experimental backend), and `controllers/RaycastVehicle.ts` (the engine's own raycast vehicle).
Read the source for exact signatures.

## Backends

The project file's `physicsBackend` setting picks the backend: `rapier` (the default) or `jolt`. Both run the same
`IPhysicsEngine`, so game code does not change.

**Which backend.** Use Rapier, the default, unless the user chooses Jolt. Jolt is experimental: it passes the engine's
tests but has not shipped in a game yet. Do not switch a game's backend without asking the user, and settle it early:
jumps, throws and bounces tuned on one backend land slightly differently on the other.

- Jolt can be faster when a game is mostly characters, scene queries (raycasts, sweeps) and vehicles, with few dynamic
  bodies colliding at once, as in a multiplayer platformer.
- Stay on Rapier when many dynamic bodies collide at once (piles, destruction, physics puzzles): Rapier steps those
  faster.
- A game on Jolt downloads Jolt's WASM (about 750 KB gzipped) when its physics starts; a game on Rapier never does.
- On Jolt, when a physics bug appears, run the same scene on Rapier to see whether it comes from Jolt.

Where Jolt differs:

- A dynamic body with a triangle-mesh collider collides as its convex hull on Jolt, and a dynamic heightfield body is
  not created.
- Every dynamic body on Jolt has CCD, whatever `enableCCD` says.

## Accessing the engine

Any `SceneNode` (not just `PrimitiveNode`) can reach physics: `node.getPhysicsEngine(): IPhysicsEngine | null`
(`.engine/src/nodes/SceneNode.ts`). It returns null before the node is in the world or if physics is
not initialized. Always null-check.

## Bodies and their owners

Every body has a handle (`PhysicsBodyHandle`), and can have an `owner`: any `SceneNode`. Hits and contact events
name the owner, `getBodiesOf(owner)` lists the handles of its bodies in the order they were made, and
`hasBodies(owner)` tells whether it has any. A physics-enabled `PrimitiveNode` makes its own bodies when it enters
the world and removes them when it leaves ([a node's own collider](#a-nodes-own-collider)).

Body calls take a `PhysicsBodyTarget`: a node, or a body's handle.

- `getLinearVelocity(body, out)` / `setLinearVelocity(body, velocity)` (m/s) and `getAngularVelocity` /
  `setAngularVelocity` (rad/s); `getLinearDamping` / `setLinearDamping`, `getAngularDamping` /
  `setAngularDamping`, `getGravityScale` / `setGravityScale`. A getter writes into `out` and returns false
  when there is no body. `PrimitiveNode` has the same calls for its own body (`node.setLinearVelocity(v)`).
  A node stands for the body it follows, or else its only body; a node with several bodies and none it follows
  (an instanced node, one per instance) is refused: false or null, and a warning once.
  `setLinearVelocity(body, null)` drops a velocity set on the body; it does not stop it.
- `teleportBody(body, position, rotation?)`, `getBodyPose(body, position, rotation?)`,
  `applyImpulse(body, impulse, worldSpace = true)` (kg·m/s; only a `Dynamic` body moves), all refused on a node
  with several bodies like the calls above; `getNodeState(node)`.
- `createJoint(desc)` (takes `bodyA` / `bodyB`), `setNodeCollisionIgnore(nodeA, nodeB, ignore)`.

Every hit (`raycast`, `sweepShape`, `overlapShape`, `projectPoint`, …) names its `body` as well as its
`hitNode`, so an instance of an instanced node can be pushed or teleported by the handle the hit reports. A node
gets a new handle when it rebuilds its body (a scale change, a collider edit): hold the node, not the handle.

A node-attached body's colliders follow the node's world scale: scaling the node or a parent rebuilds the body at the next physics step, and a dynamic body keeps its velocity; damping and gravity scale set with `setLinearDamping`, `setAngularDamping` or `setGravityScale` are kept too.

**Bodies made in code** come from `createBody(desc): PhysicsBodyHandle | null` (debris, procedural physics props,
the colliders of a node class that is not a `PrimitiveNode`), or many at once from `createBodies(descs)`, which makes
them in one backend call. `removeBody(handle)` removes one, `hasBody(handle)` tells whether a handle is live, and
`setBodyEnabled(handle, enabled)` takes one out of the simulation and puts it back; these three reach any body, a
node's own too. `PhysicsBodyDesc` (in `PhysicsEngine.ts`) has the `shape` (a `PhysicsShape`, as in the queries),
`mass`, pose and motion type, and optionally `enabled`, `collisionProfile` (default `Default`), `physicsMaterial`,
`linearDamping`, `angularDamping`, `gravityScale`, `enableCCD`, `owner`, `follow`, `followFlags` and `listener`.

- `follow` (`PhysicsBodyFollow`) says how a body and its owner move together. `None`, the default: neither moves
  the other. `Owner`: the body keeps its place about its owner as the owner moves. `Body`: after each step the owner
  moves with the body (a crate that falls), and a move of the owner made in code moves the body too.
- An owner follows one body: a second body made with `Body` follows its owner instead, with a warning.
  `getBodyFollow(body)` and `setBodyFollow(body, follow, flags?)` read and change it; `followFlags`
  (`PhysicsTransformUpdateFlags`) limit the parts of the pose that pass each way.
- The engine never removes a body with its owner: call `removeBody` before the owner goes.
- `listener` (`PhysicsBodyListener`) hears the body. `onCollide`, `onOverlap`, `onStopColliding` and
  `onStopOverlapping` get its contacts as a `CollisionEvent`: `thisBody` and `otherBody`, and `thisNode` and
  `otherNode`, their owners (null for a body without one). `generateCollisionEvents` defaults to true when the
  listener has one of these. `onOwnerScaled(owner)` is called when the owner of a body that follows it changes world
  scale: colliders keep the size they were made at, so make the bodies again there.
- A `PrimitiveNode`'s signals (`onCollideWith`, …) hear contacts with bodies that have an owner, which they pass as
  `other`; a body without an owner reaches only listeners.
- `setBodyMaterial(body, material, part?)` gives the live body, or one part of a compound, a physics material. A
  compound part made without one takes the body's.

Source: Composed — typechecked against the local engine after 21.0.0-alpha.1041 (`PhysicsEngine.ts` `PhysicsBodyDesc`, `PhysicsBodyListener`; `PhysicsTypes.ts` `PhysicsBodyFollow`)
```ts
/** A crate made in code: a plain scene node follows its body, and hears what the body hits. */
function spawnCrate(physics: ENGINE.IPhysicsEngine, crate: ENGINE.SceneNode): ENGINE.PhysicsBodyHandle | null {
  return physics.createBody({
    shape: ENGINE.PhysicsShape.box(new THREE.Vector3(1, 1, 1))!,
    mass: 20,
    position: crate.getWorldPosition(new THREE.Vector3()),
    rotation: crate.getWorldQuaternion(new THREE.Quaternion()),
    motionType: ENGINE.PhysicsMotionType.Dynamic,
    collisionProfile: ENGINE.DefaultCollisionProfile.BlockAllDynamic,
    owner: crate,
    follow: ENGINE.PhysicsBodyFollow.Body,
    listener: {
      onCollide: event => console.log(crate.name, 'hit', event.otherNode?.name ?? 'a body without an owner'),
    },
  });
}
```

To push a body by a velocity change (m/s) whatever its mass, add to its velocity with `setLinearVelocity`; there
is no additive call, so read the current value first (`pushBody` in SKILL.md → *Build*). `applyImpulse` pushes by
an impulse, so a heavy body moves less. Only `Dynamic` bodies respond. Kinematic bodies
(`CharacterPawn`, GSS pawns, pattern movers) are moved by their own code each tick, so a velocity
write does nothing to them; knock characters back through `genesys-movement`.

## A node's own collider

When the engine adds a physics-enabled `PrimitiveNode`, it calls the node's `createPhysicsBodies(physics)`. By
default that makes one body of `buildPhysicsShape()`, or one compound body when children join the node's collider
(`contributeToParentCollider`). `MeshNode` picks the shape from its geometry and `collisionMeshType`,
`TerrainMeshNode` makes a heightfield, and an instanced node makes one body per instance. A node class whose
collider is not its mesh overrides `buildPhysicsShape` and returns a `PhysicsShape`, about the node's origin and at
its world scale:

Source: Composed — typechecked against the local engine after 21.0.0-alpha.1041 (`PrimitiveNode.ts` `buildPhysicsShape`; `PhysicsEngine.ts` `PhysicsShape.sphere`)
```ts
/** A rock whose collider is a sphere, whatever its mesh. */
@ENGINE.GameClass()
export class Boulder extends ENGINE.MeshNode {
  protected override buildPhysicsShape(): ENGINE.PhysicsShape | null {
    const scale = this.getWorldScale(new THREE.Vector3());
    return ENGINE.PhysicsShape.sphere(0.8 * Math.max(scale.x, scale.y, scale.z));
  }
}
```

The `PhysicsShape` factories: `box(size)`, `sphere(radius)`, `cylinder(height, radius)`, `capsule(height, radius)`,
`cone(height, radius)` (along Y, apex up), `mesh(meshes, type?, scale?)` (a convex hull unless `type` says
otherwise; a `Trimesh` body should be static or kinematic), `heightfield(desc)` (static only), `voxels(coordinates,
voxelSize, offset?)` and `compound(parts)` (posed box, sphere, cylinder, capsule, cone or mesh parts). Each returns
null for a shape no body can be made of. Queries take the first five.

For several bodies, override `createPhysicsBodies(physics)`: make them with `physics.createBodies(descs)`, each desc
from `this.physicsBodyDesc(shape, position, rotation)` (a world pose; it fills in `owner: this`, the mass, the
node's physics options and its listener), and return the handles. The node follows the first body described, and
the others keep their place about the node as it moves; the node removes them all when it leaves. It leaves out a
body made without `owner: this`, with a warning; that body stays until `removeBody`. The node calls
`createPhysicsBodies` again on every rebuild: never call it yourself.

An instanced node has one body per instance: `node.getInstanceOfBody(hit.body)` is the index of the instance a hit is
on, and -1 for any other body (or the one shared body of the `Voxels` type).

## Joints and constraints

`JointType`: `Spherical`, `Fixed`, `Revolute`, `Prismatic`. `JointDesc`:
`{ type, bodyA, bodyB, anchorA, anchorB, axis? }`, each body a node or a handle. Anchors are local to each body; `axis` is required
for `Revolute` / `Prismatic`. There are no angle or distance limits, springs, or motors: a `Revolute` joint
spins a full 360°, and a `Prismatic` joint slides without end stops. A door that must stop at 90° is a
`DoorNode` (`genesys-interactions`); a piston with end stops is a tween (`genesys-interactions`).

`createJoint(desc): string | null`, `getActiveJoints(): string[]` and `removeJoint(id)` are on
`IPhysicsEngine`, so call them on `getPhysicsEngine()` directly.

`createJoint` fails (returns `null` and logs) unless `bodyA` and `bodyB` each resolve to exactly one
physics body. An instanced-mesh node has one body per instance, and a child that contributes to its
parent's collider has none: joint the parent, which owns the compound body.

Source: .engine/src/physics/BasePhysicsEngine.ts (`createJoint`)
```typescript
const jointId = this.getPhysicsEngine()?.createJoint({
  type: ENGINE.JointType.Revolute,
  bodyA: hingeMount,                      // static or kinematic anchor body
  bodyB: sign,                            // dynamic PrimitiveNode that swings freely
  anchorA: new THREE.Vector3(0, 1, 0),    // local to hingeMount
  anchorB: new THREE.Vector3(-0.5, 1, 0), // local to sign
  axis: new THREE.Vector3(0, 1, 0),
});
```

| Joint | Typical use |
|---|---|
| `Revolute` | Swinging sign, free-spinning wheel or turnstile, pendulum (no limits, so not a door) |
| `Spherical` | Chain link, hanging lamp, wrecking ball, flail |
| `Prismatic` | Free slider on a rail (no end stops) |
| `Fixed` | Weld a breakable part on until it is detached |

## Collision ignore pairs

`setNodeCollisionIgnore(nodeA, nodeB, true)` drops the contact pair, so the bodies pass through each other.
The same pair skips intersection tests, so overlap events do not fire either.
Call it with `false` to restore the contact.
Channel-wide rules still belong on collision profiles.

## Character controller internals

`createCharacter(node, options): ICharacterController | null` binds a character controller to a
`PrimitiveNode`'s body, and backs every kinematic movement node's ground, step, and slope handling.
Call its `move(movement, deltaTime)` once per step: it sweeps and moves the body, and returns whether
it is grounded and the movement it applied. Call `destroy()` when the node stops moving.
A node has one live controller: a second `createCharacter` returns `null` and logs.
A level transition destroys every controller.
`CharacterControllerOptions` covers offset, simulated gravity scale, slope angles, auto-step,
snap-to-ground, sliding, and impulses on dynamic bodies (`.engine/src/physics/PhysicsEngine.ts`;
the defaults are listed in `genesys-movement`). Call these directly only when authoring a fully custom
movement node or GSS mode from scratch. Standard character movement goes through the engine's
existing movement nodes and modes.

## Vehicle physics

`createVehicle(chassisNode): IPhysicsVehicle | null` turns an existing Dynamic
`PrimitiveNode` chassis into a wheeled vehicle.
A chassis has one live vehicle: a second `createVehicle` returns `null` and logs. Wheel tuning and pawn integration are in
`genesys-vehicles`.

## Footguns

- A handle from a hit goes stale when its node rebuilds the body; `teleportBody` and the other calls then
  return false. Hold the node, or take the handle from a fresh hit.
- Joints need single-body nodes. Contributing children and instanced nodes fail `createJoint` with a
  console error, not a thrown exception.
- `setLinearVelocity` writes do nothing to kinematic bodies (characters, pattern movers).
- Joints have no limits or motors; a hinge spins freely.
- There is no ragdoll system (SKILL.md → *Not in the engine*). Friction and bounce come from a `PhysicsMaterial`, not
  per-body numbers ([physics-materials](physics-materials.md)).
- Vehicle chassis must already be in the sim as Dynamic, and a rebuilt chassis body invalidates the
  vehicle controller (`genesys-vehicles`).

## Source index

| File | Contents |
| --- | --- |
| `.engine/src/physics/PhysicsEngine.ts` | `IPhysicsEngine`, `PhysicsShape`, ray/sweep/overlap/point/node-contact query types, `PhysicsBodyDesc`, `PhysicsBodyHandle`, `CharacterControllerOptions` |
| `.engine/src/nodes/PrimitiveNode.ts` | `createPhysicsBodies`, `buildPhysicsShape`, `physicsBodyDesc`: how a node builds its bodies |
| `.engine/src/nodes/visual/BaseInstancedMeshNode.ts` | One body per instance; `getInstanceOfBody` |
| `.engine/src/physics/BasePhysicsEngine.ts` | Shared engine logic; `JointType`, `JointDesc`, `createJoint`, `getActiveJoints`; node/joint/direct-body bookkeeping |
| `.engine/src/physics/IPhysicsVehicle.ts` | `VehicleWheelConfig`, `VehicleWheelState`, `VehicleState`, `IPhysicsVehicle` |
| `.engine/src/physics/PhysicsTypes.ts` | `PhysicsMotionType`, `CollisionMeshType`, `NodePhysicsOptions`, voxel/heightfield collision descriptors |
| `.engine/src/physics/createPhysicsEngine.ts` | Backend factory (Rapier or Jolt) |
| `.engine/src/physics/implementations/RapierPhysics.ts` | Rapier backend: scene queries, joints, direct bodies, collision groups/ignore, character controller |
| `.engine/src/physics/implementations/JoltPhysics.ts` | Jolt backend: the same contract, with its differences in the file's notes |
| `.engine/src/physics/controllers/RaycastVehicle.ts` | The engine's raycast vehicle backing `IPhysicsVehicle` |
| `.engine/src/nodes/SceneNode.ts` | `getPhysicsEngine()` accessor |
| `.engine/src/systems/collision/CollisionTypes.ts` | `DefaultCollisionProfile` (BlockAll, BlockAllDynamic, Character, Vehicle, Trigger, Ragdoll, …), `CollisionChannel`, `CollisionMode`, `CollisionResponse` |
| `.engine/src/systems/collision/CollisionConfig.ts` | Default profile table, `CollisionConfig.getInstance()`, `getProfile(name)`, `setup(config)` ([collision-profiles](collision-profiles.md)) |
