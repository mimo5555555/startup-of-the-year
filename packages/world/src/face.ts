import * as THREE from 'three';
import type { Emotion } from '@lw/content';

// The brows and the mouth of an avatar: three strips that lie on the front of its head, one mesh. They are drawn again when the mood changes or
// while somebody talks, which costs a few dozen points and no draw call more than a mouth alone.

/** what a mood does to a face */
export interface FaceLook {
  /** the height of the eyes (1: wide open) and how far the head tilts */
  eyeY: number;
  tilt: number;
  /** the mouth: its width, its corners (1: a broad smile, below 0: they hang) and how far it stands open without a word */
  mouthW: number;
  smile: number;
  gape: number;
  /** the brows: lifted (1: as far as they go), bent, their inner ends up (1: worry), one of them up (1: a riddle) */
  lift: number;
  arch: number;
  worry: number;
  puzzled: number;
}

export const LOOKS: Record<Emotion, FaceLook> = {
  neutral: { eyeY: 1, tilt: 0, mouthW: 1, smile: 0.55, gape: 0, lift: 0, arch: 1, worry: 0, puzzled: 0 },
  happy: { eyeY: 0.86, tilt: 0.03, mouthW: 1.3, smile: 1, gape: 0.18, lift: 0.5, arch: 1.35, worry: 0, puzzled: 0 },
  excited: { eyeY: 1.12, tilt: -0.03, mouthW: 1.3, smile: 1, gape: 0.6, lift: 0.9, arch: 1.5, worry: 0, puzzled: 0 },
  surprised: { eyeY: 1.25, tilt: 0, mouthW: 0.55, smile: 0, gape: 0.7, lift: 1.2, arch: 1.6, worry: 0, puzzled: 0 },
  confused: { eyeY: 1, tilt: 0.16, mouthW: 0.72, smile: -0.2, gape: 0, lift: 0.2, arch: 0.9, worry: 0.2, puzzled: 1 },
  sad: { eyeY: 0.85, tilt: 0.08, mouthW: 0.8, smile: -0.8, gape: 0, lift: 0.1, arch: 0.3, worry: 1, puzzled: 0 },
};

/** the head: a ball a little lower than wide, its middle the origin of everything here */
const HEAD_R = 0.3;
const HEAD_SY = 0.97;
/** how far the strips stand off the ball, whose flat sides lie a little inside it */
const OFF = 0.006;
const MOUTH = { y: -0.115, half: 0.055, line: 0.0062, bend: 0.03, open: 0.07, cols: 15 };
const BROW = { x: 0.115, y: 0.088, half: 0.038, line: 0.0075, cols: 7 };
const MOUTH_COLOUR = '#8a3b45';

export class Face {
  readonly mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private drawn: number[] = [];

  private readonly mouth: boolean;
  private readonly browY: number;

  /** `mouth` false: a mask covers it; with glasses the brows sit above the rims */
  constructor(material: THREE.Material, brows: string, { mouth = true, glasses = false } = {}) {
    this.mouth = mouth;
    this.browY = BROW.y + (glasses ? 0.014 : 0);
    const strips = [BROW.cols, BROW.cols, ...(mouth ? [MOUTH.cols] : [])];
    const count = strips.reduce((n, cols) => n + cols * 2, 0);
    const colour = new Float32Array(count * 3);
    const index: number[] = [];
    let at = 0;
    strips.forEach((cols, k) => {
      const c = new THREE.Color(k < 2 ? brows : MOUTH_COLOUR);
      for (let i = 0; i < cols * 2; i++) c.toArray(colour, (at + i) * 3);
      // two points a column, the upper one first, the columns from left to right
      for (let i = 0; i < cols - 1; i++) {
        const a = at + i * 2;
        index.push(a + 1, a + 3, a + 2, a + 1, a + 2, a);
      }
      at += cols * 2;
    });
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setIndex(index);
    // where the strips can be, whatever the mood: it is not measured again at every word
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.24), 0.26);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.name = 'face';
    this.draw(LOOKS.neutral, 0);
  }

  /** `open`: how far the mouth is open to speak (0..1) */
  draw(look: FaceLook, open: number) {
    const gape = Math.min(1, Math.max(open, look.gape));
    const now = [look.mouthW, look.smile, gape, look.lift, look.arch, look.worry, look.puzzled];
    if (this.drawn.length && now.every((v, i) => Math.abs(v - this.drawn[i]) < 0.004)) return;
    this.drawn = now;
    let at = 0;
    for (const side of [-1, 1]) {
      const lift = 0.014 * look.lift + 0.013 * look.puzzled * side;
      for (let i = 0; i < BROW.cols; i++) {
        const u = (i / (BROW.cols - 1)) * 2 - 1;
        const out = u * side; // -1 at the nose, 1 at the temple
        const y = this.browY + lift + 0.009 * look.arch * (0.55 - (out - 0.15) ** 2) - 0.014 * look.worry * out;
        // a brow is thicker at the nose and round at both ends
        const half = BROW.line * (1 - 0.3 * ((out + 1) / 2)) * Math.sqrt(1 - Math.abs(u) ** 5 * 0.8);
        at = this.column(at, side * BROW.x + u * BROW.half, y + half, y - half);
      }
    }
    if (this.mouth) {
      const width = MOUTH.half * look.mouthW * (1 - 0.15 * gape);
      // an open mouth has a flatter upper lip: most of it opens downwards
      const bend = MOUTH.bend * look.smile * (1 - 0.45 * gape);
      for (let i = 0; i < MOUTH.cols; i++) {
        const u = (i / (MOUTH.cols - 1)) * 2 - 1;
        const y = MOUTH.y + bend * (u * u - 0.5);
        const line = MOUTH.line * Math.sqrt(1 - Math.abs(u) ** 5 * 0.85);
        const round = Math.sqrt(1 - u * u);
        at = this.column(at, u * width, y + line + MOUTH.open * 0.22 * gape * round, y - line - MOUTH.open * 0.78 * gape * round);
      }
    }
    this.pos.needsUpdate = true;
    this.nor.needsUpdate = true;
  }

  /** the two points of a column at `x`, on the ball */
  private column(at: number, x: number, top: number, bottom: number): number {
    for (const y of [top, bottom]) {
      const v = y / HEAD_SY;
      const z = Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - v * v));
      const k = 1 / Math.hypot(x, v / HEAD_SY, z);
      const [nx, ny, nz] = [x * k, (v / HEAD_SY) * k, z * k];
      this.pos.setXYZ(at, x + nx * OFF, y + ny * OFF, z + nz * OFF);
      this.nor.setXYZ(at, nx, ny, nz);
      at++;
    }
    return at;
  }
}
