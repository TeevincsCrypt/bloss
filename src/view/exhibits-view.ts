/** Display cases and the artefacts in them: idle motion, the grab, the empty case afterwards, dropped loot. */
import * as THREE from 'three';

import { caseSize } from '../core/layout.js';

import { buildArtefact } from './artefacts.js';
import { importModel } from './imported-artefact.js';
import { COLOR, RARITY_COLOR } from './palette.js';
import { LightShapes } from './voxels.js';

import type { ExhibitState, Heist } from '../core/heist.js';
import type { ArtefactKind } from '../core/tuning.js';
import type { ArtefactModel } from './artefacts.js';
import type { Materials } from './voxels.js';

const CASE_TOP = 1.03;
const SCALE: Record<ArtefactKind, number> = { coin: 1, cash: 1.05, keys: 1.1, ring: 1.15, anchor: 1.2, necklace: 1.1, mask: 1.1, prism: 0.95, heart: 0.95, panther: 1.2, crown: 1.15, relic: 1.12 };

interface Item {
  id: string;
  kind: ArtefactKind;
  home: THREE.Vector3;
  model: ArtefactModel;
  scale: number;
  glass: THREE.Object3D;
  glow: THREE.Object3D;
  empty: THREE.Object3D;
  flight: number;       // 1 = just grabbed, 0 = landed in the bag
  from: THREE.Vector3;
  status: ExhibitState['status'];
}

export class ExhibitsView {
  public readonly root = new THREE.Group();
  private readonly items: Item[] = [];
  private readonly target = new THREE.Vector3();
  /** Stands over the artefact the pad dares the thief to fetch. */
  private readonly beacon: THREE.Object3D;

  constructor(heist: Heist, materials: Materials) {
    const glass = new THREE.MeshStandardMaterial({ color: 0xc9b6ff, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.045, depthWrite: false });
    const field = new THREE.MeshBasicMaterial({ color: 0x5a22c8, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending });
    const edge = new THREE.LineBasicMaterial({ color: 0xa98cff, transparent: true, opacity: 0.55 });
    this.beacon = new LightShapes().shaft(0, 0, 6, 0.1, 0.3, 1.3, COLOR.gold, 0.55).pool(0, 0, 2.4, COLOR.gold, 0.9, 0.05).build(materials.additive);
    this.beacon.visible = false;
    this.root.add(this.beacon);
    for (const { def, info } of heist.exhibits) {
      const model = buildArtefact(def.kind, materials);
      const size = caseSize(def.kind);
      const bounds = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
      const scale = SCALE[def.kind];
      const home = new THREE.Vector3(def.x, CASE_TOP + bounds.y * scale / 2 + 0.16, def.z);
      const height = bounds.y * scale + 0.42;
      const geometry = new THREE.BoxGeometry(size - 0.24, height, size - 0.24);
      const box = new THREE.Mesh(geometry, def.kind === 'relic' ? field : glass);
      box.renderOrder = 3;
      box.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edge));
      box.position.set(def.x, CASE_TOP + height / 2, def.z);
      box.userData.y = box.position.y;
      box.userData.height = height;
      const glow = new LightShapes().shaft(def.x, def.z, 5.6, CASE_TOP, 0.18, size * 0.62, RARITY_COLOR[info.rarity], def.kind === 'relic' ? 0.05 : 0.11).build(materials.additive);
      const empty = new LightShapes().shaft(def.x, def.z, 3.4, CASE_TOP, size * 0.5, size * 0.55, COLOR.red, 0.5).pool(def.x, def.z, size * 0.5, COLOR.red, 0.9, CASE_TOP + 0.02).build(materials.additive);
      const item: Item = { id: def.id, kind: def.kind, home, model, scale, glass: box, glow, empty, flight: 0, from: home.clone(), status: 'display' };
      this.items.push(item);
      this.root.add(model.root, box, glow, empty);
      // An imported model (for example one made in Meshy) replaces the voxel one when it loads; if it cannot, nothing changes.
      void importModel(def.kind, bounds).then(imported => {
        if (!imported) return;
        this.root.remove(item.model.root);
        item.model = { root: imported };
        this.root.add(imported);
      });
    }
  }

  public update(heist: Heist, player: THREE.Vector3, dt: number, time: number): void {
    this.target.set(player.x, player.y + 0.3, player.z);
    const marked = heist.oneMore?.taken && heist.oneMore.exhibit.status !== 'carried' ? heist.oneMore.exhibit : null;
    this.beacon.visible = marked !== null;
    if (marked) {
      this.beacon.position.set(marked.position.x, 0, marked.position.z);
      this.beacon.scale.setScalar(1 + Math.sin(time * 5) * 0.06);
    }
    heist.exhibits.forEach((state, i) => {
      const item = this.items[i];
      const { root } = item.model;
      if (state.status !== item.status) {
        if (state.status === 'carried') {
          item.flight = 1;
          item.from.copy(root.position);
        }
        item.status = state.status;
      }
      const onDisplay = state.status === 'display';
      const lift = heist.stealing?.exhibit === state ? heist.stealing.progress : 0;
      item.glow.visible = onDisplay;
      item.empty.visible = !onDisplay && (heist.alarmLeft > 0 || heist.level >= 3 ? Math.sin(time * 7 + i) > -0.2 : true);
      // The glass sinks into the case while the thief works.
      const open = onDisplay ? lift : 1;
      item.glass.visible = open < 0.98;
      item.glass.scale.y = Math.max(0.02, 1 - open);
      item.glass.position.y = CASE_TOP + (item.glass.userData.height as number) * item.glass.scale.y / 2;

      if (state.status === 'carried') {
        item.flight = Math.max(0, item.flight - dt * 2.6);
        root.visible = item.flight > 0;
        const t = 1 - item.flight;
        root.position.lerpVectors(item.from, this.target, t * t);
        root.position.y += Math.sin(t * Math.PI) * 0.7;
        root.scale.setScalar(item.scale * (1 - t * 0.75));
        root.rotation.y += dt * 14;
        return;
      }
      root.visible = true;
      item.model.animate?.(time);
      if (onDisplay) {
        const shake = lift > 0 ? Math.sin(time * 60) * 0.012 : 0;
        root.position.set(item.home.x + shake, item.home.y + Math.sin(time * 1.4 + i) * 0.04 + lift * 0.18, item.home.z);
        root.scale.setScalar(item.scale);
        root.rotation.y = item.kind === 'panther' || item.kind === 'anchor' ? 0.5 + Math.sin(time * 0.25) * 0.4 : time * (item.kind === 'relic' ? 0.25 : 0.55) + i;
      } else {
        root.position.set(state.position.x, 0.42 + Math.sin(time * 3 + i) * 0.05, state.position.z);
        root.scale.setScalar(item.scale * 0.6);
        root.rotation.y = time * 1.6;
      }
    });
  }

  /** Where an exhibit's artefact is, for bursts and prompts. */
  public positionOf(id: string, out: THREE.Vector3): THREE.Vector3 {
    const item = this.items.find(e => e.id === id);
    return item ? out.copy(item.home) : out.set(0, 1, 0);
  }

  /** Puts everything back without a grab animation when a run restarts. */
  public reset(): void {
    for (const item of this.items) {
      item.flight = 0;
      item.status = 'display';
    }
  }
}
