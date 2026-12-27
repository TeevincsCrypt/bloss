# Choosing and managing boards

## Choose the boards

Start from what the player compares, not from the genre. Scores compare only under the same conditions: the same conditions share a board, different conditions get separate ones. Ask:

- **What is one result?** The end of a run, a cleared level, a match won, a running total.
- **What compares fairly?** Times on one track do not compare with times on another. Scores from an easy mode do not compare with a hard one.
- **How does the player move between units?** Levels, tracks or songs picked at will each stand alone, so a board per unit fits. Units played in one sitting as a single run produce one result at the end, so one board for the run fits. A game can offer both: a board per unit and one for the run total, which the game computes and submits itself.
- **What repeats?** Daily, weekly or seasonal play is a schedule on one board, never a board per period. A reset happens at the same UTC time for everyone, so a daily challenge should key its content to the UTC date, and a player's local day will not line up with it.
- **Which modes does the game have?** Single-player and multiplayer scores do not compare. A game with both gets a board set for each, with its own keys such as `<unit>-solo` and `<unit>-multiplayer`. A board is `client` (single-player) or `server` (multiplayer), never `both`. A multiplayer score is written by the dedicated server, even when a client could submit it.
- **What is worth ranking?** Rank what players care to compete on. With many units, rank only the ones players race, or one board for a total.

Genres suggest where to start, and none of them fixes the answer. A game with one result per run usually needs one board; a game of timed units may rank each unit or only the whole run; a game of discrete content such as songs or puzzles may rank each piece or a daily challenge; a competitive game may count wins over time. If the design does not fit, follow the design.

`genesys.queryLeaderboards({ operation: 'suggestBoards', gameType, multiplayer, partitions })` returns a starting point by genre and creates nothing. `gameType` is one of `arcade`, `endless-runner`, `shooter`, `survival`, `puzzle`, `racing`, `platformer`, `rhythm`, `sports`, `idle`, `other`; use `other` when none fits. Pass `multiplayer: true` when a dedicated game server submits scores. Pass `partitions` (unit ids) for a board per unit. Treat the result as a draft to change. Set `submissionMode` to `client` for a single-player board and `server` for a multiplayer board. For a game with both modes, call it once per mode (`multiplayer` false, then true) and give each set distinct keys.

Before suggesting, read the game: how results are produced, whether levels or tracks exist, and how a player moves between them. When the creator asked for leaderboards and the game calls for 5 boards or fewer with one clear structure, create them without asking again: dry run, apply, then report each board with a reason and say how to change it. Otherwise say what you recommend and why in one short message with a reason per board, create only what the creator accepts, and follow their choice. Ask as soon as the question is clear, not after the rest of the work.

## Create and manage

The tools run in the editor with the creator's Studio login and are hidden from the compact surface: call them through `run_script` (`genesys.queryLeaderboards`, `genesys.actionLeaderboards`) or `batch_execute`, after the readiness probe in `genesys-mcp-orchestrator`. A project must be open.

`genesys.queryLeaderboards({ operation })`:

- `getState`: game id (`null` until linked) and the number of boards.
- `listBoards`: every board with its settings and the live period of each schedule.
- `suggestBoards`: see above.

`genesys.actionLeaderboards({ action, ... })`. Always run with `dryRun: true` first and show the creator the plan:

- `createBoard`: `key`, `name`, `description` (what it ranks), `sortDirection`, `updateMode`, `submissionMode`, optional `scoreUnit`, `minScore`, `maxScore`, `schedules`, `retentionCount`. Refused when the key exists or the game already has 200 boards (a runaway guard). From 12 boards on, each create warns: add one only for a unit the game really has, agreed with the creator.
- `updateBoard`: `key` plus the settings to change. A change core says would reset the standings is refused until the creator agrees and you send `confirmReset: true`. The key and owner type never change.
- `resetBoard`: `key`, and `schedule` when the board has several. Archives that schedule's standings. Destructive.
- `deleteBoard`: `key`. Removes the board with its entries and archives. Destructive.

`resetBoard` and `deleteBoard` apply only with `confirmKey` equal to the board key, and their dry run reports how many entries would be lost. Say that number to the creator before applying. An apply is refused until a dry run of the same action, board and schedule has run, and each dry run allows one apply. It is refused with `leaderboards_board_changed` when the board changed after the dry run: run the dry run again and say what it shows now.

```js
// run_script(apply), after the creator agreed
await genesys.actionLeaderboards({
  action: 'createBoard', key: 'track-1-best-lap', name: 'Track 1 best lap',
  description: 'Fastest lap on track 1', sortDirection: 'asc', updateMode: 'best',
  submissionMode: 'client', scoreUnit: 'milliseconds', schedules: ['none', 'weekly'],
});
```

## Keys

A key is 1 to 64 letters, digits, `_`, `:` or `-`, and never changes. Game code names a board by its key, so a mismatch shows up only as `NOT_FOUND` when a player opens a screen.

- **Derive, do not type.** Keep one small module that builds a key from a unit's stable id, such as `boardKeyFor(levelId)` returning `` `${levelId}-best-time` ``. Never derive from a display name, which can change. A level then reaches its board through its own id, and no second list can drift.
- **A fixed set of boards** (one board for the whole game, a run total) needs no derivation: one constant, `LEADERBOARD_KEYS`, in that same module.
- **Create from the same list.** Read the unit ids from the game's level data, pass them as `partitions`, and create the boards with the keys the module produces. Create boards before wiring the game.
- **Check for drift.** Compare `listBoards` with the keys the game derives. Report a unit with no board and a board with no unit. Do this after adding, renaming or removing a level, and before publishing.
- **Removing a unit** leaves its board and entries in core. Ask the creator before deleting it: players may still see its standings.
