/**
 * A ready-made score panel: a glass `ENGINE.Card` with a tab per schedule, the top table as compact
 * `#rank name score` rows (slots with no score yet drawn as dashes, so the table keeps its height), the player's own
 * rank pinned under it, and the loading, guest and unavailable states. It draws the state of
 * `LeaderboardView` (`leaderboard-view.ts`) and does nothing else, so start from it and change what you need:
 *
 * - Copy: edit the strings in `MESSAGES`.
 * - Look: pass `ENGINE.Card` options (`variant`, `position`, `customClasses`, `customStyles`) and style the `lb-*`
 *   classes in the game's CSS; change `createRow()` for your own row. The player's own row is tinted with the CSS
 *   custom property `--lb-self` (default: the engine's primary blue): set it to the game's accent color.
 * - Data: pass `window.genesysPlayLeaderboards` or your wrapper of it as `reader`.
 *
 * Show it from a menu or result screen with `show()`; it reads when shown. Hide the entry point where the game has no
 * host (`window.genesysPlayLeaderboards` is undefined on `pnpm dev`).
 */

import * as ENGINE from '@gnsx/genesys.js';

import { LeaderboardView, type LeaderboardReader, type LeaderboardRow, type LeaderboardViewOptions, type LeaderboardViewState, type Schedule } from './leaderboard-view.js';

const MESSAGES = {
  title: 'Leaderboard',
  unavailable: 'Leaderboard unavailable right now.',
  retry: 'Retry',
  signIn: 'Sign in to rank',
  close: 'Close',
} as const;

/** The dashes an empty slot shows in place of a name and a score. */
const EMPTY_NAME = '-----';
const EMPTY_SCORE = '---';

const TAB_LABELS: Record<Schedule, string> = { none: 'All time', nightly: 'Today', weekly: 'This week', monthly: 'This month' };

export interface LeaderboardPanelOptions extends ENGINE.CardOptions, LeaderboardViewOptions {
  /** Where scores come from: `window.genesysPlayLeaderboards`, or your wrapper of it. */
  reader: LeaderboardReader;
  /** Called by the Close button. The button is left out without it. */
  onClose?: () => void;
}

export class LeaderboardPanel extends ENGINE.Card {
  private readonly view: LeaderboardView;
  private readonly onClose: (() => void) | null;
  private readonly tabButtons = new Map<Schedule, ENGINE.Button>();
  private tabsRoot: HTMLDivElement | null = null;
  private listRoot: HTMLDivElement | null = null;
  private pinnedRoot: HTMLDivElement | null = null;
  private actionRoot: HTMLDivElement | null = null;
  private footerRoot: HTMLDivElement | null = null;
  private actionButton: ENGINE.Button | null = null;
  private stopListening: (() => void) | null = null;
  private drawToken = 0;

  public constructor(ui: ENGINE.UIManager, options: LeaderboardPanelOptions) {
    const { reader, onClose, key, schedules, schedule, scoreUnit, limit, sortDirection, seed, ...cardOptions } = options;
    super(ui, {
      ...ENGINE.Card.presets.glass,
      position: 'center',
      title: MESSAGES.title,
      visible: false,
      ...cardOptions,
    });
    this.view = new LeaderboardView(reader, { key, schedules, schedule, scoreUnit, limit, sortDirection, seed });
    this.onClose = onClose ?? null;
  }

