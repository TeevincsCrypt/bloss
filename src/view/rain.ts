/** Falling streaks around whatever the camera is watching. They never fall inside a room with a roof. */
import * as THREE from 'three';

import type { Location } from '../core/layout.js';

const DROPS = 520;
const REACH = 15;

export class Rain {
  public readonly mesh: THREE.LineSegments;
  private readonly positions = new Float32Array(DROPS * 6);
  private readonly drops = Array.from({ length: DROPS }, () => ({ x: 0, y: -1, z: 0, speed: 0 }));

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x9fb4e0, transparent: true, opacity: 0.34, depthWrite: false }));
    this.mesh.frustumCulled = false;
  }

  public update(location: Location, focus: THREE.Vector3, dt: number): void {
    const roofs = location.rooms.filter(r => !r.outdoor);
    this.drops.forEach((drop, i) => {
      drop.y -= drop.speed * dt;
      if (drop.y < 0.1 || Math.abs(drop.x - focus.x) > REACH + 4 || Math.abs(drop.z - focus.z) > REACH + 4) {
        drop.x = focus.x + (Math.random() * 2 - 1) * REACH;
        drop.z = focus.z + (Math.random() * 2 - 1) * REACH;
        const dry = roofs.some(r => drop.x > r.minX - 0.4 && drop.x < r.maxX + 0.4 && drop.z > r.minZ - 0.4 && drop.z < r.maxZ + 0.4);
        // A dry drop waits far below and tries another spot next frame.
        drop.y = dry ? -99 : Math.random() * 9 + 2;
        drop.speed = 15 + Math.random() * 6;
      }
      this.positions.set([drop.x, drop.y, drop.z, drop.x + 0.05, drop.y + 0.55, drop.z], i * 6);
    });
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
