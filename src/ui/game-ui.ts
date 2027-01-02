/** Every menu, plus the HUD. The game mode decides which is showing; this only draws it and reports clicks. */
import * as ENGINE from '@gnsx/genesys.js';

import { CREW, CREW_IDS } from '../core/crew.js';
import { collected, firstShiftWith, STANDS } from '../core/hideout.js';
import { ARTEFACTS, SHIFTS, UPGRADES } from '../core/tuning.js';
import { IMPORTED_MODELS } from '../data-models.js';

import { button, clock, el, money, setHidden, setText, setVar } from './dom.js';
import { Hud } from './hud.js';
import { CSS } from './styles.js';

import type { CrewId } from '../core/crew.js';
import type { HeistResult } from '../core/heist.js';
import type { Progression, SaveData } from '../core/progression.js';
import type { ArtefactKind, UpgradeId } from '../core/tuning.js';

export type ScreenId = 'loading' | 'title' | 'crew' | 'hideout' | 'cinematic' | 'playing' | 'paused' | 'result';
type PanelId = 'how' | 'upgrades' | 'credits';

export interface UiEvents {
  /** `again` when the same run is only being restarted. */
  onPlay(shift: number, again: boolean): void;
  /** Opens the line-up. */
  onCrew(): void;
  onChoose(id: CrewId): void;
  /** Opens the hideout. */
  onHideout(): void;
  /** Looks at one stand, or at the whole room. */
  onStand(kind: ArtefactKind | null): void;
  /** Plays the opening again. */
  onIntro(): void;
  onSkipPrologue(): void;
  onSkip(): void;
  onResume(): void;
  onMenu(): void;
  onBuy(id: UpgradeId): boolean;
  onSettings(settings: SaveData['settings']): void;
  onClick(): void;
  onDeny(): void;
  onTouch(action: 'interact' | 'dare' | 'jump' | 'sprint' | 'drop' | 'jam' | 'pause', down: boolean): void;
}

const CONTROLS: [string, string][] = [
  ['W A S D', 'Move (or arrow keys)'], ['MOUSE', 'Look around'], ['E', 'Steal / escape'], ['SHIFT', 'Sprint: fast but loud'],
  ['SPACE', 'Jump over floor lasers'], ['F', 'Take the "One more?" dare'], ['G', 'Drop your cheapest item'], ['Q', 'Security jammer (upgrade)'], ['ESC / P', 'Pause'],
];

export class GameUi {
  public readonly hud = new Hud();
  private readonly root = el('div', 'bloss');
  private readonly style = el('style');
  private readonly fade = el('div', 'fade');
  private readonly screens: Record<Exclude<ScreenId, 'playing'>, HTMLElement>;
  private readonly panels: Record<PanelId, HTMLElement>;
  private readonly shiftName = el('b');
  private readonly shiftBlurb = el('div');
  private readonly previous: HTMLButtonElement;
  private readonly next: HTMLButtonElement;
  private readonly playButton: HTMLButtonElement;
  private readonly crewCard = el('div', 'who');
  private readonly crewFaces = new Map<CrewId, HTMLButtonElement>();
  private readonly standCard = el('div', 'who stand');
  private readonly standChips: HTMLButtonElement[] = [];
  /** Which stand is in view; -1 is the whole room. */
  private stand = -1;
  private fresh: readonly ArtefactKind[] = [];
  private readonly restart: HTMLButtonElement;
  private readonly skipPrologue: HTMLButtonElement;
  private readonly records = el('div', 'records');
  private readonly shop = el('div', 'shop');
  private readonly shopPurse = el('div', 'purse');
  private readonly placeCard = el('div', 'place');
  private readonly filmLogo = el('div', 'filmlogo', el('div', 'logo', 'BLOSS'), el('div', 'tagline', 'The greedier you get, the harder it gets.'));
  private readonly subtitle = el('p', 'subtitle');
  private readonly resultCard = el('div', 'card result plate');
  private readonly touch = el('div', 'touch');
  private readonly pauseButton: HTMLButtonElement;
  private readonly jamButton: HTMLButtonElement;
  private readonly mainButton: HTMLButtonElement;
  private readonly coarse = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null;
  private shift: number;
  private current: ScreenId = 'loading';

