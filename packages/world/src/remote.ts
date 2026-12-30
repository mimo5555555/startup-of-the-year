// Other real people in a shared world (docs/SHARED_WORLD.md): their avatars, drawn from the look they sent, moving smoothly between the
// positions the relay forwards (about ten a second), with a name tag and a ring on the ground that no NPC has, so a person is never
// mistaken for a character of the game. Their chat lines float over them for a few seconds.
import * as THREE from 'three';
import type { Accessory, AvatarSpec, HairStyle } from '@lw/content';
import { Avatar } from './avatar';
import { Jumper } from './jump';
import { FONT_STACK, finish, makeCanvas, roundRect } from './textures';

export interface RemotePose {
  x: number;
  z: number;
  h: number;
  m: number;
  place: string;
  /** how many jumps they have made (one more: they just jumped); missing from an app that cannot jump yet */
  j?: number;
}

export interface RemoteInfo {
  pid: string;
  name: string;
  x: number;
  z: number;
  place: string;
  /** how high their feet are: over 0 while they jump */
  air: number;
  /** drawn now: in the same place as this player */
  visible: boolean;
  away: boolean;
  saying: string | null;
}

/** players' colour: a teal no NPC wears (labels, the ground ring, the minimap dot) */
export const PLAYER_TEAL = '#14b8a6';
/** the render runs this far behind the newest position, so there are two positions to move between */
const DELAY_MS = 110;
/** a jump this long is a teleport (a door, the map): no gliding across the street */
const SNAP_M = 6;
const SAY_MS = 6500;

const HAIR: readonly HairStyle[] = ['short', 'bob', 'ponytail', 'bun', 'spiky', 'long', 'bald'];
const ACC: readonly Accessory[] = ['apron', 'glasses', 'headband', 'cap', 'scarf', 'backpack', 'camera', 'tie', 'mask', 'beanie', 'helmet', 'kimono', 'skirt', 'coat'];
const COLOR = /^#[0-9a-f]{6}$/i;

/** A look another player sent, checked field by field (anything odd falls back to a plain outfit): it is drawn, never trusted. */
export function cleanAvatarSpec(v: unknown, fallback: AvatarSpec): AvatarSpec {
  if (!v || typeof v !== 'object') return fallback;
  const o = v as Record<string, unknown>;
  const col = (x: unknown, d: string) => (typeof x === 'string' && COLOR.test(x) ? x : d);
  const hair = (o.hair && typeof o.hair === 'object' ? o.hair : {}) as Record<string, unknown>;
  const n = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : undefined);
  const acc = Array.isArray(o.accessories) ? (o.accessories.filter((a) => ACC.includes(a as Accessory)) as Accessory[]).slice(0, 6) : [];
  return {
    skin: col(o.skin, fallback.skin),
    hair: { style: HAIR.includes(hair.style as HairStyle) ? (hair.style as HairStyle) : fallback.hair.style, color: col(hair.color, fallback.hair.color) },
    top: col(o.top, fallback.top),
    bottom: col(o.bottom, fallback.bottom),
    shoes: col(o.shoes, fallback.shoes),
    accent: col(o.accent, fallback.accent),
    accessories: [...new Set(acc)],
    height: n(o.height, 0.85, 1.2),
    stocky: n(o.stocky, 0.85, 1.25),
  };
}

/** A player's name tag: white on teal with a person mark, unlike the NPCs' dark tags. */
export function playerLabelTexture(name: string, w = 448, h = 104) {
  const canvas = makeCanvas(w, h);
  return finish(canvas, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 2, 2, w - 4, h - 4, h / 2 - 2);
    ctx.fill();
    ctx.fillStyle = PLAYER_TEAL;
    roundRect(ctx, 8, 8, w - 16, h - 16, h / 2 - 8);
    ctx.fill();
    // a person mark: head and shoulders
    const cx = 8 + (h - 16) / 2 + 6;
    const cy = h / 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy - 11, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + 20, 18, Math.PI, 0);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = h * 0.44;
    const left = cx + 26;
    const room = w - left - 26;
    ctx.font = `800 ${size}px ${FONT_STACK}`;
    while (ctx.measureText(name).width > room && size > 14) {
      size -= 2;
      ctx.font = `800 ${size}px ${FONT_STACK}`;
    }
    ctx.fillText(name, left + room / 2, h / 2 + 2);
  });
}

/** What a player says is drawn over every name tag and badge of the street, for the seconds it is there. */
export const SAY_ORDER = 22;

