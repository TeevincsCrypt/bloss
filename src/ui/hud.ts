/** The in-game display. Built once, then updated from the simulation each frame. */
import { EXPOSURE, LEVEL_NAMES, LEVEL_THRESHOLDS } from '../core/tuning.js';

import { clock, el, money, setHidden, setText, setVar } from './dom.js';

import type { Heist } from '../core/heist.js';

export const LEVEL_COLORS = ['#b18aff', '#dd9cff', '#ffb52e', '#ff7a3a', '#ff4456'];

export interface HudFrame {
  heist: Heist;
  /** Where the extraction pad is on screen, as shares of the width and height, and its distance in metres. */
  marker: { x: number; y: number; distance: number } | null;
  pointerFree: boolean;
  touch: boolean;
}

interface Banner { big: string; small: string; tone: 'level' | 'red' | 'gold'; seconds: number; priority: number }

export class Hud {
  public readonly root = el('div', 'hud');
  private readonly goal = el('div', 'goal');
  private readonly count = el('span', 'label');
  private readonly bag = el('span', 'label');
  private readonly bagBar = el('div', 'bar', el('i'));
  private readonly loot = el('ul', 'loot');
  private readonly value = el('div', 'value');
  private readonly time = el('div', 'time');
  private readonly level = el('span', 'level');
  private readonly points = el('span', 'label');
  private readonly cells: { now: HTMLElement; next: HTMLElement }[] = [];
  private readonly greed = el('div', 'greed');
  private readonly promptWhat = el('div', 'what');
  private readonly promptKey = el('kbd', '', 'E');
  private readonly promptText = el('span');
  private readonly promptDetail = el('div', 'detail');
  private readonly promptBar = el('div', 'bar', el('i'));
  private readonly dareKey = el('kbd', '', 'F');
  private readonly dareText = el('span', '', 'ONE MORE?');
  private readonly dareStake = el('span', 'stake');
  private readonly dareDetail = el('small');
  /** The dare on the pad. A button, so a finger can press it. */
  public readonly dare = el('button', 'dare', el('b', '', this.dareKey, this.dareText), this.dareStake, this.dareDetail);
  private readonly prompt = el('div', 'prompt plate');
  private readonly who = el('div', 'who');
  private readonly eyeBar = el('div', 'bar', el('i'));
  private readonly eye = el('div', 'eye', this.who, this.eyeBar);
  private readonly bannerBig = el('div', 'big');
  private readonly bannerSmall = el('div');
  private readonly banner = el('div', 'banner plate', this.bannerBig, this.bannerSmall);
  private readonly caption = el('div', 'caption');
  private readonly jamHint = el('div', '', 'Jammer', el('kbd', '', 'Q'));
  private readonly dropHint = el('div', '', 'Drop cheapest', el('kbd', '', 'G'));
  private readonly pauseText = el('span', '', 'Pause');
  private readonly markerText = el('span');
  private readonly markerBox = el('div', '', el('i'), this.markerText);
  private readonly marker = el('div', 'marker', this.markerBox);
  private readonly countNumber = el('div', 'n');
  private readonly countState = el('div', 's');
  private readonly countdown = el('div', 'count', this.countNumber, this.countState);
  private readonly vignette = el('div', 'vignette');
  private readonly look = el('div', 'look plate', 'Click to look around');
  private readonly queue: Banner[] = [];
  private bannerLeft = 0;
  private bannerPriority = -1;
  private captionLeft = 0;
  private shownLoot = '';
  private shownValue = 0;

  constructor() {
    this.promptWhat.append(this.promptKey, this.promptText);
    this.dare.type = 'button';
    this.prompt.append(this.promptWhat, this.promptDetail, this.promptBar, this.dare);
    const cells = el('div', 'cells');
    for (let i = 0; i < 5; i++) {
      const next = el('i', 'next');
      const now = el('i');
      cells.append(el('div', '', next, now));
      this.cells.push({ now, next });
    }
    this.greed.append(el('div', 'top', this.level, this.points), cells);
    this.root.append(
      this.vignette,
      el('div', 'mission plate', this.goal, el('div', 'row', this.count, this.bag), this.bagBar, this.loot),
      el('div', 'money plate', el('div', 'label', 'CARRYING'), this.value, this.time),
      this.marker, this.eye, this.countdown, this.look, this.prompt, this.greed, this.caption, this.banner,
      el('div', 'hints', this.jamHint, this.dropHint, el('div', '', 'Sprint', el('kbd', '', 'SHIFT')), el('div', '', this.pauseText, el('kbd', '', 'ESC'))),
    );
    this.reset();
  }

  public setSkippable(on: boolean): void { setText(this.pauseText, on ? 'Pause / skip' : 'Pause'); }

  public reset(): void {
    this.queue.length = 0;
    if (this.bannerPriority < 4) this.bannerLeft = 0;
    this.bannerPriority = -1;
    this.captionLeft = 0;
    this.shownValue = 0;
    setHidden(this.banner, true);
    setHidden(this.caption, true);
  }

