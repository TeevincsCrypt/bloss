# GameMode

Source: .engine/src/game/GameMode.ts, .engine/src/entities/PlayerInfo.ts, .engine/src/multiplayer/interface.ts (`GameSessionState`, `DisconnectReason`).

GameMode owns the canonical rules of the match. Its match hooks (`canPlayerJoin`, `canPlayerRejoin`, `onPlayerJoined`, `onClientLevelLoaded`, `onPlayerDisconnected`, `onPendingPlayerLeft`, factories, `restartPlayer`, `ensureGameSessionInfo`) do their work only on the server and in standalone (single-player) mode. `filterChatMessage` runs only on a dedicated server with `chatEnabled`; standalone has no chat. Call join policy, spawning, and `restartPlayer` only on the server; clients read replicated `PlayerInfo` and `GameSessionInfo`.

Engine note: `World` also instantiates the GameMode on clients when a game-mode class is configured (`world.gameMode`), but the node is not replicated. On a client it is a local shell: `waitForLocalPlayerController()` and the `chatEnabled` check read it, and its `beginPlay` runs there too. Its server-side state never reaches clients, so clients must not call match hooks or read match state from it. Guard server-only work in an overridden `beginPlay` with `NetRuntime.isServer()`; client-only presentation (title, HUD, store) can run there because each client has its own instance.

`GameMode` itself is an unreplicated `InfoNode` — the framework classes it spawns (`PlayerController`, `Pawn`, `PlayerInfo`, `GameSessionInfo`) are the replicated `SceneNode`/`PrimitiveNode` roots; each already sets `replicated` and creates `ReplicationInfo` internally, so subclassing them "just works" without extra replication plumbing (see [node-replication](node-replication.md)).

## Scene prerequisite

Every multiplayer scene needs one scene-placed `PlayerSpawner`. `getPlayerSpawner()` throws when it is missing; standalone spawning does not use it. Do not hand-spawn `PlayerController`, `Pawn`, `PlayerInfo`, or `GameSessionInfo` from your own `MultiplayerSpawner`.

## What GameMode Does

- Decides whether a connecting player is allowed to join (`canPlayerJoin`) or rejoin (`canPlayerRejoin`).
- After `LEVEL_LOADED`, spawns `PlayerInfo`, then `PlayerController` and `Pawn`.
- Responds to player disconnects (`onPlayerDisconnected`) once a controller or pawn exists; a disconnect during level load calls `onPendingPlayerLeft` instead.
- Provides factory hooks for customising which classes are instantiated for each player.

## Lifecycle Hooks

### canPlayerJoin

Called when a client requests to join, before they are admitted. Return `{ allowed: false, reason: string }` to reject; the client receives the reason.

```typescript
override canPlayerJoin(_clientId: ClientId, joinParams: JoinParams, _identity?: ServerPlayerIdentity): PlayerJoinResult {
  if (joinParams.password !== this.requiredPassword) {
    return { allowed: false, reason: 'Invalid password.' };
  }
  return { allowed: true };
}
```

`JoinParams` is `Record<string, string>`: game-defined keys only, all untrusted client input. A key the client did not send is missing, so read optional keys with a fallback (`joinParams.team ?? ''`). The engine reads only `avatarId` from it. A refusal closes the client's connection with the reason (cut to 123 bytes), and the client does not reconnect. Identity is not in `joinParams`: `identity` (the third argument) carries the `playerId` and optional `profile` verified by dedicated-server admission. It is absent when no host admitted the client.

A player's look is identity too. In a platform match, admission also returns the look it verified as `identity.look`, and the default `GameMode.resolveJoinAvatarId` uses it over `joinParams.avatarId`. Never take a look from an RPC or from `joinParams` yourself, and never write an id a client sent into `PlayerInfo.avatarId` or `AvatarAppearanceNode.avatarId`: any player could then wear another player's look. On a dedicated server `avatarId` is opaque: store it, never resolve it. More in the `genesys-engine` skill, `references/avatars.md`.

### onPlayerJoined

Called when the controller and pawn are spawned. In multiplayer that is after the client finishes loading the level, not at handshake. `PlayerInfo` already exists, with the handshake metadata already applied by `applyJoinParamsToPlayerInfo`. The default implementation spawns a PlayerController, assigns ownership, and calls `handleNewPlayer` to spawn the pawn. Override to add custom logic after spawn — `super.onPlayerJoined` must be called to preserve the standard flow.

