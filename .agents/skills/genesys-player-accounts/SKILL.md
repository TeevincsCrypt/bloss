---
name: genesys-player-accounts
description: Player login for a published Genesys game — anonymous play, create account, sign in, keep progress, leaderboards, and purchases that need a logged-in player. Use when the game should read the current player, open the host account panel, or when saved progress or multiplayer should keep Show Sign-in Bar on.
metadata:
  tokens: 1511
---

# Player accounts

Published games (`/play/{gameId}`) give the player an anonymous account the first time the game reads it (or the player opens the host Account panel). Page load alone does not create one. The game never collects an email or password. When a feature needs a lasting identity, ask the play host to open its account panel. The host popup is the only place credentials are entered.

Confirm signatures in `.engine/src/play/genesys-play-shell.ts` before writing calls.

## When to ask

Ask only at the interaction that needs a registered player: buying, submitting a score, saving progress that must survive a new browser. Submitting and showing scores: `genesys-leaderboards`. Do not block the rest of the game, and do not put an account button in the HUD unless the creator asked for one.

When the game saves progress that must survive a new browser, or the game is multiplayer, leave **Show Sign-in Bar** on in Project Settings and republish, unless the game already has its own account UI.

Editor play and local play have no player account. Treat that as "this session cannot sign in" and let the feature no-op or run without persistence.

## Read, then request

Import the engine as `import * as ENGINE from '@gnsx/genesys.js'`.

```ts
const account = await ENGINE.readGenesysPlayerAccount();
if (account.status === 'registered') {
  // account.playerId is stable. Use it as the player key.
  return;
}
if (account.status === 'anonymous') {
  ENGINE.requestGenesysPlayerAccountLogin();
}
```

| `status` | Meaning |
| --- | --- |
| `registered` | Signed-in account. `playerId` and `displayName` are set. |
| `anonymous` | Guest for this browser. The first connected Sandbox account adopts this `playerId`. |
| `unavailable` | No host account (editor play, local play, an older host, blocked cookies, or the host is down). Do not open UI. |
| `unknown` | Only from `peekGenesysPlayerAccount()` on a host older than it. `readGenesysPlayerAccount()` waits for the host's answer and never returns it. |

`requestGenesysPlayerAccountLogin()` opens the host panel only for `anonymous`. It returns immediately and does nothing for `registered` or `unavailable`. The popup explains the transition, then opens the standard Sandbox page for sign-in or registration.

The first Sandbox account that has no Genesys player mapping adopts the current guest `playerId`. A known account resumes its existing `playerId` and leaves the current guest progress behind. Key saved data by `playerId` from the first read so the host can preserve it without copying game data.

The deprecated alias `requestGenesysPlayerAccountUpgrade()` was removed in engine 19; call `requestGenesysPlayerAccountLogin()`.

## Check without creating a guest

To show the player's name or a sign-in button before the game needs a `playerId`, call `ENGINE.peekGenesysPlayerAccount()` instead. It never creates a guest.

```ts
const account = await ENGINE.peekGenesysPlayerAccount();
if (account.status === 'registered') {
  showName(account.displayName);
} else if (account.status === 'signedOut' || account.status === 'anonymous') {
  showSignInButton(); // on click: readGenesysPlayerAccount(), then requestGenesysPlayerAccountLogin()
}
```

`signedOut` means the host runs accounts but this browser has no player yet. Sign-in needs a guest first, so the button reads the account (which creates the guest) and then requests login. A host older than this call answers `unknown`: leave the label out.

## Solo play

In solo play, `GameMode` fills the player's `PlayerInfo` from the account before the player spawns, with the same peek, so it never creates a guest. A signed-in player or an existing guest gets `playerId` and `playerName`. A new visitor, editor play and local play keep a generated name and an empty `playerId`. To give every solo player an id, set `standaloneCreatesGuest = true` on the game mode: it reads with `readGenesysPlayerAccount()`, which creates a guest. Multiplayer players take their id and name from the game server instead.

## Matchmaking identity

Do not set a player id or an auth token on the host matchmaking client. Published play sends a ticket for the player cookie. Editor and local play use the editor session, and a signed-out request fails with `Sign in to use matchmaking`.

A client that calls the matchmaker itself can use `ENGINE.createGenesysMatchmakingAuthTokenProvider()`. Null (editor play, local play, an older host) means send the development `dev:<playerId>` header, which only a local matchmaker accepts. Cloud play throws when it cannot issue a ticket. Do not cache or forward the ticket yourself.

The game's copy of `account` goes stale after the popup. On the next attempt of the same action, call `readGenesysPlayerAccount()` again. Do not poll.

## Log out

Use the host API for a custom logout button:

```ts
const guest = await ENGINE.logoutGenesysPlayerAccount();
```

Logout clears only the in-game session, not the shared Sandbox/editor SSO session, and immediately returns a fresh anonymous player. The old account and its progress remain intact. Hosts older than the logout API return `unavailable`.

## Rules

- Never build an email or password form, and never read or store tokens, cookies, or the account email. The claims are `playerId` and `displayName` only.
- `playerId` is the identity key. `displayName` is a label, not a login.
- If `status` is `unavailable`, skip the gated action. Do not show an error that tells the player to sign in.
- Do not call the play HTTP routes from game code. The host owns the session.

## Host sign-in bar

Project Settings has **Show Sign-in Bar** (`showPlayerAccountButton` in the project file). It is on unless the creator sets it to false, and a published game shows the change only after the next publish. Guests see a sign-in bar at the top of the game (at the bottom on a phone): **Sign in** opens Sandbox login, and dismiss hides the bar for that visit. Signed-in players see their name, which fades until the pointer is over it, and can log out from that pill. On a touch screen the initial stays in the corner. Leave it on when the game saves progress that must survive a new browser, or when the game is multiplayer. Leave it off when the game supplies its own account UI. Do not add a separate account control to the HUD. The setting does not change the API above.
