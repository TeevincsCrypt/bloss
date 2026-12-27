# Showing leaderboards

Build the UI with the game's own style: see `genesys-ui` for fonts, HUD layer and screens, and `genesys-game-boot` for where a screen sits in the state machine. Keep a leaderboard out of the HUD during play.

## Starter panel

`.agents/skills/genesys-leaderboards/templates/src/leaderboards/` holds a ready-made score panel. Copy both files into the game's `src/leaderboards/` and edit them there: `leaderboard-view.ts` (the data and states, engine-free) and `leaderboard-panel.ts` (an `ENGINE.Card` with compact `#rank name score` rows and `ENGINE.Button` tabs that only draws the view's state). The UI Kit template shows it with demo data.

```ts
const panel = new LeaderboardPanel(ui, {
  reader: window.genesysPlayLeaderboards!, // or the game's wrapper
  key: BOARDS.highScore,
  schedules: ['none', 'weekly'],
  onClose: () => panel.hide(),
});
await panel.initialize();
panel.show();
```

- The panel reads when it opens and when a tab is selected, and never polls.
- A guest sees the top table and a button that calls `requestSignIn()`.
- A player outside the top rows is pinned under the table. The player's own row is bold and tinted with the CSS custom property `--lb-self`, which defaults to the engine's primary blue: set it to the game's accent color.
- Change the words in `MESSAGES`, the look through the `ENGINE.Card` options and the `lb-*` classes, and the row by changing `createRow()`.
- Pass the board's `scoreUnit` so `milliseconds` boards show `m:ss.mmm`.
- Pass the board's `sortDirection` too, so a time board merges seeds lowest first.
- The table is always `limit` rows tall. A slot with no score yet is a placeholder row: its rank, with dashes for the name and score. A board with no scores shows only placeholder rows and no message. A failed read shows the failure and no placeholder rows.
- A new game has no players, and a bare all-time board looks abandoned. Propose about ten seed entries to the creator for the all-time board only: developer or game-character names with scores the first players can beat. Pass them as `seed`. Tell the creator these are placeholders and let them pick the names.
- Seeds merge into the all-time table, ranked with the real entries, while it holds fewer than `limit` real entries. A daily, weekly or monthly table never shows them, because a seed would claim a score for that period. Seeds drop out once real entries fill the page. They are never submitted to the board.

## What to show

A board can carry several schedules at once (all-time, nightly, weekly, monthly), and each one is a separate ranking with its own entries and its own rank for the same player. Tell the creator which schedules the board has and how the screen presents them before building it.

Default to one page: one board, one schedule, the top 10 and the player's own rank, fetched once when the screen opens. Fetch another board or schedule only when the player switches to it, and do not prefetch tabs. Add paging or scrolling only when the design needs more than the top 10 (see Long lists). Each extra view costs a backend query.

- **Result screen**: after the run, submit, then show the player's rank and a "New best" line when `updated` is true. Show the local score first; the rank arrives when the request answers. Do not hold the screen for it. See "Show the player's new score".
- **Top table**: `getTop(key, { limit: 10, schedule })`. Rank, `displayName`, score. Highlight the row with `self`. Format `milliseconds` boards as `m:ss.mmm`.
- **Player's own rank**: `getMyEntry(key, { schedule })` returns the global `rank` and `score`, or `null` with no entry. Show it as a pinned "You: #137" row under the top table when the player is outside the loaded rows. Hide the pinned row when `self` is already in the table, so the player is not listed twice.
- **Around me**: `getAround(key, { size: 3, schedule })` shows the neighbours above and below the player. Use it for a "near you" block under the top table. It is an empty list when the player has no entry.
- **Schedule switch**: a tab per schedule the board has (All time, Today, This week, This month), from `resetSchedules`. Show only the tabs the board has, and default to the one the game is about (a weekly challenge opens on This week). One schedule is shown at a time: the table, the pinned rank and the around block all read the same `schedule`. Periods end at UTC boundaries, the same moment for every player: when showing a time left or a reset time, convert it to the player's local time, and never assume "Today" ends at their midnight.
- **Past periods**: `getArchives(key, { schedule })` lists ended periods (newest first), and `period` on a read shows one. Offer a "Last week" view only when the board's `retentionCount` is above 0 and the design wants it. The player's own rank in an archived period comes from `getMyEntry` with the same `period`.
- **Board switch**: for games with a board per track or level, preselect the one the player just played.
- **Entry from the menu**: one Leaderboards button on the title or pause screen. Do not add it when the game has no board.

