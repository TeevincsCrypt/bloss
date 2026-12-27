/**
 * The museum floor plan as plain data. The renderer, the physics colliders, the security sight lines and the bots all
 * read this one file, so what you see is what blocks you and what hides you.
 *
 * Axes: +x is east, +z is south. The player enters from the south.
 */
import type { ArtefactKind } from './tuning.js';

export interface Vec2 { x: number; z: number }

/** Axis-aligned box standing on the floor. `x`/`z` are its centre. */
export interface Box extends Vec2 { w: number; d: number; h: number; kind: string }

export type RoomId = 'lobby' | 'gallery' | 'diamond' | 'vault' | 'dock';

export interface Room { id: RoomId; name: string; minX: number; maxX: number; minZ: number; maxZ: number }

export const WALL_HEIGHT = 6;
export const WALL_THICKNESS = 0.6;
export const DOOR_HEIGHT = 3.6;

export const ROOMS: Room[] = [
  { id: 'lobby', name: 'ENTRANCE LOBBY', minX: -10, maxX: 10, minZ: 14, maxZ: 32 },
  { id: 'gallery', name: 'GOLDEN GALLERY', minX: -14, maxX: 14, minZ: -10, maxZ: 14 },
  { id: 'diamond', name: 'DIAMOND CHAMBER', minX: 14, maxX: 34, minZ: -10, maxZ: 14 },
  { id: 'vault', name: 'ROYAL VAULT', minX: -14, maxX: 24, minZ: -34, maxZ: -10 },
  { id: 'dock', name: 'EXTRACTION ZONE', minX: -32, maxX: -14, minZ: -22, maxZ: 10 },
];

export interface Door extends Vec2 {
  id: string;
  axis: 'x' | 'z';     // the wall direction the opening runs along
  width: number;
  closesAt: number;    // security level that seals it; 0 = never
  delay: number;       // s between that level and the shutter dropping
}

/** Sealing doors 'service' and 'vault' always leaves vault -> diamond -> gallery -> dock open. A test checks it. */
export const DOORS: Door[] = [
  { id: 'entry', x: 0, z: 14, axis: 'x', width: 5, closesAt: 0, delay: 0 },
  { id: 'diamond', x: 14, z: 2, axis: 'z', width: 4, closesAt: 0, delay: 0 },
  { id: 'vault', x: 0, z: -10, axis: 'x', width: 4, closesAt: 5, delay: 5 },
  { id: 'inner', x: 19, z: -10, axis: 'x', width: 4, closesAt: 0, delay: 0 },
  { id: 'exit', x: -14, z: 2, axis: 'z', width: 4, closesAt: 0, delay: 0 },
  { id: 'service', x: -14, z: -16, axis: 'z', width: 3.6, closesAt: 3, delay: 8 },
];

interface WallLine { axis: 'x' | 'z'; at: number; from: number; to: number }

const WALL_LINES: WallLine[] = [
  { axis: 'x', at: 32, from: -10, to: 10 },
  { axis: 'z', at: -10, from: 14, to: 32 },
  { axis: 'z', at: 10, from: 14, to: 32 },
  { axis: 'x', at: 14, from: -14, to: 34 },
  { axis: 'z', at: -14, from: -34, to: 14 },
  { axis: 'z', at: 14, from: -10, to: 14 },
  { axis: 'z', at: 34, from: -10, to: 14 },
  { axis: 'x', at: -10, from: -14, to: 34 },
  { axis: 'x', at: -34, from: -14, to: 24 },
  { axis: 'z', at: 24, from: -34, to: -10 },
  { axis: 'x', at: 10, from: -32, to: -14 },
  { axis: 'x', at: -22, from: -32, to: -14 },
  { axis: 'z', at: -32, from: -22, to: 10 },
];

/** Wall lines with door openings cut out. */
export function buildWalls(): Box[] {
  const walls: Box[] = [];
  for (const line of WALL_LINES) {
    const gaps = DOORS
      .filter(d => d.axis === line.axis && (line.axis === 'x' ? d.z : d.x) === line.at)
      .map(d => {
        const c = line.axis === 'x' ? d.x : d.z;
        return [c - d.width / 2, c + d.width / 2] as const;
      })
      .filter(([a, b]) => a > line.from && b < line.to)
      .sort((a, b) => a[0] - b[0]);
    let cursor = line.from - WALL_THICKNESS / 2;
    const end = line.to + WALL_THICKNESS / 2;
    for (const [a, b] of [...gaps, [end, end] as const]) {
      const length = a - cursor;
      if (length > 0.01) {
        const mid = cursor + length / 2;
        walls.push(line.axis === 'x'
          ? { x: mid, z: line.at, w: length, d: WALL_THICKNESS, h: WALL_HEIGHT, kind: 'wall' }
          : { x: line.at, z: mid, w: WALL_THICKNESS, d: length, h: WALL_HEIGHT, kind: 'wall' });
      }
      cursor = b;
    }
  }
  return walls;
}

