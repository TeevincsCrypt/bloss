/** Neon Street: a rainy avenue with a jeweller on one side of the alley and a bank on the other. The pad is in the plaza behind them. */
import { DEG } from '../layout.js';

import type { Box, Location } from '../layout.js';

const car = (x: number, z: number, w = 4.4, d = 2): Box => ({ x, z, w, d, h: 1.5, kind: 'car' });
const van = (x: number, z: number, w = 5, d = 2.3): Box => ({ x, z, w, d, h: 2.6, kind: 'van' });
const lamp = (x: number, z: number): Box => ({ x, z, w: 0.4, d: 0.4, h: 1.2, kind: 'lamp' });
const kiosk = (x: number, z: number): Box => ({ x, z, w: 2.6, d: 2.2, h: 2.8, kind: 'kiosk' });

export const STREET: Location = {
  id: 'street', name: 'NEON STREET', district: 'DOWNTOWN', goal: 'Rob the jeweller, the bank, or both.',
  spawn: { x: 0, z: 31 },
  pad: { x: 13, z: -22 },
  rooms: [
    { id: 'alley', name: 'BACK ALLEY', minX: -4, maxX: 4, minZ: 22, maxZ: 34, outdoor: true },
    { id: 'avenue', name: 'NEON STREET', minX: -30, maxX: 30, minZ: 8, maxZ: 22, outdoor: true },
    { id: 'jeweller', name: 'MIDNIGHT JEWELLERS', minX: -28, maxX: -6, minZ: -12, maxZ: 8 },
    { id: 'passage', name: 'SIDE STREET', minX: -6, maxX: 4, minZ: -12, maxZ: 8, outdoor: true },
    { id: 'bank', name: 'CITY BANK', minX: 4, maxX: 28, minZ: -12, maxZ: 8 },
    { id: 'plaza', name: 'FOUNTAIN PLAZA', minX: -22, maxX: 24, minZ: -32, maxZ: -12, outdoor: true },
  ],
  // Both back doors can shut. The side street is always open.
  doors: [
    { id: 'alley', x: 0, z: 22, axis: 'x', width: 5, closesAt: 0, delay: 0, gap: true },
    { id: 'jeweller', x: -17, z: 8, axis: 'x', width: 4, closesAt: 0, delay: 0 },
    { id: 'bank', x: 16, z: 8, axis: 'x', width: 4.4, closesAt: 0, delay: 0 },
    { id: 'side', x: -1, z: 8, axis: 'x', width: 6, closesAt: 0, delay: 0, gap: true },
    { id: 'plaza', x: -1, z: -12, axis: 'x', width: 6, closesAt: 0, delay: 0, gap: true },
    { id: 'jeweller-back', x: -6, z: -7, axis: 'z', width: 3.6, closesAt: 3, delay: 8, warning: ['JEWELLER\'S BACK DOOR CLOSING', 'The front door and the side street stay open.'] },
    { id: 'bank-back', x: 20, z: -12, axis: 'x', width: 3.6, closesAt: 5, delay: 6, warning: ['BANK VAULT DOOR CLOSING', 'The front door and the side street stay open.'] },
  ],
  walls: [
    { axis: 'x', at: 34, from: -4, to: 4 },
    { axis: 'z', at: -4, from: 22, to: 34 },
    { axis: 'z', at: 4, from: 22, to: 34 },
    { axis: 'x', at: 22, from: -30, to: 30 },
    { axis: 'z', at: -30, from: 8, to: 22 },
    { axis: 'z', at: 30, from: 8, to: 22 },
    { axis: 'x', at: 8, from: -30, to: 30 },
    { axis: 'z', at: -28, from: -12, to: 8 },
    { axis: 'z', at: -6, from: -12, to: 8 },
    { axis: 'z', at: 4, from: -12, to: 8 },
    { axis: 'z', at: 28, from: -12, to: 8 },
    { axis: 'x', at: -12, from: -28, to: 28 },
    { axis: 'z', at: -22, from: -32, to: -12 },
    { axis: 'z', at: 24, from: -32, to: -12 },
    { axis: 'x', at: -32, from: -22, to: 24 },
  ],
  props: [
    car(-9, 19.6), van(8.5, 19.6), car(23, 19.6), car(-24, 12), van(-7, 11.8), car(7, 13),
    lamp(-13, 20.8), lamp(14, 20.8), lamp(-21.5, 9.4), lamp(23, 9.4),
    { x: 3, z: 27, w: 1.3, d: 2.6, h: 1.5, kind: 'dumpster' }, { x: 2.9, z: -3, w: 1.3, d: 2.6, h: 1.5, kind: 'dumpster' },
    { x: -13, z: -2.5, w: 5, d: 0.9, h: 1.05, kind: 'counter' }, { x: -20.5, z: -2.5, w: 0.9, d: 4, h: 2.4, kind: 'partition' },
    { x: 12.5, z: 0, w: 5, d: 0.9, h: 1.05, kind: 'counter' }, { x: 21, z: 0, w: 5, d: 0.9, h: 2.4, kind: 'partition' },
    { x: 9, z: -6.5, w: 0.9, d: 5, h: 2.4, kind: 'partition' },
    { x: 0, z: -22, w: 5, d: 5, h: 1, kind: 'fountain' },
    kiosk(-13, -17), kiosk(-12, -27), kiosk(8, -28.5), { x: 6, z: -16.5, w: 4, d: 1, h: 2.2, kind: 'hedge' }, { x: 8.2, z: -22.5, w: 1, d: 5, h: 2.2, kind: 'hedge' },
  ],
  exhibits: [
    { id: 'coin-a', kind: 'coin', x: -27.5, z: 19.5, room: 'avenue' },
    { id: 'coin-b', kind: 'coin', x: 27.5, z: 13, room: 'avenue' },
    { id: 'necklace-a', kind: 'necklace', x: -24.5, z: 4.5, room: 'jeweller' },
    { id: 'necklace-b', kind: 'necklace', x: -9.5, z: 4.5, room: 'jeweller' },
    { id: 'prism', kind: 'prism', x: -24.5, z: -8.5, room: 'jeweller' },
    { id: 'ring', kind: 'ring', x: -14.5, z: -8, room: 'jeweller' },
    { id: 'cash-a', kind: 'cash', x: 7.5, z: 4.5, room: 'bank' },
    { id: 'cash-b', kind: 'cash', x: 24.5, z: 4.5, room: 'bank' },
    { id: 'cash-c', kind: 'cash', x: 13, z: -9, room: 'bank' },
    { id: 'crown', kind: 'crown', x: 24.5, z: -8, room: 'bank' },
    { id: 'mask', kind: 'mask', x: -18.5, z: -22, room: 'plaza' },
  ],
  cameras: [
    { id: 'cam1', label: 'CAM 01', room: 'avenue', x: -29.4, z: 8.6, yaw: 60 * DEG, sweep: 26 * DEG, minLevel: 1, phase: 0 },
    { id: 'cam2', label: 'CAM 02', room: 'avenue', x: 29.4, z: 21.4, yaw: -118 * DEG, sweep: 28 * DEG, minLevel: 1, phase: 2.1 },
    { id: 'cam3', label: 'CAM 03', room: 'jeweller', x: -27.4, z: -11.4, yaw: 45 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 1 },
    { id: 'cam4', label: 'CAM 04', room: 'jeweller', x: -6.6, z: 7.4, yaw: -135 * DEG, sweep: 36 * DEG, minLevel: 2, phase: 3.2 },
    { id: 'cam5', label: 'CAM 05', room: 'bank', x: 27.4, z: 7.4, yaw: -135 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 0.6 },
    { id: 'cam6', label: 'CAM 06', room: 'bank', x: 4.6, z: -11.4, yaw: 45 * DEG, sweep: 34 * DEG, minLevel: 2, phase: 4.4 },
    { id: 'cam7', label: 'CAM 07', room: 'plaza', x: -21.4, z: -12.6, yaw: 135 * DEG, sweep: 34 * DEG, minLevel: 1, phase: 5 },
    { id: 'cam8', label: 'CAM 08', room: 'plaza', x: 23.4, z: -31.4, yaw: -45 * DEG, sweep: 30 * DEG, minLevel: 3, phase: 2.8 },
    { id: 'cam9', label: 'CAM 09', room: 'passage', x: 3.4, z: 7.4, yaw: -160 * DEG, sweep: 16 * DEG, minLevel: 4, phase: 1.7 },
  ],
  lasers: [
    { id: 'l-jeweller', room: 'jeweller', label: 'SHOP GATE', x1: -19, z1: 6.8, x2: -15, z2: 6.8, minLevel: 1, low: false, mode: 'blink', period: 3.4, onShare: 0.5, travel: 0, phase: 0 },
    { id: 'l-bank', room: 'bank', label: 'BANK GATE', x1: 13.8, z1: 6.8, x2: 18.2, z2: 6.8, minLevel: 2, low: false, mode: 'blink', period: 3.2, onShare: 0.55, travel: 0, phase: 0.5 },
    { id: 'l-bank-sweep', room: 'bank', label: 'FLOOR SCANNER', x1: 4.6, z1: -2, x2: 27.4, z2: -2, minLevel: 1, low: true, mode: 'sweep', period: 15, onShare: 1, travel: 8, phase: 0.2 },
    { id: 'l-jeweller-sweep', room: 'jeweller', label: 'FLOOR SCANNER', x1: -17, z1: -11.4, x2: -17, z2: 7.4, minLevel: 3, low: true, mode: 'sweep', period: 15, onShare: 1, travel: 9, phase: 0.6 },
    { id: 'l-side', room: 'passage', label: 'POLICE LINE', x1: -4, z1: -1, x2: 2, z2: -1, minLevel: 4, low: false, mode: 'blink', period: 3, onShare: 0.5, travel: 0, phase: 0.1 },
  ],
  drones: [
    { id: 'drone1', label: 'POLICE DRONE 1', minLevel: 4, path: [{ x: -26, z: 15.5 }, { x: 0, z: 16 }, { x: 26, z: 16 }, { x: 10, z: 10 }, { x: -2, z: 14 }] },
    { id: 'drone2', label: 'POLICE DRONE 2', minLevel: 4, path: [{ x: 14, z: -3 }, { x: 24, z: -4 }, { x: 17, z: 4 }] },
    { id: 'drone3', label: 'POLICE DRONE 3', minLevel: 5, path: [{ x: -18, z: -15 }, { x: -5, z: -17 }, { x: -5, z: -28 }, { x: -16, z: -23 }] },
    { id: 'drone4', label: 'POLICE DRONE 4', minLevel: 5, path: [{ x: 20, z: -16 }, { x: 20, z: -27 }, { x: 11, z: -25 }] },
  ],
  guards: [
    { id: 'guard1', label: 'PATROL OFFICER', uniform: 'police', path: [{ x: -16, z: 15.5 }, { x: -2, z: 16 }, { x: 17, z: 16.5 }, { x: 0, z: 14 }] },
    { id: 'guard2', label: 'BANK OFFICER', uniform: 'police', path: [{ x: 15, z: 3.5 }, { x: 25.5, z: 4 }, { x: 25, z: -4.5 }, { x: 15, z: -4.5 }] },
  ],
};