/** A chat line over a player's head: up to two lines, then an ellipsis. */
export function sayTexture(text: string, w = 512, h = 168) {
  const canvas = makeCanvas(w, h);
  return finish(canvas, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = `700 34px ${FONT_STACK}`;
    const lines: string[] = [];
    let line = '';
    // wrap by characters (Japanese has no spaces), preferring a space when there is one
    for (const ch of [...text]) {
      const next = line + ch;
      if (ctx.measureText(next).width > w - 64) {
        const cut = line.lastIndexOf(' ');
        if (cut > 8) {
          lines.push(line.slice(0, cut));
          line = line.slice(cut + 1) + ch;
        } else {
          lines.push(line);
          line = ch;
        }
        if (lines.length === 2) break;
      } else line = next;
    }
    if (lines.length < 2 && line) lines.push(line);
    else if (lines.length === 2 && line) lines[1] = lines[1].replace(/.$/u, '…');
    const boxH = 28 + lines.length * 44;
    const top = h - boxH - 22;
    // as wide as its words: two people side by side do not cover each other's
    const boxW = Math.min(w - 16, Math.max(96, ...lines.map((l) => ctx.measureText(l).width + 52)));
    const left = (w - boxW) / 2;
    ctx.fillStyle = 'rgba(20,40,50,0.22)';
    roundRect(ctx, left + 2, top + 5, boxW, boxH, 26);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, left, top, boxW, boxH, 26);
    ctx.fill();
    ctx.strokeStyle = PLAYER_TEAL;
    ctx.lineWidth = 5;
    roundRect(ctx, left, top, boxW, boxH, 26);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 18, top + boxH - 2);
    ctx.lineTo(w / 2, h - 4);
    ctx.lineTo(w / 2 + 18, top + boxH - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e2a38';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, w / 2, top + 14 + 22 + i * 44));
  });
}

interface Sample {
  t: number;
  x: number;
  z: number;
  h: number;
  m: number;
}

interface Remote {
  pid: string;
  name: string;
  specJson: string;
  avatar: Avatar;
  label: THREE.Sprite;
  ring: THREE.Mesh;
  say: THREE.Sprite | null;
  sayText: string | null;
  sayUntil: number;
  samples: Sample[];
  place: string;
  away: boolean;
  x: number;
  z: number;
  h: number;
  jumper: Jumper;
  /** the last count of their jumps that arrived, and when the newest one is to be drawn (as far behind as their steps) */
  jumps: number | null;
  jumpAt: number | null;
  air: number;
}

