/** Blackstone Prison: you start in your own cell. Small and forgiving, because it is the first heist. */
import { DEG } from '../layout.js';

import type { Box, Location } from '../layout.js';

const tower = (x: number, z: number): Box => ({ x, z, w: 3, d: 3, h: 6, kind: 'tower' });
const table = (x: number, z: number): Box => ({ x, z, w: 3, d: 1.5, h: 0.8, kind: 'table' });
const shelf = (x: number, z: number, w: number, d: number): Box => ({ x, z, w, d, h: 2.6, kind: 'shelf' });

export const PRISON: Location = {
  id: 'prison', name: 'BLACKSTONE PRISON', district: 'CELL 117', goal: 'Take the warden\'s gold, then leave by the yard.',
  spawn: { x: 0, z: 23.2 },
  pad: { x: 15, z: -15 },
  rooms: [
    { id: 'cell', name: 'CELL 117', minX: -3, maxX: 3, minZ: 20, maxZ: 26 },
    { id: 'block', name: 'CELL BLOCK', minX: -16, maxX: 16, minZ: 8, maxZ: 20 },
    { id: 'evidence', name: 'EVIDENCE ROOM', minX: -32, maxX: -16, minZ: 6, maxZ: 20 },
    { id: 'warden', name: 'WARDEN\'S OFFICE', minX: 16, maxX: 30, minZ: 8, maxZ: 20 },
    { id: 'yard', name: 'EXERCISE YARD', minX: -16, maxX: 24, minZ: -24, maxZ: 8, outdoor: true },
  ],
  // The yard door never closes, so there is always a way to the pad.
  doors: [
    { id: 'cell', x: 0, z: 20, axis: 'x', width: 2.4, closesAt: 0, delay: 0 },
    { id: 'evidence', x: -16, z: 14, axis: 'z', width: 4, closesAt: 0, delay: 0 },
    { id: 'warden', x: 16, z: 14, axis: 'z', width: 4, closesAt: 0, delay: 0 },
    { id: 'yard', x: -2, z: 8, axis: 'x', width: 5, closesAt: 0, delay: 0 },
    { id: 'back', x: 20, z: 8, axis: 'x', width: 3.6, closesAt: 3, delay: 8, warning: ['OFFICE DOOR CLOSING', 'The way out through the cell block stays open.'] },
  ],
  walls: [
    { axis: 'x', at: 26, from: -3, to: 3 },
    { axis: 'z', at: -3, from: 20, to: 26 },
    { axis: 'z', at: 3, from: 20, to: 26 },
    { axis: 'x', at: 20, from: -16, to: 16, style: 'bars' },
    { axis: 'x', at: 20, from: -32, to: -16 },
    { axis: 'x', at: 20, from: 16, to: 30 },
    { axis: 'z', at: -16, from: 6, to: 20 },
    { axis: 'z', at: 16, from: 8, to: 20 },
    { axis: 'z', at: -32, from: 6, to: 20 },
    { axis: 'x', at: 6, from: -32, to: -16 },
    { axis: 'z', at: 30, from: 8, to: 20 },
    { axis: 'x', at: 8, from: -16, to: 30 },
    { axis: 'z', at: -16, from: -24, to: 8 },
    { axis: 'z', at: 24, from: -24, to: 8 },
    { axis: 'x', at: -24, from: -16, to: 24 },
  ],
  props: [
    { x: -2.1, z: 24.4, w: 1.2, d: 2.5, h: 1.8, kind: 'bunk' },
    table(-9, 12), table(9, 16),
    { x: 6.5, z: 11, w: 1.2, d: 3, h: 2.4, kind: 'guardpost' },
    shelf(-23, 9.5, 5, 0.9), shelf(-23, 17, 5, 0.9),
    { x: 25, z: 17, w: 3.4, d: 1.5, h: 1.1, kind: 'desk' },
    tower(-14, -22), tower(22, -22),
    { x: 0, z: -3, w: 5, d: 2.4, h: 2.5, kind: 'truck' },
    { x: -9, z: -11, w: 2.4, d: 5.4, h: 2.5, kind: 'truck' },
    { x: 8, z: -14, w: 4, d: 1, h: 2.2, kind: 'barrier' }, { x: 15, z: -4, w: 1, d: 4, h: 2.2, kind: 'barrier' },
    { x: -11, z: 1.5, w: 2.6, d: 1.4, h: 0.7, kind: 'weights' },
  ],
  exhibits: [
    { id: 'cash-a', kind: 'cash', x: -19.5, z: 9, room: 'evidence' },
    { id: 'cash-b', kind: 'cash', x: -29.5, z: 17.5, room: 'evidence' },
    { id: 'necklace', kind: 'necklace', x: -19.5, z: 17.8, room: 'evidence' },
    { id: 'prism', kind: 'prism', x: -29, z: 10, room: 'evidence' },
    { id: 'coin-a', kind: 'coin', x: -13, z: 10.5, room: 'block' },
    { id: 'coin-b', kind: 'coin', x: 12.5, z: 10.5, room: 'block' },
    { id: 'mask', kind: 'mask', x: 19, z: 17.8, room: 'warden' },
    { id: 'keys', kind: 'keys', x: 27, z: 11.5, room: 'warden' },
    { id: 'panther', kind: 'panther', x: -11, z: -18, room: 'yard' },
  ],
  cameras: [
    { id: 'cam1', label: 'CAM 01', room: 'block', x: -15.4, z: 8.6, yaw: 55 * DEG, sweep: 30 * DEG, minLevel: 1, phase: 0 },
    { id: 'cam2', label: 'CAM 02', room: 'block', x: 15.4, z: 8.6, yaw: -55 * DEG, sweep: 30 * DEG, minLevel: 2, phase: 2 },
    { id: 'cam3', label: 'CAM 03', room: 'evidence', x: -31.4, z: 6.6, yaw: 48 * DEG, sweep: 34 * DEG, minLevel: 1, phase: 3.4 },
    { id: 'cam4', label: 'CAM 04', room: 'warden', x: 29.4, z: 19.4, yaw: -135 * DEG, sweep: 36 * DEG, minLevel: 1, phase: 1 },
    { id: 'light1', label: 'SEARCHLIGHT 1', room: 'yard', x: -13.2, z: -20.3, yaw: 38 * DEG, sweep: 34 * DEG, minLevel: 1, phase: 0.5, reach: 1.6 },
    { id: 'light2', label: 'SEARCHLIGHT 2', room: 'yard', x: 21.2, z: -20.3, yaw: 0, sweep: 18 * DEG, minLevel: 2, phase: 2.6, reach: 1.6 },
    { id: 'cam5', label: 'CAM 05', room: 'yard', x: 23.4, z: 7.4, yaw: -140 * DEG, sweep: 32 * DEG, minLevel: 4, phase: 4 },
  ],
  lasers: [
    { id: 'l-evidence', room: 'evidence', label: 'EVIDENCE GATE', x1: -17.2, z1: 12, x2: -17.2, z2: 16, minLevel: 2, low: false, mode: 'blink', period: 3.6, onShare: 0.45, travel: 0, phase: 0 },
    { id: 'l-warden', room: 'warden', label: 'OFFICE GATE', x1: 17.2, z1: 12, x2: 17.2, z2: 16, minLevel: 1, low: false, mode: 'blink', period: 3.6, onShare: 0.45, travel: 0, phase: 0.5 },
    { id: 'l-block-sweep', room: 'block', label: 'FLOOR SCANNER', x1: 2, z1: 8.6, x2: 2, z2: 19.4, minLevel: 3, low: true, mode: 'sweep', period: 15, onShare: 1, travel: 12, phase: 0 },
    { id: 'l-yard', room: 'yard', label: 'YARD GATE', x1: -4.5, z1: 6.8, x2: 0.5, z2: 6.8, minLevel: 4, low: false, mode: 'blink', period: 3.2, onShare: 0.5, travel: 0, phase: 0.3 },
  ],
  drones: [
    { id: 'drone1', label: 'DRONE A', minLevel: 4, path: [{ x: -12, z: 6 }, { x: 4, z: 4 }, { x: 20, z: 4 }, { x: 11, z: -4 }, { x: -5, z: 1 }] },
    { id: 'drone2', label: 'DRONE B', minLevel: 4, path: [{ x: -12, z: 14 }, { x: 0, z: 10 }, { x: 12, z: 13.5 }, { x: 0, z: 17.5 }] },
    { id: 'drone3', label: 'DRONE C', minLevel: 5, path: [{ x: -4, z: -20 }, { x: 14, z: -20 }, { x: 4, z: -10 }] },
    { id: 'drone4', label: 'DRONE D', minLevel: 5, path: [{ x: -26, z: 13 }, { x: -20, z: 13 }, { x: -29, z: 13.5 }] },
  ],
  guards: [
    { id: 'guard1', label: 'PRISON OFFICER', uniform: 'prison', path: [{ x: -6, z: -6 }, { x: 5, z: -7 }, { x: 5, z: -19 }, { x: -4, z: -19 }] },
  ],
};
