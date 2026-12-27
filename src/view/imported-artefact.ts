/** Loads a replacement artefact model and fits it to the space of the voxel one it stands in for. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { IMPORTED_MODELS } from '../data-models.js';

import type { ArtefactKind } from '../core/tuning.js';

/** Resolves to null when there is no replacement or it cannot be loaded; the voxel artefact then stays. */
export async function importModel(kind: ArtefactKind, bounds: THREE.Vector3): Promise<THREE.Group | null> {
  const entry = IMPORTED_MODELS[kind];
  if (!entry) return null;
  try {
    const gltf = await ENGINE.resourceManager.loadModel(ENGINE.AssetPath.fromString(entry.url));
    if (!gltf) return null;
    const model = gltf.scene.clone(true);
    model.rotation.y = THREE.MathUtils.degToRad(entry.turn);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const largest = Math.max(size.x, size.y, size.z);
    if (!(largest > 0)) return null;
    const scale = Math.max(bounds.x, bounds.y, bounds.z) / largest * entry.scale;
    const centre = box.getCenter(new THREE.Vector3());
    model.scale.multiplyScalar(scale);
    model.position.copy(centre).multiplyScalar(-scale);
    model.traverse(child => {
      child.castShadow = true;
      child.receiveShadow = true;
    });
    const root = new THREE.Group();
    root.add(model);
    return root;
  } catch (error) {
    console.warn(`[BLOSS] ${entry.url} did not load; showing the built-in ${kind} instead.`, error);
    return null;
  }
}
