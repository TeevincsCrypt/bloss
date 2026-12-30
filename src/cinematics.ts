/** The film script: every shot, line and cue, as data. The cinema camera frames it and the game mode acts out the cues. */
import type { LocationId } from './core/layout.js';
import type { SoundId, VoiceId } from './audio/sound.js';

export type Point = [number, number, number];

export interface Shot {
  place: LocationId;
  seconds: number;
  from: Point;
  to: Point;
  lookFrom: Point;
  lookTo: Point;
  fov?: number;
  /** Ends exactly where the player's own camera is, so play begins without a cut. */
  settle?: boolean;
}

export interface Cue {
  at: number;
  say?: VoiceId;
  play?: SoundId;
  /** `card` names the place, `logo` is the game's title. */
  act?: 'card' | 'logo' | 'lightning' | 'power-cut' | 'open-cell';
}

export interface Scene { shots: Shot[]; cues: Cue[]; /** Where in the opening score this film starts, in seconds. */ score?: number }

const CELL_FACE: Pick<Shot, 'place' | 'from' | 'to' | 'lookFrom' | 'lookTo' | 'fov'> = {
  place: 'prison', from: [1.5, 1.45, 20.9], to: [1.05, 1.4, 21.4], lookFrom: [-0.2, 1.4, 23.2], lookTo: [-0.1, 1.45, 23.2], fov: 46,
};
const CELL_OUT: Pick<Shot, 'place' | 'from' | 'to' | 'lookFrom' | 'lookTo' | 'settle'> = {
  place: 'prison', from: [1.7, 0.55, 25.2], to: [1.5, 0.7, 25], lookFrom: [-0.3, 1.9, 19], lookTo: [0, 1.7, 16], settle: true,
};

/** The night of the Relic job. It hands over to the player for the theft itself. */
export const PROLOGUE: Scene = {
  shots: [
    { place: 'museum', seconds: 3, from: [8.2, 1.6, -23.4], to: [7, 1.8, -24.6], lookFrom: [5, 1.9, -29], lookTo: [5, 1.9, -29], fov: 48 },
    { place: 'museum', seconds: 2.2, from: [-3.6, 4.4, -1.6], to: [-2.4, 4, -1.8], lookFrom: [0, 1.6, -9], lookTo: [0, 1.6, -11], settle: true },
  ],
  cues: [{ at: 0.1, act: 'card' }, { at: 0.1, play: 'boom' }, { at: 0.8, say: 'heist-1' }, { at: 2.85, play: 'whoosh' }],
};

/** Caught. Three years later the lights go out. Cuts land on the beats of the end of `music-intro.mp3`; `tools/audio/music.mjs` holds the same times. */
export const CAPTURE: Scene = {
  score: 14,
  shots: [
    { place: 'prison', seconds: 3.4, from: [14, 19, 10.5], to: [8, 16, 9], lookFrom: [1, 0, -16], lookTo: [3.5, 2.5, -22], fov: 52 },
    { ...CELL_FACE, seconds: 4 },
    { ...CELL_OUT, seconds: 4.2 },
  ],
  cues: [
    { at: 0.1, act: 'card' }, { at: 0.2, act: 'lightning' }, { at: 0.3, play: 'thunder' }, { at: 0.4, say: 'story-1' },
    { at: 3.9, say: 'story-5' }, { at: 5.35, act: 'power-cut' }, { at: 5.4, play: 'lights-out' }, { at: 6.25, play: 'cell-door' }, { at: 6.45, act: 'open-cell' },
    { at: 7.4, act: 'logo' }, { at: 7.4, play: 'boom' },
  ],
};

/** A few seconds of arriving somewhere. Not shown again when a run is only restarted. */
export const ARRIVALS: Record<LocationId, Scene> = {
  prison: {
    shots: [{ ...CELL_FACE, seconds: 1.9 }, { ...CELL_OUT, seconds: 3 }],
    cues: [{ at: 0.2, act: 'power-cut' }, { at: 0.25, play: 'lights-out' }, { at: 0.7, play: 'cell-door' }, { at: 0.9, act: 'open-cell' }, { at: 1.9, act: 'card' }],
  },
  street: {
    shots: [
      { place: 'street', seconds: 3, from: [-27, 2.2, 17.5], to: [-20, 4.2, 16], lookFrom: [0, 4, 12], lookTo: [4, 3.6, 11.5], fov: 60 },
      { place: 'street', seconds: 2.4, from: [2.6, 4.6, 28], to: [2, 4.2, 28.6], lookFrom: [0, 3, 16], lookTo: [0, 2.2, 18], settle: true },
    ],
    cues: [{ at: 0.1, act: 'card' }, { at: 0.1, play: 'boom' }, { at: 0.7, say: 'arrive-street' }, { at: 2.85, play: 'whoosh' }],
  },
  harbour: {
    shots: [
      { place: 'harbour', seconds: 3, from: [-19, 13, 25], to: [-14, 10, 17], lookFrom: [4, 2, -14], lookTo: [6, 1, -20], fov: 58 },
      { place: 'harbour', seconds: 2.4, from: [4.6, 5, 27], to: [4, 4.6, 27.6], lookFrom: [-1, 3, 14], lookTo: [0, 2.2, 17], settle: true },
    ],
    cues: [{ at: 0.1, act: 'card' }, { at: 0.1, play: 'boom' }, { at: 0.7, say: 'arrive-harbour' }, { at: 2.85, play: 'whoosh' }],
  },
  museum: {
    shots: [
      { place: 'museum', seconds: 3, from: [9.4, 1.5, -22], to: [6.6, 2.4, -24.4], lookFrom: [4.6, 1.9, -29], lookTo: [5, 1.9, -29], fov: 52 },
      { place: 'museum', seconds: 2.4, from: [5, 4.6, 24.5], to: [4.4, 4.2, 25.2], lookFrom: [0, 2.6, 13], lookTo: [0, 2.2, 15], settle: true },
    ],
    cues: [{ at: 0.1, act: 'card' }, { at: 0.1, play: 'boom' }, { at: 0.7, say: 'arrive-museum' }, { at: 2.85, play: 'whoosh' }],
  },
};

/** Behind the title. Each shot keeps its subject right of centre, clear of the menu. */
export const TOUR: Shot[] = [
  { place: 'street', seconds: 9, from: [-6, 2.1, 19.6], to: [-9.5, 2.9, 19], lookFrom: [-20, 4.2, 8], lookTo: [-24, 4, 8], fov: 62 },
  { place: 'prison', seconds: 9, from: [10, 13, 8.5], to: [4, 11, 8.5], lookFrom: [-4, 2.5, -22], lookTo: [-6, 3, -22] },
  { place: 'museum', seconds: 9, from: [9.2, 1.8, -22.2], to: [6.2, 2.9, -21.6], lookFrom: [1.4, 2, -30], lookTo: [2, 2.3, -30] },
  { place: 'harbour', seconds: 9, from: [-16, 7.5, 19], to: [-10, 6.5, 14], lookFrom: [-8, 4, -20], lookTo: [-4, 3, -22] },
  { place: 'museum', seconds: 9, from: [7.6, 2.3, 11.6], to: [4.4, 3.1, 11.8], lookFrom: [-4.5, 2.2, -1], lookTo: [-4.2, 2.3, -1.5] },
];
