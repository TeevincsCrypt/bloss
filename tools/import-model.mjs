#!/usr/bin/env node
/**
 * Puts a downloaded 3D model into the museum in place of a built-in artefact.
 *
 *   node tools/import-model.mjs path/to/model.glb --slot relic --title "BLOSS Relic" --source "Generated with Meshy" --license "CC BY 4.0"
 *   node tools/import-model.mjs --remove relic
 *   node tools/import-model.mjs --list
 *
 * Optional: --turn 90 (degrees), --scale 1.2. The model is centred and sized to fit its case, so nothing needs editing first.
 * It checks the file, copies it into assets/, and rewrites src/data-models.ts. If the game cannot load a model it shows the built-in one.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('..', import.meta.url));
const SLOTS = ['coin', 'cash', 'necklace', 'mask', 'prism', 'heart', 'keys', 'ring', 'panther', 'crown', 'anchor', 'relic'];
const REGISTRY = `${root}tools/imported-models.json`;
const CODE = `${root}src/data-models.ts`;
const KNOWN_EXTENSIONS = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu', 'KHR_texture_transform', 'KHR_mesh_quantization'];

const fail = message => {
  console.error(`Not imported: ${message}`);
  process.exit(1);
};

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: { slot: { type: 'string' }, title: { type: 'string' }, source: { type: 'string' }, license: { type: 'string' }, turn: { type: 'string' }, scale: { type: 'string' }, remove: { type: 'string' }, list: { type: 'boolean' } },
  });
} catch (error) {
  fail(error.message);
}
const { values, positionals } = args;
const registry = existsSync(REGISTRY) ? JSON.parse(readFileSync(REGISTRY, 'utf8')) : {};

/** Reads a GLB's description and refuses anything the game could not load by itself. */
function inspect(file) {
  if (!existsSync(file)) fail(`${file} does not exist.`);
  const data = readFileSync(file);
  if (data.length < 20 || data.readUInt32LE(0) !== 0x46546c67) fail('this is not a GLB file. In Meshy, choose GLB as the download format.');
  if (data.readUInt32LE(4) !== 2) fail('only version 2 GLB files work.');
  if (data.readUInt32LE(8) !== data.length) fail('the file is cut short. Download it again.');
  const length = data.readUInt32LE(12);
  let gltf;
  try {
    gltf = JSON.parse(data.toString('utf8', 20, 20 + length));
  } catch {
    fail('the file is damaged: its description cannot be read.');
  }
  if (!gltf.meshes?.length) fail('the file holds no mesh.');
  if ([...(gltf.buffers ?? []), ...(gltf.images ?? [])].some(part => part.uri && !part.uri.startsWith('data:'))) fail('it depends on other files. Export one self-contained GLB.');
  const unknown = (gltf.extensionsRequired ?? []).filter(name => !KNOWN_EXTENSIONS.includes(name));
  if (unknown.length) console.warn(`Check it in Play: it needs ${unknown.join(', ')}, which may not be supported.`);
  const triangles = Math.round(gltf.meshes.flatMap(mesh => mesh.primitives).reduce((sum, p) => sum + (gltf.accessors[p.indices ?? p.attributes.POSITION]?.count ?? 0) / 3, 0));
  const megabytes = data.length / 1e6;
  console.log(`${triangles.toLocaleString('en-US')} triangles, ${megabytes.toFixed(1)} MB, written by ${gltf.asset?.generator ?? 'an unnamed tool'}`);
  if (triangles > 60000) console.warn('That is heavy for one artefact. Remesh it to about 20,000 triangles before publishing.');
  if (megabytes > 12) console.warn('That is a long download for players. Export it with 1K or 2K textures.');
}

function write() {
  const q = JSON.stringify;
  const string = text => `'${String(text).replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
  const entries = SLOTS.filter(slot => registry[slot]).map(slot => {
    const m = registry[slot];
    return `  ${slot}: {\n    url: '@project/assets/models/imported/${slot}.glb',\n    title: ${string(m.title)}, source: ${string(m.source)}, license: ${string(m.license)}, turn: ${q(m.turn)}, scale: ${q(m.scale)},\n  },\n`;
  });
  const code = readFileSync(CODE, 'utf8');
  const start = code.indexOf('export const IMPORTED_MODELS');
  writeFileSync(CODE, `${code.slice(0, start)}export const IMPORTED_MODELS: Partial<Record<ArtefactKind, ImportedModel>> = {\n${entries.join('')}};\n`);
  if (Object.keys(registry).length) writeFileSync(REGISTRY, `${JSON.stringify(registry, null, 2)}\n`);
  else rmSync(REGISTRY, { force: true });
}

if (values.list) {
  const names = Object.entries(registry);
  console.log(names.length ? names.map(([slot, m]) => `${slot}: ${m.title}. ${m.source}. ${m.license}`).join('\n') : 'No imported models: every artefact is built in.');
} else if (values.remove) {
  if (!registry[values.remove]) fail(`nothing is imported for "${values.remove}".`);
  delete registry[values.remove];
  rmSync(`${root}assets/models/imported/${values.remove}.glb`, { force: true });
  write();
  console.log(`The built-in ${values.remove} is back.`);
} else {
  const [file] = positionals;
  if (!file) fail('name the GLB file to import.');
  if (!SLOTS.includes(values.slot)) fail(`choose a slot with --slot: ${SLOTS.join(', ')}.`);
  // The credits screen shows these, so they are never guessed.
  if (!values.source || !values.license) fail('say where the model came from with --source and --license. The credits screen shows them.');
  const turn = Number(values.turn ?? 0);
  const scale = Number(values.scale ?? 1);
  if (!Number.isFinite(turn) || !(scale > 0)) fail('--turn and --scale must be numbers.');
  inspect(file);
  mkdirSync(`${root}assets/models/imported`, { recursive: true });
  copyFileSync(file, `${root}assets/models/imported/${values.slot}.glb`);
  registry[values.slot] = { title: values.title ?? values.slot, source: values.source, license: values.license, turn, scale };
  write();
  console.log(`Imported as the ${values.slot}. Press Play to see it.`);
}
