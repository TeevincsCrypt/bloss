# Avatars

Description-driven character appearance: a look is data (`AvatarDescription`), resolved by id from an
avatar service, and composed at runtime onto an `AvatarAppearanceNode` from one or more GLTFs.

## The player character is an avatar

Every game's player character wears an avatar, so each player sees the look they picked. Build the
player pawn this way unless the game opts out:

- **The player is not a person**: a car, ship, ball, drone, mech, a free camera, a cursor in an RTS or
  card game. This opt-out needs no question.
- **The creator asks for a character model of their own** for the hero.
- **The game was made in NCE** (the project has `.genesys/nce.json`): its runtime in `src/runtime/` moves and
  draws the hero, and the engine pawn is a bare `ENGINE.Pawn`. Leave the hero and the pawn factory as they are;
  this opt-out needs no **Hero** line.

Write an opt-out as the **Hero** line of `GAME.md` **Design**: `own model — <reason>`. Without that line, a humanoid
hero that wears a model of its own is a defect: put the hero back on its avatar. Do not swap the avatar
for a code or Blender body to make the hero look better.

Only the player character wears an avatar. Enemies, NPCs and crowds keep `useAvatarAppearance` off (the
`CharacterPawn` default) and wear their own models. Only a player's possession picks a look, so an
AI-controlled pawn with the flag on keeps the stock mannequin, and shows it at once.