A connected client has no controller or pawn until this runs (`PlayerInfo` is already spawned). Do not treat `getPlayerControllerForClient` returning `null` during load as an error.

```typescript
override async onPlayerJoined(clientId: ClientId): Promise<PlayerController | null> {
  const controller = await super.onPlayerJoined(clientId);
  if (controller) {
    this.assignTeam(controller);  // custom post-spawn logic; do not call handleNewPlayer again
  }
  return controller;
}
```

### applyJoinParamsToPlayerInfo

Writes handshake metadata onto the player's `PlayerInfo`. In multiplayer it runs when the client finishes loading the level, after `PlayerInfo` spawns and before `onPlayerJoined`. Standalone has no handshake, so `onPlayerJoined` runs it with empty params on the `PlayerInfo` it spawns. Runs on both fresh joins and rejoins, so it must never clear a field the handshake omits — a reconnecting player keeps the state their preserved `PlayerInfo` already holds. Override to carry extra handshake fields; `joinParams` is unauthenticated client input, so validate before storing. The fourth argument, `identity`, is the same value `canPlayerJoin` got (in solo play, the play host account), and the engine has already written its `playerId` and name.

```typescript
override async applyJoinParamsToPlayerInfo(
  clientId: ClientId,
  playerInfo: PlayerInfo,
  joinParams: JoinParams,
): Promise<void> {
  await super.applyJoinParamsToPlayerInfo(clientId, playerInfo, joinParams);
  const team = joinParams.team;
  if (team === 'red' || team === 'blue') {
    playerInfo.team = team;
  }
}
```

### onClientLevelLoaded

Called after the client's PlayerInfo, PlayerController, and pawn already exist. Override for post-entry logic (HUD, match start). Do not spawn those entities here.

```typescript
override async onClientLevelLoaded(controller: PlayerController, clientId: ClientId): Promise<void> {
  await super.onClientLevelLoaded(controller, clientId);
  this.announcePlayerReady(clientId);
}
```

### onPlayerDisconnected

Called when a player disconnects after they have entered the world (controller or pawn exists). Use it to clean up player-owned nodes, notify other players, or start a respawn timer. It does **not** run if the client disconnects while still loading the level: `onPendingPlayerLeft` runs then.

```typescript
override onPlayerDisconnected(clientId: ClientId, pawn: Pawn | null, reason: DisconnectReason): void {
  super.onPlayerDisconnected(clientId, pawn, reason);
  this.broadcastPlayerLeft(clientId);
}
```

`DisconnectReason` is either `Voluntary` (player quit) or `Timeout` (connection lost).

### onPendingPlayerLeft

Called on the server when an admitted player leaves before their controller exists: while still loading the level, or after their spawn failed. `onPlayerDisconnected` does not run for that player. Release here anything `canPlayerJoin` or `canPlayerRejoin` reserved, such as a team slot, or the next player is refused for a seat nobody holds. Release the same thing in `onPlayerDisconnected` for players who did enter the world.

```typescript
override canPlayerJoin(clientId: ClientId, joinParams: JoinParams, identity?: ServerPlayerIdentity): PlayerJoinResult {
  const result = super.canPlayerJoin(clientId, joinParams, identity);
  if (result.allowed) {
    this.reservedSlots.add(clientId);
  }
  return result;
}

override onPendingPlayerLeft(clientId: ClientId, reason: DisconnectReason): void {
  super.onPendingPlayerLeft(clientId, reason);
  this.reservedSlots.delete(clientId); // left while loading
}

override onPlayerDisconnected(clientId: ClientId, pawn: Pawn | null, reason: DisconnectReason): void {
  super.onPlayerDisconnected(clientId, pawn, reason);
  this.reservedSlots.delete(clientId); // left after entering the world
}
```

To count seats, call `getServerPlayerCount()` on the server: it counts admitted players, including those still loading, and drops each one when they leave.

### canPlayerRejoin

Called at join when the verified `playerId` matches a snapshot in `inactivePlayerInfos`. The default allows the rejoin. The server stores that snapshot when `PlayerInfo.playerId` is set at disconnect and keeps it for `inactivePlayerTimeoutSeconds` (default 300; 0 turns rejoin off). An older snapshot is dropped and the player joins as new. The client stores nothing: the platform host returns the same `playerId` on the next connect. A new `ClientId` is assigned every connection. Its fourth argument, `identity`, is the same value `canPlayerJoin` gets.

### Display names

