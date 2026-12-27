# Stock gameplay nodes online

Which engine gameplay nodes are safe in a networked game, and what to build around the ones that are not. Check `.engine/src` for the node before relying on a row here.

## Network-ready nodes

Put each one under a replicated entity root (`isRoot` and `replicated` on the root). The node joins that root's entity by itself. The server owns the state; a client's copy follows it and cannot change it. Standalone play is unchanged.

| Node | Replicated | On a client's copy |
|---|---|---|
| `CharacterStatsNode` | Max health, health, dead | `takeDamage`, `heal`, `revive` and `setMaxHealth` do nothing, and regeneration does not run. The getters return the server's values; `onHealthChanged`, `onDeath` and `onRevive` fire when they change, including on join. |
| `PickupNode`, `HealthPickupNode` | Collected | Never collects, also when game code calls `onPickupInternal`. Hides and plays the pickup sound when the collected flag arrives. A client that joins after the collection hides the pickup without the sound. |
| `DoorNode` | Open, locked | `open`, `close`, `toggle`, `lock`, `unlock`, `reset` and `beginInteract` do nothing, and proximity does not move it. Animates to the server's state and raises the usual events. |
| `SwitchNode` | On or off | `activate`, `deactivate`, `toggle` and `beginInteract` do nothing. Raises `onActivated` and `onDeactivated` when the state changes. |
| `TopDownMovementNode` | Nothing | The pawn is the player's own map view: the owning client pans it with no server correction, while the server and other clients keep it where it spawned. Call `setFocalPoint` on the owning client; to move a player's view from the server, send that client a `@ClientRPC`. |

- On a client, `onDamaged` never fires and the `onDeath` event carries only `amount: 0`: the hit itself is not replicated. Show hit reactions from a `@MulticastRPC` sent where the hit is applied.
- With `DeathPolicy.DestroyRoot`, a server whose clients hold the root hides it at once and destroys it once they all have the death, so `onDeath` fires on each client first. Use `DeathPolicy.Keep` when clients play a death animation on the body.
- `SwitchNode.onPressed` (a Button switch) fires on the server only.
- A server whose clients hold a collected `destroyOnCollect` pickup hides it at once and destroys it once they all have the collected flag, or after 2 s.
- These nodes and the stock weapons join their root's replicated entity themselves, when created and when loaded from a scene or prefab.
- `PickupSpawnerNode` never spawns on a client. Set its `multiplayerSpawner` to a `MultiplayerSpawner` placed in the level; without one, spawned pickups exist on the server only. The pickup prefab's root must be replicated for the collected flag to reach clients. `MultiplayerSpawner.spawnPrefabAt(prefabPath, position)` spawns any prefab at a world position the same way.
- `TriggerZoneNode` runs on every machine. `PlayerOnly` passes only the local pawn on a client (a client has a controller for its own pawn only) and every player on the server. Set `authorityOnly` on a zone that does gameplay (damage, score, spawning), so clients raise no events.
- `ResetPositionNode` does nothing on a client for a replicated root: the server resets a fallen pawn, and its correction moves the owner back.

## Player actions and weapons

On a connected client, `DefaultPlayerController` sends fire, alt fire, reload and interact to the server (`serverFire`, `serverAltFire`, `serverReload`, `serverInteract` and their release RPCs) and does not call the pawn. Everywhere else it calls the pawn. So the pawn's `fire()` and `interact()`, and the weapons and interactables they reach, run on the server. Fire carries the client's camera ray, and the server aims the pawn's weapons along it (`BaseWeaponNode.setAimRay`), unless the ray starts more than `DefaultPlayerController.maxAimOriginDistance` (10 m) from the pawn. A client sends a press, and consumes the input event, only when it sees something to act on: equipment on the pawn for fire, alt fire and reload, an interactable in range of the pawn's `InteractionNode` for interact. Override `canSendAction` for a pawn whose `fire()` or `interact()` uses neither. To remap an action, override `fireAction`, `reloadAction`, `interactAction` or another `*Action` method.

| Node | Online |
|---|---|
| `BaseWeaponNode` | Ammo and reload state reach the owning client: `getCurrentAmmo`, `isReloadInProgress`, `onReloadStarted` and `onReloadCompleted` follow the server. Clients play the fire sound and recoil when the server's shot reaches them. |
| `InstantHitWeaponNode` | Damage and `onHit` happen on the server only. Clients get `playHitEffect` with `hitActor` null. |
| `ProjectileWeaponNode`, `Projectile` | The server's projectile deals the damage. Each client fires a cosmetic copy (`projectile.isCosmetic`) that deals no damage and pushes nothing. `onProjectileFired` fires for both. |

- A connected client never applies projectile or hitscan damage.
- The weapon must be on the pawn before `beginPlay`. A weapon added to a playing pawn does not replicate.
- A weapon subclass that writes the ammo count or reload state itself calls `syncNetState()` after each change; without it the owning client never sees the change (`genesys-combat`, weapons online).
- Everyone sees a shot one round trip after the press, the shooter included. Shots are not predicted on the client, and there is no lag compensation: the server traces against where things are on the server.
- A controller that does not extend `DefaultPlayerController`, such as a GSS fire controller, sends its own `@ServerRPC` ([player-ownership](player-ownership.md)).
- `pawn.jump()` runs on the owning client too, so an override that gates or buffers jumps works online. The server applies the press through the movement node, not through `pawn.jump()`, and the `strength` argument is not sent.

## NPCs and AI

The server runs NPCs; clients see them through replication.

- Put each NPC under a replicated entity root, and spawn NPCs during play through a `MultiplayerSpawner`.
- `BehaviorTreeNode` runs only on the server. It does not run on a connected client's copy of a replicated NPC (`canRunHere()`), so `autoStart` and `startBehaviorTree()` do nothing there. Set `runOnClients` for a tree that only drives cosmetics. An NPC outside any replicated entity runs its tree on every machine, each one separately.
- `PlayerActor` is the nearest living player pawn to each NPC (`nearestPlayerPawn`), so on a server each NPC targets the player closest to it. To target by team, threat or sight, set `getBlackboard().playerTargetSelector`.
- `NpcMovementNode` does not navigate on a client's copy of an NPC; replication moves it.
- `AIController` (GSS NPCs) is never replicated: give it commands on the server.
- Play an NPC's cosmetic effects (an attack swing, a bark) on clients with a `@MulticastRPC` from the server.

## Not network-ready

The engine does not handle these online. Tell the creator, then build the server path yourself.

| Node or feature | What happens online | Build instead |
|---|---|---|
| `VehicleMovementNode` | No replay: a correction shifts the owner's car by the gap from the server, and a crash between two players' cars happens only on the server ([gameplay-systems](gameplay-systems.md#classic-movement)) | Accept a correction after a crash, or GSS for a game built on contact between players |
| `AnimationStateMachineNode` on a dedicated server | No mixer: no bone poses and no `onAnimationEvent` | Server hit detection uses volumes placed relative to the root and timed in data, never bones or animation events |
| Hidden information (fog of war) | Every replicated entity reaches every client; hiding is on screen only | Tell the creator a modified client can see everything |
| `World.random` | Seeded separately on each machine | Replicate a seed on your `GameSessionInfo` subclass; generate from it with `world.setRandomSeed(seed)` in its `onRep` on clients and directly on the server |
| `gameLoop.openLevel` on a connected client | Loads the level locally; the server is not told | Change levels on the server |