const angleLerp = (a: number, b: number, k: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

export class RemotePlayers {
  private list = new Map<string, Remote>();
  private ringGeo = new THREE.RingGeometry(0.46, 0.6, 32);
  /** the avatars' own shadow is the whole blob (no sun: light graphics, or a room), else a contact shadow at the feet (Avatar.setBlob) */
  private blobFull = true;

  constructor(
    private scene: THREE.Scene,
    private material: THREE.Material,
    private blobMaterial: THREE.Material,
    private fallback: AvatarSpec,
  ) {}

  /** Adds a player, or updates their name or look. */
  upsert(pid: string, name: string, look: unknown) {
    const spec = cleanAvatarSpec(look, this.fallback);
    const specJson = JSON.stringify(spec);
    let r = this.list.get(pid);
    if (r && r.specJson !== specJson) {
      // a new outfit: rebuild the avatar where it stands
      this.scene.remove(r.avatar.root);
      r.avatar.dispose();
      r.avatar = new Avatar(spec, this.material, this.blobMaterial);
      r.avatar.setBlob(this.blobFull);
      r.avatar.root.add(r.label, r.ring);
      if (r.say) r.avatar.root.add(r.say);
      r.avatar.root.position.set(r.x, 0, r.z);
      this.scene.add(r.avatar.root);
      r.specJson = specJson;
    }
    if (!r) {
      const avatar = new Avatar(spec, this.material, this.blobMaterial);
      avatar.setBlob(this.blobFull);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: playerLabelTexture(name), transparent: true, depthWrite: false, depthTest: false, fog: false }));
      label.scale.set(1.75, 0.41, 1);
      label.position.y = 2.35;
      label.renderOrder = 10;
      // each player's own ring material: a reconnecting player's ring fades alone
      const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: PLAYER_TEAL, transparent: true, opacity: 0.85, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      ring.renderOrder = 1;
      avatar.root.add(label, ring);
      avatar.root.visible = false;
      this.scene.add(avatar.root);
      r = {
        pid,
        name,
        specJson,
        avatar,
        label,
        ring,
        say: null,
        sayText: null,
        sayUntil: 0,
        samples: [],
        place: '',
        away: false,
        x: 0,
        z: 0,
        h: 0,
        jumper: new Jumper(),
        jumps: null,
        jumpAt: null,
        air: 0,
      };
      this.list.set(pid, r);
    } else if (r.name !== name) {
      const m = r.label.material as THREE.SpriteMaterial;
      m.map?.dispose();
      m.map = playerLabelTexture(name);
      m.needsUpdate = true;
    }
    r.name = name;
  }

  /** Whether the sun casts the players' shadows (see `blobFull`). */
  setBlobFull(full: boolean) {
    this.blobFull = full;
    for (const r of this.list.values()) r.avatar.setBlob(full);
  }

  /** A position from the relay (`at`: when it arrived, in the world's clock, ms). */
  pose(pid: string, p: RemotePose, at: number) {
    const r = this.list.get(pid);
    if (!r) return;
    const last = r.samples[r.samples.length - 1];
    if (p.place !== r.place || !last || Math.hypot(p.x - last.x, p.z - last.z) > SNAP_M) r.samples = [];
    r.place = p.place;
    r.samples.push({ t: at, x: p.x, z: p.z, h: p.h, m: p.m });
    if (r.samples.length > 4) r.samples.shift();
    if (p.j !== undefined && p.j !== r.jumps) {
      // (the first count is only where they are; a lower one is a page loaded again)
      if (r.jumps !== null && p.j > r.jumps) r.jumpAt = at + DELAY_MS;
      r.jumps = p.j;
    }
  }

  setAway(pid: string, away: boolean) {
    const r = this.list.get(pid);
    if (r) r.away = away;
  }

  say(pid: string, text: string, now: number) {
    const r = this.list.get(pid);
    if (!r) return;
    const tex = sayTexture(text);
    if (!r.say) {
      r.say = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      r.say.scale.set(2.6, 0.85, 1);
      r.say.position.y = 3.05;
      r.say.renderOrder = SAY_ORDER;
      r.avatar.root.add(r.say);
    } else {
      const m = r.say.material as THREE.SpriteMaterial;
      m.map?.dispose();
      m.map = tex;
      m.needsUpdate = true;
    }
    r.say.visible = true;
    r.sayText = text;
    r.sayUntil = now + SAY_MS;
  }

  remove(pid: string) {
    const r = this.list.get(pid);
    if (!r) return;
    this.scene.remove(r.avatar.root);
    (r.label.material as THREE.SpriteMaterial).map?.dispose();
    r.label.material.dispose();
    if (r.say) {
      (r.say.material as THREE.SpriteMaterial).map?.dispose();
      r.say.material.dispose();
    }
    (r.ring.material as THREE.Material).dispose();
    r.avatar.dispose();
    this.list.delete(pid);
  }

  clear() {
    for (const pid of [...this.list.keys()]) this.remove(pid);
  }

  /** Each frame: places everyone between their last two positions (`now` in ms), shows only the players in this player's place. */
  update(dt: number, now: number, place: string, time: number) {
    for (const r of this.list.values()) {
      const s = r.samples;
      const visible = s.length > 0 && r.place === place;
      r.avatar.root.visible = visible;
      if (!visible) {
        r.jumper.land();
        r.jumpAt = null;
        r.air = 0;
        continue;
      }
      const at = now - DELAY_MS;
      let x = s[s.length - 1].x;
      let z = s[s.length - 1].z;
      let h = s[s.length - 1].h;
      let m = s[s.length - 1].m;
      for (let i = s.length - 1; i > 0; i--) {
        const a = s[i - 1];
        const b = s[i];
        if (at >= a.t && at <= b.t) {
          const k = b.t > a.t ? (at - a.t) / (b.t - a.t) : 1;
          x = a.x + (b.x - a.x) * k;
          z = a.z + (b.z - a.z) * k;
          h = angleLerp(a.h, b.h, k);
          m = b.m;
          break;
        }
      }
      if (at < s[0].t) {
        x = s[0].x;
        z = s[0].z;
        h = s[0].h;
      }
      // standing still for a while: no walking on the spot
      if (now - s[s.length - 1].t > 600) m = 0;
      r.x = x;
      r.z = z;
      r.h = angleLerp(r.h, h, 1 - Math.exp(-14 * dt));
      if (r.jumpAt !== null && now >= r.jumpAt) {
        r.jumpAt = null;
        r.jumper.start();
      }
      r.air = r.jumper.step(dt);
      r.avatar.root.position.set(x, r.air, z);
      // (the ring marks where they stand: it stays on the ground)
      r.ring.position.y = 0.03 - r.air / r.avatar.root.scale.y;
      r.avatar.root.rotation.y = r.h;
      r.avatar.setAir(r.air);
      r.avatar.setWalking(m);
      r.avatar.update(dt, time);
      // a reconnecting player fades a little
      const ringMat = r.ring.material as THREE.MeshBasicMaterial;
      ringMat.opacity = r.away ? 0.35 : 0.85;
      (r.label.material as THREE.SpriteMaterial).opacity = r.away ? 0.55 : 1;
      if (r.say && now > r.sayUntil) {
        r.say.visible = false;
        r.sayText = null;
      }
    }
  }

  info(place: string): RemoteInfo[] {
    return [...this.list.values()].map((r) => ({
      pid: r.pid,
      name: r.name,
      x: Math.round(r.x * 100) / 100,
      z: Math.round(r.z * 100) / 100,
      place: r.place,
      air: Math.round(r.air * 100) / 100,
      visible: r.samples.length > 0 && r.place === place,
      away: r.away,
      saying: r.sayText,
    }));
  }

  dispose() {
    this.clear();
    this.ringGeo.dispose();
  }
}
