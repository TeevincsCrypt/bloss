/**
 * What a leaderboard screen shows for one board: the top table, the player's own rank, a guest's sign-in offer, and
 * the loading and unavailable states, for one schedule at a time. The table always holds `limit` rows: slots with no
 * score yet are placeholder rows. Engine-free: `LeaderboardPanel` only draws `state`, so a different layout or a test
 * needs no engine.
 *
 * Reads on `open()`, `selectSchedule()` and `retry()`. It never polls and never reads a schedule the player has not
 * opened. An answer for a schedule the player has already left is dropped.
 */

// ---- the host's contract (version 1) ---------------------------------------
// Declared here because a game project cannot import platform code.

export type Schedule = 'none' | 'nightly' | 'weekly' | 'monthly';

export interface LeaderboardEntry {
  rank: number;
  score: number;
  /** Player boards. */
  displayName?: string | null;
  /** Player boards: the reader's own entry. */
  self?: boolean;
  /** Boards of another owner type. */
  ownerId?: string;
}

/** The part of `window.genesysPlayLeaderboards` this screen reads. Pass the host, or your own wrapper of it. */
export interface LeaderboardReader {
  getTop(
    key: string,
    options?: { schedule?: Schedule; limit?: number },
  ): Promise<{ entries: LeaderboardEntry[]; nextCursor: string | null }>;
  getMyEntry(key: string, options?: { schedule?: Schedule }): Promise<LeaderboardEntry | null>;
  requestSignIn(): void;
}

export type ScoreUnit = 'number' | 'milliseconds';

export interface LeaderboardViewOptions {
  /** The board's key. */
  key: string;
  /** The board's schedules, as the tabs. Default: all-time only. */
  schedules?: readonly Schedule[];
  /** The schedule shown first. Default: the first of `schedules`. */
  schedule?: Schedule;
  /** The board's `scoreUnit`. Default `number`. */
  scoreUnit?: ScoreUnit;
  /** Rows in the top table, 1 to 100. Default 10. Slots with no score are placeholder rows, so the table is always this tall. */
  limit?: number;
  /** The board's `sortDirection`: `asc` ranks the lowest score first (times). Default `desc`. */
  sortDirection?: 'asc' | 'desc';
  /**
   * Placeholder entries (developer or character names, scores easy to beat) merged into the all-time table while it
   * holds fewer than `limit` real entries, so a new game's board is not bare. A periodic schedule never shows them.
   * They are ranked with the real entries and drop out as real ones fill the page. They are never submitted anywhere
   * and never the player's own row.
   */
  seed?: readonly { name: string; score: number }[];
}

export interface LeaderboardRow {
  rank: number;
  name: string;
  /** The score, formatted for the board's unit. */
  score: string;
  /** The reader's own row. */
  self: boolean;
  /** A slot with no score yet: `name` and `score` are empty, and the screen draws them as dashes. */
  empty: boolean;
}

export type LeaderboardViewState =
  /** `rows` is a full table of placeholder rows, so the table keeps its height when the scores arrive. */
  | { status: 'loading'; schedule: Schedule; rows: LeaderboardRow[] }
  | { status: 'unavailable'; schedule: Schedule }
  | {
      status: 'ready';
      schedule: Schedule;
      rows: LeaderboardRow[];
      /** The player's own row when it is outside `rows`; null when it is among them or the player has none. */
      you: LeaderboardRow | null;
      /** The player is a guest: show the table and offer `signIn()`. */
      guest: boolean;
    };

/** A score as the board's unit shows it: `1,234,567`, or `1:23.456` for milliseconds. */
export function formatScore(score: number, unit: ScoreUnit = 'number'): string {
  if (unit === 'number') return score.toLocaleString('en-US');
  const minutes = Math.floor(score / 60_000);
  const seconds = Math.floor((score % 60_000) / 1000);
  const millis = Math.floor(score % 1000);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/** `count` placeholder rows ranked from `firstRank`. */
function placeholderRows(count: number, firstRank: number): LeaderboardRow[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => ({ rank: firstRank + index, name: '', score: '', self: false, empty: true }));
}

