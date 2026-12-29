/** Collects coloured boxes and shapes and merges them into one mesh per material, so a whole museum costs a handful of draw calls. */
import * as THREE from 'three';

export type Layer = 'matte' | 'metal' | 'gold' | 'gem' | 'glow' | 'accent' | 'holo' | 'paint' | 'glass';
export type Materials = Record<Layer, THREE.Material> & { accent: THREE.MeshBasicMaterial; additive: THREE.Material };

export function createMaterials(): Materials {
  return {
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.1 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45 }),
    gold: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.5, emissive: 0x6b4000, emissiveIntensity: 0.75 }),
    gem: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.35, emissive: 0x2a1a66, emissiveIntensity: 0.6 }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.55 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    // White vertices tinted by the security level, so one colour change relights the building.
    accent: new THREE.MeshBasicMaterial({ color: 0x8a4dff }),
    holo: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    additive: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  };
}

const FACES: [number, number, number, [number, number, number][]][] = [
  [1, 0, 0, [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  [-1, 0, 0, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  [0, 1, 0, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
  [0, -1, 0, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  [0, 0, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [0, 0, -1, [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
];

interface Bucket { positions: number[]; normals: number[]; colors: number[]; indices: number[] }

const color = new THREE.Color();
const corner = new THREE.Vector3();
const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();

export class Voxels {
  private readonly buckets = new Map<Layer, Bucket>();

  /** A box by its centre. `brightness` above 1 pushes a glow colour into the bloom range. */
  public box(layer: Layer, x: number, y: number, z: number, w: number, h: number, d: number, hex = 0xffffff, brightness = 1, rotation?: [number, number, number]): this {
    const bucket = this.bucket(layer);
    color.setHex(hex).multiplyScalar(brightness);
    if (rotation) quaternion.setFromEuler(euler.set(...rotation));
    for (const [nx, ny, nz, corners] of FACES) {
      const start = bucket.positions.length / 3;
      for (const [cx, cy, cz] of corners) {
        corner.set(cx * w / 2, cy * h / 2, cz * d / 2);
        if (rotation) corner.applyQuaternion(quaternion);
        bucket.positions.push(corner.x + x, corner.y + y, corner.z + z);
        corner.set(nx, ny, nz);
        if (rotation) corner.applyQuaternion(quaternion);
        bucket.normals.push(corner.x, corner.y, corner.z);
        bucket.colors.push(color.r, color.g, color.b);
      }
      bucket.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    return this;
  }

  /** Any geometry, placed by a matrix. */
  public shape(layer: Layer, geometry: THREE.BufferGeometry, place: THREE.Matrix4, hex = 0xffffff, brightness = 1): this {
    const bucket = this.bucket(layer);
    const start = bucket.positions.length / 3;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const turn = new THREE.Matrix3().getNormalMatrix(place);
    color.setHex(hex).multiplyScalar(brightness);
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).applyMatrix4(place);
      bucket.positions.push(corner.x, corner.y, corner.z);
      corner.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      bucket.normals.push(corner.x, corner.y, corner.z);
      bucket.colors.push(color.r, color.g, color.b);
    }
    const count = geometry.index?.count ?? position.count;
    for (let i = 0; i < count; i++) bucket.indices.push(start + (geometry.index ? geometry.index.getX(i) : i));
    return this;
  }

  private bucket(layer: Layer): Bucket {
    let bucket = this.buckets.get(layer);
    if (!bucket) this.buckets.set(layer, bucket = { positions: [], normals: [], colors: [], indices: [] });
    return bucket;
  }

  /** A box standing on `y`. */
  public stand(layer: Layer, x: number, y: number, z: number, w: number, h: number, d: number, hex = 0xffffff, brightness = 1): this {
    return this.box(layer, x, y + h / 2, z, w, h, d, hex, brightness);
  }

  /** Rows of characters to cubes, top row first. `palette` maps a character to a layer and colour; others are empty. */
  public sprite(rows: string[], size: number, depth: number, palette: Record<string, [Layer, number, number?]>, z = 0): this {
    rows.forEach((row, r) => [...row].forEach((c, i) => {
      const cell = palette[c];
      if (cell) this.box(cell[0], (i - (row.length - 1) / 2) * size, ((rows.length - 1) / 2 - r) * size, z, size, size, depth, cell[1], cell[2] ?? 1);
    }));
    return this;
  }

  public build(materials: Materials, shadows = true): THREE.Group {
    const group = new THREE.Group();
    for (const [layer, b] of this.buckets) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(b.colors, 3));
      geometry.setIndex(b.indices);
      const mesh = new THREE.Mesh(geometry, materials[layer]);
      const lit = layer !== 'glow' && layer !== 'accent' && layer !== 'holo';
      mesh.castShadow = shadows && lit;
      mesh.receiveShadow = lit;
      mesh.name = `voxels-${layer}`;
      group.add(mesh);
    }
    return group;
  }
}

/** Soft light drawn as additive geometry that fades to black at its edge: floor pools and spotlight shafts. */
export class LightShapes {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];

  public pool(x: number, z: number, radius: number, hex: number, strength = 0.35, y = 0.03): this {
    color.setHex(hex).multiplyScalar(strength);
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2;
      const b = (i + 1) / 28 * Math.PI * 2;
      this.positions.push(x, y, z, x + Math.sin(a) * radius, y, z + Math.cos(a) * radius, x + Math.sin(b) * radius, y, z + Math.cos(b) * radius);
      this.colors.push(color.r, color.g, color.b, 0, 0, 0, 0, 0, 0);
    }
    return this;
  }

  public shaft(x: number, z: number, top: number, bottom: number, radiusTop: number, radiusBottom: number, hex: number, strength = 0.2): this {
    color.setHex(hex).multiplyScalar(strength);
    const { r, g, b: blue } = color;
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * Math.PI * 2;
      const b = (i + 1) / 20 * Math.PI * 2;
      const ta = [x + Math.sin(a) * radiusTop, top, z + Math.cos(a) * radiusTop];
      const tb = [x + Math.sin(b) * radiusTop, top, z + Math.cos(b) * radiusTop];
      const ba = [x + Math.sin(a) * radiusBottom, bottom, z + Math.cos(a) * radiusBottom];
      const bb = [x + Math.sin(b) * radiusBottom, bottom, z + Math.cos(b) * radiusBottom];
      this.positions.push(...ta, ...ba, ...bb, ...ta, ...bb, ...tb);
      this.colors.push(r, g, blue, 0, 0, 0, 0, 0, 0, r, g, blue, 0, 0, 0, r, g, blue);
    }
    return this;
  }

  public build(material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 2;
    return mesh;
  }
}
