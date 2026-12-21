// Soft contact shadows: a dark, blurred patch on the ground right under a bench, a lamp, a bin, a vending machine, a bicycle, a pole
// or a tree, so street furniture sits on the street instead of floating over it. One merged mesh of ground quads, each with a radial
// falloff, drawn in every graphics setting: with light graphics there is no sun shadow map, and these are the only shadows there are.
import * as THREE from 'three';
import { blobTexture } from './textures';

export interface ContactSpot {
  x: number;
  z: number;
  /** the object's footprint along its own x and z (before `ry`), in metres */
  w: number;
  d: number;
  /** the object's turn about y (as its `ry`) */
  ry?: number;
  /** 0..1, how dark this one is against the others (a tree's broad shade is lighter than a bench's) */
  k?: number;
  /** the ground's height there (a raised plaza or a platform) */
  y?: number;
}

/** how dark the middle of a contact shadow is; the texture fades it to nothing at the edge */
export const CONTACT_ALPHA = 0.5;
/** a shadow reaches this much past its object's footprint (a share of the footprint, on each axis) */
export const CONTACT_SPREAD = 1.55;
/** above the sidewalk (0.015), the tactile paving (0.028) and the park paths (0.035), under any object's own base */
export const CONTACT_Y = 0.045;

/** One mesh for all the spots, or null when there are none. The caller owns its geometry, material and texture. */
export function buildContactShadows(spots: readonly ContactSpot[]): THREE.Mesh | null {
  if (!spots.length) return null;
  const n = spots.length;
  const pos = new Float32Array(n * 12);
  const uv = new Float32Array(n * 8);
  const col = new Float32Array(n * 16);
  const index = new Uint32Array(n * 6);
  const corners = [
    [-1, -1, 0, 0],
    [1, -1, 1, 0],
    [1, 1, 1, 1],
    [-1, 1, 0, 1],
  ] as const;
  spots.forEach((s, i) => {
    const hw = (s.w * CONTACT_SPREAD) / 2;
    const hd = (s.d * CONTACT_SPREAD) / 2;
    const c = Math.cos(s.ry ?? 0);
    const sn = Math.sin(s.ry ?? 0);
    const y = (s.y ?? 0) + CONTACT_Y;
    const k = Math.max(0, Math.min(1, s.k ?? 1));
    corners.forEach(([ax, az, u, v], j) => {
      const lx = ax * hw;
      const lz = az * hd;
      // the same turn as an Object3D's rotation.y
      pos.set([s.x + lx * c + lz * sn, y, s.z - lx * sn + lz * c], (i * 4 + j) * 3);
      uv.set([u, v], (i * 4 + j) * 2);
      col.set([1, 1, 1, k], (i * 4 + j) * 4);
    });
    const b = i * 4;
    // wound to face up (+y)
    index.set([b, b + 2, b + 1, b, b + 3, b + 2], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  const tex = blobTexture('rgba(36,26,46,1)', 'rgba(36,26,46,0)', 64);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: CONTACT_ALPHA,
    vertexColors: true,
    depthWrite: false,
    // never fights the ground it lies on
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const m = new THREE.Mesh(g, mat);
  m.name = 'contact-shadows';
  // after the ground, before the other see-through things (labels, bubbles)
  m.renderOrder = 1;
  m.frustumCulled = false;
  return m;
}