  /** Shows a banner. A more urgent one interrupts; an equal one waits its turn. */
  public announce(big: string, small: string, tone: Banner['tone'] = 'level', seconds = 2.6, priority = 1): void {
    const banner = { big, small, tone, seconds, priority };
    if (this.bannerLeft > 0 && priority <= this.bannerPriority) {
      if (this.queue.length < 3) this.queue.push(banner);
      return;
    }
    this.show(banner);
  }

  /** Drops whatever is waiting (a banner of the highest priority stays up), so news about an older security level never arrives after a newer one. */
  public clearQueue(): void {
    this.queue.length = 0;
    this.bannerLeft = 0;
  }

  /** Subtitles for the museum's announcements. */
  public say(text: string): void {
    setText(this.caption, text);
    setHidden(this.caption, false);
    this.captionLeft = 3.6;
  }

  private show(banner: Banner): void {
    setText(this.bannerBig, banner.big);
    setText(this.bannerSmall, banner.small);
    this.banner.className = `banner plate ${banner.tone}`;
    setHidden(this.banner, true);
    void this.banner.offsetWidth; // restarts the entrance animation
    setHidden(this.banner, false);
    this.bannerLeft = banner.seconds;
    this.bannerPriority = banner.priority;
  }

  public update({ heist, marker, pointerFree, touch }: HudFrame, dt: number): void {
    this.bannerLeft -= dt;
    if (this.bannerLeft <= 0 && !this.banner.hidden) {
      const next = this.queue.shift();
      if (next) this.show(next);
      else {
        setHidden(this.banner, true);
        this.bannerPriority = -1;
      }
    }
    this.captionLeft -= dt;
    if (this.captionLeft <= 0) setHidden(this.caption, true);

    setVar(this.root, '--level', LEVEL_COLORS[heist.level - 1]);
    const { carried } = heist;
    const { guide } = heist;
    const goal = guide?.goal ?? (carried.length === 0 ? 'Steal something. Anything.'
      : heist.extraction ? 'Hold the pad'
        : heist.level >= 5 ? 'Get to the extraction pad!'
          : heist.doubled ? 'Get it out of here!'
            : 'Steal more, or escape while you can');
    setText(this.goal, goal);
    setText(this.count, `STOLEN ${carried.length}/${heist.exhibits.length}`);
    setText(this.bag, `BAG ${heist.carriedWeight}/${heist.capacity}`);
    setVar(this.bagBar, '--v', (heist.carriedWeight / heist.capacity).toFixed(3));
    this.updateLoot(heist);

    this.shownValue += (heist.carriedValue - this.shownValue) * Math.min(1, dt * 9);
    if (Math.abs(this.shownValue - heist.carriedValue) < 1) this.shownValue = heist.carriedValue;
    setText(this.value, money(this.shownValue));
    setText(this.time, clock(heist.timeLeft));
    this.time.classList.toggle('low', heist.timeLeft <= 30);

    this.updatePrompt(heist, touch);
    this.updateGreed(heist);
    this.updateEye(heist);

    setHidden(this.jamHint, heist.jammerCharges <= 0);
    if (heist.jammerCharges > 0) setText(this.jamHint.firstChild as HTMLElement, `Jammer x${heist.jammerCharges}`);
    setHidden(this.dropHint, carried.length === 0);
    setHidden(this.look, !pointerFree || touch);

    const showMarker = marker !== null && (guide ? guide.marker !== null && !heist.dared : carried.length > 0 && !heist.extraction && !heist.onPad());
    setHidden(this.marker, !showMarker);
    this.marker.classList.toggle('gold', heist.oneMore?.taken === true && guide !== null);
    if (showMarker) {
      this.markerBox.style.left = `${(marker.x * 100).toFixed(2)}cqw`;
      this.markerBox.style.top = `${(marker.y * 100).toFixed(2)}cqh`;
      setText(this.markerText, `${guide?.marker?.label ?? 'EXIT'} ${Math.round(marker.distance)}m`);
    }

    setHidden(this.countdown, !heist.extraction);
    if (heist.extraction) {
      const { state, left } = heist.extraction;
      setText(this.countNumber, left.toFixed(1));
      setText(this.countState, state === 'running' ? 'LIFTING OFF' : state === 'seen' ? `SPOTTED BY ${heist.seenBy}: HALF SPEED` : 'OFF THE PAD: COUNTDOWN STOPPED');
      this.countdown.className = `count${state === 'seen' ? ' slow' : state === 'left' ? ' stop' : ''}`;
    }
    const danger = Math.max(heist.exposure / EXPOSURE.max * 0.85, heist.level >= 5 ? 0.2 : 0);
    setVar(this.vignette, '--o', danger.toFixed(2));
  }

  private updateLoot(heist: Heist): void {
    const key = heist.carried.map(e => e.def.id).join();
    if (key === this.shownLoot) return;
    const before = new Set(this.shownLoot.split(','));
    this.shownLoot = key;
    this.loot.replaceChildren(...[...heist.carried].sort((a, b) => b.value - a.value).map(e =>
      el('li', before.has(e.def.id) ? '' : 'new', el('span', '', e.info.name), el('span', '', money(e.value)))));
  }

