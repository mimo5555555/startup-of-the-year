import * as THREE from 'three';
import type { AvatarSpec, Character, Emotion } from '@lw/content';
import { Avatar, DEFAULT_PLAYER } from './avatar';
import { toonRamp } from './batch';
import { buildRide, type RideKind, type RideSkin } from './buildings';
import { SHRINE_RITUAL_STEPS, type ShrineRitualStep } from './buildings/shrine';
import { buildCity, type City } from './city';
import { clamp, clampToBounds, clipDistance, moveCircle, resolveCircle, type SlideState } from './collision';
import { TOKYO_DISTRICT, type District } from './district';
import { DAY_LIGHTING, DUSK_LIGHTING, FESTIVAL_FADE_S, FESTIVAL_TALK_RADIUS, mixLighting, newLighting, type FestivalExtras, type FestivalPark, type FestivalSpot } from './festival';
import { Jumper } from './jump';
import { keyOf } from './keys';
import { DOOR_RETURN, KARAOKE, PLAYER_START, SHRINE, SHRINE_PICKS, shopRect, spotsAt, type NpcSpawn, type Rect, type ShopBox, type SpotId } from './layout';
import { planRoute } from './nav';
import { COLORS } from './palette';
import type { Stage, StageHandle, StageId, StagePick, StageState } from './stage';
import { STAGES } from './stages';
import { RemotePlayers, SAY_ORDER, sayTexture, type RemoteInfo, type RemotePose } from './remote';
import { bubbleTexture, labelTexture, sparkleTexture, watchFonts, blobTexture } from './textures';

export type Badge = 'none' | 'new' | 'lesson' | 'done' | 'locked';
export type Quality = 'high' | 'low';

export type WorldEvent =
  | { type: 'nearby'; id: string | null }
  | { type: 'pick'; id: string; x: number; y: number }
  | { type: 'ready' }
  | { type: 'quality'; quality: Quality }
  /** the player walked into one of the district's spots (once per entry; leaving and coming back fires again) */
  | { type: 'spot'; id: SpotId }
  /**
   * A stage (§8.8): 'enter' after `enterStage`, 'exit' after the stage is gone (`exitStage`), and 'leave' when the learner
   * walked into the door strip (once per entry; the world does not exit by itself: the app answers with `exitStage()`).
   * A tap on the door is the pick `stage:exit`.
   */
  | { type: 'stage'; phase: 'enter' | 'exit' | 'leave'; id: StageId }
  /**
   * A walk the player did not steer (`walkTo`, a tap on the ground or on someone): 'start'; then 'arrive' at the end (or at the
   * nearest clear spot to it), 'blocked' when the way stayed shut after two new routes, or 'stop' when it ended any other way (the
   * stick or the keys, `cancelWalk`, a conversation, a teleport, a door). `auto`: started by `walkTo` ("take me there").
   */
  | { type: 'walk'; phase: 'start' | 'arrive' | 'blocked' | 'stop'; auto: boolean };

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  characters: Character[];
  playerSpec?: AvatarSpec;
  quality?: Quality | 'auto';
  /** label shown over each NPC, by id (falls back to the Japanese name) */
  labels?: Record<string, string>;
  /** the place to build; a second country pack passes its own (default: Tokyo) */
  district?: District;
  /** the interior stages (default: the registry in `stages/`); tests pass their own */
  stages?: Partial<Record<StageId, Stage>>;
}

export interface WorldSnapshot {
  /** `air`: how high the feet are, over 0 during a jump */
  player: { x: number; z: number; heading: number; air: number };
  camYaw: number;
  nearby: string | null;
  npcs: Array<{ id: string; x: number; z: number }>;
  inConversation: boolean;
  /** the stage the player is in (the city is hidden, the coordinates are the room's, `npcs` is empty), else null */
  stage: StageId | null;
  /** the other real people of a shared world (docs/SHARED_WORLD.md); `visible` when they are in this player's place */
  players: RemoteInfo[];
}

const PLAYER_RADIUS = 0.42;
/** how far above the player's head the follow camera looks while the fireworks are on, in metres */
const FIREWORKS_LOOK_UP = 3.1;
/** how close the follow camera comes for the fireworks shot */
const FIREWORKS_CAM_DIST = 5.2;
const WALK_SPEED = 4.1;
const RUN_SPEED = 6.6;
/** the longest single world step; a slower frame runs several */
const MAX_FRAME_STEP = 0.05;
/** how see-through a part in front of the player gets (city.ts `Fade`), and how fast it eases there and back, per second */
export const FADE_OPACITY = 0.22;
const FADE_RATE = 10;
/** the heights on the player the camera's view is tested at: the feet, the chest, the head */
const FADE_SIGHT_HEIGHTS = [0.3, 1.0, 1.6];
/** a part's bounds grow by this for the test, so one that only covers the avatar's side, or the camera itself, fades too */
const FADE_MARGIN = 0.25;
const fadeBox = new THREE.Box3();
const fadeRay = new THREE.Ray();
const fadeEye = new THREE.Vector3();
const fadeHit = new THREE.Vector3();
/**
 * One movement sub-step never exceeds this (§6.4): colliders are 0.5 m thick, and a x2.5 ride with the 0.05 s frame
 * cap would otherwise move 0.8 m per frame and step through them. The world package is pure rendering with no
 * dependency on the game package, so the value lives here rather than in BALANCE.
 */
export const MAX_STEP = 0.25;
/** A spot is left only once the player is this far outside its radius, so standing on the edge cannot re-fire it. */
const SPOT_EXIT_MARGIN = 0.3;
const MULT_RANGE = { min: 0.25, max: 10 };
/** the shrine's ritual shot holds this long after a step (walking away ends it at once), and this long after 'done' */
const RITUAL_HOLD_S = 120;
const RITUAL_END_S = 2.5;
/** quality-dependent light levels; the festival preset scales them */
const HEMI_LEVEL = { high: 1.95, low: 2.3 };
const SUN_LEVEL = { high: 2.2, low: 1.2 };

/** the floor height in a stage: the raised main floor is `step` metres up, the genkan strip is at 0 */
const stageFloorY = (def: Stage, x: number, z: number) => {
  const r = def.floor.raised;
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 ? def.floor.step : 0;
};
const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const easeInOut = (x: number) => x * x * (3 - 2 * x);

interface Npc {
  id: string;
  avatar: Avatar;
  home: THREE.Vector3;
  face: number;
  radius: number;
  kind: 'scenario' | 'lesson';
  badge: THREE.Sprite;
  label: THREE.Sprite;
  badgeKind: Badge;
  facing: number;
  /** the shop whose shutter hides this NPC (null for a character who stands in the open) */
  shop: string | null;
  /** shop closed: the avatar and label are hidden, the badge shows a padlock and the minimap dot is gone */
  hidden: boolean;
  /** a person in a stage: turns to the learner whenever they are within 6 m */
  greets: boolean;
  /** avatar height factor, for the badge and label (only stage people differ: Hina is 0.62) */
  h: number;
  /** a stage person's talking spot (`teleportNear`) */
  talk?: { x: number; z: number };
}

/** The stage the player is in: everything `enterStage` made and `exitStage` has to take away again. */
interface ActiveStage {
  def: Stage;
  handle: StageHandle;
  npcs: Npc[];
  sparkles: Array<{ id: string; sprite: THREE.Sprite; base: number }>;
  state: StageState;
  /** the stage's own colliders plus the gate while the shoes are on */
  colliders: Rect[];
  /** the outdoor world, put back on exit */
  saved: { x: number; z: number; heading: number; yaw: number; pitch: number; dist: number };
  inExit: boolean;
}

/** One orbit angle either side of straight on: the dollhouse is built to be seen from the open front. */
const STAGE_YAW = 0.55;

interface Walker {
  avatar: Avatar;
  points: THREE.Vector3[];
  index: number;
  speed: number;
  loop: boolean;
}

/**
 * Which shop's shutter hides this spawn: its declared `site` (Aiko's stall is the 'aiko' shop), else the shop diorama
 * it stands inside, else none (Hanako's lesson spot and Mio in the park never close).
 */
export function shopIdOf(spawn: Pick<NpcSpawn, 'x' | 'z' | 'site'>, shops: readonly ShopBox[]): string | null {
  if (spawn.site) return spawn.site === 'aiko_stall' ? 'aiko' : spawn.site;
  for (const s of shops) {
    const r = shopRect(s);
    if (spawn.x >= r.x0 && spawn.x <= r.x1 && spawn.z >= r.z0 && spawn.z <= r.z1) return s.id;
  }
  return null;
}

/** Whether a passer-by's way leads through a rect (looked at every half metre). */
function routeCrosses(points: readonly THREE.Vector3[], r: Rect): boolean {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const k = Math.max(1, Math.ceil(a.distanceTo(b) / 0.5));
    for (let j = 0; j <= k; j++) {
      const x = a.x + ((b.x - a.x) * j) / k;
      const z = a.z + ((b.z - a.z) * j) / k;
      if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true;
    }
  }
  return false;
}