function errorCode(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : undefined;
}

export class LeaderboardView {
  private current: LeaderboardViewState;
  private readonly listeners = new Set<(state: LeaderboardViewState) => void>();
  private readonly schedules: readonly Schedule[];

  public constructor(
    private readonly reader: LeaderboardReader,
    private readonly options: LeaderboardViewOptions,
  ) {
    this.schedules = options.schedules?.length ? options.schedules : ['none'];
    this.current = this.loading(options.schedule ?? this.schedules[0]!);
  }

  public get state(): LeaderboardViewState {
    return this.current;
  }

  /** The schedules to show as tabs. */
  public get tabs(): readonly Schedule[] {
    return this.schedules;
  }

  /** Calls `listener` with every new state; returns the function that stops it. */
  public onChange(listener: (state: LeaderboardViewState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Reads the current schedule. Call when the screen opens. */
  public open(): Promise<void> {
    return this.load(this.current.schedule);
  }

  public selectSchedule(schedule: Schedule): Promise<void> {
    return this.load(schedule);
  }

  /** Reads again after `unavailable`. */
  public retry(): Promise<void> {
    return this.load(this.current.schedule);
  }

  /** Asks the host to sign the player in; read again afterwards with `retry()`. */
  public signIn(): void {
    this.reader.requestSignIn();
  }

  private set(state: LeaderboardViewState): void {
    this.current = state;
    for (const listener of this.listeners) listener(state);
  }

  private loading(schedule: Schedule): LeaderboardViewState {
    return { status: 'loading', schedule, rows: placeholderRows(this.options.limit ?? 10, 1) };
  }

  private async load(schedule: Schedule): Promise<void> {
    this.set(this.loading(schedule));
    const { key, limit = 10, scoreUnit = 'number', seed, sortDirection = 'desc' } = this.options;
    const row = (entry: LeaderboardEntry): LeaderboardRow => ({
      rank: entry.rank,
      name: entry.displayName ?? entry.ownerId ?? 'Player',
      score: formatScore(entry.score, scoreUnit),
      self: entry.self === true,
      empty: false,
    });

    let guest = false;
    try {
      const [top, mine] = await Promise.all([
        this.reader.getTop(key, { schedule, limit }),
        this.reader.getMyEntry(key, { schedule }).catch((error: unknown) => {
          if (errorCode(error) === 'SIGN_IN_REQUIRED') {
            guest = true;
            return null;
          }
          throw error;
        }),
      ]);
      if (this.current.schedule !== schedule) return;
      const seeding = seed !== undefined && schedule === 'none' && top.entries.length < limit;
      const entries = seeding
        ? [...top.entries, ...seed.map((placeholder) => ({ rank: 0, score: placeholder.score, displayName: placeholder.name }))]
            .sort((a, b) => (sortDirection === 'asc' ? a.score - b.score : b.score - a.score))
            .slice(0, limit)
            .map((entry, index) => ({ ...entry, rank: index + 1 }))
        : top.entries;
      const filled = entries.map(row);
      const rows = [...filled, ...placeholderRows(limit - filled.length, filled.length + 1)];
      // Seeds ranked ahead of the player push the player's own rank down, as they do in the table.
      const seedsAhead =
        seeding && mine ? seed.filter((placeholder) => (sortDirection === 'asc' ? placeholder.score < mine.score : placeholder.score > mine.score)).length : 0;
      const you = mine && !filled.some((entry) => entry.self) ? row({ ...mine, rank: mine.rank + seedsAhead }) : null;
      this.set({ status: 'ready', schedule, rows, you, guest });
    } catch {
      if (this.current.schedule === schedule) this.set({ status: 'unavailable', schedule });
    }
  }
}