export function doorBox(door: Door): Box {
  return door.axis === 'x'
    ? { x: door.x, z: door.z, w: door.width, d: 0.4, h: DOOR_HEIGHT, kind: 'door' }
    : { x: door.x, z: door.z, w: 0.4, d: door.width, h: DOOR_HEIGHT, kind: 'door' };
}

const pillar = (x: number, z: number): Box => ({ x, z, w: 1.5, d: 1.5, h: WALL_HEIGHT, kind: 'pillar' });
const crate = (x: number, z: number, w = 2, d = 2, h = 2.2): Box => ({ x, z, w, d, h, kind: 'crate' });

/** Solid furniture. Anything taller than SIGHT_HEIGHT also blocks sight. */
export const PROPS: Box[] = [
  { x: -5.6, z: 24, w: 4, d: 1.4, h: 1.2, kind: 'desk' },
  { x: -3.4, z: 18.5, w: 0.7, d: 1.4, h: 3, kind: 'scanner' },
  { x: 3.4, z: 18.5, w: 0.7, d: 1.4, h: 3, kind: 'scanner' },
  pillar(-7, -4), pillar(7, -4), pillar(-7, 7.5), pillar(7, 7.5),
  { x: 0, z: 2, w: 3.4, d: 3.4, h: 2.6, kind: 'monument' },
  pillar(20, 6), pillar(29, -1), { x: 20, z: -3.5, w: 2.6, d: 0.7, h: 2.6, kind: 'screen' },
  pillar(-6, -17), pillar(13, -17), pillar(-2.5, -26), pillar(12.5, -26),
  { x: 5, z: -20, w: 5, d: 0.8, h: 2.8, kind: 'screen' },
  crate(-20, -2), crate(-20, -4.2, 2, 2, 1.4), crate(-19, 6.5, 3, 2), crate(-29, 3, 2.4, 2.4), crate(-28.6, -14, 3, 2),
  crate(-20, -12.5, 2.2, 3), crate(-24, -18.5, 2, 2, 1.4),
];

/** Boxes at least this tall hide the player from cameras and drones. */
export const SIGHT_HEIGHT = 1.9;

export interface ExhibitDef extends Vec2 { id: string; kind: ArtefactKind; room: RoomId }

export const EXHIBITS: ExhibitDef[] = [
  { id: 'coin-a', kind: 'coin', x: -11, z: 10.5, room: 'gallery' },
  { id: 'coin-b', kind: 'coin', x: 11, z: 10.5, room: 'gallery' },
  { id: 'coin-c', kind: 'coin', x: -11, z: -6.5, room: 'gallery' },
  { id: 'necklace-a', kind: 'necklace', x: -4, z: 9.5, room: 'gallery' },
  { id: 'necklace-b', kind: 'necklace', x: 11, z: -6.5, room: 'gallery' },
  { id: 'mask', kind: 'mask', x: 4.5, z: -6.5, room: 'gallery' },
  { id: 'prism-a', kind: 'prism', x: 17.5, z: 11, room: 'diamond' },
  { id: 'prism-b', kind: 'prism', x: 31, z: -7, room: 'diamond' },
  { id: 'heart', kind: 'heart', x: 25, z: 2, room: 'diamond' },
  { id: 'panther', kind: 'panther', x: -9.5, z: -29, room: 'vault' },
  { id: 'crown', kind: 'crown', x: 19, z: -28, room: 'vault' },
  { id: 'relic', kind: 'relic', x: 5, z: -29, room: 'vault' },
];

/** Half-size of each display case footprint. The relic stands on a wide dais. */
export function caseSize(kind: ArtefactKind): number {
  return kind === 'relic' ? 2.2 : kind === 'panther' ? 1.8 : 1.2;
}

export interface CameraDef extends Vec2 {
  id: string; label: string; room: RoomId;
  yaw: number;          // rad; view direction is (sin yaw, cos yaw)
  sweep: number;        // rad either side of yaw
  minLevel: number;     // dormant below this security level
  phase: number;
}

const DEG = Math.PI / 180;

export const CAMERAS: CameraDef[] = [
  { id: 'cam1', label: 'CAM 01', room: 'lobby', x: 9.5, z: 17, yaw: -80 * DEG, sweep: 28 * DEG, minLevel: 1, phase: 0 },
  { id: 'cam2', label: 'CAM 02', room: 'gallery', x: -13.4, z: 13.4, yaw: 135 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 0.8 },
  { id: 'cam3', label: 'CAM 03', room: 'gallery', x: 13.4, z: -9.4, yaw: -45 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 2.2 },
  { id: 'cam4', label: 'CAM 04', room: 'gallery', x: -13.4, z: -9.4, yaw: 45 * DEG, sweep: 36 * DEG, minLevel: 2, phase: 4 },
  { id: 'cam5', label: 'CAM 05', room: 'diamond', x: 33.4, z: 13.4, yaw: -135 * DEG, sweep: 38 * DEG, minLevel: 1, phase: 1.4 },
  { id: 'cam6', label: 'CAM 06', room: 'diamond', x: 14.6, z: -9.4, yaw: 45 * DEG, sweep: 34 * DEG, minLevel: 2, phase: 3.1 },
  { id: 'cam7', label: 'CAM 07', room: 'vault', x: 23.4, z: -10.6, yaw: -135 * DEG, sweep: 36 * DEG, minLevel: 1, phase: 0.4 },
  { id: 'cam8', label: 'CAM 08', room: 'vault', x: -13.4, z: -33.4, yaw: 45 * DEG, sweep: 36 * DEG, minLevel: 1, phase: 2.6 },
  { id: 'cam9', label: 'CAM 09', room: 'vault', x: 23.4, z: -33.4, yaw: -45 * DEG, sweep: 34 * DEG, minLevel: 3, phase: 5 },
  { id: 'cam10', label: 'CAM 10', room: 'dock', x: -14.6, z: 9.4, yaw: -135 * DEG, sweep: 30 * DEG, minLevel: 2, phase: 1.1 },
  { id: 'cam11', label: 'CAM 11', room: 'dock', x: -31.4, z: -21.4, yaw: 40 * DEG, sweep: 28 * DEG, minLevel: 4, phase: 3.6 },
];

