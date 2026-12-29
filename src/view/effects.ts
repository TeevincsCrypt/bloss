/** Loot bursts, pickup rings and the extraction column. A fixed pool, so nothing is allocated during play. */
import * as THREE from 'three';

import { EXTRACTION } from '../core/tuning.js';

import { COLOR } from './palette.js';
import { LightShapes } from './voxels.js';

import type { Heist } from '../core/heist.js';
import type { Vec2 } from '../core/layout.js';
import type { Materials } from './voxels.js';

const COUNT = 90;

export class Effects {
  public readonly root = new THREE.Group();
  private readonly shards: THREE.InstancedMesh;
  private readonly state = Array.from({ length: COUNT }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, size: 0 }));
  private next = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly column: THREE.Mesh;
  private readonly rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly wave: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private waveAge = 99;
  private waveReach = 9;

  constructor(materials: Materials, pad: Vec2) {
    this.shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), COUNT);
    this.shards.frustumCulled = false;
    for (let i = 0; i < COUNT; i++) {
      this.shards.setColorAt(i, this.color.setHex(0xffffff));
      this.place(i, 0);
    }
    this.column = new LightShapes().shaft(pad.x, pad.z, 5, 0.05, 1.1, EXTRACTION.radius, COLOR.green, 0.17).pool(pad.x, pad.z, EXTRACTION.radius, COLOR.green, 0.3).build(materials.additive);
    this.root.add(this.shards, this.column);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(EXTRACTION.radius - 0.1, 0.035, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, depthWrite: false }));
      ring.position.set(pad.x, 0.1, pad.z);
      this.rings.push(ring);
      this.root.add(ring);
    }
    this.wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLOR.violet, transparent: true, depthWrite: false }));
    this.wave.visible = false;
    this.root.add(this.wave);
  }

  public burst(at: THREE.Vector3, hex: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const shard = this.state[this.next];
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      shard.p.copy(at);
      shard.v.set(Math.cos(a) * speed * (1 - up * 0.6), (0.6 + up) * speed, Math.sin(a) * speed * (1 - up * 0.6));
      shard.life = 0.6 + Math.random() * 0.5;
      shard.size = 0.05 + Math.random() * 0.09;
      this.shards.setColorAt(this.next, this.color.setHex(hex).multiplyScalar(1 + Math.random()));
      this.next = (this.next + 1) % COUNT;
    }
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
  }

  /** A ring racing outwards along the floor: the jammer, or the pulse when the getaway starts. */
  public shockwave(at: THREE.Vector3, hex: number, reach: number): void {
    this.wave.position.set(at.x, 0.7, at.z);
    this.wave.material.color.setHex(hex).multiplyScalar(2);
    this.waveAge = 0;
    this.waveReach = reach;
  }

  public update(heist: Heist, dt: number, time: number): void {
    this.state.forEach((shard, i) => {
      if (shard.life <= 0) return;
      shard.life -= dt;
      shard.v.y -= 9 * dt;
      shard.p.addScaledVector(shard.v, dt);
      if (shard.p.y < 0.05) {
        shard.p.y = 0.05;
        shard.v.set(shard.v.x * 0.5, Math.abs(shard.v.y) * 0.35, shard.v.z * 0.5);
      }
      this.place(i, time);
    });
    this.shards.instanceMatrix.needsUpdate = true;

    const ready = heist.carried.length > 0;
    this.column.visible = ready;
    const progress = heist.extraction ? 1 - heist.extraction.left / heist.extractionDuration : 0;
    const speed = heist.extraction?.state === 'running' ? 0.9 : 0.35;
    const hex = heist.extraction?.state === 'seen' ? COLOR.red : heist.extraction?.state === 'left' ? COLOR.amber : COLOR.green;
    this.rings.forEach((ring, i) => {
      const t = (time * speed + i / 3) % 1;
      ring.visible = ready;
      ring.position.y = 0.1 + t * (heist.extraction ? 1.2 + progress * 3 : 0.8);
      ring.material.opacity = 1 - t;
      ring.material.color.setHex(hex).multiplyScalar(1.6);
    });

    this.waveAge += dt;
    this.wave.visible = this.waveAge < 0.6;
    const t = this.waveAge / 0.6;
    this.wave.scale.setScalar(0.3 + t * this.waveReach);
    this.wave.material.opacity = Math.max(0, 1 - t);
  }

  private place(i: number, time: number): void {
    const shard = this.state[i];
    this.dummy.position.copy(shard.p);
    this.dummy.rotation.set(time * 5 + i, time * 7 + i, 0);
    this.dummy.scale.setScalar(shard.life > 0 ? shard.size * Math.min(1, shard.life * 3) : 0);
    this.dummy.updateMatrix();
    this.shards.setMatrixAt(i, this.dummy.matrix);
  }
}
