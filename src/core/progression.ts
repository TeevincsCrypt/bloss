/** Banked credits, upgrades, unlocked shifts and records, with a guarded save. */
import { CREW_IDS } from './crew.js';
import { newStash } from './hideout.js';
import { SHIFTS, UPGRADES } from './tuning.js';

import type { CrewId } from './crew.js';
import type { HeistResult, UpgradeLevels } from './heist.js';
import type { Stash } from './hideout.js';
import type { ArtefactKind, UpgradeId } from './tuning.js';

export const SAVE_KEY = 'bloss.save.v1';

export interface Records {
  bestHaul: number;
  mostArtefacts: number;
  fastestEscape: number;     // s, 0 = none yet
  highestGreed: number;
  heists: number;
  relics: number;
}

export interface SaveData {
  credits: number;
  upgrades: UpgradeLevels;
  unlockedShift: number;     // highest shift index the player may choose
  records: Records;
  settings: { music: number; sfx: number; sensitivity: number };
  /** Has played the opening. */
  seenPrologue: boolean;
  crew: CrewId;              // who the player is
  /** Everything ever escaped with, for the hideout. */
  stash: Stash;
}

export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

export function newSave(): SaveData {
  return {
    credits: 0,
    upgrades: { boots: 0, cloak: 0, bag: 0, jammer: 0, hands: 0, boost: 0 },
    unlockedShift: 0,
    records: { bestHaul: 0, mostArtefacts: 0, fastestEscape: 0, highestGreed: 0, heists: 0, relics: 0 },
    settings: { music: 0.7, sfx: 0.9, sensitivity: 1 },
    seenPrologue: false,
    crew: 'shade',
    stash: newStash(),
  };
}

function number(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

/** Accepts anything and returns a valid save. A damaged field falls back to its default. */
export function parseSave(raw: string | null): SaveData {
  const save = newSave();
  let data: Record<string, unknown>;
  try {
    data = record(raw ? JSON.parse(raw) : {});
  } catch {
    return save;
  }
  save.credits = Math.floor(number(data.credits, 0, 0, 1e9));
  save.unlockedShift = Math.floor(number(data.unlockedShift, 0, 0, SHIFTS.length - 1));
  save.seenPrologue = data.seenPrologue === true;
  save.crew = CREW_IDS.find(id => id === data.crew) ?? 'shade';
  const upgrades = record(data.upgrades);
  for (const id of Object.keys(UPGRADES) as UpgradeId[]) {
    save.upgrades[id] = Math.floor(number(upgrades[id], 0, 0, UPGRADES[id].prices.length));
  }
  const records = record(data.records);
  for (const key of Object.keys(save.records) as (keyof Records)[]) save.records[key] = number(records[key], 0, 0, 1e9);
  const stash = record(data.stash);
  for (const kind of Object.keys(save.stash) as ArtefactKind[]) save.stash[kind] = Math.floor(number(stash[kind], 0, 0, 1e9));
  // Saves from before the hideout counted only Relics.
  save.stash.relic = Math.max(save.stash.relic, Math.floor(save.records.relics));
  const settings = record(data.settings);
  save.settings.music = number(settings.music, save.settings.music, 0, 1);
  save.settings.sfx = number(settings.sfx, save.settings.sfx, 0, 1);
  save.settings.sensitivity = number(settings.sensitivity, 1, 0.3, 2.5);
  return save;
}

export class Progression {
  public readonly data: SaveData;
  /** False when the browser blocks storage: progress then lasts for this session only. */
  public persistent = true;

  constructor(private readonly store: KeyValueStore | null, private readonly key = SAVE_KEY) {
    let raw: string | null = null;
    try {
      raw = store?.getItem(key) ?? null;
      this.persistent = store !== null;
    } catch {
      this.persistent = false;
    }
    this.data = parseSave(raw);
  }

  public save(): void {
    try {
      this.store?.setItem(this.key, JSON.stringify(this.data));
    } catch {
      this.persistent = false;
    }
  }

  /** Banks a finished run once. Returns the names of any records it broke; the first ever heist sets them all, so it names none. `fresh` is what the hideout did not have yet. A failed run changes nothing. */
  public bank(result: HeistResult): { records: string[]; unlocked: number | null; fresh: ArtefactKind[] } {
    if (!result.success || this.banked.has(result)) return { records: [], unlocked: null, fresh: [] };
    this.banked.add(result);
    const { records } = this.data;
    const first = records.heists === 0;
    const broken: string[] = [];
    this.data.credits += result.total;
    if (result.total > records.bestHaul) { records.bestHaul = result.total; broken.push('BEST HAUL'); }
    if (result.items.length > records.mostArtefacts) { records.mostArtefacts = result.items.length; broken.push('MOST ARTEFACTS'); }
    if (records.fastestEscape === 0 || result.time < records.fastestEscape) { records.fastestEscape = result.time; broken.push('FASTEST ESCAPE'); }
    if (result.greed > records.highestGreed) { records.highestGreed = result.greed; broken.push('HIGHEST GREED'); }
    records.heists++;
    if (result.gotRelic) records.relics++;
    const fresh: ArtefactKind[] = [];
    for (const { kind } of result.items) if (this.data.stash[kind]++ === 0) fresh.push(kind);
    let unlocked: number | null = null;
    if (result.shift === this.data.unlockedShift && this.data.unlockedShift < SHIFTS.length - 1) {
      this.data.unlockedShift++;
      unlocked = this.data.unlockedShift;
    }
    this.save();
    return { records: first ? [] : broken, unlocked, fresh };
  }

  /** Price of the next level, or null when the upgrade is maxed. */
  public nextPrice(id: UpgradeId): number | null {
    return UPGRADES[id].prices[this.data.upgrades[id]] ?? null;
  }

  public buy(id: UpgradeId): boolean {
    const price = this.nextPrice(id);
    if (price === null || price > this.data.credits) return false;
    this.data.credits -= price;
    this.data.upgrades[id]++;
    this.save();
    return true;
  }

  private readonly banked = new WeakSet<HeistResult>();
}
