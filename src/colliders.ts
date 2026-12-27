/** Invisible physics boxes from the floor plan. The museum itself is one merged mesh with no physics of its own. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { buildWalls, caseBoxes, DOOR_HEIGHT, DOORS, doorBox, PROPS, WALL_HEIGHT, WALL_THICKNESS } from './core/layout.js';

import type { Box, Door } from './core/layout.js';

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

export function buildColliders(): ENGINE.MeshNode[] {
  return [
    block('Floor', 1, -0.5, -1, 90, 1, 90),
    block('Ceiling', 1, WALL_HEIGHT + 0.5, -1, 90, 1, 90),
    ...buildWalls().map((wall, i) => standing(`Wall${i}`, wall)),
    ...PROPS.map((prop, i) => standing(`Prop${i}`, prop)),
    // Cases are taller to the body than they look, so nobody jumps onto one.
    ...caseBoxes().map((box, i) => standing(`Case${i}`, { ...box, h: 2.6 })),
    ...DOORS.map(d => {
      const h = WALL_HEIGHT - DOOR_HEIGHT;
      return block(`Lintel-${d.id}`, d.x, DOOR_HEIGHT + h / 2, d.z, d.axis === 'x' ? d.width : WALL_THICKNESS, h, d.axis === 'x' ? WALL_THICKNESS : d.width);
    }),
  ];
}

export function doorCollider(door: Door): ENGINE.MeshNode {
  return standing(`Shutter-${door.id}`, doorBox(door));
}