export interface LaserDef {
  id: string; room: RoomId; label: string;
  x1: number; z1: number; x2: number; z2: number;
  minLevel: number;
  low: boolean;                 // a single ankle beam you can jump; otherwise a full curtain
  mode: 'blink' | 'sweep';
  period: number;               // s for one cycle
  onShare: number;              // blink: share of the cycle the beam is on
  travel: number;               // sweep: metres either side, along the beam's normal
  phase: number;
}

export const LASERS: LaserDef[] = [
  { id: 'l-diamond', room: 'diamond', label: 'DIAMOND GATE', x1: 15.2, z1: 0, x2: 15.2, z2: 4, minLevel: 1, low: false, mode: 'blink', period: 3.4, onShare: 0.5, travel: 0, phase: 0 },
  { id: 'l-diamond-sweep', room: 'diamond', label: 'FLOOR SCANNER', x1: 16.5, z1: 2, x2: 33.6, z2: 2, minLevel: 1, low: true, mode: 'sweep', period: 15, onShare: 1, travel: 9, phase: 0.25 },
  { id: 'l-vault', room: 'vault', label: 'VAULT GATE', x1: -2, z1: -11.2, x2: 2, z2: -11.2, minLevel: 2, low: false, mode: 'blink', period: 3.2, onShare: 0.55, travel: 0, phase: 0.4 },
  { id: 'l-gallery-sweep', room: 'gallery', label: 'FLOOR SCANNER', x1: -13.6, z1: 2, x2: 13.6, z2: 2, minLevel: 3, low: true, mode: 'sweep', period: 14, onShare: 1, travel: 9, phase: 0 },
  { id: 'l-exit', room: 'gallery', label: 'EXIT GATE', x1: -12.8, z1: 0, x2: -12.8, z2: 4, minLevel: 3, low: false, mode: 'blink', period: 3, onShare: 0.55, travel: 0, phase: 0.6 },
  { id: 'l-vault-sweep', room: 'vault', label: 'FLOOR SCANNER', x1: 5, z1: -33.6, x2: 5, z2: -12.5, minLevel: 3, low: true, mode: 'sweep', period: 17, onShare: 1, travel: 16, phase: 0.1 },
  { id: 'l-inner', room: 'vault', label: 'INNER GATE', x1: 17, z1: -11.2, x2: 21, z2: -11.2, minLevel: 4, low: false, mode: 'blink', period: 3, onShare: 0.55, travel: 0, phase: 0.2 },
];

export interface DroneDef { id: string; label: string; minLevel: number; path: Vec2[] }

export const DRONES: DroneDef[] = [
  { id: 'drone1', label: 'DRONE A', minLevel: 4, path: [{ x: -9.5, z: 4 }, { x: 0, z: 6 }, { x: 9.5, z: 4 }, { x: 9.5, z: -2 }, { x: 0, z: -3 }, { x: -9.5, z: -1 }] },
  { id: 'drone2', label: 'DRONE B', minLevel: 4, path: [{ x: -10, z: -22 }, { x: 0, z: -14 }, { x: 8, z: -15 }, { x: 8, z: -23.5 }, { x: 0, z: -22.5 }] },
  { id: 'drone3', label: 'DRONE C', minLevel: 5, path: [{ x: 31, z: 9 }, { x: 31.5, z: 2 }, { x: 25, z: -6 }, { x: 24, z: 8.5 }] },
  { id: 'drone4', label: 'DRONE D', minLevel: 5, path: [{ x: -24, z: -14.5 }, { x: -30, z: -10 }, { x: -30, z: -1 }, { x: -24, z: 5 }, { x: -23, z: -3 }] },
];

export const SPAWN: Vec2 = { x: 0, z: 29 };
export const PAD: Vec2 = { x: -26, z: -6 };

export function roomAt(p: Vec2): Room | null {
  return ROOMS.find(r => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ) ?? null;
}

/** Display cases as solid boxes, low enough to see over. */
export function caseBoxes(): Box[] {
  return EXHIBITS.map(e => ({ x: e.x, z: e.z, w: caseSize(e.kind), d: caseSize(e.kind), h: 1.05, kind: 'case' }));
}