  private updateDare(heist: Heist, touch: boolean): void {
    setHidden(this.dare, !heist.dared || heist.stealing !== null);
    if (!heist.dared || !heist.oneMore) return;
    const { info } = heist.oneMore.exhibit;
    setHidden(this.dareKey, touch);
    setText(this.dareStake, `Fetch the ${info.name}, double your ${money(heist.carriedValue)}`);
    setText(this.dareDetail, `${heist.level < 5 ? `Security rises to ${LEVEL_NAMES[heist.dareLevel - 1]}` : 'Security is already at its worst'}`);
  }

  private updatePrompt(heist: Heist, touch: boolean): void {
    this.updateDare(heist, touch);
    setHidden(this.promptWhat, false);
    setHidden(this.promptDetail, false);
    setHidden(this.promptKey, touch);
    this.promptDetail.classList.remove('warn');
    if (heist.stealing) {
      setHidden(this.prompt, false);
      setHidden(this.promptBar, false);
      setText(this.promptText, `Stealing ${heist.stealing.exhibit.info.name}`);
      setText(this.promptDetail, 'Stay close');
      setVar(this.promptBar, '--v', heist.stealing.progress.toFixed(3));
      return;
    }
    setHidden(this.promptBar, true);
    const near = heist.nearestExhibit();
    if (near) {
      setHidden(this.prompt, false);
      setText(this.promptText, `Steal ${near.info.name} · ${money(near.value)}`);
      if (!heist.fits(near)) {
        setText(this.promptDetail, `Bag full: needs ${near.info.weight} space. ${touch ? 'Drop' : 'Press G to drop'} your cheapest item first.`);
        this.promptDetail.classList.add('warn');
        return;
      }
      if (near.greedCharged) {
        setText(this.promptDetail, `Weight ${near.info.weight}`);
        return;
      }
      const after = near.def.kind === 'relic' ? Math.max(80, heist.greed + near.info.greed) : heist.greed + near.info.greed;
      const level = LEVEL_THRESHOLDS.filter(t => after >= t).length;
      const raises = level > heist.level;
      setText(this.promptDetail, `Weight ${near.info.weight} · Greed +${near.info.greed}${raises ? ` · Triggers ${LEVEL_NAMES[level - 1]}` : ''}`);
      this.promptDetail.classList.toggle('warn', raises);
      return;
    }
    const pad = heist.onPad() && !heist.extraction;
    setHidden(this.prompt, !pad && !heist.dared);
    setHidden(this.promptWhat, !pad);
    setHidden(this.promptDetail, !pad);
    if (!pad) return;
    if (heist.carried.length > 0) {
      setText(this.promptText, touch ? 'Escape' : 'Press E to escape');
      setText(this.promptDetail, `EXTRACTION AVAILABLE · hold the pad for ${heist.extractionDuration.toFixed(1)}s`);
    } else {
      setHidden(this.promptKey, true);
      setText(this.promptText, 'Extraction pad');
      setText(this.promptDetail, 'Come back with loot');
    }
  }

  private updateGreed(heist: Heist): void {
    setText(this.level, heist.levelName);
    setText(this.points, `GREED ${Math.round(heist.greed)}`);
    const near = heist.stealing?.exhibit ?? heist.nearestExhibit();
    const after = near && !near.greedCharged && heist.fits(near) ? Math.min(100, near.def.kind === 'relic' ? Math.max(80, heist.greed + near.info.greed) : heist.greed + near.info.greed) : heist.greed;
    this.cells.forEach((cell, i) => {
      const fill = (greed: number): string => Math.min(1, Math.max(0, (greed - i * 20) / 20)).toFixed(3);
      setVar(cell.now, '--v', fill(heist.greed));
      setVar(cell.next, '--v', fill(after));
    });
  }

  private updateEye(heist: Heist): void {
    const on = heist.exposure > 0.5 || heist.jamLeft > 0;
    this.eye.style.opacity = on ? '1' : '0';
    if (!on) return;
    // The jammer does nothing to a guard, so being seen by one matters more.
    if (heist.jamLeft > 0 && !heist.seen) {
      setText(this.who, `SECURITY JAMMED ${heist.jamLeft.toFixed(1)}`);
      setVar(this.eyeBar, '--fill', '#a06bff');
      setVar(this.eyeBar, '--v', (heist.jamLeft / 5).toFixed(3));
      return;
    }
    setText(this.who, heist.seen ? `SEEN BY ${heist.seenBy}` : 'LOSING THEM...');
    setVar(this.eyeBar, '--fill', heist.exposure > 60 ? '#ff4456' : heist.seen ? '#ff9a3a' : '#b3a9cc');
    setVar(this.eyeBar, '--v', (heist.exposure / EXPOSURE.max).toFixed(3));
  }
}
