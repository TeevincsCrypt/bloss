/** Every gameplay number in BLOSS. Units: metres, seconds, credits. No engine imports, so tests and bots can use it. */

import type { LocationId } from './layout.js';

export type ArtefactKind = 'coin' | 'cash' | 'keys' | 'ring' | 'anchor' | 'necklace' | 'mask' | 'prism' | 'heart' | 'panther' | 'crown' | 'relic';

export interface ArtefactDef {
  name: string;
  value: number;      // credits before the shift multiplier
  greed: number;      // points added to the Greed Meter
  weight: number;     // bag units
  stealTime: number;  // seconds at Quick Hands level 0
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'relic';
}

export const ARTEFACTS: Record<ArtefactKind, ArtefactDef> = {
  coin: { name: 'Ancient Coin', value: 100, greed: 5, weight: 1, stealTime: 0.8, rarity: 'common' },
  cash: { name: 'Stack of Cash', value: 120, greed: 6, weight: 1, stealTime: 0.8, rarity: 'common' },
  necklace: { name: 'Golden Necklace', value: 150, greed: 8, weight: 1, stealTime: 1.0, rarity: 'common' },
  mask: { name: 'Royal Mask', value: 300, greed: 12, weight: 2, stealTime: 1.4, rarity: 'rare' },
  prism: { name: 'Violet Prism', value: 350, greed: 13, weight: 2, stealTime: 1.5, rarity: 'rare' },
  heart: { name: 'Diamond Heart', value: 500, greed: 18, weight: 3, stealTime: 2.0, rarity: 'epic' },
  keys: { name: 'Warden\'s Gold Keys', value: 550, greed: 18, weight: 2, stealTime: 2.0, rarity: 'epic' },
  ring: { name: 'Midnight Ring', value: 700, greed: 22, weight: 2, stealTime: 2.2, rarity: 'epic' },
  panther: { name: 'Golden Panther', value: 750, greed: 25, weight: 5, stealTime: 2.6, rarity: 'epic' },
  crown: { name: 'Royal Crown', value: 1000, greed: 30, weight: 3, stealTime: 2.4, rarity: 'legendary' },
  anchor: { name: 'Golden Anchor', value: 1100, greed: 32, weight: 6, stealTime: 2.8, rarity: 'legendary' },
  relic: { name: 'BLOSS Relic', value: 2500, greed: 50, weight: 6, stealTime: 3.6, rarity: 'relic' },
};

/** Greed at which each security level starts. Index 0 is level 1. */
export const LEVEL_THRESHOLDS = [0, 20, 40, 60, 80] as const;
export const LEVEL_NAMES = ['UNNOTICED', 'SUSPICIOUS', 'ALERT', 'HUNTED', 'TOTAL LOCKDOWN'] as const;

export const PLAYER = {
  walkSpeed: 4.2,          // m/s with an empty bag
  sprintMultiplier: 1.55,
  heavyPenalty: 0.3,       // share of speed lost with a full bag
  radius: 0.45,
  interactRange: 2.5,
  jumpClearance: 0.45,     // feet height that clears a low laser
  baseCapacity: 10,        // bag units
};

export const EXPOSURE = {
  max: 100,                // caught when reached
  spottedAt: 22,           // a sighting this long counts as a detection
  decayDelay: 0.8,         // s unseen before exposure falls
  decayRate: 18,           // per second
  laserHit: 24,
  laserCooldown: 1.1,      // s between hits
  grabRange: 1.25,         // drone contact distance
  grabRate: 45,            // per second in contact
  sprintFactor: 1.2,       // cameras notice a sprinter faster
  alarmDuration: 7,        // s the alarm keeps ringing after a detection
};

/** Per security level, index 0 = level 1. */
export const CAMERA = {
  fill: [20, 23, 26, 28, 30],       // exposure per second in view
  range: [9.5, 10.5, 11, 11.5, 12],
  sweepSpeed: [0.42, 0.55, 0.66, 0.78, 0.9], // rad/s of the sweep oscillator
  halfAngle: 0.36,                  // rad
};

export const DRONE = {
  patrolSpeed: 2.3,
  chaseSpeed: [3.6, 3.6, 3.8, 4.1, 4.4],
  fill: [18, 18, 20, 22, 24],  // at close range; fades out towards the edge of view, so outrunning one works
  bootTime: 4,           // s to power up after waking
  viewRange: 8,
  viewHalfAngle: 0.95,
  hearRange: 6.5,          // hears sprinting inside this distance
  loseSightAfter: 1.4,
  chaseLimit: 4.5,         // s of chasing before a drone overheats
  coolTime: 3.5,           // s it hangs still and blind while cooling
  searchTime: 3,
  lockdownPing: 11,        // s between position pings during lockdown
  hoverHeight: 1.75,
};

