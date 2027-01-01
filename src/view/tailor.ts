/** Tailoring: finds the mannequin's bones and fixes costume pieces to them. The outfits themselves are in `costumes.ts`. Forward is -z. */
import * as THREE from 'three';

export type Vec = [number, number, number];

export function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: Vec = [0, 0, 0], rotation: Vec = [0, 0, 0], scale: Vec = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export const lathe = (points: [number, number][], segments = 20): THREE.LatheGeometry => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** A hood: a sphere open at the face, drawn back to a soft point. */
export function hoodGeometry(): THREE.BufferGeometry {
  const opening = 0.95;
  const geometry = new THREE.SphereGeometry(1, 28, 18, Math.PI * 1.5 + opening, Math.PI * 2 - opening * 2, 0, Math.PI * 0.8);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const back = Math.max(0, z) * Math.max(0, y + 0.1);
    const brow = Math.max(0, -z) * Math.max(0, y);
    position.setXYZ(i, x * (1 - back * 0.45), y + back * 0.22, z + back * 0.55 - brow * 0.28);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** One length of scarf, curved across its width and narrowing towards `bottom`. */
export function clothGeometry(top: number, bottom: number, length: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, length, 6, 3);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) - length / 2;
    const width = top + (bottom - top) * (-y / length);
    position.setXYZ(i, x * width, y, Math.cos(x * Math.PI) * width * 0.22);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The mannequin measured once in its unturned pose, so an outfit fits however the body stands when it is made. */
export class Rig {
  private readonly bones = new Map<string, { bone: THREE.Object3D; rest: THREE.Matrix4 }>();
  public readonly skins: THREE.SkinnedMesh[] = [];

  /** `body` must stand in its unturned pose, and `space` is the pawn that carries it. */
  constructor(body: THREE.Object3D, space: THREE.Object3D) {
    space.updateWorldMatrix(true, true);
    const toSpace = new THREE.Matrix4().copy(space.matrixWorld).invert();
    body.traverse(child => {
      if (child instanceof THREE.Bone) this.bones.set(child.name, { bone: child, rest: new THREE.Matrix4().multiplyMatrices(toSpace, child.matrixWorld) });
      if (child instanceof THREE.SkinnedMesh) this.skins.push(child);
    });
  }

  /** Dyes the body itself, part by part, so clothes can never clip through it. The dye is asked for the colour of each bone's part. */
  public paint(dye: (bone: string) => number): void {
    const color = new THREE.Color();
    for (const { geometry, skeleton } of this.skins) {
      const { position, skinIndex, skinWeight } = geometry.attributes;
      let paint = geometry.getAttribute('color');
      if (!paint) geometry.setAttribute('color', paint = new THREE.Float32BufferAttribute(position.count * 3, 3));
      for (let i = 0; i < position.count; i++) {
        let strongest = 0;
        for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, strongest)) strongest = k;
        const bone = skeleton.bones[skinIndex.getComponent(i, strongest)].name;
        color.setHex(dye(bone));
        paint.setXYZ(i, color.r, color.g, color.b);
      }
      paint.needsUpdate = true;
    }
  }

  private find(name: string): { bone: THREE.Object3D; rest: THREE.Matrix4 } {
    const entry = this.bones.get(name);
    if (!entry) throw new Error(`The mannequin has no bone called ${name}`);
    return entry;
  }

  public bone(name: string): THREE.Object3D { return this.find(name).bone; }

  /** Where a bone starts, in the pawn's space. */
  public at(name: string): THREE.Vector3 { return new THREE.Vector3().setFromMatrixPosition(this.find(name).rest); }

  /** Fixes a piece, placed in the pawn's space, to a bone so it follows the animation. */
  public pin(name: string, piece: THREE.Object3D): void {
    const { bone, rest } = this.find(name);
    piece.updateMatrix();
    new THREE.Matrix4().copy(rest).invert().multiply(piece.matrix).decompose(piece.position, piece.quaternion, piece.scale);
    bone.add(piece);
  }

  /** A group between two bones with +y running from the first to the second. */
  public along(from: string, to: string, share: number): THREE.Group {
    const a = this.at(from);
    const b = this.at(to);
    const g = groupAt(a.clone().lerp(b, share));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return g;
  }
}

export function groupAt(position: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(position);
  return g;
}