export class TokyoWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
  private city: City;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private toon: THREE.MeshToonMaterial;
  private ramp: THREE.DataTexture;
  private blobMat: THREE.MeshBasicMaterial;

  private player!: Avatar;
  private playerPos = new THREE.Vector3(PLAYER_START.x, 0, PLAYER_START.z);
  private playerHeading = PLAYER_START.heading;
  private vel = new THREE.Vector3();
  /** the jump: `air` is how high the feet are. Only the figure (and the ride) goes up: `playerPos` stays on the ground, and with it the
   * collisions, the camera and the map */
  private jumper = new Jumper();
  private air = 0;
  private npcs: Npc[] = [];
  /** people who are not in town yet (`setNpcPresent`): nothing of them is drawn, tapped, talked to or on the map */
  private awayNpcs: Npc[] = [];
  private walkers: Walker[] = [];
  private sparkles: Array<{ id: string; sprite: THREE.Sprite; base: number }> = [];
  private discovered = new Set<string>();
  private labelCache = new Map<string, THREE.Texture>();
  private badgeCache = new Map<string, THREE.Texture>();
  private readonly district: District;
  /** a shared world's other players (docs/SHARED_WORLD.md): none in solo play */
  private remotes: RemotePlayers;
  /** this player's own chat line over their head, while it shows */
  private ownSay: { sprite: THREE.Sprite; until: number } | null = null;

  // game seams: shutters, speed boosts, rides, festival
  private closedShops = new Set<string>();
  private moveMult = 1;
  private ride: RideKind | null = null;
  private rideSkin: RideSkin | null = null;
  private rideMesh: THREE.Object3D | null = null;
  /** the shrine's wish ritual: how long its camera shot still holds (0: off), and the blend into it */
  private ritualHold = 0;
  private ritualBlend = 0;
  /** the character standing by the shrine for the wish (`setShrineGuest`), or null */
  private shrineGuest: string | null = null;
  /** the friend who sings with the player stands at the karaoke box while the room's conversation runs */
  private karaokeGuest: string | null = null;
  private festivalTarget = 0;
  private festivalBlend = 0;
  private festivalScenery: FestivalPark | null = null;
  /** the stall/stage colliders, picks and minimap rects, spliced into the city's lists while the festival is on */
  private festivalAdded: FestivalExtras | null = null;
  /** friends asked to the festival (`setFestivalGuests`), placed while it is on */
  private festivalGuests: string[] = [];
  /** NPCs standing at festival spots, with what to put back */
  private festivalMoved = new Map<string, { home: THREE.Vector3; face: number; radius: number; shop: string | null }>();
  /** 0..1: how far the follow camera looks up over the player's head while the fireworks are on */
  private fireworksLift = 0;
  /** the follow distance the fireworks shot replaced, put back when they stop */
  private fireworksDist: number | null = null;
  /** a beat of the story plays on the street (`setBeat`) */
  private beatOn = false;
  private readonly lighting = newLighting();
  private inSpots = new Set<SpotId>();
  private doorOpen = new Set<string>();
  /** the three door facades' dynamic signs, by door id (their builder leaves a `userData.setOpen` on each) */
  private doorSigns = new Map<string, THREE.Object3D>();

  // interior stages (§8.8)
  private readonly stageDefs: Partial<Record<StageId, Stage>>;
  private stage: ActiveStage | null = null;
  private sparkleTex!: THREE.Texture;

  // input
  private keys = new Set<string>();
  private keysOn = true;
  private stick = new THREE.Vector2();
  /** which way the last nudge round an obstacle went (collision.ts `moveCircle`) */
  private slide: SlideState = { side: 0 };
  private moveTarget: THREE.Vector3 | null = null;
  private moveTimer = 0;
  /** the turning points still ahead of a planned walk (`moveTarget` is the end) */
  private route: THREE.Vector3[] = [];
  /** the walk under way: who started it, the place asked for, how it ended (read by `settleWalk`), routes planned again */
  private walk: { auto: boolean; goal: THREE.Vector3; end: 'arrive' | 'blocked' | null; replans: number } | null = null;
  /** how long the player has been pushing without getting anywhere */
  private stuckTime = 0;
  private marker: THREE.Mesh;
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number; moved: boolean }>();
  private pinch = 0;

  // camera state
  private yaw = 0;
  private pitch = 0.4;
  private dist = 7.6;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private convBlend = 0;
  /** where the person talked to belongs in the picture, as shares of its width and height (`setConversationFrame`), and where they are on the way there */
  private convAim = { x: 0.5, y: 0.3 };
  private convAt = { x: 0.5, y: 0.3 };
  private baseFov = 55;
  private conv: { npc: Npc; t: number; playerBowed: boolean } | null = null;

  private listeners = new Set<(e: WorldEvent) => void>();
  private raf = 0;
  private last = 0;
  private time = 0;
  private running = false;
  private active = true;
  private paused = false;
  private nearbyId: string | null = null;
  private quality: Quality = 'high';
  private auto: boolean;
  private frames = 0;
  private frameAcc = 0;
  /** the previous frame's rAF time (the real frame time, for the auto quality) */
  private lastRaw = 0;
  private width = 1;
  private height = 1;
  private fpsCap = 60;
  private ro?: ResizeObserver;
  private readonly bound: Array<[EventTarget, string, EventListenerOrEventListenerObject, AddEventListenerOptions?]> = [];
  private raycaster = new THREE.Raycaster();

  constructor(private opts: WorldOptions) {
    const { canvas } = opts;
    this.district = opts.district ?? TOKYO_DISTRICT;
    if (this.district.playerStart) {
      this.playerPos.set(this.district.playerStart.x, 0, this.district.playerStart.z);
      this.playerHeading = this.district.playerStart.heading;
    }
    this.stageDefs = opts.stages ?? STAGES;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(COLORS.fog);
    this.scene.background = new THREE.Color(COLORS.fog);
    this.scene.fog = new THREE.Fog(COLORS.fog, 58, 250);
    this.auto = opts.quality === undefined || opts.quality === 'auto';

    watchFonts();
    this.ramp = toonRamp([0.5, 0.74, 0.92, 1]);
    this.toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.ramp });
    this.blobMat = new THREE.MeshBasicMaterial({ map: blobTexture('rgba(30,20,40,0.5)', 'rgba(30,20,40,0)', 64), transparent: true, depthWrite: false });

    // lights: warm low sun plus a sky/ground fill
    this.hemi = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 1.95);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(COLORS.sun, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.camera.left = -34;
    this.sun.shadow.camera.right = 34;
    this.sun.shadow.camera.top = 34;
    this.sun.shadow.camera.bottom = -34;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 160;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);

    this.city = this.district.buildCity ? this.district.buildCity(this.district) : buildCity(this.district);
    this.scene.add(this.city.group);

    // player
    this.player = new Avatar(opts.playerSpec ?? DEFAULT_PLAYER, this.toon, this.blobMat);
    this.scene.add(this.player.root);
    this.remotes = new RemotePlayers(this.scene, this.toon, this.blobMat, DEFAULT_PLAYER);

    // NPCs
    this.sparkleTex = sparkleTexture();
    for (const spawn of this.district.npcSpawns) {
      const ch = opts.characters.find((c) => c.id === spawn.id);
      if (!ch) continue;
      // a new shop's NPC appears only when its building was built (a stub builder leaves the site empty)
      if (spawn.site && !this.city.built.has(spawn.site)) continue;
      this.npcs.push(this.makeNpc(ch, { x: spawn.x, y: spawn.y ?? 0, z: spawn.z, face: spawn.face, radius: spawn.radius, kind: spawn.kind }, shopIdOf(spawn, this.district.shops)));
    }

    // ambient walkers share the character look-alikes
    const walkerSpecs: AvatarSpec[] = [
      // a student in a cap with a school bag
      { skin: '#f1c9a6', hair: { style: 'short', color: '#2a2224' }, top: '#e8c547', bottom: '#3a4058', shoes: '#f5f5f5', accent: '#3f7fd0', accessories: ['cap', 'backpack'], height: 0.94 },
      // a camel coat and a red scarf
      { skin: '#f6d3ba', hair: { style: 'long', color: '#3a2c3e' }, top: '#b5835a', bottom: '#3c3a48', shoes: '#5a3a2a', accent: '#c8423e', accessories: ['coat', 'scarf'], height: 1.04 },
      // a grandmother with a grey bun
      { skin: '#e9c19c', hair: { style: 'bun', color: '#d9d9de' }, top: '#8aa6c9', bottom: '#4a4a55', shoes: '#4a3f3a', accent: '#f4c542', accessories: ['glasses'], height: 0.9, stocky: 1.12 },
      // a tourist with a camera, in a skirt
      { skin: '#f8dcc6', hair: { style: 'ponytail', color: '#6b3f2e' }, top: '#6bc7a6', bottom: '#2f3a57', shoes: '#ffffff', accent: '#f08fa8', accessories: ['camera', 'skirt'] },
      // tall and thin, an orange beanie and a mask
      { skin: '#e8bd98', hair: { style: 'spiky', color: '#1f1b1d' }, top: '#3b3f5c', bottom: '#2a2d3e', shoes: '#d8433f', accent: '#e8743b', accessories: ['beanie', 'mask'], height: 1.07, stocky: 0.92 },
      // an office worker: pale-blue shirt, red tie
      { skin: '#d9a982', hair: { style: 'bald', color: '#2a2224' }, top: '#dfe7f2', bottom: '#3a3f4f', shoes: '#2a2a30', accent: '#c8423e', accessories: ['tie', 'glasses'], stocky: 1.22 },
    ];
    for (const w of this.district.walkers) {
      const avatar = new Avatar(walkerSpecs[w.spec % walkerSpecs.length], this.toon, this.blobMat);
      const pts = w.route.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
      avatar.root.position.copy(pts[0]);
      this.scene.add(avatar.root);
      this.walkers.push({ avatar, points: pts, index: 1, speed: w.route.speed, loop: w.route.loop });
    }

    // sparkles hint at things you can tap and learn
    for (const p of this.city.pickables) this.sparkles.push(this.makeSparkle(p));
    for (const o of this.city.group.children) {
      const id = o.userData?.doorId as string | undefined;
      if (id) this.doorSigns.set(id, o);
    }
    this.setDoorOpen('door:dorm', true); // the player's own dorm is never locked (the app closes it once they have moved out)

    // tap marker
    const ring = new THREE.RingGeometry(0.28, 0.4, 28);
    ring.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    this.marker.visible = false;
    this.marker.position.y = 0.06;
    this.scene.add(this.marker);

    this.setQuality(opts.quality === 'low' ? 'low' : 'high', true);
    this.bindInput(canvas);
    this.resize();
    this.dist = this.camera.aspect < 1 ? 9.2 : 7.6;
    this.yaw = 0.18;
    this.snapCamera();
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas.parentElement);
    }
  }

  /** A character standing at `p`: avatar, talk badge and name label. `shop` is the shutter that hides it (null: never). */
  private makeNpc(ch: Character, p: { x: number; y: number; z: number; face: number; radius: number; kind: 'scenario' | 'lesson' }, shop: string | null, greets = false): Npc {
    const avatar = new Avatar(ch.avatar, this.toon, this.blobMat);
    const h = greets ? ch.avatar.height ?? 1 : 1;
    avatar.root.position.set(p.x, p.y, p.z);
    avatar.root.rotation.y = p.face;
    this.scene.add(avatar.root);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.badgeTexture('talk'), transparent: true, depthWrite: false, depthTest: false, fog: false }));
    badge.renderOrder = 20;
    badge.scale.set(0.95, 0.95, 1);
    badge.position.set(p.x, 2.55 * h + p.y, p.z);
    this.scene.add(badge);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelFor(this.opts.labels?.[ch.id] ?? ch.name.ja), transparent: true, depthWrite: false, depthTest: false, fog: false }));
    label.renderOrder = 21;
    label.scale.set(1.9, 0.48, 1);
    label.position.set(p.x, 2.12 * h + p.y, p.z);
    this.scene.add(label);
    (badge.material as THREE.SpriteMaterial).map = this.badgeTexture(p.kind === 'lesson' ? 'lesson' : 'talk');
    return {
      id: ch.id,
      avatar,
      home: new THREE.Vector3(p.x, p.y, p.z),
      face: p.face,
      facing: p.face,
      radius: p.radius,
      kind: p.kind,
      badge,
      label,
      badgeKind: p.kind === 'lesson' ? 'lesson' : 'new',
      shop,
      hidden: false,
      greets,
      h,
    };
  }

  /** the sparkle that hints at a pickable (hidden once found, far away, or in a conversation) */
  private makeSparkle(p: { id: string; pos: THREE.Vector3; radius: number }) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkleTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
    sprite.scale.set(0.4, 0.4, 1);
    sprite.position.copy(p.pos).add(new THREE.Vector3(0, p.radius > 1.5 ? 0.9 : 0.55, 0));
    this.scene.add(sprite);
    return { id: p.id, sprite, base: sprite.position.y };
  }

  // ---------------- public api ----------------

  on(fn: (e: WorldEvent) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  private emit(e: WorldEvent) {
    for (const l of this.listeners) l(e);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const minDt = 1000 / this.fpsCap - 1;
      if (now - this.last < minDt) return;
      // a slow frame still moves the world by the real time that passed, in steps of at most 0.05 s (collisions and animations stay
      // stable), so walking keeps its speed on a slow phone; beyond 0.25 s (a tab switch, a long stall) the world just waits
      const elapsed = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      if (!this.active) return;
      let left = elapsed;
      do {
        const h = Math.min(MAX_FRAME_STEP, left);
        this.step(h);
        left -= h;
      } while (left > 1e-4);
      this.renderer.render(this.scene, this.camera);
      this.watchPerformance((now - this.lastRaw) / 1000);
      this.lastRaw = now;
    };
    this.lastRaw = performance.now();
    this.warmUp();
    this.raf = requestAnimationFrame(loop);
    this.emit({ type: 'ready' });
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** false hides the world from the render loop entirely (full-screen panels) */
  setActive(on: boolean) {
    this.active = on;
    if (on) this.last = performance.now();
  }
  setPaused(on: boolean) {
    this.paused = on;
  }
  setFpsCap(fps: number) {
    this.fpsCap = clamp(fps, 15, 120);
  }

  /** Whether the keyboard moves the player (WASD, the arrows, the space bar): off while a sheet is open, where the keys scroll and press. */
  setKeys(on: boolean) {
    this.keysOn = on;
    if (!on) this.keys.clear();
  }

  setMove(x: number, y: number) {
    this.stick.set(clamp(x, -1, 1), clamp(y, -1, 1));
    if (this.stick.lengthSq() > 0.01) this.moveTarget = null;
  }

  /** The bubble over a street NPC (the people inside a stage never carry one: the app starts their conversation itself). */
  setNpcBadge(id: string, badge: Badge) {
    const n = this.npcs.find((x) => x.id === id);
    if (!n) return;
    n.badgeKind = badge;
    this.refreshBadge(n);
  }

  setNpcLabels(labels: Record<string, string>) {
    for (const n of [...this.npcs, ...this.awayNpcs, ...(this.stage?.npcs ?? [])]) {
      const text = labels[n.id];
      if (!text) continue;
      const m = n.label.material as THREE.SpriteMaterial;
      m.map = this.labelFor(text);
      m.needsUpdate = true;
    }
  }

  /**
   * Open or close a shop's shutter. Closed: the 準備中 shutter shows, its NPC and label are hidden, the badge turns into
   * a padlock, the NPC cannot be talked to or tapped and `snapshot()` leaves it out (no minimap dot inside a closed
   * shop). Shops start open. Ids are shop ids (konbini, cafe, school, ramen, station, fukufuku, denki, motors, hobby) and
   * 'aiko'; a close while the learner is mid-conversation with that NPC takes effect when the conversation ends.
   */
  setShopOpen(shopId: string, open: boolean) {
    if (open) this.closedShops.delete(shopId);
    else this.closedShops.add(shopId);
    this.syncShop(shopId);
  }
  isShopOpen(shopId: string) {
    return !this.closedShops.has(shopId);
  }

  /**
   * Speed boost (bike x1.5, e-bike x1.8, car x2.5). Movement integrates in sub-steps of at most MAX_STEP metres,
   * so no multiplier can carry the player through a collider.
   */
  setMoveMultiplier(n: number) {
    this.moveMult = Number.isFinite(n) ? clamp(n, MULT_RANGE.min, MULT_RANGE.max) : 1;
  }
  getMoveMultiplier() {
    return this.moveMult;
  }

  /** Mount a ride prop under the player (null or 'none' dismounts). It does not change speed: that is setMoveMultiplier. */
  setRide(kind: RideKind | 'none' | null) {
    const next = kind === 'none' ? null : kind;
    if (next === this.ride) return;
    this.ride = next;
    if (this.rideMesh) {
      this.scene.remove(this.rideMesh);
      this.disposeObject(this.rideMesh);
      this.rideMesh = null;
    }
    if (!next) return;
    this.rideMesh = buildRide(next, this.city.materials, this.rideSkin);
    if (this.rideMesh) {
      this.rideMesh.position.copy(this.playerPos);
      this.rideMesh.rotation.y = this.playerHeading;
      this.rideMesh.visible = !this.stage;
      this.scene.add(this.rideMesh);
    }
  }
  getRide() {
    return this.ride;
  }

  /**
   * The bike and e-bike paint (`'sakura'`: the `ride_sakura` cosmetic) or null for the plain one. A mounted bike is repainted at
   * once; the car has no paint. It stays chosen across `setRide` calls.
   */
  setRideSkin(skin: RideSkin | null) {
    const next = skin ?? null;
    if (next === this.rideSkin) return;
    this.rideSkin = next;
    const kind = this.ride;
    if (kind && kind !== 'car') {
      this.ride = null;
      this.setRide(kind);
    }
  }
  getRideSkin() {
    return this.rideSkin;
  }

  /**
   * One step of the shrine's wish ritual (docs/GOEN.md; the app runs the order and the taps). Any step first puts the player at the
   * box facing the hall (`SHRINE.stand`) and turns the camera to the ritual shot, which holds until the player walks away or ends
   * 2.5 s after 'done'. 'coin': a 5-yen coin arcs into the box and sparkles; 'bow': a deep bow; 'clap': one clap; 'bell': both hands
   * on the rope, which sways; 'done': a shimmer over the box. False (nothing happens) in a room or during a conversation.
   * Idle, none of it is drawn.
   */
  shrineRitual(step: ShrineRitualStep): boolean {
    if (this.stage || this.conv || !SHRINE_RITUAL_STEPS.includes(step)) return false;
    const st = SHRINE.stand;
    if (Math.hypot(this.playerPos.x - st.x, this.playerPos.z - st.z) > 0.3 || Math.abs(angleDiff(this.playerHeading, st.heading)) > 0.2) {
      this.playerPos.set(st.x, 0, st.z);
      this.playerHeading = st.heading;
      this.player.root.position.copy(this.playerPos);
      this.player.root.rotation.y = st.heading;
      if (this.rideMesh) {
        this.rideMesh.position.copy(this.playerPos);
        this.rideMesh.rotation.y = st.heading;
      }
      this.yaw = st.heading + Math.PI + 0.6; // the follow camera comes back behind the right shoulder
      this.updateSpots();
      this.updateNearby();
    }
    this.moveTarget = null;
    this.stick.set(0, 0);
    this.vel.set(0, 0, 0);
    this.player.setWalking(0);
    this.ritualHold = step === 'done' ? RITUAL_END_S : RITUAL_HOLD_S;
    const shrine = this.city.shrine;
    if (step === 'coin') {
      // from the tossing hand (the avatar's local +x side, forward of the shoulder)
      const side = new THREE.Vector3(Math.cos(st.heading), 0, -Math.sin(st.heading));
      shrine.play('coin', new THREE.Vector3(st.x + Math.sin(st.heading) * 0.45, 1.3, st.z + Math.cos(st.heading) * 0.45).addScaledVector(side, 0.2));
      this.player.toss();
    } else if (step === 'bow') this.player.bow(0.85);
    else if (step === 'clap') this.player.clap();
    else if (step === 'bell') {
      this.player.ropeShake();
      shrine.play('bell');
    } else shrine.play('done');
    return true;
  }

  /**
   * The player's avatar does a manner (所作, docs/ROADMAP.md): 'bow' a deep bow, 'nod' a light one, 'wave' a goodbye wave, 'both_hands' a small
   * bow while handing something over, 'gassho' hands together, 'kanpai' a raised hand. Works in the street, in a room and during a
   * conversation (the avatar stays where it is). False for an unknown gesture.
   */
  playerGesture(g: 'bow' | 'nod' | 'wave' | 'both_hands' | 'gassho' | 'kanpai'): boolean {
    const p = this.player;
    if (g === 'bow') p.bow(0.85);
    else if (g === 'nod') p.bow(0.3);
    else if (g === 'wave') p.wave();
    else if (g === 'both_hands') {
      p.bow(0.35);
      p.ropeShake();
    } else if (g === 'gassho') p.clap();
    else if (g === 'kanpai') p.toss();
    else return false;
    return true;
  }

  /**
   * Puts a character (Hanako, who hears the shrine wish) beside the shrine at `SHRINE.guest`, facing the box, so the wish's
   * conversation happens there and not at their usual place; null sends them home. Moved like a festival guest (talk radius 2.4,
   * never behind a shutter); a character who is a festival guest stays at the festival.
   */
  setShrineGuest(id: string | null) {
    this.shrineGuest = id;
    this.syncFestival();
  }

  /**
   * Puts the friend the player sings with at the karaoke box's door (`KARAOKE.guest`) while the room's conversation runs, so it is framed
   * there and not at their usual place; null sends them home. Moved like a festival guest.
   */
  setKaraokeGuest(id: string | null) {
    if (this.karaokeGuest === id) return;
    this.karaokeGuest = id;
    this.syncFestival();
  }

  /** The shrine's draw cost (its own meshes and sprites; the rest is merged into the street), picks, stand and ritual state. */
  shrineInfo() {
    const s = this.city.shrine;
    return { ...s.info(), picks: SHRINE_PICKS.map((p) => p.id), stand: { ...SHRINE.stand }, framing: this.ritualHold > 0, busy: s.busy() };
  }

  /**
   * Festival night: fades the sky, fog and lights to the dusk preset (and back) and shows the district's festival (`District.festival`,
   * built on the first call: in Tokyo six stalls, the stage and lanterns in the park, in the European towns the party of theirs). While it
   * is on its stalls and stage block walking, their picks (`stall:<id>`, `festival:stage`) and minimap rects are live, its hosts and the
   * `setFestivalGuests` friends stand at their spots (in Tokyo Kenji is at his ramen stall either way) and nobody walks through it. Off
   * takes all of that away again, stops the fireworks and sends everyone home: the day look is exactly what it was. `instant` skips the
   * fade (tests, restoring a saved state). A district without a festival stays as it is.
   */
  setFestival(on: boolean, instant = false) {
    const def = this.district.festival;
    if (!def) return;
    this.festivalTarget = on ? 1 : 0;
    if (on && !this.festivalScenery) {
      this.festivalScenery = def.build(this.city.materials);
      this.festivalScenery.group.visible = false;
      this.scene.add(this.festivalScenery.group);
      if (this.running) this.warmUp(this.festivalScenery.group);
    }
    if (!on) {
      this.festivalScenery?.resetFireworks();
      this.fireworksCamera(false);
      // the day look comes back exactly: no camera tilt left fading out
      this.fireworksLift = 0;
    }
    if (instant) this.festivalBlend = this.festivalTarget;
    this.syncFestival();
    this.applyLighting();
  }
  isFestival() {
    return this.festivalTarget === 1;
  }

  /**
   * Fireworks over the festival (`FestivalDef.fireworks`; the chapter 7 closing beat). Only while the festival is on (a call
   * before `setFestival(true)` is a no-op). On also turns the follow camera to them, brings it in over the player's
   * shoulder and tilts it up to the sky (the learner can still orbit); off puts the camera back and lets the shells in
   * the air finish.
   */
  fireworks(on: boolean) {
    const fest = this.festivalScenery;
    if (!fest || (on && this.festivalTarget !== 1)) return;
    fest.setFireworks(on);
    this.fireworksCamera(on && !this.stage);
  }

  /** the over-the-shoulder look up at the fireworks: low and close, so the park's trees stay behind the camera */
  private fireworksCamera(on: boolean) {
    const area = this.district.festival?.fireworks;
    if (on && area) {
      const fx = (area.x0 + area.x1) / 2 - this.playerPos.x;
      const fz = (area.z0 + area.z1) / 2 - this.playerPos.z;
      this.yaw = Math.atan2(-fx, -fz);
      this.pitch = this.pitchRange()[0];
      this.fireworksDist ??= this.dist;
      this.dist = Math.min(this.dist, FIREWORKS_CAM_DIST);
    } else if (this.fireworksDist !== null) {
      this.dist = this.fireworksDist;
      this.fireworksDist = null;
    }
  }
  isFireworks() {
    return !!this.festivalScenery?.fireworksOn();
  }

  /** A beat of the story plays on the street (a party's closing): nobody has a bubble or a name over them, the app's card says who speaks. */
  setBeat(on: boolean) {
    this.beatOn = on;
  }

  /**
   * The friends who come to the festival (in Tokyo the app passes those at 2+ hearts, plus 'hanako'; in the other towns the three friends).
   * While it is on, somebody with a place of their own there (`FestivalDef.hosts`: 'hanako' beside the stage) takes it and the rest take
   * `FestivalDef.guests` in order (later ids are ignored). Everyone moved goes back home on `[]` or `setFestival(false)`.
   */
  setFestivalGuests(ids: readonly string[]) {
    this.festivalGuests = [...ids];
    this.syncFestival();
  }

  /** What the festival dressing costs to draw (visible meshes and points, triangles), its live picks and who is where. */
  festivalInfo() {
    const fest = this.festivalScenery;
    if (!fest) return null;
    let meshes = 0;
    let triangles = 0;
    fest.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!(m.isMesh || (o as THREE.Points).isPoints) || !o.visible) return;
      meshes++;
      if (!m.isMesh) return;
      const g = m.geometry;
      triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    });
    return {
      on: this.festivalTarget === 1,
      visible: fest.group.visible,
      meshes,
      triangles,
      fireworks: fest.fireworksOn(),
      picks: this.festivalAdded?.picks.map((p) => p.id) ?? [],
      guests: [...this.festivalMoved.keys()],
    };
  }

  /**
   * Opens or closes a home's door marker (`door:mio`, `door:kenji`, `door:aiko`, `door:dorm`, `door:flat`; pass the bare name
   * or the full id). Doors start closed except `door:dorm` (your own room, open from the start; `door:flat` opens once the flat
   * is rented): the sign is dimmed and has no sparkle. The tap is a `pick` either way (the
   * app answers a closed door with 「まだ入れません」 and an open one by calling `enterStage`).
   */
  setDoorOpen(who: string, open: boolean) {
    const id = who.startsWith('door:') ? who : `door:${who}`;
    if (open) this.doorOpen.add(id);
    else this.doorOpen.delete(id);
    const sign = this.doorSigns.get(id);
    (sign?.userData.setOpen as ((o: boolean) => void) | undefined)?.(open);
  }
  isDoorOpen(who: string) {
    return this.doorOpen.has(who.startsWith('door:') ? who : `door:${who}`);
  }

  // ---------------- stages (§8.8) ----------------

  /**
   * Goes inside: hides the street, builds the stage (on demand), swaps the colliders, bounds and camera limits for the
   * stage's and puts the player at its spawn on the genkan. Returns false when the stage is unknown or fails to build, and the
   * app then shows the panel fallback. Entering a stage while in another leaves that one first; entering the stage you are in
   * is a no-op that returns true. `state` starts the genkan done or not (the default is shoes on, slippers off). In the
   * player's own rooms (`dorm`, `ono_flat`) `placed` is the furniture (slot -> item id) and `guest` is the Character id of a
   * visitor who stands on the room's guest spot (the housewarming).
   */
  enterStage(id: StageId, opts: { state?: Partial<StageState>; placed?: Record<string, string>; guest?: string } = {}): boolean {
    const def = this.stageDefs[id];
    if (!def) return false;
    if (this.stage) {
      if (this.stage.def.id === id) return true;
      this.exitStage();
    }
    if (this.conv) this.exitConversation();
    let handle: StageHandle;
    try {
      handle = def.build({ toon: this.toon, glow: this.city.materials.glow, placed: opts.placed ?? {}, playerShoes: this.player.spec.shoes });
    } catch (e) {
      console.warn(`stage '${id}' failed to build`, e);
      return false;
    }

    const npcs: Npc[] = [];
    const actors = opts.guest && def.guest ? [...def.actors, { id: opts.guest, ...def.guest }] : def.actors;
    for (const a of actors) {
      const ch = this.opts.characters.find((c) => c.id === a.id);
      if (!ch) continue;
      const npc = this.makeNpc(ch, { x: a.x, y: stageFloorY(def, a.x, a.z), z: a.z, face: a.heading, radius: a.radius, kind: 'scenario' }, null, true);
      npc.badgeKind = 'none';
      npc.talk = a.talk;
      npc.avatar.setBlob(true);
      npcs.push(npc);
    }
    const sparkles = handle.pickables.map((p) => this.makeSparkle(p));
    this.scene.add(handle.group);

    // the street goes quiet: nothing of it is drawn or updated while the player is in a room
    this.city.group.visible = false;
    if (this.festivalScenery) this.festivalScenery.group.visible = false;
    for (const n of this.npcs) {
      n.avatar.root.visible = false;
      n.badge.visible = false;
      n.label.visible = false;
    }
    this.showWalkers(false);
    for (const sp of this.sparkles) sp.sprite.visible = false;
    if (this.rideMesh) this.rideMesh.visible = false;
    this.hemi.visible = false;
    this.sun.visible = false;
    const backdrop = new THREE.Color(def.backdrop);
    (this.scene.background as THREE.Color).copy(backdrop);
    this.renderer.setClearColor(backdrop);

    const state: StageState = { shoesOff: !!opts.state?.shoesOff, slippersOn: !!opts.state?.slippersOn };
    if (def.slots) {
      state.showSlots = !!opts.state?.showSlots;
      state.slotFocus = opts.state?.slotFocus ?? null;
    }
    const saved = { x: this.playerPos.x, z: this.playerPos.z, heading: this.playerHeading, yaw: this.yaw, pitch: this.pitch, dist: this.dist };
    this.stage = { def, handle, npcs, sparkles, state, colliders: [], saved, inExit: false };
    this.applyStageState();

    this.land();
    this.playerPos.set(def.spawn.x, stageFloorY(def, def.spawn.x, def.spawn.z), def.spawn.z);
    this.playerHeading = def.spawn.heading;
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.playerHeading;
    this.player.setBlob(true);
    this.remotes.setBlobFull(true);
    this.player.setWalking(0);
    this.vel.set(0, 0, 0);
    this.stick.set(0, 0);
    this.moveTarget = null;
    this.yaw = 0;
    this.convBlend = 0;
    const cam = def.camera;
    this.pitch = clamp(cam.pitch, cam.minPitch, cam.maxPitch);
    // on a phone the room is wider than the view: stand further back, by how much wider (the street does the same, 7.6 m -> 9.2 m)
    const roomW = def.bounds.x1 - def.bounds.x0 + 0.6;
    this.dist = clamp(cam.dist * (this.camera.aspect < 1 ? clamp(roomW / 3.7, 1, 1.45) : 1), cam.minDist, cam.maxDist);
    this.snapCamera();
    this.updateNearby();
    // a room's materials (and the street's without the sun) compile now, behind the door, not on the first frames inside
    if (this.running) this.warmUp();
    this.emit({ type: 'stage', phase: 'enter', id });
    return true;
  }

  /**
   * Comes out again: disposes the stage (and its people), shows the street and puts the player on the walkable strip in
   * front of the door they came through (`DOOR_RETURN`), or, with `toPrevious`, where they stood before `enterStage`.
   * Emits `{type:'stage', phase:'exit'}`. False when the player is not in a stage.
   */
  exitStage(opts: { toPrevious?: boolean } = {}): boolean {
    const st = this.stage;
    if (!st) return false;
    if (this.conv) this.exitConversation();
    this.teardownStage();

    this.city.group.visible = true;
    this.showWalkers(true);
    for (const n of this.npcs) n.avatar.root.visible = !n.hidden;
    if (this.rideMesh) this.rideMesh.visible = true;
    this.hemi.visible = true;
    this.sun.visible = true;
    this.player.setBlob(this.quality === 'low');
    this.remotes.setBlobFull(this.quality === 'low');
    this.applyLighting();

    const door = opts.toPrevious ? undefined : DOOR_RETURN[st.def.returnDoor];
    const at = door ?? { x: st.saved.x, z: st.saved.z, heading: st.saved.heading };
    this.land();
    this.playerPos.set(at.x, 0, at.z);
    this.resolveCollisions(this.playerPos);
    this.playerHeading = at.heading;
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.playerHeading;
    this.vel.set(0, 0, 0);
    this.moveTarget = null;
    this.convBlend = 0;
    // from the street side, looking back at the door they came out of
    this.yaw = door ? at.heading : st.saved.yaw;
    this.pitch = st.saved.pitch;
    this.dist = st.saved.dist;
    this.snapCamera();
    this.updateNearby();
    this.updateSpots();
    this.emit({ type: 'stage', phase: 'exit', id: st.def.id });
    return true;
  }

  /** The stage the player is in, or null on the street. */
  currentStage(): StageId | null {
    return this.stage?.def.id ?? null;
  }

  /** Calls `fn` whenever a stage has been left (by `exitStage`). Returns the unsubscribe function. */
  onStageExit(fn: (id: StageId) => void) {
    return this.on((e) => {
      if (e.type === 'stage' && e.phase === 'exit') fn(e.id);
    });
  }

  /**
   * The genkan: `shoesOff` shows the learner's shoes set on the mat and opens the step (the gate collider goes away),
   * `slippersOn` hides the slippers. Both start false on every `enterStage`. Their picks (`genkan:shoes`, `genkan:slippers`)
   * and sparkles go away once done.
   */
  setStageState(patch: Partial<StageState>) {
    if (!this.stage) return;
    Object.assign(this.stage.state, patch);
    this.applyStageState();
  }
  getStageState(): StageState | null {
    return this.stage ? { ...this.stage.state } : null;
  }

  /**
   * The player's furniture changed (placed, replaced or taken away): `placed` is the whole map, slot -> item id. Only the
   * furniture is redrawn and its colliders refreshed; nothing else in the room is rebuilt. A no-op outside the player's own
   * rooms (and in a friend's home).
   */
  setStagePlaced(placed: Readonly<Record<string, string>>) {
    const st = this.stage;
    if (!st?.handle.setPlaced) return;
    st.handle.setPlaced(placed);
    this.applyStageState();
  }

  /** What the stage costs to draw: its meshes (draw calls), triangles and the ids that can be tapped right now. */
  stageInfo() {
    const st = this.stage;
    if (!st) return null;
    let meshes = 0;
    let triangles = 0;
    st.handle.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      meshes++;
      const g = m.geometry;
      triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    });
    return { id: st.def.id, meshes, triangles, picks: st.handle.pickables.filter((p) => !p.off).map((p) => p.id), people: st.npcs.map((n) => n.id), slots: st.def.slots?.map((s) => s.name) ?? [] };
  }

  private applyStageState() {
    const st = this.stage!;
    st.handle.setState?.(st.state);
    const own = st.handle.colliders ?? [];
    st.colliders = st.state.shoesOff ? [...st.def.colliders, ...own] : [...st.def.colliders, ...own, st.def.gate];
  }

  /** Removes everything the stage added to the scene and frees it. Leaves the street untouched. */
  private teardownStage() {
    const st = this.stage;
    if (!st) return;
    this.stage = null;
    for (const n of st.npcs) {
      this.scene.remove(n.avatar.root, n.badge, n.label);
      n.avatar.dispose();
      (n.badge.material as THREE.Material).dispose();
      (n.label.material as THREE.Material).dispose();
    }
    for (const sp of st.sparkles) {
      this.scene.remove(sp.sprite);
      (sp.sprite.material as THREE.Material).dispose();
    }
    this.scene.remove(st.handle.group);
    st.handle.dispose();
  }

  setDiscovered(ids: Iterable<string>) {
    this.discovered = new Set(ids);
  }

  setPlayerSpec(spec: AvatarSpec) {
    const old = this.player;
    const root = this.player.root;
    const pos = root.position.clone();
    const rot = root.rotation.y;
    this.player = new Avatar(spec, this.toon, this.blobMat);
    this.player.root.position.copy(pos);
    this.player.root.rotation.y = rot;
    this.scene.add(this.player.root);
    this.scene.remove(old.root);
    old.dispose();
  }

  setQuality(q: Quality, silent = false) {
    this.quality = q;
    const high = q === 'high';
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, high ? 2 : 1.25));
    this.renderer.shadowMap.enabled = high;
    this.sun.castShadow = high;
    this.sun.shadow.mapSize.set(high ? 2048 : 512, high ? 2048 : 512);
    this.sun.shadow.map?.dispose();
    (this.sun.shadow as unknown as { map: unknown }).map = null;
    this.player?.setBlob(!high || !!this.stage); // no sun inside a room, so the contact shadow is always the blob
    for (const n of [...this.npcs, ...this.awayNpcs]) n.avatar.setBlob(!high);
    for (const w of this.walkers) w.avatar.setBlob(!high);
    this.remotes?.setBlobFull(!high || !!this.stage);
    this.applyLighting();
    this.renderer.setSize(this.width, this.height, false);
    // shadows on or off change the shaders: compile the new set at once rather than over the next few spots
    if (this.running) this.warmUp();
    if (!silent) this.emit({ type: 'quality', quality: q });
  }
  getQuality() {
    return this.quality;
  }
  /** 'auto' starts high and drops to light graphics if frames run slow */
  setQualityMode(mode: Quality | 'auto') {
    this.auto = mode === 'auto';
    this.frames = 0;
    this.frameAcc = 0;
    this.setQuality(mode === 'auto' ? 'high' : mode);
  }

  resize() {
    const c = this.opts.canvas;
    const parent = c.parentElement;
    const w = Math.max(1, Math.floor(parent?.clientWidth ?? c.clientWidth ?? 1));
    const h = Math.max(1, Math.floor(parent?.clientHeight ?? c.clientHeight ?? 1));
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    c.style.width = '100%';
    c.style.height = '100%';
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.baseFov = aspect >= 1 ? 52 : clamp(52 + (1 - aspect) * 40, 52, 80);
    this.camera.fov = this.baseFov;
    this.applyViewOffset();
  }

  /** put the player in front of someone (used by tests and the "take me there" action) */
  teleportNear(id: string) {
    const n = this.actors().find((x) => x.id === id);
    if (!n) return;
    this.land();
    const fx = Math.sin(n.face);
    const fz = Math.cos(n.face);
    if (this.stage && n.talk) {
      // a room is small: the stage names the clear floor to stand on (a normal talking range, never the far side of the table)
      this.playerPos.set(n.talk.x, 0, n.talk.z);
      this.resolveCollisions(this.playerPos);
      this.playerPos.y = stageFloorY(this.stage.def, this.playerPos.x, this.playerPos.z);
    } else {
      this.playerPos.set(n.home.x + fx * n.radius * 0.72, 0, n.home.z + fz * n.radius * 0.72);
      this.resolveBounds(this.playerPos);
    }
    this.standStill(Math.atan2(n.home.x - this.playerPos.x, n.home.z - this.playerPos.z));
  }

  /** Puts the player on a spot of the street, looking along `heading` (the closing beat of a party: beside its host). Not from inside a room. */
  placeAt(x: number, z: number, heading: number) {
    if (this.stage) return;
    this.land();
    this.playerPos.set(x, 0, z);
    this.resolveBounds(this.playerPos);
    this.standStill(heading);
  }

  /** The player has just been put somewhere: they stand there looking along `heading`, the camera behind them. */
  private standStill(heading: number) {
    this.playerHeading = heading;
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.playerHeading;
    this.yaw = this.playerHeading + Math.PI;
    if (this.stage) this.yaw = clamp(angleDiff(0, this.yaw), -STAGE_YAW, STAGE_YAW); // a room is seen from its open front
    this.moveTarget = null;
    this.vel.set(0, 0, 0);
    this.snapCamera();
    this.updateNearby();
    if (!this.stage) this.updateSpots();
  }

  /**
   * Walks to a spot by itself (the UI's "take me there"), around whatever is in the way. The stick, the keys, a tap on the ground and
   * `cancelWalk` all take over at once.
   */
  walkTo(x: number, z: number) {
    this.beginWalk(new THREE.Vector3(x, 0, z), true);
  }

  /** Stops a walk the player did not steer (the HUD's Stop); a no-op when there is none. */
  cancelWalk() {
    this.moveTarget = null;
    this.route = [];
    this.settleWalk();
  }

  /** Whether a walk the player did not steer is under way. */
  get walking() {
    return !!this.moveTarget;
  }

  /** The planned route from where the player stands: its legs, or a straight line when no route is found. */
  private planWalk(goal: THREE.Vector3) {
    const rects = this.stage ? this.stage.colliders : this.city.colliders;
    const bounds = this.stage ? this.stage.def.bounds : this.district.bounds;
    const legs = planRoute({ x: this.playerPos.x, z: this.playerPos.z }, { x: goal.x, z: goal.z }, PLAYER_RADIUS, rects, bounds);
    if (!legs?.length) {
      this.route = [];
      this.moveTarget = goal.clone();
      return;
    }
    const pts = legs.map((p) => new THREE.Vector3(p.x, 0, p.z));
    this.moveTarget = pts.pop()!;
    this.route = pts;
  }

  private beginWalk(goal: THREE.Vector3, auto: boolean) {
    // a walk that replaces another ends that one first ('stop'), so every 'start' has its own end
    if (this.walk) this.settleWalk(true);
    this.walk = { auto, goal: goal.clone(), end: null, replans: 0 };
    this.moveTimer = 0;
    this.stuckTime = 0;
    this.planWalk(goal);
    this.emit({ type: 'walk', phase: 'start', auto });
  }

  /** Sends the end of the walk once its target is gone (or at once with `replaced`). */
  private settleWalk(replaced = false) {
    const w = this.walk;
    if (!w || (this.moveTarget && !replaced)) return;
    this.walk = null;
    this.route = [];
    this.emit({ type: 'walk', phase: replaced ? 'stop' : (w.end ?? 'stop'), auto: w.auto });
  }

  /**
   * The player jumps, standing or walking (the space bar, the HUD's button); friends in a shared world see it. A press just before the
   * landing starts the next jump. Returns whether a jump began; none while the world is paused, in a conversation or at the shrine's wish.
   */
  jump(): boolean {
    if (this.paused || this.conv || this.ritualHold > 0) return false;
    return this.jumper.start();
  }

  /** Feet on the ground at once: the player is about to stand somewhere else. */
  private land() {
    this.jumper.land();
    this.air = 0;
    this.player.setAir(0);
  }

  npcPosition(id: string) {
    const n = this.actors().find((x) => x.id === id);
    return n ? { x: n.home.x, z: n.home.z } : null;
  }

  /** Where to stand on the street to talk to somebody, wherever they are now (home, the festival, the shrine); null when they are not in town. */
  approachPoint(id: string): { x: number; z: number } | null {
    const n = this.npcs.find((x) => x.id === id);
    if (!n) return null;
    const d = n.radius * 0.62;
    return { x: n.home.x + Math.sin(n.face) * d, z: n.home.z + Math.cos(n.face) * d };
  }

  /**
   * Somebody who comes to town later (the newcomer of a late chapter): `false` takes them off the street with their bubble, name and map
   * dot, `true` puts them back. Unlike a closed shop there is no padlock: nobody is expected there yet. Everyone is present at the start.
   */
  setNpcPresent(id: string, present: boolean) {
    const from = present ? this.awayNpcs : this.npcs;
    const i = from.findIndex((n) => n.id === id);
    if (i < 0 || this.conv?.npc === from[i]) return;
    const n = from.splice(i, 1)[0]!;
    (present ? this.npcs : this.awayNpcs).push(n);
    n.avatar.root.visible = present && !n.hidden && !this.stage;
    // `updateNpcs` shows the bubble and the name again when they are back
    n.badge.visible = false;
    n.label.visible = false;
    if (present && n.shop) this.syncShop(n.shop);
    this.syncFestival();
  }

  get nearby() {
    return this.nearbyId;
  }

  enterConversation(id: string) {
    const npc = this.actors().find((n) => n.id === id);
    if (!npc || npc.hidden || this.conv) return;
    this.conv = { npc, t: 0, playerBowed: false };
    this.moveTarget = null;
    this.stick.set(0, 0);
    this.vel.set(0, 0, 0);
    this.player.setWalking(0);
    npc.avatar.bow();
    npc.avatar.setEmotion('happy');
  }

  exitConversation() {
    if (!this.conv) return;
    const { npc } = this.conv;
    npc.avatar.setTalking(false);
    npc.avatar.setEmotion('neutral');
    npc.avatar.bow();
    this.player.bow();
    this.conv = null;
    if (npc.shop) this.syncShop(npc.shop);
    // somebody who should have gone to the festival, or home from it, while they were talking goes now
    this.syncFestival();
  }

  /**
   * Where the face of the person talked to belongs in the picture (shares of its width and height). The app says it, because only the app knows what its
   * conversation leaves free: the part above the sheet on a phone, the part beside it in a wide window or on a phone held sideways.
   */
  setConversationFrame(at: { x: number; y: number }) {
    this.convAim = { x: clamp(at.x, 0.1, 0.9), y: clamp(at.y, 0.1, 0.9) };
  }

  setSpeaker(id: string, talking: boolean) {
    this.actors().find((n) => n.id === id)?.avatar.setTalking(talking);
  }
  setEmotion(id: string, e: Emotion) {
    this.actors().find((n) => n.id === id)?.avatar.setEmotion(e);
  }
  setPlayerTalking(on: boolean) {
    this.player.setTalking(on);
  }
  /** act as if the learner tapped a labelled object (tests and demos) */
  simulatePick(id: string) {
    this.emit({ type: 'pick', id, x: this.width / 2, y: this.height / 2 });
  }
  npcWave(id: string) {
    this.actors().find((n) => n.id === id)?.avatar.wave();
  }

  snapshot(): WorldSnapshot {
    return {
      player: { x: this.playerPos.x, z: this.playerPos.z, heading: this.playerHeading, air: this.air },
      camYaw: this.yaw,
      nearby: this.nearbyId,
      npcs: this.stage ? [] : this.npcs.filter((n) => !n.hidden).map((n) => ({ id: n.id, x: n.home.x, z: n.home.z })),
      inConversation: !!this.conv,
      stage: this.stage?.def.id ?? null,
      players: this.remotes.info(this.place()),
    };
  }

  // ---------------- the shared world: other real people (docs/SHARED_WORLD.md) ----------------

  /** where the player is, as the shared world names it: the district on the street, `<district>/<stage>` inside a room */
  place(): string {
    return this.stage ? `${this.district.id}/${this.stage.def.id}` : this.district.id;
  }

  /** this player's position for the others: where, which way, how fast */
  playerPose(): RemotePose {
    const r = (v: number, k: number) => Math.round(v * k) / k;
    return {
      x: r(this.playerPos.x, 100),
      z: r(this.playerPos.z, 100),
      h: r(this.playerHeading, 1000),
      m: r(Math.hypot(this.vel.x, this.vel.z), 100),
      place: this.place(),
      j: this.jumper.count,
    };
  }

  /** this player's look, as the others draw it */
  playerLook(): AvatarSpec {
    return this.player.spec;
  }

  setRemote(pid: string, name: string, look: unknown) {
    this.remotes.upsert(pid, name, look);
  }

  poseRemote(pid: string, pose: RemotePose) {
    this.remotes.pose(pid, pose, performance.now());
  }

  awayRemote(pid: string, away: boolean) {
    this.remotes.setAway(pid, away);
  }

  sayRemote(pid: string, text: string) {
    this.remotes.say(pid, text, performance.now());
  }

  removeRemote(pid: string) {
    this.remotes.remove(pid);
  }

  clearRemotes() {
    this.remotes.clear();
  }

  /** this player's own chat line, over their head for a few seconds, as the others see it */
  sayOwn(text: string) {
    const map = sayTexture(text);
    if (!this.ownSay) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      sprite.scale.set(2.6, 0.85, 1);
      sprite.renderOrder = SAY_ORDER;
      this.scene.add(sprite);
      this.ownSay = { sprite, until: 0 };
    } else {
      const m = this.ownSay.sprite.material;
      m.map?.dispose();
      m.map = map;
      m.needsUpdate = true;
    }
    this.ownSay.sprite.visible = true;
    this.ownSay.until = performance.now() + 6500;
    this.updateOwnSay();
  }

  private updateOwnSay() {
    const s = this.ownSay;
    if (!s?.sprite.visible) return;
    if (performance.now() > s.until) s.sprite.visible = false;
    else s.sprite.position.set(this.playerPos.x, this.playerPos.y + this.air + 3.05, this.playerPos.z);
  }

  mapRects() {
    return this.city.mapRects;
  }

  dispose() {
    this.stop();
    this.teardownStage();
    this.ro?.disconnect();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.city.dispose();
    this.player.dispose();
    for (const n of [...this.npcs, ...this.awayNpcs]) n.avatar.dispose();
    this.walkers.forEach((w) => w.avatar.dispose());
    this.labelCache.forEach((t) => t.dispose());
    this.badgeCache.forEach((t) => t.dispose());
    if (this.rideMesh) this.disposeObject(this.rideMesh);
    this.festivalScenery?.dispose();
    this.remotes.dispose();
    if (this.ownSay) {
      this.ownSay.sprite.material.map?.dispose();
      this.ownSay.sprite.material.dispose();
    }
    this.toon.dispose();
    this.ramp.dispose();
    this.renderer.dispose();
  }

  // ---------------- internals ----------------

  /** whoever can be talked to right now: the people of the stage, or the street's NPCs */
  private actors(): Npc[] {
    return this.stage ? this.stage.npcs : this.npcs;
  }

  private badgeTexture(kind: 'talk' | 'lesson' | 'done' | 'locked') {
    let t = this.badgeCache.get(kind);
    if (!t) {
      t = bubbleTexture(kind);
      this.badgeCache.set(kind, t);
    }
    return t;
  }

  /** the bubble over an NPC: a padlock while the shop is closed, else its own badge */
  private refreshBadge(n: Npc) {
    const m = n.badge.material as THREE.SpriteMaterial;
    const kind = n.hidden ? 'locked' : n.badgeKind;
    if (kind !== 'none') m.map = this.badgeTexture(kind === 'done' ? 'done' : kind === 'lesson' ? 'lesson' : kind === 'locked' ? 'locked' : 'talk');
    m.needsUpdate = true;
  }

  /** put a shop's shutter and NPCs in line with `closedShops` */
  private syncShop(shopId: string) {
    const closed = this.closedShops.has(shopId);
    // mid-conversation the shutter would stand between the camera and the NPC: wait for exitConversation
    if (closed && this.conv?.npc.shop === shopId) return;
    this.city.setShopOpen(shopId, !closed);
    for (const n of this.npcs) {
      if (n.shop !== shopId || n.hidden === closed) continue;
      n.hidden = closed;
      n.avatar.root.visible = !closed;
      if (closed) {
        n.avatar.setTalking(false);
        if (this.nearbyId === n.id) this.updateNearby();
      }
      this.refreshBadge(n);
    }
  }

  private disposeObject(o: THREE.Object3D) {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      m.geometry?.dispose();
    });
  }

  /** sky, fog, lights and sun direction for the current day/dusk blend and quality */
  private applyLighting() {
    const L = mixLighting(this.lighting, DAY_LIGHTING, this.district.festival?.light ?? DUSK_LIGHTING, this.festivalBlend);
    const sky = (this.city.sky.material as THREE.ShaderMaterial).uniforms;
    sky.top.value.copy(L.skyTop);
    sky.mid.value.copy(L.skyMid);
    sky.bottom.value.copy(L.skyBottom);
    if (!this.stage) {
      (this.scene.background as THREE.Color).copy(L.fog);
      this.renderer.setClearColor(L.fog);
    }
    (this.scene.fog as THREE.Fog).color.copy(L.fog);
    this.hemi.color.copy(L.hemiSky);
    this.hemi.groundColor.copy(L.hemiGround);
    this.sun.color.copy(L.sun);
    this.hemi.intensity = HEMI_LEVEL[this.quality] * L.hemiK;
    this.sun.intensity = SUN_LEVEL[this.quality] * L.sunK;
    this.city.sunDir.copy(L.sunDir);
    if (this.festivalScenery) this.festivalScenery.group.visible = !this.stage && this.festivalTarget > 0;
  }

  private labelFor(text: string) {
    let t = this.labelCache.get(text);
    if (!t) {
      t = labelTexture(text);
      this.labelCache.set(text, t);
    }
    return t;
  }

  private on_(target: EventTarget, type: string, fn: EventListenerOrEventListenerObject, o?: AddEventListenerOptions) {
    target.addEventListener(type, fn, o);
    this.bound.push([target, type, fn, o]);
  }

  private bindInput(canvas: HTMLCanvasElement) {
    canvas.style.touchAction = 'none';
    this.on_(window, 'keydown', ((e: KeyboardEvent) => {
      // the keys belong to the street only while the player walks on it: another screen or a sheet scrolls with them
      if (!this.active || this.paused || this.conv || !this.keysOn) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const key = keyOf(e);
      // on a button or a link the space bar is that control's own press
      if (key === ' ' && el?.closest?.('button, a, summary, [role="button"]')) return;
      this.keys.add(key);
      if (key === ' ' && !e.repeat) this.jump();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    }) as EventListener);
    this.on_(window, 'keyup', ((e: KeyboardEvent) => {
      this.keys.delete(keyOf(e));
    }) as EventListener);
    this.on_(window, 'blur', (() => this.keys.clear()) as EventListener);

    this.on_(canvas, 'pointerdown', ((e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false });
      if (this.pointers.size === 2) this.pinch = this.pinchDistance();
    }) as EventListener);
    this.on_(canvas, 'pointermove', ((e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 7) p.moved = true;
      if (this.conv) return;
      if (this.pointers.size === 2) {
        const d = this.pinchDistance();
        if (this.pinch > 0 && d > 0) this.dist = this.clampDist(this.dist * (this.pinch / d));
        this.pinch = d;
        return;
      }
      if (p.moved) {
        this.yaw -= dx * 0.0058;
        const [lo, hi] = this.pitchRange();
        this.pitch = clamp(this.pitch + dy * 0.0042, lo, hi);
        if (this.stage) this.yaw = clamp(this.yaw, -STAGE_YAW, STAGE_YAW);
      }
    }) as EventListener);
    const end = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      this.pinch = 0;
      if (!p || p.moved || this.conv || this.paused) return;
      if (performance.now() - p.t > 450) return;
      this.tap(e.clientX, e.clientY);
    };
    this.on_(canvas, 'pointerup', end as EventListener);
    this.on_(canvas, 'pointercancel', ((e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      this.pinch = 0;
    }) as EventListener);
    this.on_(canvas, 'wheel', ((e: WheelEvent) => {
      e.preventDefault();
      if (!this.conv) this.dist = this.clampDist(this.dist + e.deltaY * 0.008);
    }) as EventListener, { passive: false });
  }

  private clampDist(d: number) {
    const cam = this.stage?.def.camera;
    return clamp(d, cam?.minDist ?? 4, cam?.maxDist ?? 16);
  }
  private pitchRange(): [number, number] {
    const cam = this.stage?.def.camera;
    return [cam?.minPitch ?? 0.12, cam?.maxPitch ?? 1.3];
  }

  private pinchDistance() {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private tap(clientX: number, clientY: number) {
    const rect = this.opts.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const ray = this.raycaster.ray;

    // characters first
    const bodies: THREE.Object3D[] = this.actors().filter((n) => !n.hidden).map((n) => n.avatar.root); // a raycast ignores `visible`
    const hits = this.raycaster.intersectObjects(bodies, true);
    let nearestObj = Infinity;
    let npcHit: Npc | null = null;
    if (hits.length) {
      npcHit = this.actors().find((n) => {
        let o: THREE.Object3D | null = hits[0].object;
        while (o) {
          if (o === n.avatar.root) return true;
          o = o.parent;
        }
        return false;
      }) ?? null;
      nearestObj = hits[0].distance;
    }

    // then anything labelled in the city, or in the room: a room is full of small props side by side, so the pick the ray
    // passes closest to (relative to its size) wins there; on the street the nearest along the ray does
    let pickHit: { id: string; d: number } | null = null;
    let bestScore = Infinity;
    const v = new THREE.Vector3();
    const stagePicks = this.stage ? this.stage.handle.pickables.filter((p: StagePick) => !p.off) : null;
    for (const p of stagePicks ?? this.city.pickables) {
      const to = v.copy(p.pos).sub(ray.origin);
      const t = to.dot(ray.direction);
      if (t < 0 || t > 60) continue;
      const closest = ray.origin.clone().addScaledVector(ray.direction, t);
      const dist = closest.distanceTo(p.pos);
      const r = p.radius * 0.8 + t * 0.012; // a little forgiving at range, for fingers
      if (dist >= r) continue;
      if (stagePicks) {
        if (dist / r < bestScore) {
          bestScore = dist / r;
          pickHit = { id: p.id, d: t };
        }
      } else if (!pickHit || t < pickHit.d) pickHit = { id: p.id, d: t };
    }

    if (npcHit && (!pickHit || nearestObj < pickHit.d)) {
      const dir = this.playerPos.clone().sub(npcHit.home).setY(0);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      // in a room the range is long for the camera but the table is in the way: walk up to a talking distance
      const stop = npcHit.home.clone().addScaledVector(dir, this.stage ? Math.min(npcHit.radius * 0.6, 1.1) : npcHit.radius * 0.6);
      this.beginWalk(stop, false);
      if (this.stage) this.emit({ type: 'pick', id: `host:${npcHit.id}`, x: clientX - rect.left, y: clientY - rect.top });
      return;
    }
    if (pickHit) {
      this.emit({ type: 'pick', id: pickHit.id, x: clientX - rect.left, y: clientY - rect.top });
      return;
    }
    const floor = this.stage ? this.stage.def.floor.step / 2 : 0;
    const t = (floor - ray.origin.y) / ray.direction.y;
    if (t > 0 && t < 120) {
      const g = ray.origin.clone().addScaledVector(ray.direction, t);
      g.y = 0;
      this.resolveBounds(g);
      this.beginWalk(g, false);
    }
  }

  private inputVector(): THREE.Vector2 {
    const v = new THREE.Vector2(this.stick.x, this.stick.y);
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) v.y += 1;
    if (k.has('s') || k.has('arrowdown')) v.y -= 1;
    if (k.has('d') || k.has('arrowright')) v.x += 1;
    if (k.has('a') || k.has('arrowleft')) v.x -= 1;
    if (v.length() > 1) v.normalize();
    return v;
  }

  private step(dt: number) {
    if (!this.paused) this.time += dt;
    const t = this.time;

    if (!this.paused) {
      this.updatePlayer(dt);
      if (this.stage) this.updateNpcs(this.stage.npcs, dt, t);
      else {
        this.updateNpcs(this.npcs, dt, t);
        this.updateWalkers(dt);
      }
    }
    // the other players keep moving while this one talks or reads a panel
    this.remotes.update(dt, performance.now(), this.place(), this.time);
    this.updateOwnSay();
    // a walk ended this frame, or by a call since the last one (the stick, a conversation, a teleport): say so
    this.settleWalk();
    this.updateFestival(dt, t);
    this.updateCamera(dt);

    // keep the sun's shadow window on the player
    const snap = 2;
    const sx = Math.round(this.playerPos.x / snap) * snap;
    const sz = Math.round(this.playerPos.z / snap) * snap;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx, 0, sz).addScaledVector(this.lighting.lightDir, 70);
    this.sun.target.updateMatrixWorld();

    if (this.stage) this.stage.handle.update?.(this.paused ? 0 : dt, t);
    else this.city.update(this.paused ? 0 : dt, t, this.playerPos);
    this.updateSparkles(t);
    this.updateMarker(dt, t);
  }

  private updatePlayer(dt: number) {
    const conv = this.conv;
    const input = this.inputVector();
    let wish = new THREE.Vector3();
    const mult = this.moveMult;
    let speed = (this.keys.has('shift') ? RUN_SPEED : WALK_SPEED) * Math.min(1, input.length() * 1.15) * mult;

    if (!conv) {
      if (input.lengthSq() > 0.01) {
        this.moveTarget = null;
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        // the direction only: how far the stick is pushed is already in `speed` (scaled twice, a half-pushed stick walked at a quarter
        // of the speed and a relaxed thumb made the player crawl, as if something held it back)
        wish.set(fx * input.y + -fz * input.x, 0, fz * input.y + fx * input.x).normalize();
      } else if (this.moveTarget) {
        // the stop distance and the slow-down ramp scale with the boost, or a fast ride would overshoot the target
        const reach = Math.max(1, mult);
        // a turning point counts as passed a little before it is reached, so the corner is rounded instead of stopped at
        while (this.route.length && Math.hypot(this.route[0].x - this.playerPos.x, this.route[0].z - this.playerPos.z) < 0.45 * reach) this.route.shift();
        const aim = this.route[0] ?? this.moveTarget;
        const to = aim.clone().sub(this.playerPos).setY(0);
        const d = to.length();
        const end = this.route.length ? Infinity : d;
        if (end < 0.25 * reach) {
          this.moveTarget = null;
          if (this.walk) this.walk.end = 'arrive';
        } else {
          wish.copy(to).divideScalar(Math.max(d, 1e-6));
          speed = WALK_SPEED * 1.15 * Math.min(1, end / (0.6 * reach) + 0.35) * mult;
        }
      }
    }

    if (this.ritualHold > 0 && wish.lengthSq() > 0) this.ritualHold = 0; // walking away ends the shrine's ritual shot
    const targetVel = wish.multiplyScalar(speed);
    this.vel.x = damp(this.vel.x, targetVel.x, 14, dt);
    this.vel.z = damp(this.vel.z, targetVel.z, 14, dt);
    const before = this.playerPos.clone();
    // sub-steps of at most MAX_STEP metres (a boosted frame cannot jump through a thin collider), sliding along what is in the way and
    // slipping round the end of a stool or a planter that the step ran into head-on
    if (this.stage) moveCircle(this.playerPos, this.vel.x * dt, this.vel.z * dt, PLAYER_RADIUS, this.stage.colliders, this.stage.def.bounds, MAX_STEP, this.slide);
    else moveCircle(this.playerPos, this.vel.x * dt, this.vel.z * dt, PLAYER_RADIUS, this.city.colliders, this.district.bounds, MAX_STEP, this.slide);
    const moved = this.playerPos.distanceTo(before) / Math.max(dt, 1e-4);

    if (this.moveTarget) {
      this.moveTimer += dt;
      // pushing without getting anywhere for 0.6 s: plan again from here (something moved, or a corner was cut); twice is enough
      this.stuckTime = wish.lengthSq() > 0.01 && moved < 0.4 ? this.stuckTime + dt : 0;
      if (this.stuckTime > 0.6) {
        this.stuckTime = 0;
        const w = this.walk;
        if (w && w.replans < 2) {
          w.replans++;
          this.planWalk(w.goal);
        } else {
          this.moveTarget = null;
          if (w) w.end = 'blocked';
        }
      }
    }

    if (conv) {
      const dx = conv.npc.home.x - this.playerPos.x;
      const dz = conv.npc.home.z - this.playerPos.z;
      const want = Math.atan2(dx, dz);
      this.playerHeading += angleDiff(this.playerHeading, want) * (1 - Math.exp(-8 * dt));
    } else if (moved > 0.3) {
      // the way the player actually went (along a wall, round a stool), not only the way the stick points
      const want = Math.atan2(this.playerPos.x - before.x, this.playerPos.z - before.z);
      this.playerHeading += angleDiff(this.playerHeading, want) * (1 - Math.exp(-12 * dt));
    }

    if (this.stage) this.playerPos.y = damp(this.playerPos.y, stageFloorY(this.stage.def, this.playerPos.x, this.playerPos.z), 20, dt);
    this.air = this.jumper.step(dt);
    this.player.root.position.copy(this.playerPos).y += this.air;
    this.player.root.rotation.y = this.playerHeading;
    if (this.rideMesh) {
      this.rideMesh.position.copy(this.playerPos).y += this.air;
      this.rideMesh.rotation.y = this.playerHeading;
    }
    this.player.setAir(this.air);
    this.player.setWalking(conv ? 0 : moved);
    this.player.update(dt, this.time);

    if (conv) {
      conv.t += dt;
      if (!conv.playerBowed && conv.t > 0.7) {
        conv.playerBowed = true;
        this.player.bow();
      }
    }
    this.updateNearby();
    if (this.stage) this.updateStageExit();
    else this.updateSpots();
  }

  /** emits `stage` / 'leave' once when the player walks into the door strip; it re-arms when they step out of it */
  private updateStageExit() {
    const st = this.stage!;
    const inside = inRect(st.def.exit, this.playerPos.x, this.playerPos.z);
    if (inside && !st.inExit) {
      st.inExit = true;
      this.emit({ type: 'stage', phase: 'leave', id: st.def.id });
    } else if (!inside) st.inExit = false;
  }

  /** emits `spot` once when the player enters a spot circle; it re-arms after they walk out */
  private updateSpots() {
    const spots = this.district.spots;
    for (const s of spots) {
      if (this.inSpots.has(s.id) && Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z) > s.r + SPOT_EXIT_MARGIN) this.inSpots.delete(s.id);
    }
    for (const s of spotsAt(this.playerPos.x, this.playerPos.z, spots)) {
      if (this.inSpots.has(s.id)) continue;
      this.inSpots.add(s.id);
      this.emit({ type: 'spot', id: s.id });
    }
  }

  /**
   * Puts the festival's colliders, picks, occluders and minimap rects into the city's lists while it is on (the minimap
   * keeps a reference to `mapRects()`, so it sees them appear), and the festival people at their spots.
   */
  private syncFestival() {
    const def = this.district.festival;
    const on = this.festivalTarget === 1 && !!this.festivalScenery && !!def;
    const c = this.city;
    if (on && !this.festivalAdded) {
      this.festivalAdded = def.extras();
      c.colliders.push(...this.festivalAdded.colliders);
      c.occluders.push(...this.festivalAdded.occluders);
      c.pickables.push(...this.festivalAdded.picks);
      c.mapRects.push(...this.festivalAdded.mapRects);
    } else if (!on && this.festivalAdded) {
      const a = this.festivalAdded;
      const drop = <T,>(list: T[], gone: readonly T[]) => {
        for (const g of gone) {
          const i = list.indexOf(g);
          if (i >= 0) list.splice(i, 1);
        }
      };
      drop(c.colliders, a.colliders);
      drop(c.occluders, a.occluders);
      drop(c.pickables, a.picks);
      drop(c.mapRects, a.mapRects);
      this.festivalAdded = null;
    }

    // who stands where: the hosts at their own places (Tokyo: Kenji at his stall, Hanako by the stage), the other guests in order
    const want = new Map<string, FestivalSpot>();
    if (on) {
      for (const id of def.always ?? []) want.set(id, def.hosts[id]!);
      let i = 0;
      for (const id of this.festivalGuests) {
        if (want.has(id)) continue;
        const own = def.hosts[id];
        if (own) want.set(id, own);
        else if (i < def.guests.length) want.set(id, def.guests[i++]!);
      }
    }
    this.showWalkers(!this.stage);
    // the friend who walks the player through the shrine's wish stands by the shrine (festival or not)
    if (this.shrineGuest && !want.has(this.shrineGuest)) want.set(this.shrineGuest, SHRINE.guest);
    if (this.karaokeGuest && !want.has(this.karaokeGuest)) want.set(this.karaokeGuest, KARAOKE.guest);
    for (const n of this.npcs) {
      // nobody leaves in the middle of a conversation: `exitConversation` comes back here
      if (this.conv?.npc === n) continue;
      const spot = want.get(n.id);
      const saved = this.festivalMoved.get(n.id);
      if (spot) {
        if (!saved) this.festivalMoved.set(n.id, { home: n.home.clone(), face: n.face, radius: n.radius, shop: n.shop });
        n.home.set(spot.x, spot.y ?? 0, spot.z);
        n.face = n.facing = spot.face;
        n.radius = FESTIVAL_TALK_RADIUS;
        // at the festival nobody is behind a shutter
        n.shop = null;
        if (n.hidden) {
          n.hidden = false;
          this.refreshBadge(n);
        }
      } else if (saved) {
        this.festivalMoved.delete(n.id);
        n.home.copy(saved.home);
        n.face = n.facing = saved.face;
        n.radius = saved.radius;
        n.shop = saved.shop;
      } else continue;
      n.avatar.root.position.copy(n.home);
      n.avatar.root.rotation.y = n.face;
      n.avatar.root.visible = !this.stage;
      if (!spot && n.shop) this.syncShop(n.shop);
    }
    this.updateNearby();
  }

  /** the passers-by, without those whose way leads through the festival while it is on */
  private showWalkers(out: boolean) {
    const clear = this.festivalTarget === 1 ? this.district.festival?.clear : undefined;
    for (const w of this.walkers) w.avatar.root.visible = out && !(clear && routeCrosses(w.points, clear));
  }

  private updateFestival(dt: number, t: number) {
    if (this.festivalBlend !== this.festivalTarget) {
      const k = dt / FESTIVAL_FADE_S;
      this.festivalBlend = this.festivalTarget > this.festivalBlend ? Math.min(this.festivalTarget, this.festivalBlend + k) : Math.max(this.festivalTarget, this.festivalBlend - k);
      this.applyLighting();
    }
    if (this.festivalScenery?.group.visible) this.festivalScenery.update?.(dt, t, this.playerPos);
    // the camera tilts up to the fireworks (the shells sit above the HUD's band of sky otherwise), and back down after
    const lift = this.festivalScenery?.fireworksOn() && !this.conv && !this.stage ? 1 : 0;
    this.fireworksLift += (lift - this.fireworksLift) * (1 - Math.exp(-2.5 * dt));
    if (Math.abs(lift - this.fireworksLift) < 1e-3) this.fireworksLift = lift;
  }

  private updateNearby() {
    let best: Npc | null = null;
    let bd = Infinity;
    for (const n of this.actors()) {
      if (n.hidden) continue;
      const d = Math.hypot(n.home.x - this.playerPos.x, n.home.z - this.playerPos.z);
      if (d < n.radius && d < bd) {
        best = n;
        bd = d;
      }
    }
    const id = this.conv ? this.conv.npc.id : best?.id ?? null;
    if (id !== this.nearbyId) {
      this.nearbyId = id;
      this.emit({ type: 'nearby', id });
    }
  }

  private updateNpcs(list: readonly Npc[], dt: number, t: number) {
    const eye = new THREE.Vector3(this.playerPos.x, 1.5 + this.playerPos.y, this.playerPos.z);
    for (const n of list) {
      const dx = this.playerPos.x - n.home.x;
      const dz = this.playerPos.z - n.home.z;
      const d = Math.hypot(dx, dz);
      if (n.hidden) {
        // a closed shop: only the padlock bubble over the door
        n.label.visible = false;
        n.badge.visible = !this.conv && !this.beatOn && d < 45;
        n.badge.position.set(n.home.x, 2.62 + n.home.y, n.home.z);
        const cd = this.camera.position.distanceTo(n.badge.position);
        n.badge.scale.setScalar(clamp(0.5 + cd * 0.075, 0.7, 1.6));
        continue;
      }
      const talking = this.conv?.npc === n;
      // face the learner during a conversation, otherwise drift back to the home pose
      const targetFace = talking || (d < 6 && (n.kind === 'lesson' || n.greets)) ? Math.atan2(dx, dz) : n.face;
      n.facing += angleDiff(n.facing, targetFace) * (1 - Math.exp(-5 * dt));
      n.avatar.root.rotation.y = n.facing;
      n.avatar.lookToward(d < 9 || talking ? eye : null);
      n.avatar.update(dt, t);
      const near = d < 14;
      n.label.visible = near && !this.conv && !this.beatOn;
      n.badge.visible = n.badgeKind !== 'none' && !this.conv && !this.beatOn && d < 45;
      const bob = Math.sin(t * 2.4 + n.home.x) * 0.07;
      n.badge.position.set(n.home.x, 2.62 * n.h + n.home.y + bob, n.home.z);
      n.label.position.set(n.home.x, 2.24 * n.h + n.home.y, n.home.z);
      // sprites are sized in metres, so scale them with camera distance to keep a steady size on screen
      const cd = this.camera.position.distanceTo(n.label.position);
      n.badge.scale.setScalar(clamp(0.5 + cd * 0.075, 0.7, 1.6));
      const k = clamp(cd / 10, 0.45, 1.5);
      n.label.scale.set(1.9 * k, 0.48 * k, 1);
    }
  }

  private updateWalkers(dt: number) {
    for (const w of this.walkers) {
      const p = w.avatar.root.position;
      const target = w.points[w.index];
      const to = target.clone().sub(p);
      const d = to.length();
      if (d < 0.25) {
        w.index++;
        if (w.index >= w.points.length) {
          if (w.loop) w.index = 1;
          else {
            p.copy(w.points[0]);
            w.index = 1;
          }
        }
      } else {
        to.divideScalar(d);
        p.addScaledVector(to, w.speed * dt);
        w.avatar.root.rotation.y += angleDiff(w.avatar.root.rotation.y, Math.atan2(to.x, to.z)) * (1 - Math.exp(-6 * dt));
      }
      w.avatar.setWalking(w.speed * 1.6);
      w.avatar.update(dt, this.time);
    }
  }

  private updateSparkles(t: number) {
    const list = this.stage ? this.stage.sparkles : this.sparkles;
    const off = this.stage ? new Set(this.stage.handle.pickables.filter((p: StagePick) => p.off).map((p) => p.id)) : null;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const d = Math.hypot(s.sprite.position.x - this.playerPos.x, s.sprite.position.z - this.playerPos.z);
      const cd = this.camera.position.distanceTo(s.sprite.position);
      // hidden once found, when far away, during conversations, or when it would fill the lens
      // a closed door has no sparkle either (its sign is dimmed): the learner is not invited to something they cannot do yet
      const closedDoor = s.id.startsWith('door:') && !this.doorOpen.has(s.id);
      const show = !this.discovered.has(s.id) && d < 17 && !this.conv && cd > (this.stage ? 1.6 : 2.6) && !closedDoor && !off?.has(s.id) && !s.id.startsWith('slot:');
      s.sprite.visible = show;
      if (show) {
        const size = clamp(cd * 0.05, 0.22, 0.46) * (0.92 + 0.08 * Math.sin(t * 3 + i));
        s.sprite.scale.set(size, size, 1);
        s.sprite.position.y = s.base + Math.sin(t * 2 + i) * 0.08;
      }
    }
  }

  private updateMarker(dt: number, t: number) {
    const m = this.marker;
    if (this.moveTarget && !this.conv) {
      m.visible = true;
      m.position.set(this.moveTarget.x, 0.06 + (this.stage ? stageFloorY(this.stage.def, this.moveTarget.x, this.moveTarget.z) : 0), this.moveTarget.z);
      const s = 1 + Math.sin(t * 7) * 0.12;
      m.scale.set(s, 1, s);
    } else {
      m.visible = false;
    }
    void dt;
  }

  // ---------------- collisions ----------------

  private resolveBounds(p: THREE.Vector3) {
    clampToBounds(p, this.stage ? this.stage.def.bounds : this.district.bounds);
  }

  private resolveCollisions(p: THREE.Vector3) {
    if (this.stage) resolveCircle(p, PLAYER_RADIUS, this.stage.colliders, this.stage.def.bounds);
    else resolveCircle(p, PLAYER_RADIUS, this.city.colliders, this.district.bounds);
  }

  // ---------------- camera ----------------

  private applyViewOffset() {
    // a conversation's subject sits in what the chat panel leaves free; the shrine ritual's above the app's taller ritual sheet; the fireworks above the
    // card of the beat they belong to (it covers the lower third: they burst behind it otherwise)
    const talk = this.convBlend * (0.5 - this.convAt.y);
    const other = Math.max(this.ritualBlend * 0.25, this.fireworksLift * 0.2);
    const up = (other > 0 ? Math.max(talk, other) : talk) * this.height;
    const left = this.convBlend * (0.5 - this.convAt.x) * this.width;
    if (Math.abs(up) > 0.5 || Math.abs(left) > 0.5) this.camera.setViewOffset(this.width, this.height, left, up, this.width, this.height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  private followPose(out: { pos: THREE.Vector3; look: THREE.Vector3 }) {
    // in a room the camera looks between the player and the middle of the room, so the whole room stays in a narrow phone view
    const target = this.stage
      ? new THREE.Vector3(this.playerPos.x * 0.4, 1.3 + this.playerPos.y, this.playerPos.z * 0.6 - 0.15)
      : new THREE.Vector3(this.playerPos.x, 1.35 + this.playerPos.y, this.playerPos.z);
    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    let d = this.dist;
    // keep the camera out of buildings and trunks
    d = Math.min(d, this.clipDistance(target, dir, d));
    out.pos.copy(target).addScaledVector(dir, d);
    out.pos.y = Math.max(out.pos.y, 0.7);
    out.look.copy(target);
    if (this.fireworksLift > 0) out.look.y += FIREWORKS_LOOK_UP * this.fireworksLift;
  }

  private clipDistance(origin: THREE.Vector3, dir: THREE.Vector3, maxD: number) {
    // a room has no occluders: its walls are one-sided, so the camera sees through them from outside
    return clipDistance(origin, dir, maxD, this.stage ? [] : this.city.occluders);
  }

  /** Over-the-shoulder framing: pick whichever side of the learner has a clear line of sight. */
  private convPose(out: { pos: THREE.Vector3; look: THREE.Vector3 }, npc: Npc) {
    const d = new THREE.Vector3(npc.home.x - this.playerPos.x, 0, npc.home.z - this.playerPos.z);
    const len = Math.max(0.5, d.length());
    d.divideScalar(len);
    const side = new THREE.Vector3(-d.z, 0, d.x);
    if (this.stage) return this.stageConvPose(out, npc, d, side);
    const eye = new THREE.Vector3(this.playerPos.x, 1.6 + this.playerPos.y, this.playerPos.z);
    let bestPos: THREE.Vector3 | null = null;
    let bestClear = -1;
    // in a room the over-the-shoulder camera stands further back and higher, so the host and the furniture round them read
    const back = this.stage ? 4.2 : 3.3;
    const sideK = this.stage ? 1.7 : 1.5;
    for (const sgn of [1, -1]) {
      const cand = eye.clone().addScaledVector(d, -back).addScaledVector(side, sideK * sgn);
      cand.y = this.stage ? 2.5 + this.playerPos.y : 1.95;
      const dir = cand.clone().sub(eye);
      const full = dir.length();
      dir.divideScalar(full);
      const clear = clipDistance(eye, dir, full, this.stage ? [] : this.city.occluders, 0.35, 1.6);
      if (clear > bestClear + 0.01 || (sgn === 1 && bestClear < 0)) {
        bestClear = clear;
        bestPos = eye.clone().addScaledVector(dir, Math.max(1.4, clear));
      }
    }
    out.pos.copy(bestPos!);
    out.look.set(this.playerPos.x, 1.35, this.playerPos.z).lerp(new THREE.Vector3(npc.home.x, 1.42 + npc.home.y, npc.home.z), 0.82);
  }

  /**
   * A conversation in a room: both people in one mid shot from the open front of the dollhouse (a 3/4 view from the side
   * nearer the middle of the room), instead of the street's over-the-shoulder shot, which needs more space than a room has.
   */
  private stageConvPose(out: { pos: THREE.Vector3; look: THREE.Vector3 }, npc: Npc, d: THREE.Vector3, side: THREE.Vector3) {
    const p = this.playerPos;
    const mid = new THREE.Vector3((p.x + npc.home.x) / 2, Math.max(p.y, npc.home.y) + 1.1, (p.z + npc.home.z) / 2);
    const R = this.camera.aspect < 1 ? 5.4 : 4.6;
    let best: THREE.Vector3 | null = null;
    let bestScore = -Infinity;
    for (const sgn of [1, -1]) {
      const dir = side.clone().multiplyScalar(0.55 * sgn).addScaledVector(d, -0.8).normalize();
      const cand = mid.clone().addScaledVector(dir, R);
      cand.y = mid.y + 1.6;
      const score = dir.z * 10 - Math.abs(cand.x); // the open front first, then the side nearer the middle of the room
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    out.pos.copy(best!);
    out.look.copy(mid);
  }

  private snapCamera() {
    const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    this.followPose(pose);
    this.camPos.copy(pose.pos);
    this.camLook.copy(pose.look);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateCamera(dt: number) {
    // follow mode drifts behind the player slowly when walking with the stick
    const follow = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    this.followPose(follow);
    let pos = follow.pos;
    let look = follow.look;

    const target = this.conv ? 1 : 0;
    this.convBlend = clamp(this.convBlend + (target - this.convBlend) * (1 - Math.exp(-4.2 * dt)), 0, 1);
    if (Math.abs(this.convBlend - target) < 0.002) this.convBlend = target;
    // (a phone that is turned while they talk: the picture slides over; before a conversation there is nothing to slide)
    const settle = this.convBlend < 0.01 ? 1 : 1 - Math.exp(-7 * dt);
    this.convAt.x += (this.convAim.x - this.convAt.x) * settle;
    this.convAt.y += (this.convAim.y - this.convAt.y) * settle;
    if (this.convBlend > 0.001 && (this.conv || this.convBlend > 0.01)) {
      const npc = this.conv?.npc ?? this.actors().find((n) => n.id === this.nearbyId) ?? this.actors()[0];
      const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
      this.convPose(pose, npc);
      const k = easeInOut(this.convBlend);
      pos = follow.pos.clone().lerp(pose.pos, k);
      look = follow.look.clone().lerp(pose.look, k);
    }
    // the shrine's ritual shot: the player, the box and the bell from the path side (the app's panel covers the lower part)
    if (this.ritualHold > 0) this.ritualHold = Math.max(0, this.ritualHold - dt);
    const ritual = this.ritualHold > 0 && !this.conv && !this.stage ? 1 : 0;
    this.ritualBlend = clamp(this.ritualBlend + (ritual - this.ritualBlend) * (1 - Math.exp(-4.2 * dt)), 0, 1);
    if (Math.abs(this.ritualBlend - ritual) < 0.002) this.ritualBlend = ritual;
    if (this.ritualBlend > 0.001) {
      const st = SHRINE.stand;
      const portrait = this.camera.aspect < 1;
      const at = new THREE.Vector3(st.x + Math.sin(st.heading) * 0.45, 1.2, st.z);
      const from = at.clone().add(portrait ? new THREE.Vector3(2.6, 1.15, 4.3) : new THREE.Vector3(2.2, 1.0, 3.6));
      const k = easeInOut(this.ritualBlend);
      pos = pos.clone().lerp(from, k);
      look = look.clone().lerp(at, k);
    }
    const rate = this.conv || this.convBlend > 0.01 ? 7 : 22;
    this.camPos.x = damp(this.camPos.x, pos.x, rate, dt);
    this.camPos.y = damp(this.camPos.y, pos.y, rate, dt);
    this.camPos.z = damp(this.camPos.z, pos.z, rate, dt);
    this.camLook.x = damp(this.camLook.x, look.x, rate, dt);
    this.camLook.y = damp(this.camLook.y, look.y, rate, dt);
    this.camLook.z = damp(this.camLook.z, look.z, rate, dt);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    // telephoto during conversations keeps the character large and the background calm
    const convFov = this.stage ? (this.camera.aspect >= 1 ? 42 : 52) : this.camera.aspect >= 1 ? 36 : 40;
    this.camera.fov = this.baseFov + (convFov - this.baseFov) * easeInOut(this.convBlend);
    this.applyViewOffset();
    this.updateFades(dt);
  }

  /**
   * Fades what stands between the camera and the player (the park gate's torii, lanterns, lamp and nearest trees: city.ts `Fade`)
   * to a ghost, and back once it is out of the way. The view is tested at the feet, the chest and the head.
   */
  private updateFades(dt: number) {
    const fades = this.stage ? null : this.city.fades;
    if (!fades?.length) return;
    const cam = this.camera.position;
    const k = 1 - Math.exp(-FADE_RATE * dt);
    for (const f of fades) {
      let target = 1;
      // only parts near the player can be in the way (the camera is never more than ~12 m off)
      if (f.box.distanceToPoint(this.playerPos) < 16) {
        fadeBox.copy(f.box).expandByScalar(FADE_MARGIN);
        for (const h of FADE_SIGHT_HEIGHTS) {
          fadeEye.set(this.playerPos.x, this.playerPos.y + h, this.playerPos.z);
          const len = fadeEye.distanceTo(cam);
          fadeRay.set(cam, fadeEye.sub(cam).divideScalar(Math.max(len, 1e-6)));
          const hit = fadeRay.intersectBox(fadeBox, fadeHit);
          if (hit && cam.distanceTo(hit) < len - 0.2) {
            target = FADE_OPACITY;
            break;
          }
        }
      }
      if (f.opacity === target) continue;
      f.opacity += (target - f.opacity) * k;
      if (Math.abs(f.opacity - target) < 0.01) f.opacity = target;
      for (const m of f.materials) {
        m.opacity = f.opacity;
        // a ghost does not hide what is behind it; solid again, it writes depth like everything else
        m.depthWrite = f.opacity > 0.97;
      }
    }
  }

  /**
   * 'auto' drops to light graphics when frames run slow for about two seconds (at 15 fps that is 30 frames, not the 8 s that 120 frames
   * took). A single long frame (a stall, a tab coming back) is not slowness and is left out.
   */
  private watchPerformance(dt: number) {
    if (!this.auto || this.quality === 'low' || !(dt > 0) || dt > 0.25) return;
    this.frames++;
    this.frameAcc += dt;
    if (this.frameAcc >= 2 && this.frames >= 20) {
      const avg = this.frameAcc / this.frames;
      this.frames = 0;
      this.frameAcc = 0;
      if (avg > 0.034) this.setQuality('low');
    }
  }

  /**
   * Compiles the shaders of everything under `root` (the town, a room, the festival) and uploads its textures now, so the first look at a
   * new spot does not stall a frame (a shader is otherwise compiled the first time its object comes into view: a visible hitch on a phone).
   */
  private warmUp(root: THREE.Object3D = this.scene) {
    const was = root.visible;
    root.visible = true;
    try {
      this.renderer.compile(root, this.camera, root === this.scene ? null : this.scene);
      const seen = new Set<THREE.Texture>();
      root.traverseVisible((o) => {
        const m = (o as THREE.Mesh).material;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !seen.has(v)) seen.add(v);
        }
      });
      for (const tex of seen) this.renderer.initTexture(tex);
      // one draw of everything with view culling off uploads every shape's buffers now (a shape is otherwise uploaded the first time it
      // comes into view: the hitch at the far ends of the street and in the park)
      const culled: THREE.Object3D[] = [];
      root.traverse((o) => {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          culled.push(o);
        }
      });
      // drawn to the screen itself (the next frame paints over it): the same shaders and draw states as play, so the driver's own
      // first-use work for each state happens here too
      try {
        this.renderer.render(this.scene, this.camera);
      } finally {
        for (const o of culled) o.frustumCulled = true;
      }
    } catch {
      /* a context without compile support: shaders compile on first use as before */
    } finally {
      root.visible = was;
    }
  }
}
