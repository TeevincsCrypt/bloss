/** The hideout: one stand for each kind of artefact, and what the thief has brought home to put on them. */
import { LOCATIONS } from './locations/index.js';
import { ARTEFACTS, SHIFTS } from './tuning.js';

import type { ArtefactKind } from './tuning.js';

/** How many of each kind the thief has ever escaped with. */
export type Stash = Record<ArtefactKind, number>;

/** The stands as the thief walks past them: the front row, then the best pieces on the stage behind it. */
export const FRONT_ROW: readonly ArtefactKind[] = ['coin', 'cash', 'necklace', 'mask', 'prism', 'heart', 'keys'];
export const STAGE_ROW: readonly ArtefactKind[] = ['ring', 'panther', 'relic', 'crown', 'anchor'];
export const STANDS: readonly ArtefactKind[] = [...FRONT_ROW, ...STAGE_ROW];

export function newStash(): Stash {
  return Object.fromEntries((Object.keys(ARTEFACTS) as ArtefactKind[]).map(kind => [kind, 0])) as Stash;
}

export const collected = (stash: Stash): number => STANDS.filter(kind => stash[kind] > 0).length;

/** The first shift whose place keeps one, for the plate on an empty stand. */
export const firstShiftWith = (kind: ArtefactKind): number => SHIFTS.findIndex(shift => LOCATIONS[shift.location].exhibits.some(e => e.kind === kind));