  constructor(private readonly container: HTMLElement, private readonly progression: Progression, private readonly events: UiEvents) {
    this.shift = progression.data.unlockedShift;
    const click = (action: () => void) => (): void => {
      events.onClick();
      action();
    };
    const open = (id: PanelId) => click(() => this.openPanel(id));

    // Title
    this.previous = button('‹', '', click(() => this.chooseShift(-1)));
    this.next = button('›', '', click(() => this.chooseShift(1)));
    this.previous.setAttribute('aria-label', 'Previous shift');
    this.next.setAttribute('aria-label', 'Next shift');
    this.playButton = button('PLAY', 'primary', click(() => events.onCrew()));
    const title = el('div', 'screen title',
      el('h1', 'logo', 'BLOSS'),
      el('p', 'tagline', 'The greedier you get, the harder it gets.'),
      el('div', 'shift plate', this.previous, el('div', '', this.shiftName, this.shiftBlurb), this.next),
      el('div', 'menu', this.playButton, button('HOW TO PLAY', '', open('how')), button('UPGRADES', '', open('upgrades')), button('YOUR HIDEOUT', '', click(() => events.onHideout())), button('PLAY THE OPENING', '', click(() => events.onIntro())), button('CREDITS', '', open('credits'))),
      this.records);

    // Line-up
    for (const id of CREW_IDS) {
      const face = button('', `face face-${id}`, click(() => this.choose(id)));
      face.append(el('span', '', CREW[id].name));
      this.crewFaces.set(id, face);
    }
    const crew = el('div', 'screen crew',
      el('div', 'label', 'CHOOSE YOUR THIEF'), this.crewCard, el('div', 'faces', ...this.crewFaces.values()),
      el('div', 'row', button('START HEIST', 'primary', click(() => events.onPlay(this.shift, false))), button('BACK', 'secondary', click(() => events.onMenu()))));

    // Hideout
    STANDS.forEach((kind, i) => {
      const chip = button('', 'chip', click(() => this.visit(i)));
      chip.setAttribute('aria-label', ARTEFACTS[kind].name);
      this.standChips.push(chip);
    });
    const before = button('‹', 'secondary', click(() => this.visit(this.stand - 1)));
    const after = button('›', 'secondary', click(() => this.visit(this.stand + 1)));
    before.setAttribute('aria-label', 'Previous stand');
    after.setAttribute('aria-label', 'Next stand');
    const hideout = el('div', 'screen crew home',
      el('div', 'label', 'YOUR HIDEOUT'), this.standCard, el('div', 'chips', ...this.standChips),
      el('div', 'row', before, after, button('BACK', 'secondary', click(() => events.onMenu()))));

    // Pause
    this.restart = button('RESTART HEIST', 'secondary', click(() => events.onPlay(this.shift, true)));
    this.skipPrologue = button('SKIP TO THE BREAKOUT', 'secondary', click(() => events.onSkipPrologue()));
    const paused = el('div', 'screen modal', el('div', 'card plate',
      el('h2', '', 'PAUSED'),
      el('div', 'row', button('RESUME', 'primary', click(() => events.onResume())), this.restart, this.skipPrologue,
        button('CONTROLS', 'secondary', open('how')), button('MAIN MENU', 'secondary', click(() => events.onMenu()))),
      this.buildSettings()));

    this.screens = {
      loading: el('div', 'loading', el('div', 'logo', 'BLOSS'), el('div', 'label', 'CASING THE CITY...')),
      title, crew, hideout, paused,
      cinematic: el('div', 'cinematic', el('i', 'bar-top'), el('i', 'bar-bottom'), this.placeCard, this.filmLogo, this.subtitle, el('div', 'skip label', this.isTouch ? 'TAP TO SKIP' : 'SPACE OR CLICK TO SKIP')),
      result: el('div', 'screen modal', this.resultCard),
    };
    this.panels = { how: this.buildHow(), upgrades: this.buildUpgrades(), credits: this.buildCredits() };

    // Touch buttons sit above the look stick; the game mode turns presses into the same actions as the keys.
    const hold = (label: string, className: string, action: Parameters<UiEvents['onTouch']>[0]): HTMLButtonElement => {
      const node = el('button', className, label);
      node.type = 'button';
      const set = (down: boolean) => (e: Event): void => {
        e.preventDefault();
        e.stopPropagation();
        node.classList.toggle('on', down);
        events.onTouch(action, down);
      };
      node.addEventListener('pointerdown', set(true));
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(type, e => { if (node.classList.contains('on')) set(false)(e); });
      return node;
    };
    this.pauseButton = hold('II', 'pausebtn', 'pause');
    this.pauseButton.setAttribute('aria-label', 'Pause');
    this.jamButton = hold('JAM', '', 'jam');
    this.mainButton = hold('STEAL', 'main', 'interact');
    this.touch.append(this.jamButton, hold('DROP', '', 'drop'), hold('RUN', '', 'sprint'), this.mainButton, el('span'), hold('JUMP', '', 'jump'));
    this.hud.dare.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      events.onTouch('dare', true);
    });
    this.hud.root.append(this.touch, this.pauseButton);

    this.root.append(this.hud.root, ...Object.values(this.screens), ...Object.values(this.panels), this.fade);
    for (const panel of Object.values(this.panels)) panel.hidden = true;
    this.applyTouch();
    window.addEventListener('pointerdown', this.pressed);
    window.addEventListener('keydown', this.crewKeys);
    window.addEventListener('keydown', this.homeKeys);
    this.coarse?.addEventListener('change', this.applyTouch);
    this.refreshTitle();
    this.show('loading');
  }

  /** Adds the styles and the screens to the page, once the font files have been resolved. */
  public async mount(): Promise<void> {
    this.style.textContent = CSS;
    this.container.append(this.style, this.root);
    this.style.textContent = await ENGINE.resolveAssetPathsInText(CSS);
  }

  public destroy(): void {
    window.removeEventListener('pointerdown', this.pressed);
    window.removeEventListener('keydown', this.crewKeys);
    window.removeEventListener('keydown', this.homeKeys);
    this.coarse?.removeEventListener('change', this.applyTouch);
    this.root.remove();
    this.style.remove();
  }

  public get isTouch(): boolean { return this.coarse?.matches ?? false; }

  /** Closes an open panel. Returns false when none was open, so Escape can do its other job. */
  public closePanel(): boolean {
    const open = Object.values(this.panels).find(panel => !panel.hidden);
    if (!open) return false;
    open.hidden = true;
    this.refreshTitle();
    return true;
  }

  /** Covers everything: nothing behind it can be drawn any more. */
  public showPictureLost(midHeist: boolean, onContinue: () => void): void {
    const text = 'Your device ran out of graphics memory and stopped drawing. Your money, upgrades and hideout are saved.';
    this.root.append(el('div', 'screen modal lost', el('div', 'card plate', el('h2', '', 'PICTURE LOST'),
      el('p', '', midHeist ? `${text} This heist has to start again.` : text),
      el('div', 'row', button('CARRY ON', 'primary', onContinue)))));
  }

  public show(screen: ScreenId): void {
    this.current = screen;
    this.closePanel();
    for (const [id, node] of Object.entries(this.screens)) setHidden(node, id !== screen);
    setHidden(this.hud.root, screen !== 'playing' && screen !== 'paused');
    if (screen === 'title') this.refreshTitle();
    if (screen === 'crew') this.refreshCrew();
    if (screen === 'hideout') {
      this.stand = -1;
      this.refreshStand();
    }
  }

  // ---------------------------------------------------------------- line-up

  private choose(id: CrewId): void {
    if (id === this.progression.data.crew) return;
    this.events.onChoose(id);
    this.refreshCrew();
  }

  private refreshCrew(): void {
    const id = this.progression.data.crew;
    const { name, role, story, good, bad } = CREW[id];
    this.crewCard.replaceChildren(el('b', 'display', name), el('p', 'tagline', role), el('p', '', story), el('p', 'good', good), el('p', 'bad', bad));
    for (const [other, face] of this.crewFaces) {
      face.classList.toggle('on', other === id);
      face.setAttribute('aria-pressed', String(other === id));
    }
  }

  /** Arrows or A and D look along the line, Enter starts, Escape goes back. */
  private readonly crewKeys = (e: KeyboardEvent): void => {
    if (this.current !== 'crew' || e.repeat) return;
    const step = ['ArrowRight', 'KeyD'].includes(e.code) ? 1 : ['ArrowLeft', 'KeyA'].includes(e.code) ? -1 : 0;
    if (step !== 0) this.choose(CREW_IDS[(CREW_IDS.indexOf(this.progression.data.crew) + step + CREW_IDS.length) % CREW_IDS.length]);
    else if (e.code === 'Enter') this.events.onPlay(this.shift, false);
    else if (e.code === 'Escape') this.events.onMenu();
    else return;
    // The buttons must not take the same press as a click.
    e.preventDefault();
  };

  // ---------------------------------------------------------------- hideout

  /** What the last heist brought home for the first time. */
  public setFresh(kinds: readonly ArtefactKind[]): void { this.fresh = kinds; }

  private visit(index: number): void {
    const stops = STANDS.length + 1;
    this.stand = (index + 1 + stops) % stops - 1;
    this.events.onStand(this.stand < 0 ? null : STANDS[this.stand]);
    this.refreshStand();
  }

  private refreshStand(): void {
    const { stash } = this.progression.data;
    const kind = this.stand < 0 ? null : STANDS[this.stand];
    if (!kind) {
      const have = collected(stash);
      const news = this.fresh.length;
      this.standCard.replaceChildren(el('b', 'display', `${have} of ${STANDS.length}`), el('p', 'tagline', have === STANDS.length ? 'The collection is complete.' : 'treasures brought home'),
        el('p', '', have === 0 ? 'Empty, for now. Escape with something and it goes on show here.' : have === STANDS.length ? 'There is nothing left in this city worth stealing. Except more.' : 'Everything you escape with goes on show. Bring home one of each.'),
        news > 0 ? el('p', 'good', `${news} new from your last escape`) : '');
    } else {
      const { name, value, rarity } = ARTEFACTS[kind];
      const taken = stash[kind];
      const shift = firstShiftWith(kind);
      this.standCard.replaceChildren(el('b', 'display', name), el('p', 'tagline', `${rarity === 'relic' ? 'One of a kind' : rarity[0].toUpperCase() + rarity.slice(1)} · worth ${money(value)}`),
        taken > 0 ? el('p', 'good', `${taken === 1 ? 'Stolen once' : `Stolen ${taken} times`}${this.fresh.includes(kind) ? ', new from your last escape' : ''}`) : el('p', 'bad', `Not stolen yet. Look in shift ${shift + 1}, ${SHIFTS[shift].name}.`));
    }
    this.standChips.forEach((chip, i) => {
      chip.classList.toggle('have', stash[STANDS[i]] > 0);
      chip.classList.toggle('on', i === this.stand);
      chip.setAttribute('aria-pressed', String(i === this.stand));
    });
  }

  /** Arrows or A and D walk along the stands, Escape goes back. */
  private readonly homeKeys = (e: KeyboardEvent): void => {
    if (this.current !== 'hideout' || e.repeat) return;
    const step = ['ArrowRight', 'KeyD'].includes(e.code) ? 1 : ['ArrowLeft', 'KeyA'].includes(e.code) ? -1 : 0;
    if (step !== 0) this.visit(this.stand + step);
    else if (e.code === 'Escape') this.events.onMenu();
    else return;
    e.preventDefault();
  };

  // ---------------------------------------------------------------- films

  /** Takes down the captions for a new shot. The subtitle stays: a line may run across a cut. */
  public clearFilm(): void {
    for (const node of [this.placeCard, this.filmLogo]) setHidden(node, true);
  }

  public showPlace(district: string, name: string, goal: string): void {
    this.placeCard.replaceChildren(el('div', 'label', district), el('b', 'display', name), el('p', '', goal));
    setHidden(this.placeCard, false);
  }

  public showLogo(): void {
    this.clearFilm();
    setHidden(this.filmLogo, false);
  }

  /** What the thief is saying. An empty line clears it. */
  public say(text: string): void {
    setText(this.subtitle, text);
    setHidden(this.subtitle, text === '');
  }

  /** The mouse may be locked to the game, so a press anywhere counts. */
  private readonly pressed = (): void => { if (this.current === 'cinematic') this.events.onSkip(); };

  public setFade(opacity: number): void { setVar(this.fade, '--o', String(opacity)); }

  /** The opening can be skipped, but not restarted. */
  public setPrologue(on: boolean): void {
    setHidden(this.restart, on);
    setHidden(this.skipPrologue, !on);
    this.hud.setSkippable(on);
  }

  /** The big touch button says what it will do. */
  public setEscape(ready: boolean): void {
    const text = ready ? 'ESCAPE' : 'STEAL';
    if (this.mainButton.textContent !== text) this.mainButton.textContent = text;
  }

  public setJammer(available: boolean): void { this.jamButton.style.visibility = available ? 'visible' : 'hidden'; }

  public selectShift(index: number): void {
    this.shift = Math.min(index, this.progression.data.unlockedShift);
    this.refreshTitle();
  }

  public showResult(result: HeistResult, broken: string[], unlocked: number | null, fresh: readonly ArtefactKind[]): void {
    const { events, progression } = this;
    const card = this.resultCard;
    card.classList.toggle('failed', !result.success);
    const stat = (label: string, value: string): HTMLElement => el('div', '', el('span', 'label', label), el('b', '', value));
    const time = clock(result.time);
    const again = button(result.success ? 'STEAL AGAIN' : 'TRY AGAIN', 'primary', () => { events.onClick(); events.onPlay(unlocked ?? this.shift, unlocked === null); });
    const home = button('HIDEOUT', 'secondary', () => { events.onClick(); events.onHideout(); });
    const row = el('div', 'row', again, home, button('UPGRADES', 'secondary', () => { events.onClick(); this.openPanel('upgrades'); }), button('CHANGE THIEF', 'secondary', () => { events.onClick(); events.onCrew(); }), button('MAIN MENU', 'secondary', () => { events.onClick(); events.onMenu(); }));
    if (result.success) {
      const badges = [result.perfect && 'PERFECT HEIST', result.finalSecond && 'FINAL SECOND', result.impossible && 'IMPOSSIBLE HAUL', result.gotRelic && 'BLOSS RELIC STOLEN',
        ...broken.map(name => `NEW RECORD: ${name}`), fresh.length > 0 && `NEW IN YOUR HIDEOUT: ${fresh.length}`, unlocked !== null && `UNLOCKED: ${SHIFTS[unlocked].name}`].filter((b): b is string => typeof b === 'string');
      if (unlocked !== null) again.textContent = `NEXT SHIFT: ${SHIFTS[unlocked].name}`;
      const names = new Map<string, { count: number; value: number }>();
      for (const item of result.items) {
        const entry = names.get(item.name) ?? { count: 0, value: 0 };
        entry.count++;
        entry.value += item.value;
        names.set(item.name, entry);
      }
      card.replaceChildren(
        el('h2', '', 'HEIST SUCCESSFUL'),
        el('div', '', el('span', 'label', 'TOTAL HAUL'), el('div', 'total', money(result.total))),
        badges.length > 0 ? el('div', 'badges', ...badges.map(b => el('span', '', b))) : '',
        el('div', 'stats', stat('ARTEFACTS STOLEN', String(result.items.length)), stat('ESCAPE TIME', time), stat('SECURITY LEVEL REACHED', String(result.level)),
          stat('STEALTH BONUS', result.detections === 0 ? money(result.bonuses[0]?.amount ?? 0) : `Lost: seen ${result.detections}x`)),
        el('div', 'lines',
          ...[...names].map(([name, { count, value }]) => el('div', '', el('span', '', count > 1 ? `${name} x${count}` : name), el('span', '', money(value)))),
          ...result.bonuses.map(b => el('div', 'bonus', el('span', '', b.label), el('span', '', `+${money(b.amount)}`)))),
        el('div', 'purse', `Banked: ${money(progression.data.credits)}`),
        row);
    } else {
      card.replaceChildren(
        el('h2', '', 'HEIST FAILED'),
        el('p', 'tagline', 'YOUR LOOT HAS BEEN LOST.'),
        el('p', '', `${result.reason}.`),
        el('div', 'stats', stat('LOOT LOST', money(result.haul)), stat('ARTEFACTS', String(result.items.length)), stat('TIME SURVIVED', time), stat('SECURITY LEVEL', String(result.level))),
        el('p', '', result.haul >= 800 ? 'You were carrying a good haul. Next time, leave one artefact earlier.' : 'Stay out of the light on the floor: that is what cameras, drones and guards can see.'),
        el('div', 'purse', `Your banked ${money(progression.data.credits)} is safe`),
        row);
    }
    card.scrollTop = 0;
  }

  // ---------------------------------------------------------------- pieces

  private readonly applyTouch = (): void => {
    const touch = this.isTouch;
    this.root.classList.toggle('touching', touch);
    setHidden(this.touch, !touch);
    setHidden(this.pauseButton, !touch);
  };

  private openPanel(id: PanelId): void {
    if (id === 'upgrades') this.refreshShop();
    this.panels[id].hidden = false;
  }

  private chooseShift(step: number): void {
    this.shift = Math.min(SHIFTS.length - 1, Math.max(0, this.shift + step));
    this.refreshTitle();
  }

  private refreshTitle(): void {
    const { data, persistent } = this.progression;
    const shift = SHIFTS[this.shift];
    const locked = this.shift > data.unlockedShift;
    setText(this.shiftName, `SHIFT ${this.shift + 1}: ${shift.name}`);
    setText(this.shiftBlurb, locked ? `Locked. Escape from shift ${this.shift} first.` : `${shift.blurb} · Loot x${shift.valueMultiplier}`);
    this.previous.disabled = this.shift === 0;
    this.next.disabled = this.shift === SHIFTS.length - 1;
    this.playButton.disabled = locked;
    this.playButton.style.opacity = locked ? '.35' : '1';
    const { records } = data;
    const entry = (label: string, value: string, className = ''): HTMLElement => el('div', '', el('span', 'label', label), el('b', className, value));
    this.records.replaceChildren(
      entry('BANKED', money(data.credits), 'purse'),
      ...(records.heists > 0 ? [entry('BEST HAUL', money(records.bestHaul)), entry('MOST ARTEFACTS', String(records.mostArtefacts)), entry('FASTEST ESCAPE', clock(records.fastestEscape)),
        entry('HIGHEST GREED', String(Math.round(records.highestGreed))), entry('HEISTS', String(records.heists))] : []),
      persistent ? '' : el('span', 'label', 'THIS BROWSER BLOCKS SAVING: PROGRESS LASTS UNTIL YOU CLOSE THE PAGE'));
  }

  private panel(title: string, ...body: (Node | string)[]): HTMLElement {
    const close = button('BACK', 'secondary', () => { this.events.onClick(); this.closePanel(); });
    return el('div', 'screen modal', el('div', 'card plate', el('div', 'head', el('h2', '', title), close), ...body));
  }

  private buildHow(): HTMLElement {
    const rule = (strong: string, rest: string): HTMLElement => el('li', '', el('b', '', strong), ` ${rest}`);
    return this.panel('HOW TO PLAY',
      el('ul', 'rules',
        rule('Four places to rob.', 'Break out of prison, then hit the street, the harbour and the BLOSS Museum.'),
        rule('Five thieves.', 'Pick one before each heist. Each has a strength and a weakness.'),
        rule('Steal.', 'Walk up to a case and press E. Everything you take fills the Greed Meter.'),
        rule('Greed wakes security.', 'Each level adds cameras, lasers, drones or shutters. It never goes back down.'),
        rule('Stay out of the light.', 'Cones on the floor show exactly what cameras, drones and torches can see. A full detection bar ends the heist.'),
        rule('Watch the guards.', 'They walk a beat with a torch. Slip behind them, hide behind walls and tall things, or sprint: you are faster and they run out of breath. The jammer does not work on people.'),
        rule('Time lasers, jump low beams.', 'Gates flicker before they switch on. Floor scanners can be jumped.'),
        rule('Escape to keep it.', 'Follow the EXIT marker and hold the pad. Leaving it stops the countdown; being seen halves its speed.'),
        rule('One more?', 'With loot on the pad, press F to go back for one marked treasure. Security goes up a level, but escape with it and everything you were holding counts twice.'),
        rule('Your hideout.', 'The first of each treasure you escape with goes on show there. Empty stands say where to look.'),
        rule('Everything has a weight.', 'A heavy bag slows you down. Drop the cheapest item with G.')),
      el('div', 'keys', ...CONTROLS.map(([key, text]) => el('div', '', el('kbd', '', key), el('span', '', text)))));
  }

  private buildUpgrades(): HTMLElement {
    return this.panel('UPGRADES', this.shopPurse, this.shop);
  }

  private refreshShop(bought?: UpgradeId): void {
    const { data } = this.progression;
    setText(this.shopPurse, `Banked: ${money(data.credits)}`);
    this.shop.replaceChildren(...(Object.keys(UPGRADES) as UpgradeId[]).map(id => {
      const def = UPGRADES[id];
      const level = data.upgrades[id];
      const price = this.progression.nextPrice(id);
      const buy = button(price === null ? 'MAXED' : `BUY ${money(price)}`, '', () => {
        if (this.events.onBuy(id)) this.refreshShop(id);
        else this.events.onDeny();
      });
      buy.disabled = price === null || price > data.credits;
      const pips = el('div', 'pips', ...def.prices.map((_, i) => el('i', i < level ? 'on' : '')));
      return el('div', `item plate${bought === id ? ' bought' : ''}`, el('h3', '', def.name), pips, el('p', '', `Level ${level}/${def.prices.length} · Each level: ${def.effect}`), buy);
    }));
  }

  private buildCredits(): HTMLElement {
    const line = (strong: string, rest: string): HTMLElement => el('p', '', el('b', '', strong), ` ${rest}`);
    return this.panel('CREDITS', el('div', 'about',
      line('BLOSS', 'was made for The Sandbox "Steal a..." Game Jam.'),
      line('Engine:', 'Genesys.js, the engine of The Sandbox Studio.'),
      line('Prison, street, harbour, museum, hideout and artefacts:', 'original models, built in code for this game.'),
      line('The crew:', 'five original costumes on the Genesys mannequin.'),
      line('Music, ambience and sound effects:', 'original, synthesised for this game.'),
      line('Announcer and crew:', 'synthetic voices made with Kokoro-82M (Apache 2.0).'),
      line('Typefaces:', 'Orbitron and Rajdhani, SIL Open Font License 1.1.'),
      ...Object.values(IMPORTED_MODELS).map(m => line(`${m.title}:`, `${m.source}. ${m.license}`))));
  }

  private buildSettings(): HTMLElement {
    const { settings } = this.progression.data;
    const slider = (label: string, key: keyof SaveData['settings'], min: number, max: number): HTMLElement => {
      const input = el('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = '0.05';
      input.value = String(settings[key]);
      input.addEventListener('input', () => {
        settings[key] = Number(input.value);
        this.events.onSettings(settings);
      });
      // Arrow keys belong to the slider while it has focus, not to the thief.
      input.addEventListener('keydown', e => e.stopPropagation());
      input.addEventListener('change', () => input.blur());
      return el('label', '', el('span', '', label), input);
    };
    return el('div', 'sliders', slider('Music', 'music', 0, 1), slider('Sound effects', 'sfx', 0, 1), slider('Mouse sensitivity', 'sensitivity', 0.3, 2.5));
  }
}