`playerName` comes from the admission profile's `displayName` when the host returned one (in solo play, from the play host account), otherwise from `generatePlayerName(clientId)`. `PlayerInfo.accountType` says which: `registered` for a signed-in account's name, `anonymous` for a play host guest's name, and `none` for a generated name. It is replicated, so clients can mark verified names. Renaming the player in game code does not change it. `joinParams` are not applied automatically. Override `generatePlayerName`, or assign a name you already validated in `canPlayerJoin`. Still render the string as text ([ui-security](ui-security.md)).

To trigger a respawn from server code, call `restartPlayer(controller)`. Override `handleNewPlayer` or `restartPlayer` to insert custom respawn logic such as resetting health or applying spawn protection.

## Factory Methods

The preferred way to configure factories is via `initialize(options)`. Pass the factory functions in the options so they compose cleanly with base class options.

```typescript
@ENGINE.GameClass()
class MyGameMode extends ENGINE.GameMode {
  public override initialize(options?: ENGINE.GameModeOptions): void {
    super.initialize({
      ...options,
      pawnFactory: async () => MyCustomPawn.create(),
      playerControllerFactory: async () => MyPlayerController.create(),
      playerInfoFactory: async () => MyPlayerInfo.create(),
      gameSessionInfoFactory: () => MySessionInfo.create(),
    });
  }
}
```

The engine calls these factories when the player enters the world (`onPlayerJoined` and the surrounding PlayerInfo spawn). Each factory must return a fully constructed node created with `.create()` — do not pass a `world` argument; the engine wires the world when adding the node.

Override the getter methods (`getPawnFactory`, `getPlayerControllerFactory`, `getPlayerInfoFactory`) instead when the factory depends on runtime state that is not available at `initialize` time.

## Registering GameMode

Decorate the GameMode subclass with `@ENGINE.GameClass()`, then pass it as `defaultGameModeClass` when constructing the game loop.

```typescript
import * as ENGINE from '@gnsx/genesys.js';
import { MyGameMode } from './myGameMode.js';

class MyGame extends ENGINE.BaseGameLoop {
}

export function main(container: HTMLElement, options?: Partial<ENGINE.BaseGameLoopOptions>): ENGINE.IGameLoop {
  return new MyGame(container, {
    ...options, // the host's gameId and matchmaking client
    defaultGameModeClass: MyGameMode,
  });
}
```

`defaultGameModeClass` is used when no scene file specifies a game mode. When a scene is loaded, the game mode stored in the scene takes precedence.

## GameSessionInfo

GameMode spawns a `GameSessionInfo` node after the world begins play (so a scene
`PlayerSpawner` is already registered). Unlike GameMode
itself, `GameSessionInfo` is replicated and is visible to all clients. Use it as the
canonical place to store match state that clients need to read.

Built-in replicated properties on `GameSessionInfo`:
- `sessionState` — `Initializing`, `WaitingForPlayers`, `Starting`, `InProgress`, `Ending`, or `Shutdown`.
- `playerCount` — number of connected players.
- `countdown` — countdown timer value, or `undefined` when not counting down.

The server copies these from the network session on every join, leave and session state change, overwriting whatever the game wrote. Read them; never drive a match with them. On the server, reach the node through `gameMode.getGameSessionInfo()`. On clients, `GameSessionInfo` is a regular replicated node in the world — retrieve it with `world.getNode(ENGINE.GameSessionInfo)`.

Keep the match's own phase and countdown in replicated properties on your subclass (below), written by server-guarded GameMode code.

To expose additional match state to clients, extend `GameSessionInfo` and add replicated properties, then register the subclass via `getGameSessionInfoFactory()` on your `GameMode`.

```typescript
@ENGINE.GameClass()
class MySessionInfo extends ENGINE.GameSessionInfo {
  @ENGINE.property({ replicate: true })
  public roundNumber: number = 1;

  @ENGINE.property({ replicate: true })
  public winningTeamId: number = -1;
}

// In MyGameMode:
override getGameSessionInfoFactory(): () => ENGINE.GameSessionInfo {
  return () => MySessionInfo.create();
}
```

## Lobby scene (hub)

A hub lobby is its own scene, set as `lobbyScene` in the project file. It runs on its own server, where players gather before matchmaking into the game. It is not the in-match "waiting for players" phase: build that from `PlayerInfo.isReady`, below.

### Lobby template

