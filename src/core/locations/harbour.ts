/** Pier 9: a container yard, a customs warehouse, and the cargo ship that is about to leave with everything in it. */
import { DEG } from '../layout.js';

import type { Box, Location } from '../layout.js';

/** Twenty-foot containers, one high or two high. */
const longX = (x: number, z: number, h = 2.6): Box => ({ x, z, w: 6, d: 2.4, h, kind: 'container' });
const longZ = (x: number, z: number, h = 2.6): Box => ({ x, z, w: 2.4, d: 6, h, kind: 'container' });
const pallet = (x: number, z: number, h = 1.2): Box => ({ x, z, w: 1.8, d: 1.8, h, kind: 'pallet' });

export const HARBOUR: Location = {
  id: 'harbour', name: 'PIER 9', district: 'THE HARBOUR', goal: 'The ship sails at dawn. Empty it first.',
  spawn: { x: 0, z: 30.5 },
  pad: { x: -19, z: -22 },
  rooms: [
    { id: 'quay', name: 'HARBOUR GATE', minX: -7, maxX: 7, minZ: 22, maxZ: 33, outdoor: true },
    { id: 'yard', name: 'CONTAINER YARD', minX: -26, maxX: 16, minZ: -6, maxZ: 22, outdoor: true },
    { id: 'warehouse', name: 'CUSTOMS WAREHOUSE', minX: 16, maxX: 36, minZ: -6, maxZ: 22 },
    { id: 'deck', name: 'CARGO SHIP', minX: -28, maxX: 30, minZ: -30, maxZ: -6, outdoor: true },
  ],
  // The main gangway never lifts.
  doors: [
    { id: 'gate', x: 0, z: 22, axis: 'x', width: 6, closesAt: 0, delay: 0, gap: true },
    { id: 'warehouse', x: 16, z: 15, axis: 'z', width: 4.4, closesAt: 0, delay: 0 },
    { id: 'gangway', x: -10, z: -6, axis: 'x', width: 6, closesAt: 0, delay: 0, gap: true },
    { id: 'loading', x: 16, z: 0, axis: 'z', width: 3.6, closesAt: 3, delay: 8, warning: ['LOADING DOOR CLOSING', 'The warehouse front door stays open.'] },
    { id: 'crew', x: 24, z: -6, axis: 'x', width: 4, closesAt: 5, delay: 6, warning: ['CREW DOOR CLOSING', 'The main gangway stays down.'] },
  ],
  walls: [
    { axis: 'x', at: 33, from: -7, to: 7 },
    { axis: 'z', at: -7, from: 22, to: 33, style: 'fence' },
    { axis: 'z', at: 7, from: 22, to: 33, style: 'fence' },
    { axis: 'x', at: 22, from: -26, to: 16, style: 'fence' },
    { axis: 'x', at: 22, from: 16, to: 36 },
    { axis: 'z', at: -26, from: -6, to: 22, style: 'fence' },
    { axis: 'z', at: 16, from: -6, to: 22 },
    { axis: 'z', at: 36, from: -6, to: 22 },
    { axis: 'x', at: -6, from: -28, to: 16, style: 'rail' },
    { axis: 'x', at: -6, from: 16, to: 36 },
    { axis: 'z', at: -28, from: -30, to: -6, style: 'rail' },
    { axis: 'z', at: 30, from: -30, to: -6, style: 'rail' },
    { axis: 'x', at: -30, from: -28, to: 30, style: 'rail' },
  ],
  props: [
    longX(-9, 17, 5.2), longZ(-17, 15), longX(8.5, 14.5), longX(-3, 10, 5.2), longZ(8, 6, 5.2), longZ(-20.5, 5, 5.2), longX(-11.5, 3), longX(2, 0),
    pallet(-22.5, 19.5), pallet(12.5, 19), pallet(13.5, 9.5, 2.1), pallet(-5, 5.5),
    { x: 26, z: 8, w: 1.2, d: 7, h: 3, kind: 'rack' }, { x: 21, z: 5, w: 1.2, d: 5, h: 3, kind: 'rack' }, { x: 31.5, z: 14, w: 5, d: 1.2, h: 3, kind: 'rack' },
    pallet(33.5, 3), pallet(19, 19.5, 2.1),
    // The ship's bridge, and cargo on deck to hide behind.
    { x: 24, z: -22, w: 6, d: 8, h: 6, kind: 'bridge' },
    longX(-3, -11.5), longZ(4, -20, 5.2), longZ(-9, -21), longX(11, -13.5, 5.2), { x: -19, z: -11.5, w: 2.4, d: 2.4, h: 1.2, kind: 'pallet' },
  ],
  exhibits: [
    { id: 'coin-a', kind: 'coin', x: -23.5, z: 10, room: 'yard' },
    { id: 'cash-a', kind: 'cash', x: 3.5, z: 5.5, room: 'yard' },
    { id: 'cash-b', kind: 'cash', x: -15, z: -2.5, room: 'yard' },
    { id: 'coin-b', kind: 'coin', x: 13, z: -3.5, room: 'yard' },
    { id: 'mask', kind: 'mask', x: 19.5, z: 11, room: 'warehouse' },
    { id: 'necklace', kind: 'necklace', x: 33.5, z: 18.5, room: 'warehouse' },
    { id: 'heart', kind: 'heart', x: 33, z: 8.5, room: 'warehouse' },
    { id: 'prism', kind: 'prism', x: 29, z: -3, room: 'warehouse' },
    { id: 'panther', kind: 'panther', x: -2.5, z: -26.5, room: 'deck' },
    { id: 'anchor', kind: 'anchor', x: 13.5, z: -22, room: 'deck' },
  ],
  cameras: [
    { id: 'cam1', label: 'CAM 01', room: 'yard', x: 15.4, z: 21.4, yaw: -125 * DEG, sweep: 32 * DEG, minLevel: 1, phase: 0 },
    { id: 'cam2', label: 'CAM 02', room: 'yard', x: -25.4, z: 21.4, yaw: 140 * DEG, sweep: 34 * DEG, minLevel: 2, phase: 1.6 },
    { id: 'cam3', label: 'CAM 03', room: 'yard', x: -25.4, z: -5.4, yaw: 50 * DEG, sweep: 34 * DEG, minLevel: 1, phase: 3 },
    { id: 'cam4', label: 'CAM 04', room: 'warehouse', x: 35.4, z: 21.4, yaw: -135 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 0.9 },
    { id: 'cam5', label: 'CAM 05', room: 'warehouse', x: 35.4, z: -5.4, yaw: -45 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 2.4 },
    { id: 'cam6', label: 'CAM 06', room: 'warehouse', x: 16.6, z: -5.4, yaw: 45 * DEG, sweep: 34 * DEG, minLevel: 3, phase: 4 },
    { id: 'light1', label: 'SHIP\'S SEARCHLIGHT', room: 'deck', x: 20.6, z: -19, yaw: -80 * DEG, sweep: 34 * DEG, minLevel: 1, phase: 1.2, reach: 1.5 },
    { id: 'cam7', label: 'CAM 07', room: 'deck', x: -27.4, z: -6.6, yaw: 125 * DEG, sweep: 34 * DEG, minLevel: 3, phase: 5 },
  ],
  lasers: [
    { id: 'l-warehouse', room: 'warehouse', label: 'CUSTOMS GATE', x1: 17.2, z1: 12.8, x2: 17.2, z2: 17.2, minLevel: 1, low: false, mode: 'blink', period: 3.4, onShare: 0.5, travel: 0, phase: 0 },
    { id: 'l-warehouse-sweep', room: 'warehouse', label: 'CARGO SCANNER', x1: 16.6, z1: 8, x2: 35.4, z2: 8, minLevel: 2, low: true, mode: 'sweep', period: 16, onShare: 1, travel: 12, phase: 0.2 },
    { id: 'l-gangway', room: 'deck', label: 'GANGWAY GATE', x1: -13, z1: -7.2, x2: -7, z2: -7.2, minLevel: 3, low: false, mode: 'blink', period: 3.2, onShare: 0.5, travel: 0, phase: 0.4 },
    { id: 'l-deck-sweep', room: 'deck', label: 'DECK SCANNER', x1: 0, z1: -29.4, x2: 0, z2: -6.6, minLevel: 4, low: true, mode: 'sweep', period: 18, onShare: 1, travel: 18, phase: 0.1 },
  ],
  drones: [
    { id: 'drone1', label: 'DRONE A', minLevel: 4, path: [{ x: -13, z: 12 }, { x: 0, z: 13.5 }, { x: 13, z: 12 }, { x: 12, z: 2 }, { x: -5, z: -3.5 }, { x: -16, z: 0.5 }] },
    { id: 'drone2', label: 'DRONE B', minLevel: 4, path: [{ x: -15, z: -15 }, { x: -3, z: -16 }, { x: 8, z: -17 }, { x: 8, z: -27 }, { x: -12, z: -27 }] },
    { id: 'drone3', label: 'DRONE C', minLevel: 5, path: [{ x: 23.5, z: 2 }, { x: 29, z: 5 }, { x: 28.5, z: 18.5 }, { x: 23, z: 17 }] },
    { id: 'drone4', label: 'DRONE D', minLevel: 5, path: [{ x: 17, z: -9 }, { x: 17, z: -27 }, { x: 10, z: -26 }, { x: 0, z: -14.5 }] },
  ],
  guards: [
    { id: 'guard1', label: 'DOCK GUARD', uniform: 'dock', path: [{ x: -8, z: 13 }, { x: 3, z: 13 }, { x: 3.5, z: 4.5 }, { x: -7, z: 7.5 }] },
    { id: 'guard2', label: 'SHIP GUARD', uniform: 'dock', path: [{ x: 1, z: -16 }, { x: 7.5, z: -17.5 }, { x: 8, z: -26 }, { x: 1, z: -25 }] },
  ],
};
