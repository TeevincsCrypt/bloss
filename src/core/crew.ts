/** The thieves you can play. Every one is free from the start: a strength, and a price for it. */

export type CrewId = 'shade' | 'ruby' | 'titan' | 'pixel' | 'ace';

export interface Talent {
  speed: number;     // walking speed multiplier
  bag: number;       // extra bag units
  stealTime: number; // stealing time multiplier
  seen: number;      // detection speed multiplier
  jammers: number;   // extra jammer charges each heist
  escape: number;    // extra seconds on the extraction pad
}

export interface CrewMember { name: string; role: string; story: string; good: string; bad: string; talent: Talent }

export const NO_TALENT: Talent = { speed: 1, bag: 0, stealTime: 1, seen: 1, jammers: 0, escape: 0 };

export const CREW: Record<CrewId, CrewMember> = {
  shade: { name: 'SHADE', role: 'The Phantom', story: 'Took the Relic job. Took the blame.', good: 'No weakness', bad: 'No speciality', talent: NO_TALENT },
  ruby: { name: 'RUBY', role: 'The Runner', story: 'Has never been caught on foot.', good: '12% faster', bad: '2 less bag space', talent: { ...NO_TALENT, speed: 1.12, bag: -2 } },
  titan: { name: 'TITAN', role: 'The Muscle', story: 'Why pick a lock when you can carry the door?', good: '5 more bag space', bad: '8% slower', talent: { ...NO_TALENT, bag: 5, speed: 0.92 } },
  pixel: { name: 'PIXEL', role: 'The Hacker', story: 'Read the alarm manual for fun.', good: '1 free security jammer every heist', bad: '25% slower at stealing', talent: { ...NO_TALENT, jammers: 1, stealTime: 1.25 } },
  ace: { name: 'ACE', role: 'The Illusionist', story: 'Now you see the diamond.', good: 'Spotted 20% slower', bad: '2s longer escape', talent: { ...NO_TALENT, seen: 0.8, escape: 2 } },
};

export const CREW_IDS = Object.keys(CREW) as CrewId[];