The engine ships a lobby scene to start from: `@engine/assets/scenes/lobby-hub.genesys-scene`, an octagon plaza with GameMode `ENGINE.LobbyGameMode`, a player start and spawner, and four portals (`Portal West`, `Portal North`, `Portal East`, `Portal South`). The portals are labelled Mode A to Mode D, all on queue `ffa-8`, with match types `mode-a` to `mode-d`. Its materials are under `@engine/assets/materials/lobby/`.

- `action_scene` with `action: "addLobby"` copies it into the project (default `assets/scenes/lobby.genesys-scene`, or `scenePath`) and sets it as the Lobby Scene. A taken name gets a number; nothing is overwritten. It is blocked when the project already has a Lobby Scene, and it is not undoable.
- In the editor, **Play → Lobby Scene** in a project with no Lobby Scene offers **Create from Template**, which does the same.
- After the copy, open the scene and change each portal's fields, delete the portals the game does not need, and duplicate one for each extra choice. The plaza is primitives with engine materials: restyle it freely.

### Lobby portals

- An `ENGINE.LobbyPortalNode` is a vertical cylinder zone (`radius`, `height` up from the node; rotation and scale do not change it). While the local player stands in one, the lobby shows a prompt with its `label`. Holding E, or pressing and holding the prompt on a touch screen, for `holdSeconds` starts the search. `holdSeconds` 0 travels on the first press.
- The search uses the portal's `queueId`, `matchType` and `map`. A blank `queueId` uses the GameMode's `findMatchQueueId`; a blank `matchType` or `map` is left out. Join params come from `getFindMatchJoinParams()`, as for Find Match.
- Matchmaking only matches players whose tickets have the same queue, match type and map, and the game server receives the match type and map (`gameMode.getMatchType()`, `gameMode.getMatchMap()`). Put the game mode in `matchType`: join params never separate players.
- The portal runs on the client: the lobby consumes E while the player stands in a portal, so the press never reaches the server as an interact. Do not add an `InteractionNode`, a trigger or key listeners for portals.
- A portal shows as closed, with the reason on the prompt, in in-editor Play (no matchmaking), while a search runs, and while the player is in a private room.
- Close a portal for your own reason by overriding `canUse(pawn)` on a `LobbyPortalNode` subclass, or `getPortalClosedReason(portal, pawn)` on the GameMode (call `super` to keep the defaults). Send players somewhere else, such as a solo game on this machine, by overriding `travelFromPortal(portal)`. Restyle the prompt with `createPortalPromptOptions()`, or turn it off with `showPortalPrompt = false`.