## Layouts

Pick by how much the player cares about the ranking:

| Need | Layout |
| --- | --- |
| A single result | Result screen: score, rank, "New best" |
| Glance at the standings | Top 10 plus a pinned "You: #N" row |
| Compare with the neighbours | Top 3 or 5, then the `getAround` window around the player |
| Browse the ranking | Scrolling list with paging, pinned "You" row, optional jump-to-me |
| Several periods | Schedule tabs above any of the layouts above |

## Long lists

- `getTop` pages by cursor: `limit` is 1 to 100, and `nextCursor` is `null` on the last page. Pass the cursor back unchanged. It is opaque and only valid for the same board, schedule and `period`: drop it when any of them changes.
- Paging fits two UIs: a "Load more" button, or infinite scroll that requests the next page when the player nears the end of the list. Append pages and keep the cursor. Do not request a page while one is in flight.
- Do not load pages ahead of the scroll, and do not load the whole board. Pages of 20 to 50 rows are enough.
- `includeTotal: true` adds `total` to a `getTop` page. Ask for it on the first page only, to show "#137 of 2,410".
- Rows are ordered by rank, so a row's rank is its position. The pinned "You" row stays visible while scrolling (sticky at the bottom or top of the list) when the player is not on a loaded page.
- A "Jump to me" control is `getAround`, not paging to the player: show that window in place of the list and offer "Back to top".
- Ranks move while the player scrolls. Pages are not a snapshot, so a player can appear on two pages or be skipped at a boundary: de-duplicate by `rank`.

## Show the player's new score

The player expects the score they just posted to be on the screen. Do this in order after `submitScore`:

1. Show the run's score from the game, at once.
2. From the answer, `schedules[schedule].score` is the player's standing in that schedule, which is the run's score on `best` and `latest` boards where `updated` is true, the kept best where it is false, and the running total on `cumulative` boards. Show that as "Your best" or "Your total", and show "New best" only when `updated` is true. Do not label the run's score as the best when `updated` is false.
3. Drop every cached read for that board, then read `getMyEntry` for each schedule the screen shows. The answer to `submitScore` has no rank.
4. Fetch the top table after the submission, not before: a table loaded before the submit does not contain the new score. Where the order cannot be guaranteed (the table opened first), re-read once after `submitScore` resolves.
5. If `getMyEntry` is `null` or has an older score than the submit answer, show the submit answer's score with the rank as a placeholder and read again once after a short wait. Do not loop.
6. Replace a row in the table by the `self` flag when the entry changes, and when the player is in the loaded rows, move the row to its new place or reload the page.

After `UNAVAILABLE` on submit, read `getMyEntry` before submitting again ([game-api](game-api.md)). A guest has no entry: show the run's score and the sign-in offer, and after the player signs in, offer a submit for the run they just played.

A run that ends before the player may submit again (10 seconds on a board) answers `RATE_LIMITED`: keep the run's score, retry once after the interval, not in a loop.

## Ties, ranks and units

- Show the rank the board gives and never number the rows yourself: the board decides ties.
- Rank is global within one schedule and period. A tab change changes the player's rank.
- `sortDirection` `asc` ranks the lowest score first (times). Format and label by the board's `scoreUnit`.
- A board with `minScore` or `maxScore` never holds a score outside it.

## States every screen needs

| State | Show |
| --- | --- |
| Loading | Placeholder rows, no spinner over the game |
| No scores yet | Placeholder rows only, with no message |
| Guest | The table is hidden; a "Sign in to rank" button calling `requestSignIn()` |
| `UNAVAILABLE` | "Leaderboard unavailable", a retry button |
| No host (`window.genesysPlayLeaderboards` undefined, as on a game served by `pnpm dev`) | Hide the leaderboard entry points |

## Rules

- Never block gameplay, a restart or a menu on a leaderboard request.
- Do not poll. Refresh on open, after a submission and when the schedule or board changes. Reads are rate limited ([game-api](game-api.md)): a scroll handler must not call `getTop` per scroll event.
- Do not show or log tokens or ids; show `displayName`.
- Check the result screen with a guest, a registered player and an offline run before reporting it done. In the editor's Play also check: a new best and a worse score (`updated` false), the player outside the top 10, every schedule tab, a reset crossed with `advanceTime`, and a list long enough to page. In the editor's Play, `window.genesysLocalLeaderboards.setAccount('guest')` and `setAccount('unavailable')` produce the first and last.
