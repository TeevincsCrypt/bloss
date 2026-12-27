---
name: genesys-leaderboards
description: "Leaderboards for a published Genesys game: deciding which boards a game needs and which schedules they carry, creating and managing them through the editor's MCP tools, submitting the player's score, and showing top scores, schedule tabs (all-time, daily, weekly), paging, the player's rank and standings in the game's UI. Use when a game should rank players by score, time or wins, add a high-score or best-lap table, weekly or nightly standings, or a results screen with rank."
metadata:
  tokens: 1287
---

# Leaderboards

A board ranks players by one score. Boards belong to one game and live in core. The creator manages them in the editor's Dashboard, Leaderboards page. Agents create them through the editor's MCP tools. The game submits and reads scores through `window.genesysPlayLeaderboards`.

A board has: a `key` (fixed once created), a `name`, a `description`, `sortDirection` (`desc` higher wins, `asc` lower wins), `updateMode` (`best` keeps the best, `latest` the newest, `cumulative` adds submissions up), `submissionMode` (`client` the player's own game, `server` a dedicated game server, `both`), `scoreUnit` (`number` or `milliseconds`), optional `minScore` / `maxScore`, `schedules`, and `retentionCount` (past periods kept, 0 to 10). Scores are whole numbers.

One board carries all its schedules: `none` (all-time), `nightly`, `weekly`, `monthly`, in any mix. There is no hourly schedule. A schedule is never a reason for a second board. Resets are global: every schedule rolls over at the same UTC time for everyone, not at the player's local midnight.

## Workflow

1. **Decide the boards** from what players compare, not from a template: scores compare only under the same conditions, so conditions that differ get separate boards and conditions that do not share one. Fewer is better. Game-type presets are defaults, and the creator's design wins: [boards](references/boards.md).
2. **Name the keys, then create the boards** with the MCP tools before wiring the game. A request for leaderboards is the creator's go-ahead for a clear structure of up to 5 boards: run the dry run, apply, and report each board with its reason. Derive keys from stable ids in one place, never from display names: [boards](references/boards.md).
3. **Wire the game**: submit when a run ends, read when a screen shows standings: [game-api](references/game-api.md).
4. **Show them**: a board with several schedules (all-time, daily, weekly, monthly) is several rankings, so propose how the screen presents them (tabs, a default period) to the creator. Then build the top table, paging or scrolling when the design needs more than the top 10, the player's own global rank beside the top N, and a result line after a run that includes the score just submitted: [display](references/display.md). Start from the ready-made score panel there instead of writing the table from scratch. For a new game with no players, propose seed entries for the all-time board only, so it is not bare; periodic boards show empty slots instead.
5. **Verify** in three places ([game-api](references/game-api.md)). The editor's Play simulates the project's real boards: scores are not saved and other players are bots. The link for the game in the Dashboard opens the play page, which has the real leaderboards and the player's login, for the uploaded version of the game: check the real thing there once before reporting done. A game served by `pnpm dev` has no host, so `window.genesysPlayLeaderboards` is undefined and the game must work without it.

## Rules

- Ask the creator before creating more than 5 boards, or when the structure is a real choice: a board per unit or one for the run total, or modes that are unclear. Ask in the turn the request arrives, then carry on with work that does not depend on the answer.
- Ask the creator before any reset, delete or change that resets standings. Show the dry run first.
- A reset, a delete and an update with `confirmReset` ask the creator in an approval prompt, even when the editor's MCP tool is set to Auto, unless the creator turned on Allow Destructive MCP Operations in the AI settings. The apply waits for the answer: do not retry it, and treat a refusal as final.
- Creating the first board of a project with no game creates a cloud game and links it. `getState` shows `gameId: null` for such a project: call it first, and when the id is `null` ask the creator straight away whether to create a new cloud game or use one they already have (its id goes in the project file's `gameId`). Report the `gameCreated` warning in the result after.
- In multiplayer a dedicated game server writes the scores, never the client. A game with both single-player and multiplayer gets separate boards for each, never one board for both: `client` for single-player, `server` for multiplayer, and not `both`. [boards](references/boards.md)
- Never submit from a loop or per frame: one submission per run end. Core allows one submission per player per board every 10 seconds, then answers `RATE_LIMITED`.
- Only registered players are ranked. A guest gets `SIGN_IN_REQUIRED` to submit or read their own rank (top entries, archives and `ownerId` reads work without sign-in): keep the run playable, show the result locally, and offer sign-in with `requestSignIn()` at the moment the score matters. See `genesys-player-accounts`.
- A player board's entries carry `displayName` and `self`, never another player's id. Show the name, highlight `self`.
- Bans and removing entries are not part of this skill or the MCP tools: the creator does them in the dashboard.