- The lobby scene's GameMode is `ENGINE.LobbyGameMode`, or a subclass of it. A lobby server refuses a scene with any other GameMode.
- `LobbyGameMode` gives avatar pawns, caps players at the platform `LOBBY_MAX_PLAYERS`, keeps backfill open while seats are free, and keeps chat on. Do not add a player cap or a backfill switch of your own.
- Clients get the default `LobbyHud`: the player list, the count, and a Find Match button that queues on the GameMode's `findMatchQueueId` (empty hides the button). Name `LobbyGameMode` in the lobby scene, or clients get no HUD. To customize it, override `createLobbyHudOptions()` and spread `super.createLobbyHudOptions()` (labels, `customStyles` with `--lobby-*` variables, `position`). Override `findMatchFromLobby()` to change the button. Set `showLobbyHud = false` to build your own. Do not build a second roster panel on top of it.
- Override `getFindMatchJoinParams()` to send handshake values (team, chosen character) to the game server. They are the only thing that carries from the lobby into the match.
- Set `showRooms = true` for private rooms: Create room makes a private party on `findMatchQueueId`, friends join by typing its id, the host (the creator) presses Start, and the whole room lands on one game server. Leave `roomMaxPlayers` at 0 (the queue's maximum) unless the game needs fewer; the API refuses more than the queue holds. Find Match is hidden while the player is in a room. Override `createRoomFromLobby()`, `joinRoomFromLobby(roomId)`, `startRoomFromLobby()` or `leaveRoomFromLobby()` to change a button. Do not build a separate party UI on top of it.
- To get players into the lobby, call `gameLoop.joinLobby()` from a client: a title screen, or a game server for "back to lobby" (it drops the current server first). It takes no queue. Nothing carries over from a match except the `joinParams` you pass.
- On cloud play, `joinLobby()` asks matchmaking for a seat, waits while a new lobby starts, and connects. In-editor Play has no matchmaking, so there `joinLobby()` throws a `MatchmakingError` with `notAvailable` set. Catch it, show a short message, and keep the player where they are. Do not invent a lobby queue id. Test the lobby with Play → Lobby Scene.
- Clients do not get a lobby flag. In client code, check `world.gameMode instanceof ENGINE.LobbyGameMode`.
- A lobby does not travel: `openLevel` is ignored on a lobby server. Do not write saves or leaderboard results from lobby code. On the server, check `gameMode.isLobbyServer()`.
- For a lobby scene built by hand, tell the user to right-click the scene and choose **Set as Lobby Scene**, then choose **Lobby Scene** in the Play menu. That starts the desktop local server as a lobby. From a terminal, run `launcher-server <folder> <name> --match-type lobby`.
- In-editor Play runs one local server and has no matchmaking, so players cannot travel from the lobby to a game server or back. The HUD shows Find Match and the room controls disabled with a cloud-play notice. That is expected: do not try to fix it, and do not build a local matchmaker. Check `gameLoop.hasMatchmaking` before calling matchmaking from your own UI. Test the game level on its own with Multiplayer on.
- For a scene with several modes, branch on `gameMode.getMatchType()` and `gameMode.getMatchMap()` on the server. In the editor, the user sets them in the **Match type** and **Map** fields of the multiplayer menu next to Play; on cloud play the platform sends them.

## PlayerInfo

`onPlayerJoined` spawns one `PlayerInfo` node per player, in every play mode — standalone games get one too. It is created **before** the pawn, so spawn logic can read per-player state (team, chosen avatar) while building the pawn. `PlayerInfo` is replicated, so all clients can read every player's data — use it for scoreboards, player lists, team assignments, and lobby ready-up systems.

An avatar pawn (`useAvatarAppearance`, or `AvatarCharacterPawn` from `pawnFactory`) copies the look onto `AvatarAppearanceNode.avatarId` when it is possessed (the player's id, else the pawn's `defaultAvatarId`, else `AVATAR_ID_SERVICE_DEFAULT`). Clients compose from that property in `onRepAvatarId`. `PlayerInfo.avatarId` stays the record for rejoin and the next spawn; it does not apply the mesh. Change a look with `ENGINE.assignPlayerAvatar(controller, avatarId)`.

Built-in replicated properties on `PlayerInfo`:
- `clientId` — `ClientId` (uint16) unique identifier for the player's connection.
- `playerName` — display name.
- `accountType` — where the engine took `playerName` from: `registered`, `anonymous`, or `none` when generated.
- `isReady` — ready state for lobby systems.
- `team` — team assignment string (e.g., `'red'`, `'blue'`, `'spectator'`, or empty for FFA).
- `score` — current score.
- `ping` — current ping in milliseconds.
- `isAlive` — whether the player is currently alive.
- `kills` / `deaths` — kill and death counts for deathmatch modes.
- `playerId` — the account id from dedicated-server admission, or empty. Used to re-link a reconnecting player to their saved info.

On the server, access a specific player's info via `controller.getPlayerInfo()`. On clients, all `PlayerInfo` instances are regular replicated nodes in the world — retrieve them with `world.getNodes(ENGINE.PlayerInfo)` to build a scoreboard or player list.

To add per-player state that clients need to see, extend `PlayerInfo` and register the subclass via `getPlayerInfoFactory()` on your `GameMode`.

```typescript
@ENGINE.GameClass()
class MyPlayerInfo extends ENGINE.PlayerInfo {
  @ENGINE.property({ replicate: true })
  public characterClass: string = 'warrior';

  @ENGINE.property({ replicate: true })
  public coins: number = 0;
}

// In MyGameMode:
override getPlayerInfoFactory(): () => Promise<ENGINE.PlayerInfo> {
  return async () => MyPlayerInfo.create();
}
```

## What Not to Do

- Do not ship a multiplayer scene without a scene-placed `PlayerSpawner`.
- Do not call spawning, `restartPlayer`, or join policy from a client. The client's GameMode is an unreplicated local copy; those methods are ordinary TypeScript, so a client call is not rejected for you and never updates the server.
- Do not store match state that clients need to see directly on GameMode. GameMode is not replicated — put shared state on `GameSessionInfo` or another replicated node instead.
- Do not spawn nodes from `canPlayerJoin`. Only spawn from `onPlayerJoined` or later. A client that is still loading the level has not entered the game yet.

Reference: See GameMode.ts in engine source.