/** People, not machines: the jammer does nothing to them, and a sprinting thief outruns them. */
export const GUARD = {
  walkSpeed: 1.5,
  chaseSpeed: 4.5,
  searchSpeed: 2.6,
  range: 7.5,
  halfAngle: 0.44,         // rad either side of the torch beam
  touch: 1,                // m at which a guard notices someone even behind them
  fill: 16,                // at close range; fades out towards the edge of the beam
  grab: 26,                // per second within arm's reach
  hearRange: 4.5,          // turns round when someone sprints this close
  lookTime: 1.3,
  reaction: 0.6,           // s of surprise before giving chase
  loseSightAfter: 1.5,
  instinct: 0.5,           // s a guard still knows where you went after losing sight
  breath: 4,               // s of running before they have to stop
  leash: 10,               // m from their beat that they will go
  calm: 4,                 // s after giving up before they will run again
  restTime: 2.6,
  searchTime: 2.4,
  pause: 1.6,              // s at each point of the beat
  reach: 1,
};

export const EXTRACTION = {
  radius: 2.8,
  duration: 8,
  minDuration: 3.5,
  seenSpeed: 0.5,          // countdown speed while something watches you
  pulseRadius: 9,          // drones this close to the pad are stunned when the countdown starts
  pulseStun: 3,
};

export const RUN = {
  duration: 240,           // s before the police seal the building
  lockdownDuration: 80,    // s left at most once lockdown starts
  finalSecond: 5,          // s left for the Final Second bonus
  impossibleHaul: 3500,    // unmultiplied value for the Impossible Haul bonus
  perfectMinItems: 3,
};

/** The dare on the pad: go back for one marked artefact, and what is in the bag now counts twice. */
export const ONE_MORE = {
  levels: 1,               // security levels it costs
  spareTime: 12,           // s that must be left over after the walk there and back, the theft and the countdown
  pace: 4.6,               // m/s assumed for that walk
};

export const BONUS = {
  stealth: 0.25,
  greedByLevel: [0, 0.1, 0.2, 0.35, 0.5],
  finalSecond: 0.1,
  impossible: 0.15,
};

export interface ShiftDef {
  name: string;
  location: LocationId;
  blurb: string;
  valueMultiplier: number;
  fillMultiplier: number;    // camera and drone detection speed
  sweepMultiplier: number;   // camera sweep speed
  laserOffset: number;       // lasers act as if security were this many levels higher
  droneOffset: number;
  droneSpeed: number;
  drones: number;            // how many drones the place owns this shift
  /** How many people are on duty. */
  guards: number;
  duration: number;          // s
}

export const SHIFTS: ShiftDef[] = [
  { name: 'BREAKOUT', location: 'prison', blurb: 'Rob the prison on your way out', valueMultiplier: 1, fillMultiplier: 0.7, sweepMultiplier: 0.8, laserOffset: 0, droneOffset: 0, droneSpeed: 0.8, drones: 3, guards: 1, duration: 240 },
  { name: 'NEON STREET', location: 'street', blurb: 'A jeweller, a bank, and sharper cameras', valueMultiplier: 1.15, fillMultiplier: 0.9, sweepMultiplier: 1.1, laserOffset: 0, droneOffset: 0, droneSpeed: 1, drones: 4, guards: 2, duration: 230 },
  { name: 'COLD CARGO', location: 'harbour', blurb: 'A ship full of gold. Lasers wake early', valueMultiplier: 1.35, fillMultiplier: 1.05, sweepMultiplier: 1.15, laserOffset: 1, droneOffset: 0, droneSpeed: 1, drones: 4, guards: 2, duration: 220 },
  { name: 'GALA NIGHT', location: 'museum', blurb: 'The BLOSS Museum opens its Royal Vault', valueMultiplier: 1.75, fillMultiplier: 1.05, sweepMultiplier: 1.2, laserOffset: 1, droneOffset: 0, droneSpeed: 1, drones: 4, guards: 2, duration: 210 },
  { name: 'MAXIMUM SECURITY', location: 'museum', blurb: 'Everything. All at once.', valueMultiplier: 2.2, fillMultiplier: 1.2, sweepMultiplier: 1.3, laserOffset: 2, droneOffset: 1, droneSpeed: 1.08, drones: 4, guards: 2, duration: 200 },
];

export type UpgradeId = 'boots' | 'cloak' | 'bag' | 'jammer' | 'hands' | 'boost';

export interface UpgradeDef {
  name: string;
  effect: string;       // shown in the shop
  prices: number[];     // one per level
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  boots: { name: 'Speed Boots', effect: '+7% movement speed', prices: [400, 1000, 2200] },
  cloak: { name: 'Stealth Cloak', effect: '-15% detection speed, -6% sight range', prices: [500, 1200, 2600] },
  bag: { name: 'Larger Bag', effect: '+3 bag space', prices: [450, 1100, 2400] },
  jammer: { name: 'Security Jammer', effect: '+1 charge: blinds cameras, lasers and drones for 5s', prices: [600, 1400, 2800] },
  hands: { name: 'Quick Hands', effect: '-18% stealing time', prices: [350, 900, 2000] },
  boost: { name: 'Extraction Boost', effect: '-1.4s extraction countdown', prices: [400, 1000, 2200] },
};

export const UPGRADE_EFFECT = {
  bootsPerLevel: 0.07,
  cloakFillPerLevel: 0.15,
  cloakRangePerLevel: 0.06,
  bagPerLevel: 3,
  jammerDuration: 5,
  handsPerLevel: 0.18,
  boostPerLevel: 1.4,
};