  protected override async onInitialize(): Promise<void> {
    const body = this.layout?.querySelector('[data-card-body]') as HTMLElement | null;
    if (!body) return;

    this.tabsRoot = this.addDiv(body, 'lb-tabs', 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px');
    this.listRoot = this.addDiv(body, 'lb-list', 'display:flex;flex-direction:column;gap:2px');
    this.pinnedRoot = this.addDiv(body, 'lb-pinned', 'margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.15)');
    this.actionRoot = this.addDiv(body, 'lb-action', 'margin-top:12px');
    this.footerRoot = this.addDiv(body, 'lb-footer', 'margin-top:12px');

    if (this.view.tabs.length > 1) {
      for (const schedule of this.view.tabs) {
        const button = await this.mountChild(
          ENGINE.Button,
          { ...ENGINE.Button.presets.secondarySmall, label: TAB_LABELS[schedule], onClick: () => void this.view.selectSchedule(schedule) },
          this.tabsRoot,
        );
        this.tabButtons.set(schedule, button);
      }
    }
    if (this.onClose) {
      await this.mountChild(ENGINE.Button, { ...ENGINE.Button.presets.secondary, label: MESSAGES.close, onClick: () => this.onClose?.() }, this.footerRoot);
    }

    this.stopListening = this.view.onChange((state) => void this.draw(state));
    await this.draw(this.view.state);
  }

  /** Shows the panel and reads the board. */
  public override show(): void {
    super.show();
    void this.view.open();
  }

  /** The view behind the panel, for a game that needs to read again after a submission. */
  public get leaderboard(): LeaderboardView {
    return this.view;
  }

  private addDiv(parent: HTMLElement, className: string, style: string): HTMLDivElement {
    const div = document.createElement('div');
    div.className = className;
    div.style.cssText = style;
    parent.appendChild(div);
    return div;
  }

  private async draw(state: LeaderboardViewState): Promise<void> {
    if (!this.listRoot || !this.pinnedRoot || !this.actionRoot) return;
    const token = ++this.drawToken;

    for (const [schedule, button] of this.tabButtons) {
      button.setVariant(schedule === state.schedule ? 'primary' : 'secondary');
    }
    if (this.actionButton) {
      this.unmountChild(this.actionButton);
      this.actionButton = null;
    }
    this.listRoot.replaceChildren();
    this.pinnedRoot.replaceChildren();
    this.actionRoot.replaceChildren();

    if (state.status === 'loading') {
      for (const row of state.rows) this.listRoot.appendChild(createRow(row));
      return;
    }
    if (state.status === 'unavailable') {
      this.note(MESSAGES.unavailable);
      this.actionButton = await this.mountChild(
        ENGINE.Button,
        { ...ENGINE.Button.presets.primary, label: MESSAGES.retry, onClick: () => void this.view.retry() },
        this.actionRoot,
      );
      return;
    }

    this.drawRows(state);
    if (state.guest && token === this.drawToken) {
      this.actionButton = await this.mountChild(
        ENGINE.Button,
        { ...ENGINE.Button.presets.primary, label: MESSAGES.signIn, onClick: () => this.view.signIn() },
        this.actionRoot,
      );
    }
  }

  private drawRows(state: Extract<LeaderboardViewState, { status: 'ready' }>): void {
    for (const row of state.rows) this.listRoot?.appendChild(createRow(row));
    if (state.you) this.pinnedRoot?.appendChild(createRow(state.you));
  }

  private note(text: string): void {
    const note = document.createElement('div');
    note.className = 'lb-note';
    note.textContent = text;
    this.listRoot?.appendChild(note);
  }

  protected override onDestroy(): void {
    this.stopListening?.();
    this.stopListening = null;
    this.tabButtons.clear();
    this.actionButton = null;
    this.tabsRoot = this.listRoot = this.pinnedRoot = this.actionRoot = this.footerRoot = null;
    super.onDestroy();
  }
}

/** One `#rank name score` line. The player's own row is bold and tinted with `--lb-self`; an empty slot is dimmed dashes. */
function createRow(row: LeaderboardRow): HTMLElement {
  const line = document.createElement('div');
  line.className = ['lb-row', row.self ? 'lb-self' : '', row.empty ? 'lb-empty' : ''].filter(Boolean).join(' ');
  const self = row.self ? 'font-weight:700;color:var(--lb-self,#4a9eff);background:color-mix(in srgb,var(--lb-self,#4a9eff) 22%,transparent);' : '';
  line.style.cssText = `display:flex;align-items:baseline;gap:10px;padding:4px 8px;border-radius:6px;${row.empty ? 'opacity:0.4;' : ''}${self}`;

  const rank = document.createElement('span');
  rank.className = 'lb-rank';
  rank.style.cssText = 'min-width:3ch;opacity:0.65;font-variant-numeric:tabular-nums';
  rank.textContent = `#${row.rank}`;

  const name = document.createElement('span');
  name.className = 'lb-name';
  name.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  name.textContent = row.empty ? EMPTY_NAME : row.name;

  const score = document.createElement('span');
  score.className = 'lb-score';
  score.style.cssText = 'font-variant-numeric:tabular-nums';
  score.textContent = row.empty ? EMPTY_SCORE : row.score;

  line.append(rank, name, score);
  return line;
}
