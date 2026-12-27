# Game API

The play page sets `window.genesysPlayLeaderboards` in the game frame before the game starts. In the editor's Play it is a simulator on the project's real boards (`simulated` is `true`). The play page that the Dashboard's link for a game opens sets the real one. It is absent on a game served by `pnpm dev` and on any host without it. Wrap it once, in `src/leaderboards/leaderboard-client.ts`, and call the wrapper everywhere.

```ts
export interface LeaderboardEntry {
  rank: number;
  score: number;
  displayName?: string | null; // player boards
  self?: boolean;              // player boards: the reader's own entry
  ownerId?: string;            // boards of another owner type
  metadata?: Record<string, unknown> | null;
}
type Schedule = 'none' | 'nightly' | 'weekly' | 'monthly';
interface ReadOptions { schedule?: Schedule; period?: string; includeMetadata?: boolean }

export interface PlayLeaderboards {
  readonly version: 1;
  getBoards(o?: { limit?: number; cursor?: string }): Promise<{ boards: { key: string; name: string; resetSchedules: Schedule[]; [k: string]: unknown }[]; nextCursor: string | null }>;
  getTop(key: string, o?: ReadOptions & { limit?: number; cursor?: string; includeTotal?: boolean }): Promise<{ entries: LeaderboardEntry[]; nextCursor: string | null; total?: number }>;
  getMyEntry(key: string, o?: ReadOptions): Promise<LeaderboardEntry | null>;
  getAround(key: string, o?: ReadOptions & { size?: number }): Promise<{ entries: LeaderboardEntry[] }>;
  getEntries(key: string, owners: { tokens: string[] } | { ownerIds: string[] }, o?: ReadOptions): Promise<{ entries: LeaderboardEntry[] }>;
  getArchives(key: string, o?: { schedule?: Schedule; limit?: number; cursor?: string }): Promise<{ periods: { id: string; startedAt: string; endedAt: string }[]; nextCursor: string | null }>;
  submitScore(key: string, score: number, o?: { metadata?: Record<string, unknown>; idempotencyKey?: string }): Promise<{ schedules: Partial<Record<Schedule, { score: number | null; updated: boolean }>>; replayed?: true }>;
  getWriteGrant(sessionId: string): Promise<{ token: string; expiresAt: string }>;
  requestSignIn(): void;
}

declare global { interface Window { genesysPlayLeaderboards?: PlayLeaderboards } }
export const leaderboards = (): PlayLeaderboards | undefined => window.genesysPlayLeaderboards;
```

## Reads

- A read or write after a UTC boundary rolls the board over, and a submission applied after the boundary lands in the new period even if it was sent before. Do not poll for a reset; read on open and after a user action.
- A board with several schedules needs `schedule` on every read (`getTop`, `getMyEntry`, `getAround`, `getEntries`, `getArchives`), else core answers `SCHEDULE_REQUIRED`. Send `schedule` on every read even when the board has one, so adding a schedule later breaks nothing. Take the schedules from `getBoards` (`resetSchedules`) and keep the board keys in constants.
- `getTop` pages by `cursor` (`limit` 1 to 100); `nextCursor` is `null` on the last page. `includeTotal: true` adds `total`.
- `getMyEntry` is `null` when the player has no entry, and otherwise carries the player's global `rank` for that schedule, even outside the top. `submitScore` returns the standing's `score` but no rank.
- `getAround` returns the player's entry with up to `size` (at most 10, default 5) before and after.
- `period` reads an archived period (ids from `getArchives`) instead of the live one.
- `getEntries` lists friends or session peers: on a player board by the look `tokens` of their avatars, on another owner type by `ownerIds`.
- Cache reads for the screen's lifetime and refresh on open, after a submission and on a schedule switch. The bridge allows 30 to 120 reads a minute per method (30 for `getBoards` and `getArchives`, 60 for `getEntries`, 120 for `getTop`, `getMyEntry` and `getAround`).

## Submit

```ts
const result = await leaderboards()?.submitScore('high-score', score, { metadata: { level: 3 } });
const week = result?.schedules.weekly;
if (week?.updated) showNewBest(week.score);
```

- `updated` is true per schedule when the score changed the player's standing there. Use it for "New best".
- One submission per run end. A cumulative board needs an `idempotencyKey` (a unique id per run) so a repeat applies nothing.
- A submission is never retried by the bridge. After `UNAVAILABLE`, read `getMyEntry` before submitting again, because the score may have applied.
- The board must accept the caller: a `server` board refuses client submissions (`FORBIDDEN`), a `client` board refuses a server's.
- Whole numbers only: send milliseconds for times, rounded.

## Errors

Every method rejects with `GenesysPlayLeaderboardError` (`code`, `message`, `data.status`). Handle:

| Code | Meaning | Do |
| --- | --- | --- |
| `SIGN_IN_REQUIRED` | Guest or signed out | Keep playing, show the local result, offer `requestSignIn()` |
| `OPEN_TOP_LEVEL` | The page is embedded | Tell the player to open the game in its own tab |
| `UNAVAILABLE` | Network or core failure | Show a quiet retry; never block the game |
| `RATE_LIMITED` | Too many calls | Wait; do not retry in a loop |
| `NOT_FOUND` | Wrong board key | Fix the key |
| `FEATURE_DISABLED` | Leaderboards are off on this site | Hide the leaderboard entry points; do not retry |
| `OWNER_BANNED` | The creator banned the player | Do not show an error dialog; skip ranking |
| `VALIDATION` | A malformed call or option | Fix the call |
| `SCORE_TOO_LOW`, `SCORE_TOO_HIGH`, `SCORE_OUT_OF_RANGE` | The score is outside the board's `minScore` / `maxScore` (status 422) | Do not retry; the score cannot be ranked |
| `IDEMPOTENCY_KEY_REQUIRED` | A cumulative board needs an `idempotencyKey` | Send one with each submission |

## Testing in the editor

Editor Play answers from memory, with core's rules for the boards the game has in core: sort direction, update mode, score limits, schedules and their UTC resets, archives, idempotency keys, the 10 second submission interval and a `server` board refusing a client. Create the boards first: a key core does not have is `NOT_FOUND`, as it is live. Scores are lost when Play stops, and the other players are `bot-1` to `bot-24`, the only ids `getEntries` knows.

`window.genesysLocalLeaderboards` reaches states that are hard to produce. Call it from the page's console or a debug key:

- `setAccount('guest' | 'registered' | 'unavailable')`: a guest gets `SIGN_IN_REQUIRED` until `requestSignIn()`; `unavailable` gets `UNAVAILABLE`.
- `failNext(code, count?)`: the next calls reject with that code, such as `RATE_LIMITED`.
- `advanceTime(ms)`: crosses a nightly, weekly or monthly reset without waiting.
- `reset()`: forgets every score and archive.

The play page opened from the Dashboard has none of this: its standings and scores are real.

## Game server submissions

A dedicated game server submits scores for players. A player's client sends their write grant when it joins a matched session; the engine does this, and the game calls nothing for it. On the server, `GameMode.submitLeaderboardScore(clientId, key, score, options?)` submits for the player on that client, with the same `metadata` and `idempotencyKey` options as `submitScore`, and resolves to the same `schedules` result. It rejects with `ServerLeaderboardError`, whose `code` is `SIGN_IN_REQUIRED` for a guest, who has no grant, `UNAVAILABLE` on a server without the platform, as in a local server and the editor's Play, and `SERVER_ONLY` off a dedicated server. Keep the match playable on a rejection. A multiplayer board must have `submissionMode` `server`: the client never submits a multiplayer score, and the server submits it even where the client could.
