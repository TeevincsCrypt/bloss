/**
 * Models that replace the built-in voxel artefacts. `node tools/import-model.mjs` writes this file; see docs/MESHY.md.
 * Every `url` is one full literal, because the build copies only the asset paths it can read in the source.
 */
import type { ArtefactKind } from './core/tuning.js';

export interface ImportedModel {
  url: string;
  /** Where it came from, shown in the credits. */
  title: string;
  source: string;
  license: string;
  /** Degrees turned about the vertical axis, if the model faces the wrong way. */
  turn: number;
  /** Size relative to the voxel artefact it replaces. */
  scale: number;
}

export const IMPORTED_MODELS: Partial<Record<ArtefactKind, ImportedModel>> = {
  relic: {
    url: '@project/assets/models/imported/relic.glb',
    title: 'BLOSS Relic', source: 'Generated with Meshy (meshy.ai)', license: 'CC BY 4.0', turn: 0, scale: 1,
  },
};
