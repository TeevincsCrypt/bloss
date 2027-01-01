/**
 * What a floor plan is made of, and the shapes worked out from one. The places themselves are in `locations/`.
 * The renderer, the physics colliders, the security sight lines and the bots all read the same plan, so what you see is
 * what blocks you and what hides you.
 *
 * Axes: +x is east, +z is south. Every place is entered from the south.
 */
import type { ArtefactKind } from './tuning.js';

export interface Vec2 { x: number; z: number }

/** Axis-aligned box standing on the floor. `x`/`z` are its centre. */
export interface Box extends Vec2 {
  w: number; d: number; h: number; kind: string;
  /** Stops people but not sight: prison bars, railings. */
  open?: boolean;
}

export type LocationId = 'prison' | 'street' | 'harbour' | 'museum';

export interface Room { id: string; name: string; minX: number; maxX: number; minZ: number; maxZ: number; outdoor?: boolean }

export const WALL_HEIGHT = 6;
export const WALL_THICKNESS = 0.6;
export const DOOR_HEIGHT = 3.6;
export const DEG = Math.PI / 180;

export interface Door extends Vec2 {
  id: string;
  axis: 'x' | 'z';     // the wall direction the opening runs along
  width: number;
  closesAt: number;    // security level that seals it; 0 = never
  delay: number;       // s between that level and the shutter dropping
  /** Banner when it is about to shut: a title, and the way round. */
  warning?: [string, string];
  /** An outdoor gap with no lintel over it. */
  gap?: boolean;
}

export type WallStyle = 'solid' | 'bars' | 'fence' | 'rail';

export interface WallLine { axis: 'x' | 'z'; at: number; from: number; to: number; style?: WallStyle }

export interface ExhibitDef extends Vec2 { id: string; kind: ArtefactKind; room: string }

export interface CameraDef extends Vec2 {
  id: string; label: string; room: string;
  yaw: number;          // rad; view direction is (sin yaw, cos yaw)
  sweep: number;        // rad either side of yaw
  minLevel: number;     // dormant below this security level
  phase: number;
  /** A tower searchlight: mounted high, and sees further by this factor. */
  reach?: number;
}

export interface LaserDef {
  id: string; room: string; label: string;
  x1: number; z1: number; x2: number; z2: number;
  minLevel: number;
  low: boolean;                 // a single ankle beam you can jump; otherwise a full curtain
  mode: 'blink' | 'sweep';
  period: number;               // s for one cycle
  onShare: number;              // blink: share of the cycle the beam is on
  travel: number;               // sweep: metres either side, along the beam's normal
  phase: number;
}

export interface DroneDef { id: string; label: string; minLevel: number; path: Vec2[] }

export type Uniform = 'prison' | 'police' | 'dock' | 'museum';

/** A person on a beat: the points they walk between, in a loop. */
export interface GuardDef { id: string; label: string; uniform: Uniform; path: Vec2[] }

export interface Location {
  id: LocationId;
  name: string;
  district: string;
  /** Shown as the heist begins. */
  goal: string;
  spawn: Vec2;
  pad: Vec2;
  rooms: Room[];
  doors: Door[];
  walls: WallLine[];
  props: Box[];
  exhibits: ExhibitDef[];
  cameras: CameraDef[];
  lasers: LaserDef[];
  drones: DroneDef[];
  guards: GuardDef[];
}

export const pillar = (x: number, z: number): Box => ({ x, z, w: 1.5, d: 1.5, h: WALL_HEIGHT, kind: 'pillar' });
export const crate = (x: number, z: number, w = 2, d = 2, h = 2.2): Box => ({ x, z, w, d, h, kind: 'crate' });

/** Wall lines with door openings cut out. */
export function buildWalls({ walls: lines, doors }: Location): Box[] {
  const walls: Box[] = [];
  for (const line of lines) {
    const style = line.style ?? 'solid';
    const gaps = doors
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
        const shape = { h: WALL_HEIGHT, kind: style, ...(style === 'solid' ? {} : { open: true }) };
        walls.push(line.axis === 'x'
          ? { x: mid, z: line.at, w: length, d: WALL_THICKNESS, ...shape }
          : { x: line.at, z: mid, w: WALL_THICKNESS, d: length, ...shape });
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

/** Boxes at least this tall hide the player from cameras and drones. */
export const SIGHT_HEIGHT = 1.9;

/** Size of each display case footprint. The biggest prizes stand on wide plinths. */
export function caseSize(kind: ArtefactKind): number {
  return kind === 'relic' ? 2.2 : kind === 'panther' || kind === 'anchor' ? 1.8 : 1.2;
}

export function roomAt({ rooms }: Location, p: Vec2): Room | null {
  return rooms.find(r => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ) ?? null;
}

/** Display cases as solid boxes, low enough to see over. */
export function caseBoxes({ exhibits }: Location): Box[] {
  return exhibits.map(e => ({ x: e.x, z: e.z, w: caseSize(e.kind), d: caseSize(e.kind), h: 1.05, kind: 'case' }));
}
