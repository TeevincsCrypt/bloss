# Material instances

A material instance uses the shader of a parent node material and keeps its own values. Many instances of one parent compile one shader. Use them when many meshes share a look but each needs its own colour or numbers: a tint per team, per enemy type or per tile.

There are two kinds:

- **Instance assets** (`ENGINE.NodeMaterialInstanceAsset`): a `.material.json` that names a parent material asset and stores the values it overrides. Assign it to a mesh like any material asset. Make one in the editor or over MCP (*Instance assets*).
- **Instances made in code** (three's `NodeMaterialInstance`, from `three/webgpu`, or `new ENGINE.NodeMaterialInstanceAsset(parent)`): for meshes made in code (`MeshNode.create({ geometry, material })`). They are not saved.

## Instance assets

- **Editor:** right-click a node material in the Asset Browser → **Create Material Instance**, which makes `MI_<name>` next to it (in `assets/materials` for an engine material). Or New → Material → **Material Instance**, then choose the parent. Open the instance to see its parent and the parent's parameters; a changed value shows a reset button that takes the parent's value again.
- **MCP:** `action_asset(action="createMaterialInstance", materialPath, name?, parentPath?, parameters?)`. `materialPath` is the parent (`@project/` or `@engine/`); `parentPath` is the folder; `parameters` sets values by field name: numbers, colours as `"#rrggbb"`, vectors as `[x, y]`. A name that is not a parameter of the parent is refused, and the message lists the parameters. Then set the mesh's `material` to the new path, as for any material (`genesys-mcp-orchestrator`).
- The parent of an instance asset must be a node material asset that is not itself an instance.
- The file stores the parent path and the overridden values only. A parameter the instance does not override follows the parent, so editing the parent's value changes every instance that keeps it.
- Every other field (textures, `side`, `transparent`, booleans, enums) is the parent's and can't be set on the instance.

## Which values an instance can change

The parameters of a parent are its fields tagged `@property({ instanceParameter: true })`; the Inspector of an instance lists them. A value reaches the shader per instance only where the parent's graph reads it from the material it draws:

- three's built-in values, when the parent leaves that node unset (`color` when `colorNode` is null, `opacity`, `emissive` and so on);
- a `materialParameter('name', type)` (from `@gnsx/genesys.js`) or three's `materialReference('name', type)` in the parent's graph, which reads `instance.name`, or `instance.userData.name` for `materialReference('userData.name', type)`.

A `uniform(value)` or a constant (`TSL.color(this.x)`) in the parent's graph belongs to the parent. Every instance reads the same value.

## Shipped classes as the parent

Every shipped `*NodeMaterialAsset` can be the parent, and their main number and colour fields are instance parameters: on `MeshStandardNodeMaterialAsset`, `color`, `roughness`, `metalness`, `emissive` and `emissiveIntensity` are per instance, and on `FresnelRimNodeMaterialAsset` every number and colour field is. Fields that shape the graph stay the parent's: texture paths, map channels, booleans such as Dissolve's `loop`, and every field of the Anime Toon classes; so do map intensities and the extra Physical fields (clearcoat, sheen and the like). Check a field's `instanceParameter` in `.engine/src/runtime/materials/nodeMaterialAssets/` when it matters.

## Instances in code

- three's `NodeMaterialInstance` starts with the parent's values. Object values (colours, vectors) are the parent's objects, so `instance.color.set(...)` changes the parent and every instance. Assign a new object: `instance.color = new THREE.Color(...)`. `ENGINE.NodeMaterialInstanceAsset` gives each instance its own colour and vector objects, and `setOverridden('field', value)` sets one.
- The `*Node` properties of an instance are the parent's. Assigning one throws a `TypeError`. Build the graph on the parent before you make instances.

```ts
import * as THREE from 'three';
import { materialReference } from 'three/tsl';
import { MeshStandardNodeMaterial, NodeMaterialInstance } from 'three/webgpu';
import * as ENGINE from '@gnsx/genesys.js';

type TileMaterial = NodeMaterialInstance & { tint: THREE.Color; roughness: number };

// One parent and one geometry for every tile; the parent reads `tint` from each instance.
const tileParent = new MeshStandardNodeMaterial({ roughness: 0.5 });
// the types declare a reference apart from the color node it builds into, hence the cast
tileParent.colorNode = materialReference('tint', 'color') as unknown as typeof tileParent.colorNode;
const tileGeometry = new THREE.BoxGeometry(1, 1, 1);

export function makeTile(tint: THREE.ColorRepresentation, roughness: number): ENGINE.MeshNode {
  const material = new NodeMaterialInstance(tileParent) as TileMaterial;
  material.tint = new THREE.Color(tint); // a new object, never material.tint.set()
  material.roughness = roughness;
  return ENGINE.MeshNode.create({ geometry: tileGeometry, material });
}
```

## How instances draw

On the default `meshlet` drawing pipeline, instances of one parent that differ only in numbers, colours and vectors are drawn as one batch: one draw and one shader build, with each mesh's values read per object. On the `standard` pipeline, instances share the shader and each mesh is its own draw. The `visibilityBuffer` pipeline batches them the same way.

An instance goes to a batch of its own (and its own shader build) when it differs from the others in:

- a texture (`map`, `normalMap`, ...): share textures between instances;
- render state (`side`, `blending`, depth and stencil settings, ...) or a boolean (`transparent`, `flatShading`, ...);
- a number that is zero on one instance and not on another: three compiles zero apart, so use a small value such as `0.001` instead of `0` when instances must batch.

Instances whose parent's `positionNode` reads a `materialReference` are not batched: each is a batch of its own.

## Rules

- Set textures, `transparent`, `side` and `blending` before an instance is first drawn. After that, change only numbers, colours and vectors.
- In the meshlet pipeline, a `materialReference` created inside an `Fn` (while the shader builds) reads the value of the first mesh of the batch. Create the reference outside the `Fn` and assign it to a node of the parent, as `tileParent.colorNode` above.
- Changing the parent's graph (`needsUpdate = true`) rebuilds the shader of every instance.
- A parent must be a node material: `new NodeMaterialInstance(material)` throws a `TypeError` for a classic material, such as the `MeshStandardMaterial` of a loaded GLB.
- Node materials do not render on the WebGL renderer or with WebXR (*Limitations* in [SKILL.md](../SKILL.md)).
