/** Invisible physics boxes from a floor plan. The place itself is one merged mesh with no physics of its own. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { buildWalls, caseBoxes, DOOR_HEIGHT, doorBox, WALL_HEIGHT, WALL_THICKNESS } from './core/layout.js';

import type { Box, Door, Location } from './core/layout.js';

function block(name: string, x: number, y: number, z: number, w: number, h: number, d: number): ENGINE.MeshNode {
  const node = ENGINE.MeshNode.create({
    name, isRoot: true, geometry: new THREE.BoxGeometry(w, h, d), material: new THREE.MeshBasicMaterial(), position: new THREE.Vector3(x, y, z),
    castShadow: false, receiveShadow: false,
    physicsOptions: { enabled: true, motionType: ENGINE.PhysicsMotionType.Static, collisionProfile: ENGINE.DefaultCollisionProfile.BlockAll },
  });
  node.visible = false;
  return node;
}

const standing = (name: string, b: Box): ENGINE.MeshNode => block(name, b.x, b.h / 2, b.z, b.w, b.h, b.d);

/** The ground and a lid, shared by every place, so there is always something to stand on. */
export function buildGround(): ENGINE.MeshNode[] {
  return [block('Floor', 1, -0.5, -1, 100, 1, 100), block('Ceiling', 1, WALL_HEIGHT + 0.5, -1, 100, 1, 100)];
}

export function buildColliders(location: Location): ENGINE.MeshNode[] {
  return [
    ...buildWalls(location).map((wall, i) => standing(`Wall${i}`, wall)),
    ...location.props.map((prop, i) => standing(`Prop${i}`, prop)),
    // Cases are taller to the body than they look, so nobody jumps onto one.
    ...caseBoxes(location).map((box, i) => standing(`Case${i}`, { ...box, h: 2.6 })),
    ...location.doors.filter(d => !d.gap).map(d => {
      const h = WALL_HEIGHT - DOOR_HEIGHT;
      return block(`Lintel-${d.id}`, d.x, DOOR_HEIGHT + h / 2, d.z, d.axis === 'x' ? d.width : WALL_THICKNESS, h, d.axis === 'x' ? WALL_THICKNESS : d.width);
    }),
  ];
}

export function doorCollider(door: Door): ENGINE.MeshNode {
  return standing(`Shutter-${door.id}`, doorBox(door));
}
