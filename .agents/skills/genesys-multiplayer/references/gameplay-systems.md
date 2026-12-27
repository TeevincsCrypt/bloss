# Gameplay systems

Pick one system to own predicted player gameplay before you write movement, combat, or a custom simulation. Then open only the reference for that system.

The systems are not layers on one pawn. `BasePawnMovementNode` and GSS already predict. `NetPredictionManager` is the rewind framework GSS and custom nodes share. Replicated properties and RPCs carry state and events; they do not predict.

## Which system

| Gameplay | Use | Then read |
|---|---|---|
| One walking locomotion for the pawn's life; no rewind, lag-compensated hits, or runtime mode changes | `CharacterMovementNode` on `CharacterPawn` | `genesys-movement` |
| Walking, falling, abilities that must predict, rewind, resimulate, and lag-compensate | `GSSNode` on `GSSCharacterPawn`, with `GSSPlayerController` | `genesys-movement` |
| A moving platform, kinematic prop, or other non-pawn simulation that must rewind | `NetPredictionManager` and `IRewindable` | [network-prediction](network-prediction.md) |
| Score, inventory, turn order, match rules, a cosmetic event: the client shows the server result | `@ENGINE.property({ replicate: true })` and RPC decorators | [node-replication](node-replication.md), [rpcs](rpcs.md) |

## Classic movement

`CharacterMovementNode` predicts the owning client's pawn: the client simulates a move, sends it, and replays saved moves when the server corrects the pose. It does not rewind other actors, and a classic pawn is not `IRewindable`. When a hit, knockback, or collision must be checked at a past time, use GSS.

It is the only classic movement node that replays moves. `VehicleMovementNode` cannot: the physics world steps the car, so a correction shifts the owner's car by the gap from the server instead, and a crash between two players' cars happens only on the server (`genesys-vehicles`). The other classic nodes move in their own ticks: online, the owner's pawn and the server's disagree.

Sprint, crouch and other held inputs that change a classic move must travel with it: return them from `getCustomMoveFlags()` on a `CharacterMovementNode` subclass, and apply them in `applyCustomMoveFlags(flags)`, which runs before the step on the owning client, in its replays and on the server. Setting `speedMultipliers` or `maxSpeed` from the pawn changes only one machine, and the server pulls the owner back. Movement state the server must correct, such as a lane index, goes in `getCustomCorrectionState()`, which every correction carries to `applyCustomCorrectionState(values)` on the owning client. Recipe: `genesys-movement` ([classic-movement](../../genesys-movement/references/classic-movement.md#sprint)).

Respawn or teleport a classic pawn on the server with `pawn.teleport(...)`. The owning client gets the new place and facing after the next physics step, however small the move, and fires `onTeleported`. Never call `clientCorrectMovement` yourself. The server also corrects an owner whose facing drifts more than `rotationCorrectionThreshold` (0.05 rad) from its own.

`TopDownMovementNode` is not networked at all: its pawn is the player's own map view, so the owning client pans it with no server correction, and the server and other clients keep it where it spawned. A custom movement node that moves only its player's own view does the same by overriding `isMovementNetworked()` to return false. Never do that for a pawn other players see or collide with: its position would differ on every machine.

## GSS

A `GSSNode` replicates a proxy pose, predicts on the owning client, and resimulates on a server correction, rewinding nearby `IRewindable` nodes. Lag compensation is narrower: on a dedicated server, prediction-aware queries rewind for player-owned authoritative nodes; the same ability code on a client queries the present world (`genesys-movement`, [gss-mechanics](../../genesys-movement/references/gss-mechanics.md)).

Use GSS when players interact through movement, abilities, or traces that must agree under latency. Initialize `NetPredictionManager` from `GameMode.onBeforeBeginPlay`; `GSSNode.useNetworkPrediction` defaults to true and does nothing until that manager exists. Do not subclass `GSSNode`: register modes, abilities, and effects from `GSSCharacterPawn.createGSSNode()`.

GSS does not replace match rules. Score, session state, and join policy stay on `GameSessionInfo`, `PlayerInfo`, and `GameMode`.

## `NetPredictionManager`

It stores canonical game time and rewinds `IRewindable` nodes. It moves no pawn and runs no gameplay: you register nodes, implement `rewind` / `restore`, and write the resimulation. Use it for world objects a predicted simulation must see at a past time (moving platform, `NetRewindablePhysicsProp`, a custom simulator that does not fit GSS). Setup and rules: [network-prediction](network-prediction.md).

## Physics bodies

Anything that affects gameplay in multiplayer (what a player stands on, pushes, bumps into, or shoots at) gets a kinematic body. Move it the same way on every machine: from `NetPredictionManager.getGameTimeMs`, from a replicated event and its start time, or from replicated state the server writes.

Nothing keeps a dynamic body in step. Every machine simulates its own copy, at its own frame rate and with players in different places, so the copies drift apart. No correction re-simulates a dynamic body, and replicating its pose does not make it predictable. Use dynamic bodies only for local effects, such as debris and breaking pieces: spawn them on each machine, never replicate them, and never let gameplay read their position.

Give debris the `Ragdoll` collision profile: pawns do not collide with it, and their movement sweeps skip it. Traces that pass no collision profile still hit it, `InstantHitWeaponNode`'s among them, so a shot can stop on debris on one machine and pass on another. Keep debris out of lines of fire, or remove it once it settles.

## Replicated properties and RPCs

A replicated property carries state a late joiner must receive; an RPC carries a request or a one-shot event. The server writes state; a client asks with `@ServerRPC`. Use this pair when the feature needs no client prediction (card game, scoreboard, door, pickup). The stock health, pickup, door and switch nodes already replicate their state this way: [stock-nodes](stock-nodes.md).

## Limitations

- Classic pawns and GSS pawns collide, trace, or knock each other back → classic pawns are not rewindable, so it mis-predicts → one stack for interacting pawns.

## Traps

- Both `BasePawnMovementNode` and `GSSNode` on one pawn → two predictors fight → pick one.
- `NetPredictionManager` treated as a GSS replacement → it is only the rewind clock → use GSS for pawn gameplay.
- A dynamic body as a shared gameplay object (a pushable crate, a ball) → each machine simulates its own copy and they drift apart → a kinematic body moved the same way on every machine.
- Client-local state plus an RPC as a predictor → no rewind or resimulation → classic movement or GSS for a player pawn.