The look depends on where the game runs ([Where looks come from](#where-looks-come-from)). Outside the
editor the default look is the stock mannequin. On an avatar hero that is the player's look, not a
blockout.

## Minimum viable setup

```ts
@ENGINE.GameClass()
export class MyGameMode extends ENGINE.GameMode {
  public override initialize(options?: ENGINE.GameModeOptions): void {
    super.initialize({
      ...options,
      pawnFactory: async () => ENGINE.AvatarCharacterPawn.create(),
    });
  }
}
```

That is the whole thing. `AvatarCharacterPawn` is a `CharacterPawn` with `useAvatarAppearance` on, so
the spawner builds an appearance node and the pawn copies `PlayerInfo.avatarId` onto it when
possessed. `ENGINE.CharacterPawn.create({ useAvatarAppearance: true })` and
`ENGINE.GSSCharacterPawn.create({ useAvatarAppearance: true })` opt in the same way. A prefab or
scene property is applied in `postLoad`, before the replication member map freezes. Assigning
`useAvatarAppearance` after `create()` does not rebuild the visual, and `beginPlay` is too late
for `avatarId` to replicate. Set the game mode as the scene's Game Mode class in the editor
(World Settings). Which look each player gets comes from the avatar service the host installs; see
[Where looks come from](#where-looks-come-from).

A player pawn class of your own (fire and interact from `DefaultCharacterPawn`, or an online
`GSSCharacterPawn`) sets the flag in `initialize`, before the visual is built:

```ts
@ENGINE.GameClass()
export class PlayerPawn extends ENGINE.DefaultCharacterPawn {
  public override initialize(options?: ENGINE.CharacterPawnOptions): void {
    super.initialize({ useAvatarAppearance: true, ...options });
  }
}
```

Do **not** write your own avatar pawn — set the flag, or spawn `AvatarCharacterPawn`.

A look takes time to load. Until a player's first look is on screen and animated, the pawn shows no body. If the
look is not ready after `AvatarAppearanceNode.lookTimeoutMs` (10 s by default), or it fails, the stock mannequin
shows; a late look still replaces it. The game does not wait for it: the pawn moves and collides from the start.

## Pieces

- **`ENGINE.AvatarDescription`** — resolved look: `id`, `displayName`, `bodyParts` (slot → GLTF
  path), `animConfigUrl`, `scale`, `items`, `surfaces` (resolved skins, see below),
  `animationDriver`, optional `packUrl` / `packId`.
  Build one with `ENGINE.createDefaultAvatarDescription({ ... })`. It is not a storage format: to
  keep a look, store the recipe or pack it came from.
- **`ENGINE.AvatarBodyPart`** — R15-style slots: `FullBody`, `Head`, `UpperTorso`, `LowerTorso`, and
  the limb/hand/foot slots. A mono-mesh look fills only `FullBody`.
- **`ENGINE.IAvatarService`** — read-only: `getAvatarDescription(id)`,
  `getDefaultAvatarDescription()`, `listAvatarDescriptions()`, and `loadAvatarDescription(id)`. The
  `get*` methods only read the catalogue; `loadAvatarDescription` also downloads the look's packs
  (`ENGINE.ensureAvatarPackLoaded(desc)`) and is what composition calls. Read the current service
  with `ENGINE.getAvatarService()`; install your own with `ENGINE.setAvatarService(new MyService())`.
- **`ENGINE.MockAvatarService`** — an in-memory service. Without options it holds the `avatar-base`
  look, whose packs are not in the published engine package; pass `presets` to hold your own looks.
- **`ENGINE.AvatarAppearanceNode`** — owns the composed visual.
  `applyAvatarDescription(desc)` (re)builds it; `getAppliedAvatarDescription()` returns what is
  actually on screen (null if composition failed).
- **`ENGINE.AvatarCharacterPawn`** — `CharacterPawn` with `useAvatarAppearance` already true. The
  pawn shows no body until the look is ready. `getAppearance()` returns the component. `defaultAvatarId` is the look used when `PlayerInfo.avatarId` is empty.
- **`ENGINE.createCharacterAvatarAppearance()`** — the same posed component, for pawns with another
  base class.

## Where looks come from

| Where the game runs | Avatar service | Default look |
| --- | --- | --- |
| Play in the Genesys editor | The editor's account-backed service | `avatar-base`, with its outfits and accessories |
| Anywhere else | `ENGINE.createStockAvatarService()` | The stock mannequin (`ENGINE.STOCK_AVATAR_ID`) |

The stock mannequin ships with the engine, so it renders wherever the game runs. A game that runs
outside the editor and wants real looks installs its own service at startup with
`ENGINE.setAvatarService(...)`.

## Choosing a look per player

The engine reads `PlayerInfo.avatarId` (a replicated string — never put the whole description there
or on `JoinParams`). The id must name one immutable look: a changed look gets a new id, never new
content under the old one, because every peer resolves the id on its own and skips an id it already
composed. Stamp it in `handleNewPlayer`, which runs before the pawn spawns, so the first compose
already uses the right look:

```ts
public override async handleNewPlayer(controller: ENGINE.PlayerController): Promise<void> {
  const info = controller.getPlayerInfo();
  if (info) {
    info.avatarId = mySavedAvatarIdFor(controller);
  }
  await super.handleNewPlayer(controller);
}
```

Resolution order: the id on the appearance node (`PlayerInfo.avatarId`, else the pawn's
`defaultAvatarId`, else the service-default sentinel) → the service's default avatar → the pawn's
`defaultAvatarId` → the stock mannequin. Each step is a fallback for
the one before, tried when that look is missing, incompatible, or fails to compose.

A client can also request a look in the join handshake as `JoinParams.avatarId`. The server puts it
through `GameMode.resolveJoinAvatarId`, which by default only accepts ids the avatar service already
knows — handshake input is unauthenticated, and the id selects content packs. For now a dedicated server
is the exception: its stock service cannot know a platform look token, so it accepts any id that no other
active player holds, unless the service sets `IAvatarService.checksLookTokens`. This is temporary, until
every platform match verifies the look at admission (below). A player who took a look this way goes back to
the default look when the look's owner joins with a verified ticket.

Override `resolveJoinAvatarId` to source the look from your own profile service, returning the id of the
account's current look rather than the account id itself. An override replaces the verified look too, so
keep it by calling `super` first:

```ts
public override async resolveJoinAvatarId(
  clientId: ENGINE.ClientId,
  joinParams: ENGINE.JoinParams,
  identity?: ENGINE.ServerPlayerIdentity,
): Promise<string> {
  // A look the platform verified (or refused) wins over your own.
  if (identity?.look && identity.look.status !== 'absent') {
    return super.resolveJoinAvatarId(clientId, joinParams, identity);
  }
  return (await myProfileService.lookFor(joinParams.accountToken)) ?? '';
}
```

Return an empty string to leave the current value alone; a reconnecting player then keeps the look
their preserved `PlayerInfo` already holds.

In a platform match the look is verified at admission. When the connection names a session and carries a join
credential (WebTransport matches; plain `ws://` carries none), and the game set no `joinParams.avatarId` of its
own, the client sends a signed look ticket in the handshake, and admission passes the result to
`resolveJoinAvatarId` as `identity.look` (its third argument). With status `ok`, the default returns
`identity.look.avatarId` and ignores `joinParams.avatarId`. A refused ticket returns `''`: the default look on a
first join, the preserved look on a rejoin. Without `identity.look`, or with status `absent`, the rules above
apply, the dedicated-server exception included.

- A player's look comes from admission, never from an RPC or `joinParams` you read yourself. Do not write an
  id a client sent into `AvatarAppearanceNode.avatarId` or `PlayerInfo.avatarId`; choose looks on the server
  and apply them with `ENGINE.assignPlayerAvatar`.
- On a dedicated server, treat `avatarId` as opaque: store it, never resolve it.
- A platform look token names the player, not one look, so a player's look can change mid-match. The change
  shows on that player's next spawn.

To change the look at runtime, call `ENGINE.assignPlayerAvatar`. It stores the id on `PlayerInfo`
(so rejoin and the next spawn keep it) and on the pawn's `AvatarAppearanceNode`, which is the
replicated value clients compose. Server only:

```ts
const result = await ENGINE.assignPlayerAvatar(controller, newAvatarId);
```

It resolves to `'applied'`, `'skipped'` (a client, a peer that does not render, or no
`AvatarAppearanceNode`), `'superseded'` (a later call for the same pawn took over), or `'failed'`
(no candidate composed). Only `'failed'` is worth retrying.

The pawn never stores an empty id. A player with no look gets the pawn's `defaultAvatarId`, or
`ENGINE.AVATAR_ID_SERVICE_DEFAULT` (`'@default'`, meaning the service's default). Do not send
`'@default'` in `JoinParams.avatarId`; the server rejects it.

## Avatar on a different pawn base

A pawn with no `AvatarAppearanceNode` is left alone. `CharacterPawn` and `GSSCharacterPawn` build
one when `useAvatarAppearance` is true, with the stock mannequin inside it for a look that is late or fails.
To give avatars to some other base, replace the visual:

```ts
protected override setupVisualNode(): ENGINE.SceneNode | null {
  const appearance = ENGINE.createCharacterAvatarAppearance();
  this.add(appearance);
  return appearance;
}
```

The helper carries the capsule-relative offset and yaw the mannequin uses; hardcoding your own tends
to leave the avatar floating or facing backwards.

## Animation

`AvatarDescription.animConfigUrl` decides the animation set. The spawn hook binds the pawn's
`AnimationStateMachineNode` to the composed skeleton for you. If you compose by hand, do the
bind too — the state machine auto-discovers a mesh at `beginPlay`, before the avatar exists, so it
finds nothing:

```ts
await ENGINE.bindAnimationToComposedHost(
  asm,
  appearance.getComposedHandle(),
  desc.animConfigUrl,
  desc.animationClipSources,
);
```

Or call `ENGINE.applyAvatarToPawn(pawn, desc)`, which composes and binds in one step.

To give every look your game's own animation set, set `avatarAnimConfigUrl` on your `CharacterPawn`
or `GSSCharacterPawn` (in the editor's Avatar category, or in code before a look is applied). It
replaces each look's animconfig, and its clips are retargeted onto each look's own skeleton, so one
animconfig works for looks on different rigs. Give each of its `externalAnimationSources` a
`skeletonProfile`, or its clips cannot be retargeted. The config must drive the pawn's driver
parameters (`character-locomotion@1` for the stock pawns). The value is not replicated: author it on
the pawn class or prefab so every player has it.

Parameter contract: stock pawns declare `character-locomotion@1` via `getAvatarAnimationDriverId()`.
Every look sets `animationDriver` to the same id. Drivers are compiled into the client
(`registerAvatarAnimationDriver`) — never shipped as JS inside the pack. Ids are versioned
(`name@version`) and never replaced: registering a taken id throws, so a changed parameter set is
a new version. A pawn that returns `null` (the `Pawn` default) gets no look at all.

## Reacting to what a player wears

`appearance.onEquipmentChanged` fires once per new look with only the items and skins that changed.
`appearance.equippedComponents` lists everything the current look wears. An item (`kind: 'item'`) is a
socket accessory such as hair or a hat; a skin (`kind: 'skin'`) is clothing painted on one surface,
such as `t-shirt`. Components are compared by `key`:

```ts
appearance.onEquipmentChanged.add((_node, { equipped, unequipped }) => {
  for (const component of equipped) {
    if (component.kind === 'item' && component.itemId === 'hat') showHatBadge();
  }
  if (unequipped.some((c) => c.kind === 'item' && c.itemId === 'hat')) hideHatBadge();
});
```

It fires wherever looks are composed: clients, a listen-server host and standalone games. A
dedicated server never fires it, so do not hang gameplay rules on it there. Every look builds its
accessory nodes again, so read `component.node` from `equippedComponents` when you need it rather
than keeping the one an event carried.

## Packs

One **GAVPK** pack per look: an unencrypted binary (magic, version, then an offset index and
payloads, with `manifest.json` first), loaded into memory and served through `@avatarpack:{packId}/...` refs. An
avatar service returns each look's `packUrl`; the pack bytes are all a client needs, with no
separate key.

Pack kinds: `avatar-look` (which mesh fills each body slot, plus animconfig and optional pack-local
clips / embedded items), `avatar-parts` (body meshes only, shared across looks), `avatar-animation`
(clips only, gated on the rigs they were authored for), `avatar-skin` (materials only — shirts and
other 2D clothing), and `avatar-item` (accessory or future geometric clothing only). A look can omit
pack-local clips and keep shared `@engine` animation sources. Item refs on a description may point
at a separate item pack via `packUrl` / `packId` / `itemId`.

A look slot can hold a mesh embedded in the look pack, or reference one in an `avatar-parts`
dependency — embed for a bespoke one-off avatar, reference for a body many looks share. The look
declares that dependency, and each referenced slot stores an explicit `partId`, so it stays pinned
to the exact meshes it was built with. A parts pack may ship several variants for one slot; the look
names the variant it uses.

### Shirts and other 2D clothing (skins)

A shirt is a texture on the body already loaded, not new geometry, so it ships as a material swap
rather than an item. The mesh pack declares a named **surface** (which GLB materials it covers, and
the `uvLayout` id they are unwrapped as), a skin pack ships materials for that surface per layout,
and a look pins one skin on that surface.

Surface names are lowercase and join across packs, so one pin dresses every part declaring it —
a mono-mesh `FullBody` look and a fifteen-part body take the same pin. `uvLayout` is the
compatibility gate and has no fallback: a skin that does not cover every layout the surface
resolves to fails at pack time and is skipped with a warning at runtime. Textures referenced from
a `.material.json` are embedded into the skin pack and their URLs rewritten; prefer KTX2.

Compat is fail-closed. If a look declares a driver this build/pawn cannot run, apply falls back to the service default, then optional `defaultAvatarId`, then the stock
mannequin.

## Limits

- **Meshes are never replicated — only the id is.** The server writes `AvatarAppearanceNode.avatarId`
  on the pawn. Each peer resolves that id through its own `IAvatarService` and composes in
  `onRepAvatarId` when the pawn's channel establishes or the id changes. `PlayerInfo.avatarId` is
  still replicated, for scoreboards and rejoin, and does not compose the mesh. Two consequences: a
  peer whose service disagrees renders a different look, and a player has no
  visible body until their packs finish loading (or `lookTimeoutMs` runs out).
- **Remote players need spawner-based spawning.** A peer only composes onto pawns it actually has,
  and dynamic roots added with `world.add` do not materialize on clients. Spawn players through a
  `MultiplayerSpawner` (see the `genesys-multiplayer` skill) or remote players will not appear at
  all — with or without avatars.
- **No editor UI.** The pawn flag is code or a prefab property; there is no avatar picker in the editor.
- **A headless or dedicated server never composes a look.** It stores the id and keeps the stock
  mannequin placeholder: `getComposedHandle()` is `null`, `onComposed` and `onEquipmentChanged` never
  fire, and the look's bones and accessory sockets do not exist there. Build gameplay (damage, hit
  areas, held weapons, timing) on the capsule and the pawn, never on the composed look, or it works in
  a solo game and breaks on a dedicated server.
- Composition never throws: incompatible or broken looks walk the fallback list (service default,
  then the pawn's `defaultAvatarId`, then the stock mannequin), with a warning when the mannequin is what ends
  up on screen.
