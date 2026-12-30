// The shared world's relay (api/_lib/worldhub.ts), its protocol checks (worldproto.ts) and the app's connection (src/net/sharedSession.ts),
// with fake sockets and a fake clock. The browser test with two independent browsers is tools/e2e/game/shared-world.mjs.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import vercel from '../../../vercel.json';
import { ROLL_CALL_MAX_MS, ROLL_CALL_MS, createHub, type Bus, type BusMsg, type Sock } from '../../../api/_lib/worldhub';
import { redisBus, redisErrorText, redisState } from '../../../api/_lib/worldbus';
import {
  AWAY_GRACE_MS,
  CHAT_MAX,
  CONNECTION_LIMIT_S,
  NAME_MAX,
  ROOM_MAX,
  WORLD_PROTO,
  cleanName,
  cleanPose,
  cleanRoomCode,
  cleanText,
  newRoomCode,
  parseClientMsg,
  renewAfterMs,
  type ServerMsg,
} from '../../../api/_lib/worldproto';
import { HEAR_FULL_M, HEAR_NONE_M, apart, hearOf, hearing, towards } from '../src/net/hearing';
import { MEANING, SAID, meaningOf, quickPhrases } from '../src/net/quickPhrases';
import { attachSharedWorld, setSocketFactory, useShared, voiceStats, type SharedWorldView } from '../src/net/shared';
import { SharedSession, type WsLike } from '../src/net/sharedSession';
import { VoiceMesh } from '../src/net/voice';
import { VoicePlayer } from '../src/net/voicePlayer';

const pose = (x = 0, z = 0, place = 'tokyo') => ({ x, z, h: 0, m: 0, place });
const ROOM = 'abcdefghjk';
const OTHER = 'mnpqrstuvw';

class FakeSock implements Sock {
  got: ServerMsg[] = [];
  closed: { code?: number; reason?: string } | null = null;
  send(data: string) {
    this.got.push(JSON.parse(data));
  }
  close(code?: number, reason?: string) {
    this.closed = { code, reason };
  }
  of<T extends ServerMsg['t']>(t: T) {
    return this.got.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t);
  }
  clear() {
    this.got = [];
  }
}

/** a clock with one-time timers; relay instances that talk to each other share one */
function fakeClock() {
  let t = 1_000_000;
  let timers: { at: number; fn: () => void }[] = [];
  return {
    now: () => t,
    later: (fn: () => void, ms: number) => void timers.push({ at: t + ms, fn }),
    advance: (ms: number) => {
      const end = t + ms;
      for (;;) {
        const next = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        timers = timers.filter((x) => x !== next);
        t = Math.max(t, next.at);
        next.fn();
      }
      t = end;
    },
  };
}

/** the browser's WebSocket as the app sees it; the test plays the relay */
class FakeWs implements WsLike {
  static all: FakeWs[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor(public url: string) {
    FakeWs.all.push(this);
  }
  send(d: string) {
    this.sent.push(JSON.parse(d));
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  recv(m: object) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
  drop(code = 1006) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  of(t: string) {
    return this.sent.filter((m) => m.t === t);
  }
}
const welcome = (more: object = {}) => ({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false, ...more });

function setup(opts: { bus?: Bus; inst?: string; clock?: ReturnType<typeof fakeClock>; renewMs?: number } = {}) {
  const clock = opts.clock ?? fakeClock();
  const { now, later, advance } = clock;
  const id = (() => {
    let n = 0;
    return () => `${opts.inst ?? ''}line${++n}`;
  })();
  const hub = createHub({ now, later, bus: opts.bus, inst: opts.inst, id, renewMs: opts.renewMs });
  const join = (pid: string, room = ROOM, name = pid, at = pose(), more: object = {}) => {
    const sock = new FakeSock();
    const conn = hub.connect(sock);
    conn.message(JSON.stringify({ t: 'hello', v: WORLD_PROTO, room, pid, name, look: { top: '#123456' }, pose: at, ...more }));
    return { sock, conn, send: (m: object) => conn.message(JSON.stringify(m)) };
  };
  return { hub, join, advance, now };
}

describe('the protocol checks what clients send', () => {
  it('room codes: 10 unambiguous letters, forgiving of case, spaces and dashes', () => {
    const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => i * 37);
    const code = newRoomCode(bytes);
    expect(code).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
    expect(cleanRoomCode(code.toUpperCase().replace(/(.{5})/, '$1-'))).toBe(code);
    expect(cleanRoomCode('abc')).toBeNull();
    expect(cleanRoomCode('abcdefghil')).toBeNull(); // i and l are not in the alphabet
  });

  it('names and chat lines lose control characters, bidi overrides and zero-width marks, and are cut to size', () => {
    expect(cleanName('  Ali\u202e evil \u200b ')).toBe('Ali evil');
    expect(cleanName('x'.repeat(100))).toHaveLength(NAME_MAX);
    expect(cleanName('\u0000\u0007')).toBe('');
    expect(cleanText('hello\nthere\t!')).toBe('hello there !');
    expect([...cleanText('あ'.repeat(400))]).toHaveLength(CHAT_MAX);
    expect(cleanName('علي')).toBe('علي');
  });

  it('a position stays inside the world and in a known form', () => {
    expect(cleanPose({ x: 1.234567, z: -2, h: 3, m: 4.1, place: 'tokyo/cafe' })).toEqual({ x: 1.23, z: -2, h: 3, m: 4.1, place: 'tokyo/cafe' });
    expect(cleanPose({ x: 1e9, z: 0, h: 0, m: 0, place: 'tokyo' })).toBeNull();
    expect(cleanPose({ x: 0, z: 0, h: 0, m: 0, place: '../etc' })).toBeNull();
    expect(cleanPose({ x: NaN, z: 0, h: 0, m: 0, place: 'tokyo' })).toBeNull();
  });

  it('rejects malformed and oversized frames', () => {
    expect(parseClientMsg('not json')).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: 'nope' }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: 'chat', text: '   ' }))).toBeNull();
    expect(parseClientMsg('x'.repeat(20_000))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: 'rtc', to: 'abcdefgh12', d: 'x'.repeat(13_000) }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: 'hello', v: 1, room: ROOM, pid: 'abcdefgh12', name: 'A', pose: pose() }))).toMatchObject({ t: 'hello', look: null });
  });
});

describe('the relay', () => {
  it('two players in one room see each other, their moves and their chat; the sender is not echoed its own position', () => {
    const { join } = setup();
    const a = join('playeraaaa', ROOM, 'Ali', pose(1, 2));
    expect(a.sock.of('welcome')[0]).toMatchObject({ you: 'playeraaaa', members: [], chat: [] });
    const b = join('playerbbbb', ROOM, 'Ibrahim', pose(3, 4));
    expect(b.sock.of('welcome')[0].members).toMatchObject([{ pid: 'playeraaaa', name: 'Ali', x: 1, z: 2, away: false }]);
    expect(a.sock.of('join')[0].m).toMatchObject({ pid: 'playerbbbb', name: 'Ibrahim', x: 3, z: 4 });
    a.sock.clear();
    b.sock.clear();
    b.send({ t: 's', x: 2.5, z: 4, h: 1.57, m: 4.1, place: 'tokyo' });
    expect(a.sock.of('s')).toEqual([{ t: 's', pid: 'playerbbbb', x: 2.5, z: 4, h: 1.57, m: 4.1, place: 'tokyo' }]);
    expect(b.sock.of('s')).toEqual([]);
    a.send({ t: 'chat', text: 'こんにちは！' });
    for (const s of [a.sock, b.sock]) expect(s.of('chat')[0].line).toMatchObject({ pid: 'playeraaaa', name: 'Ali', text: 'こんにちは！' });
  });

  it('passes on how many jumps a player has made, and nothing at all for an app that cannot jump yet', () => {
    expect(cleanPose({ ...pose(), j: 3.7 })).toMatchObject({ j: 3 });
    expect(cleanPose({ ...pose(), j: 'x' })).toEqual(pose());
    expect(cleanPose({ ...pose(), j: -1 })).toEqual(pose());
    const { join } = setup();
    const a = join('playeraaaa', ROOM, 'Ali', { ...pose(1, 2), j: 4 } as ReturnType<typeof pose>);
    const b = join('playerbbbb', ROOM, 'Ibrahim', pose(3, 4));
    expect(b.sock.of('welcome')[0].members[0]).toMatchObject({ pid: 'playeraaaa', j: 4 });
    expect(a.sock.of('join')[0].m).not.toHaveProperty('j');
    a.send({ t: 's', ...pose(1, 2), j: 5 });
    b.send({ t: 's', ...pose(3, 4) });
    expect(b.sock.of('s')).toEqual([{ t: 's', pid: 'playeraaaa', ...pose(1, 2), j: 5 }]);
    expect(a.sock.of('s')).toEqual([{ t: 's', pid: 'playerbbbb', ...pose(3, 4) }]);
  });

  it('keeps rooms apart: nothing crosses from one room to another', () => {
    const { join } = setup();
    const a = join('playeraaaa', ROOM);
    const c = join('playercccc', OTHER);
    a.send({ t: 's', x: 5, z: 5, h: 0, m: 0, place: 'tokyo' });
    a.send({ t: 'chat', text: 'secret' });
    expect(c.sock.got.map((m) => m.t)).toEqual(['welcome']);
    expect(c.sock.of('welcome')[0].members).toEqual([]);
  });

  it('a late joiner gets the recent chat', () => {
    const { join } = setup();
    const a = join('playeraaaa');
    a.send({ t: 'chat', text: 'one' });
    a.send({ t: 'chat', text: 'two' });
    const b = join('playerbbbb');
    expect(b.sock.of('welcome')[0].chat.map((l) => l.text)).toEqual(['one', 'two']);
  });

  it('a dropped player shows as reconnecting and comes back as the same player, without a leave', () => {
    const { join, advance } = setup();
    const a = join('playeraaaa', ROOM, 'Ali');
    const b = join('playerbbbb', ROOM, 'Ibrahim');
    a.sock.clear();
    b.conn.close();
    expect(a.sock.of('away')).toEqual([{ t: 'away', pid: 'playerbbbb', away: true }]);
    advance(AWAY_GRACE_MS - 1000);
    const b2 = join('playerbbbb', ROOM, 'Ibrahim', pose(7, 7));
    expect(a.sock.of('leave')).toEqual([]);
    expect(a.sock.of('join').at(-1)!.m).toMatchObject({ pid: 'playerbbbb', away: false, x: 7 });
    expect(b2.sock.of('welcome')[0].members.map((m) => m.pid)).toEqual(['playeraaaa']);
  });

  it('a player who does not come back within the grace period leaves; one who says bye leaves at once', () => {
    const { hub, join, advance } = setup();
    const a = join('playeraaaa');
    const b = join('playerbbbb');
    const c = join('playercccc');
    a.sock.clear();
    b.conn.close();
    advance(AWAY_GRACE_MS + 1000);
    hub.tick();
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
    c.send({ t: 'bye' });
    expect(a.sock.of('leave').at(-1)).toEqual({ t: 'leave', pid: 'playercccc' });
    expect(c.sock.closed?.code).toBe(1000);
    expect(hub.roomOf(ROOM)!.members.map((m) => m.pid)).toEqual(['playeraaaa']);
  });

  it('a room holds at most six players', () => {
    const { join } = setup();
    for (let i = 0; i < ROOM_MAX; i++) join(`player${i}xxxx`);
    const late = join('playerlate1');
    expect(late.sock.of('error')).toEqual([{ t: 'error', code: 'full' }]);
    expect(late.sock.closed?.code).toBe(4003);
  });

  it('an old app is told to update; a connection that never says hello is closed', () => {
    const { hub, advance } = setup();
    const s = new FakeSock();
    hub.connect(s).message(JSON.stringify({ t: 'hello', v: 99, room: ROOM, pid: 'playeraaaa', name: 'A', pose: pose() }));
    expect(s.of('error')).toEqual([{ t: 'error', code: 'version' }]);
    expect(s.closed?.code).toBe(4002);
    const quiet = new FakeSock();
    hub.connect(quiet);
    advance(11_000);
    hub.tick();
    expect(quiet.closed?.reason).toBe('no hello');
  });

  it('limits chat to five lines in five seconds, and drops a connection that keeps sending garbage', () => {
    const { join, advance } = setup();
    const a = join('playeraaaa');
    for (let i = 0; i < 6; i++) a.send({ t: 'chat', text: `m${i}` });
    expect(a.sock.of('chat')).toHaveLength(5);
    expect(a.sock.of('error')).toEqual([{ t: 'error', code: 'rate' }]);
    advance(5100);
    a.send({ t: 'chat', text: 'again' });
    expect(a.sock.of('chat')).toHaveLength(6);
    for (let i = 0; i < 5; i++) a.conn.message('{bad');
    expect(a.sock.closed?.code).toBe(4000);
  });

  it('forwards voice signals only to the named player in the same room', () => {
    const { join } = setup();
    const a = join('playeraaaa');
    const b = join('playerbbbb');
    const c = join('playercccc', OTHER);
    a.send({ t: 'voice', on: true });
    expect(b.sock.of('voice')).toEqual([{ t: 'voice', pid: 'playeraaaa', on: true }]);
    a.send({ t: 'rtc', to: 'playerbbbb', d: { sdp: { type: 'offer', sdp: 'v=0' } } });
    a.send({ t: 'rtc', to: 'playercccc', d: { ice: null } });
    expect(b.sock.of('rtc')).toEqual([{ t: 'rtc', from: 'playeraaaa', d: { sdp: { type: 'offer', sdp: 'v=0' } } }]);
    expect(c.sock.of('rtc')).toEqual([]);
  });

  it('a second connection of the same player replaces the first', () => {
    const { join } = setup();
    const a1 = join('playeraaaa');
    const a2 = join('playeraaaa');
    expect(a1.sock.of('error')).toEqual([{ t: 'error', code: 'replaced' }]);
    expect(a1.sock.closed?.code).toBe(4001);
    // the stale socket can no longer speak for the player
    const b = join('playerbbbb');
    b.sock.clear();
    a1.send({ t: 'chat', text: 'ghost' });
    expect(b.sock.of('chat')).toEqual([]);
    a2.send({ t: 'chat', text: 'real' });
    expect(b.sock.of('chat')[0].line.text).toBe('real');
  });
});

describe('the relay across server instances (a Redis-like bus)', () => {
  /**
   * Redis pub/sub as the hubs see it: it keeps nothing. Each instance has its own link, which can be down; `live` tells it whenever the link
   * (and with it the listening) is up again.
   */
  function redis() {
    const links: { up: boolean; rooms: Map<string, { fn: (from: string, msg: BusMsg) => void; live: () => void }> }[] = [];
    const sent: BusMsg[] = [];
    /** messages to swallow, by kind (an unlucky loss while every link is up) */
    const lose = new Set<BusMsg['k']>();
    const link = (up = true) => {
      const l: (typeof links)[number] = { up, rooms: new Map() };
      links.push(l);
      const bus: Bus = {
        publish(room, from, msg) {
          if (!l.up) return;
          sent.push(msg);
          if (lose.has(msg.k)) return;
          for (const o of links) if (o.up) o.rooms.get(room)?.fn(from, JSON.parse(JSON.stringify(msg)));
        },
        subscribe(room, fn, live) {
          l.rooms.set(room, { fn, live });
          if (l.up) live();
          return () => void l.rooms.delete(room);
        },
      };
      return {
        bus,
        down: () => (l.up = false),
        up: () => {
          l.up = true;
          for (const r of [...l.rooms.values()]) r.live();
        },
      };
    };
    return { link, sent, lose };
  }
  /** two instances on one clock, both linked */
  function two(over: { up?: boolean } = {}) {
    const net = redis();
    const clock = fakeClock();
    const [la, lb] = [net.link(), net.link(over.up ?? true)];
    return { net, clock, la, lb, one: setup({ bus: la.bus, inst: 'one', clock }), two: setup({ bus: lb.bus, inst: 'two', clock }) };
  }
  const pids = (x: { sock: FakeSock }) => x.sock.of('welcome')[0]?.members.map((m) => m.pid);

  it('players on different instances meet, move, chat and leave as if on one', () => {
    const { one, two: second, clock } = two();
    const a = one.join('playeraaaa', ROOM, 'Ali', pose(1, 1));
    clock.advance(ROLL_CALL_MS);
    const b = second.join('playerbbbb', ROOM, 'Ibrahim', pose(2, 2));
    clock.advance(ROLL_CALL_MS);
    // the newcomer's very first list has everyone, wherever they are
    expect(b.sock.of('welcome')[0].members).toMatchObject([{ pid: 'playeraaaa', name: 'Ali', x: 1 }]);
    expect(a.sock.of('join')).toHaveLength(1);
    expect(a.sock.of('join')[0].m).toMatchObject({ pid: 'playerbbbb', name: 'Ibrahim' });
    // what the instances tell each other stays between them
    expect(a.sock.of('join')[0].m).not.toHaveProperty('since');
    a.sock.clear();
    b.send({ t: 's', x: 9, z: 9, h: 0, m: 4, place: 'tokyo' });
    expect(a.sock.of('s')[0]).toMatchObject({ pid: 'playerbbbb', x: 9 });
    a.send({ t: 'chat', text: 'hi' });
    expect(b.sock.of('chat')[0].line.text).toBe('hi');
    b.send({ t: 'bye' });
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
  });

  it('a room on one instance only sends no positions through the bus', () => {
    const { one, net, clock } = two();
    const a = one.join('playeraaaa');
    one.join('playerbbbb');
    clock.advance(ROLL_CALL_MS);
    const before = net.sent.length;
    for (let i = 0; i < 20; i++) a.send({ t: 's', x: i, z: 0, h: 0, m: 4, place: 'tokyo' });
    clock.advance(60_000);
    one.hub.tick();
    expect(net.sent.length).toBe(before);
  });

  it('players of an instance that went silent are dropped after the heartbeat timeout', () => {
    const { one, two: second, clock } = two();
    const a = one.join('playeraaaa');
    second.join('playerbbbb');
    clock.advance(ROLL_CALL_MS);
    a.sock.clear();
    // instance two stops (no ticks, no heartbeats); instance one ticks on
    for (let s = 0; s < 40; s++) {
      clock.advance(1000);
      one.hub.tick();
    }
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
  });

  it('an instance that has just started: its player waits until it is linked, and then finds everyone and the chat', () => {
    const { one, two: second, clock, lb } = two({ up: false });
    const a = one.join('playeraaaa', ROOM, 'Ali');
    clock.advance(ROLL_CALL_MS);
    a.send({ t: 'chat', text: 'anyone?' });
    const b = second.join('playerbbbb', ROOM, 'Ibrahim');
    clock.advance(300); // the connection to Redis takes this long
    expect(b.sock.got).toEqual([]);
    expect(a.sock.of('join')).toEqual([]); // nor is a player announced who is not in yet
    lb.up();
    clock.advance(ROLL_CALL_MS);
    expect(pids(b)).toEqual(['playeraaaa']);
    expect(b.sock.of('welcome')[0].chat.map((l) => l.text)).toEqual(['anyone?']);
    expect(b.sock.got.map((m) => m.t)).toEqual(['welcome']); // the old lines are not sent again as new ones
    expect(a.sock.of('join')[0].m.pid).toBe('playerbbbb');
  });

  it('without Redis the first player waits a moment only, and the room is linked when Redis comes up', () => {
    const { one, two: second, clock, la, lb } = two({ up: false });
    la.down();
    const a = one.join('playeraaaa');
    const b = second.join('playerbbbb');
    clock.advance(ROLL_CALL_MAX_MS);
    expect(pids(a)).toEqual([]);
    expect(pids(b)).toEqual([]);
    // the room is open here now: the next one to come in does not wait
    expect(pids(one.join('playercccc'))).toEqual(['playeraaaa']);
    la.up();
    lb.up();
    expect(a.sock.of('join').map((j) => j.m.pid)).toContain('playerbbbb');
    expect(b.sock.of('join').map((j) => j.m.pid)).toEqual(expect.arrayContaining(['playeraaaa', 'playercccc']));
  });

  it('after an outage of Redis everyone meets again, and what was written meanwhile arrives, once and in order', () => {
    const { one, two: second, clock, la, lb } = two();
    const a = one.join('playeraaaa', ROOM, 'Ali');
    const b = second.join('playerbbbb', ROOM, 'Ibrahim');
    clock.advance(ROLL_CALL_MS);
    a.send({ t: 'chat', text: 'before' });
    la.down();
    lb.down();
    for (let s = 0; s < 40; s++) {
      clock.advance(1000);
      one.hub.tick();
      second.hub.tick();
      if (s === 5) a.send({ t: 'chat', text: 'from Ali' });
      if (s === 6) b.send({ t: 'chat', text: 'from Ibrahim' });
    }
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
    expect(b.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playeraaaa' }]);
    a.sock.clear();
    b.sock.clear();
    lb.up();
    la.up();
    expect(a.sock.of('join').at(-1)!.m.pid).toBe('playerbbbb');
    expect(b.sock.of('join').at(-1)!.m.pid).toBe('playeraaaa');
    expect(a.sock.of('chat').map((c) => c.line.text)).toEqual(['from Ibrahim']);
    expect(b.sock.of('chat').map((c) => c.line.text)).toEqual(['from Ali']);
    for (const hub of [one.hub, second.hub]) expect(hub.roomOf(ROOM)!.chat.map((l) => l.text)).toEqual(['before', 'from Ali', 'from Ibrahim']);
  });

  it('whoever left during a short outage is gone once the link is back', () => {
    const { one, two: second, clock, la, lb } = two();
    const a = one.join('playeraaaa');
    const b = second.join('playerbbbb');
    const c = second.join('playercccc');
    clock.advance(ROLL_CALL_MS);
    lb.down();
    b.send({ t: 'bye' });
    a.sock.clear();
    clock.advance(2000);
    lb.up();
    expect(la).toBeTruthy();
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
    expect(one.hub.roomOf(ROOM)!.members.map((m) => m.pid).sort()).toEqual(['playeraaaa', 'playercccc']);
    expect(c.sock.closed).toBeNull();
  });

  it('a lost message is noticed: hearing of an unknown player makes the instances introduce themselves again', () => {
    const { one, two: second, clock, net } = two();
    const a = one.join('playeraaaa');
    clock.advance(ROLL_CALL_MS);
    net.lose.add('join');
    const b = second.join('playerbbbb');
    clock.advance(ROLL_CALL_MS);
    net.lose.clear();
    expect(pids(b)).toEqual(['playeraaaa']);
    expect(a.sock.of('join')).toEqual([]);
    clock.advance(5000);
    b.send({ t: 's', x: 5, z: 5, h: 0, m: 0, place: 'tokyo' });
    expect(a.sock.of('join')[0].m).toMatchObject({ pid: 'playerbbbb', x: 5 });
    // and it does not go on asking
    const asked = () => net.sent.filter((m) => m.k === 'who').length;
    const n = asked();
    for (let i = 0; i < 20; i++) b.send({ t: 's', x: i, z: 5, h: 0, m: 0, place: 'tokyo' });
    expect(asked()).toBe(n);
  });

  it('a player who comes back through a third instance is there at once, whatever the instance they left still thinks', () => {
    const net = redis();
    const clock = fakeClock();
    const [one, second, third] = ['one', 'two', 'three'].map((inst) => setup({ bus: net.link().bus, inst, clock }));
    const a = one.join('playeraaaa', ROOM, 'Ali');
    const b = second.join('playerbbbb', ROOM, 'Ibrahim', pose(1, 1));
    clock.advance(ROLL_CALL_MS);
    b.conn.close();
    expect(a.sock.of('away')).toHaveLength(1);
    a.sock.clear();
    clock.advance(500);
    const b2 = third.join('playerbbbb', ROOM, 'Ibrahim', pose(2, 2));
    clock.advance(ROLL_CALL_MS);
    expect(pids(b2)).toEqual(['playeraaaa']);
    expect(a.sock.of('join').at(-1)!.m).toMatchObject({ pid: 'playerbbbb', x: 2, away: false });
    b2.send({ t: 's', x: 3, z: 2, h: 0, m: 4, place: 'tokyo' });
    expect(a.sock.of('s').at(-1)).toMatchObject({ pid: 'playerbbbb', x: 3 });
    // the grace period of the dropped connection ends without a word
    for (let s = 0; s < 45; s++) {
      clock.advance(1000);
      for (const x of [one, second, third]) x.hub.tick();
    }
    expect(a.sock.of('leave')).toEqual([]);
    expect(b2.sock.closed).toBeNull();
  });

  it('the next connection on another instance takes over from one that is still open, without a gap for the others', () => {
    const { one, two: second, clock } = two();
    const a = one.join('playeraaaa');
    const b = one.join('playerbbbb', ROOM, 'Ibrahim', pose(1, 1), { voice: true });
    clock.advance(ROLL_CALL_MS);
    a.sock.clear();
    clock.advance(230_000);
    const b2 = second.join('playerbbbb', ROOM, 'Ibrahim', pose(2, 2), { voice: true });
    // while the new instance asks around, the old connection still serves the player
    b.send({ t: 's', x: 1.5, z: 1, h: 0, m: 4, place: 'tokyo' });
    expect(a.sock.of('s')).toHaveLength(1);
    expect(b.sock.closed).toBeNull();
    clock.advance(ROLL_CALL_MS);
    expect(pids(b2)).toEqual(['playeraaaa']);
    expect(b.sock.of('error')).toEqual([{ t: 'error', code: 'replaced' }]);
    expect(b.sock.closed?.code).toBe(4001);
    b.conn.close();
    expect(a.sock.of('away')).toEqual([]);
    expect(a.sock.of('leave')).toEqual([]);
    expect(a.sock.of('join').map((j) => j.m)).toMatchObject([{ pid: 'playerbbbb', x: 2, voice: true, away: false }]);
  });

  it('a room is full for a newcomer when its six players are on other instances', () => {
    const { one, two: second, clock } = two();
    for (let i = 0; i < ROOM_MAX; i++) one.join(`player${i}xxxx`);
    clock.advance(ROLL_CALL_MS);
    const late = second.join('playerlate1');
    clock.advance(ROLL_CALL_MS);
    expect(late.sock.got).toEqual([{ t: 'error', code: 'full' }]);
    expect(late.sock.closed?.code).toBe(4003);
    expect(one.hub.roomOf(ROOM)!.members).toHaveLength(ROOM_MAX);
  });
});

describe('the app connection', () => {
  function session(over: Partial<ConstructorParameters<typeof SharedSession>[0]> = {}) {
    FakeWs.all = [];
    let t = 0;
    const timers: { at: number; fn: () => void }[] = [];
    let p = pose(0, 0);
    const statuses: string[] = [];
    const s = new SharedSession({
      url: 'ws://relay/api/world',
      room: ROOM,
      pid: 'playeraaaa',
      name: 'Ali',
      look: null,
      pose: () => p,
      events: { status: (x) => statuses.push(x) },
      open: (u) => new FakeWs(u),
      now: () => t,
      setTimeout: (fn, ms) => {
        const timer = { at: t + ms, fn };
        timers.push(timer);
        return timer;
      },
      clearTimeout: (h) => void (timers.includes(h as (typeof timers)[number]) && timers.splice(timers.indexOf(h as (typeof timers)[number]), 1)),
      ...over,
    });
    const run = (ms: number) => {
      const end = t + ms;
      while (true) {
        timers.sort((a, b) => a.at - b.at);
        const next = timers[0];
        if (!next || next.at > end) break;
        timers.shift();
        t = next.at;
        next.fn();
      }
      t = end;
    };
    return { s, ws: () => FakeWs.all.at(-1)!, statuses, run, move: (x: number, z: number) => (p = { ...p, x, z, m: 4 }), stand: () => (p = { ...p, m: 0 }) };
  }

  it('says hello with the position, then sends moves at most ten times a second and only when they changed', () => {
    const { s, ws, run, move, stand } = session();
    s.start();
    ws().open();
    expect(ws().sent[0]).toMatchObject({ t: 'hello', v: WORLD_PROTO, room: ROOM, pid: 'playeraaaa', name: 'Ali', pose: { x: 0, z: 0 } });
    ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    expect(s.status).toBe('connected');
    for (let i = 1; i <= 30; i++) {
      move(i * 0.1, 0);
      run(33);
      s.tick();
    }
    const moves = ws().sent.filter((m) => m.t === 's');
    expect(moves.length).toBeGreaterThanOrEqual(9);
    expect(moves.length).toBeLessThanOrEqual(11);
    stand();
    run(150);
    s.tick();
    const n = ws().sent.filter((m) => m.t === 's').length;
    run(500);
    s.tick();
    expect(ws().sent.filter((m) => m.t === 's').length).toBe(n);
    // standing still: a reminder every two seconds
    run(2100);
    s.tick();
    expect(ws().sent.filter((m) => m.t === 's').length).toBe(n + 1);
  });

  it('tells of a jump on the spot at once, and hears of a friend’s', () => {
    let p: ReturnType<typeof pose> & { j: number } = { ...pose(), j: 0 };
    const seen: unknown[] = [];
    const { s, ws, run } = session({ pose: () => p, events: { pose: (pid, at) => seen.push([pid, at]) } });
    s.start();
    ws().open();
    expect(ws().sent[0]).toMatchObject({ t: 'hello', pose: { j: 0 } });
    ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    run(150);
    s.tick();
    const n = ws().sent.length;
    run(150);
    s.tick();
    expect(ws().sent).toHaveLength(n); // standing still: nothing new to say
    p = { ...p, j: 1 };
    run(150);
    s.tick();
    expect(ws().sent.slice(n)).toEqual([{ t: 's', ...pose(), j: 1 }]);
    ws().recv({ t: 's', pid: 'playerbbbb', ...pose(1, 1), j: 2 });
    ws().recv({ t: 's', pid: 'playerbbbb', ...pose(1, 1) });
    expect(seen).toEqual([
      ['playerbbbb', { ...pose(1, 1), j: 2 }],
      ['playerbbbb', pose(1, 1)],
    ]);
  });

  it('reconnects as the same player after a dropped connection', () => {
    const { s, ws, statuses, run } = session();
    s.start();
    ws().open();
    ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    const first = ws();
    first.drop(1006);
    expect(s.status).toBe('reconnecting');
    run(500);
    expect(ws()).not.toBe(first);
    ws().open();
    expect(ws().sent[0]).toMatchObject({ t: 'hello', pid: 'playeraaaa' });
    ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    expect(statuses).toEqual(['connected', 'reconnecting', 'connected']);
  });

  it('stops for good when the room is full or the player leaves', () => {
    const a = session();
    a.s.start();
    a.ws().open();
    a.ws().recv({ t: 'error', code: 'full' });
    expect(a.s.status).toBe('failed');
    a.run(60_000);
    expect(FakeWs.all).toHaveLength(1);

    const b = session();
    b.s.start();
    b.ws().open();
    b.ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    b.s.leave();
    expect(b.ws().sent.at(-1)).toEqual({ t: 'bye' });
    expect(b.s.status).toBe('closed');
    b.ws().drop(1000);
    b.run(60_000);
    expect(FakeWs.all).toHaveLength(1);
  });

  it('says a line again that a dying connection took with it, and only that one', () => {
    const { s, ws, run } = session();
    const line = (id: string, text: string, pid = 'playeraaaa') => ({ id, pid, name: 'Ali', text, at: 1 });
    s.start();
    ws().open();
    ws().recv(welcome());
    s.sendChat('hi');
    ws().recv({ t: 'chat', line: line('1', 'hi') });
    for (const text of ['hi', '  got\u200b  through ', 'lost']) expect(s.sendChat(text)).toBe(true);
    ws().drop(1006);
    expect(s.sendChat('not connected')).toBe(false);
    run(500);
    ws().open();
    // the relay had the second one when the connection died; the same words of somebody else, or from before, do not count
    ws().recv(welcome({ chat: [line('1', 'hi'), line('2', 'got through'), line('3', 'lost', 'playerbbbb')] }));
    expect(ws().of('chat').map((m) => m.text)).toEqual(['hi', 'lost']);
    ws().recv({ t: 'chat', line: line('4', 'hi') });
    // refused by the relay (too many at once): the player was told, so it is not said again later
    ws().recv({ t: 'error', code: 'rate' });
    ws().drop(1006);
    run(500);
    ws().open();
    ws().recv(welcome());
    expect(ws().of('chat')).toEqual([]);
  });

  it('online again, or looked at again: tries at once instead of waiting, and asks a connection that may have died', () => {
    const { s, ws, run } = session();
    s.start();
    ws().open();
    ws().recv(welcome());
    run(1000);
    s.tick();
    expect(ws().of('ping')).toHaveLength(0);
    s.wake();
    s.tick();
    expect(ws().of('ping')).toHaveLength(1);
    ws().drop(1006);
    for (const wait of [400, 1000, 2000, 4000]) {
      run(wait);
      ws().drop(1006);
    }
    const n = FakeWs.all.length;
    run(1000); // (7 s to go)
    expect(FakeWs.all).toHaveLength(n);
    s.wake();
    expect(FakeWs.all).toHaveLength(n + 1);
    ws().open();
    ws().recv(welcome());
    expect(s.status).toBe('connected');
    // the wait it cut short does not open another one, nor does waking up while one is being opened or after leaving
    run(20_000);
    expect(FakeWs.all).toHaveLength(n + 1);
    ws().drop(1006);
    run(500);
    s.wake();
    expect(FakeWs.all).toHaveLength(n + 2);
    s.leave();
    s.wake();
    run(60_000);
    expect(FakeWs.all).toHaveLength(n + 2);
  });

  it('a tab in the background, whose timers run once a minute, does not take a live connection for a dead one', () => {
    const { s, ws, statuses, run } = session();
    s.start();
    ws().open();
    ws().recv(welcome());
    for (let i = 0; i < 5; i++) {
      run(60_000);
      s.tick();
      expect(ws().sent.at(-1)).toMatchObject({ t: 's' });
      expect(ws().of('ping')).toHaveLength(i + 1);
      ws().recv({ t: 'pong' });
    }
    expect(statuses).toEqual(['connected']);
    expect(FakeWs.all).toHaveLength(1);
  });

  it('notices a connection that went silent (a phone that changed networks) and reconnects', () => {
    const { s, ws, run } = session();
    s.start();
    ws().open();
    ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    const first = ws();
    const seconds = (n: number) => {
      for (let i = 0; i < n; i++) {
        run(1000);
        s.tick();
      }
    };
    seconds(20);
    expect(s.status).toBe('connected');
    seconds(10);
    expect(s.status).toBe('reconnecting');
    run(500);
    expect(ws()).not.toBe(first);
  });
});

describe('the time limit of a connection: the next one is opened before it', () => {
  function session(renew: number | undefined, voice = false) {
    FakeWs.all = [];
    let t = 0;
    const timers: { at: number; fn: () => void }[] = [];
    const statuses: string[] = [];
    const errors: string[] = [];
    const chat: string[] = [];
    const s = new SharedSession({
      url: 'ws://relay/api/world',
      room: ROOM,
      pid: 'playeraaaa',
      name: 'Ali',
      look: null,
      pose: () => pose(1, 1),
      voice: () => voice,
      events: { status: (x) => statuses.push(x), error: (e) => errors.push(e), chat: (l) => chat.push(l.text) },
      open: (u) => new FakeWs(u),
      now: () => t,
      random: () => 1,
      setTimeout: (fn, ms) => timers.push({ at: t + ms, fn }),
      clearTimeout: () => undefined,
    });
    /** time passes, with the app's tick ten times a second; the relay answers its pings */
    const pongs = new Map<FakeWs, number>();
    const run = (ms: number) => {
      for (const end = t + ms; t < end; ) {
        t += 100;
        for (const x of timers.splice(0)) x.at <= t ? x.fn() : timers.push(x);
        s.tick();
        for (const w of FakeWs.all)
          for (let n = pongs.get(w) ?? 0; w.readyState === 1 && n < w.of('ping').length; pongs.set(w, ++n)) w.recv({ t: 'pong' });
      }
    };
    s.start();
    const first = FakeWs.all[0];
    first.open();
    first.recv(welcome({ renew }));
    return { s, first, statuses, errors, chat, run, at: (i: number) => FakeWs.all[i] };
  }

  it("matches Vercel's limit for this function, with more than a minute to spare", () => {
    expect(vercel.functions['api/world.ts'].maxDuration).toBe(CONNECTION_LIMIT_S);
    expect(renewAfterMs(CONNECTION_LIMIT_S)).toBe(230_000);
    // and the relay tells every player
    const { join } = setup({ renewMs: renewAfterMs(CONNECTION_LIMIT_S) });
    expect(join('playeraaaa').sock.of('welcome')[0].renew).toBe(230_000);
    expect(setup().join('playeraaaa').sock.of('welcome')[0]).not.toHaveProperty('renew');
  });

  it('the next connection takes over once it is welcomed: no gap, and nothing said meanwhile is lost', () => {
    const { s, first, statuses, errors, run, at } = session(230_000, true);
    expect(first.of('hello')[0]).toMatchObject({ voice: true });
    run(229_000);
    expect(FakeWs.all).toHaveLength(1);
    run(1500);
    expect(FakeWs.all).toHaveLength(2);
    // it is being opened: everything still goes over the first one
    expect(s.sendChat('one')).toBe(true);
    expect(first.of('chat')).toHaveLength(1);
    at(1).open();
    expect(at(1).of('hello')[0]).toMatchObject({ pid: 'playeraaaa', room: ROOM, voice: true, pose: { x: 1, z: 1 } });
    first.recv({ t: 'chat', line: { id: 'l1', pid: 'playeraaaa', name: 'Ali', text: 'one', at: 1 } });
    // the relay now answers on the new one and lets the first one go
    expect(s.sendChat('two')).toBe(true);
    expect(s.sendRtc('playerbbbb', { ice: null })).toBe(true);
    first.recv({ t: 'error', code: 'replaced' });
    first.drop(4001);
    expect(first.of('chat')).toHaveLength(1);
    run(300);
    at(1).recv(welcome({ renew: 230_000 }));
    expect(at(1).sent.map((m) => m.t)).toEqual(['hello', 'rtc', 'chat']);
    expect(at(1).of('chat')[0].text).toBe('two');
    expect(statuses).toEqual(['connected']);
    expect(errors).toEqual([]);
    run(1000);
    expect(at(1).of('s').length).toBeGreaterThan(0);
    // and so on
    run(230_000);
    expect(FakeWs.all).toHaveLength(3);
    expect(s.status).toBe('connected');
  });

  it('a first connection that is still open is closed when the next one takes over, and says nothing more', () => {
    const { first, run, at, chat } = session(230_000);
    run(230_500);
    at(1).open();
    at(1).recv(welcome());
    expect(first.readyState).toBe(3);
    first.recv({ t: 'chat', line: { id: 'x', pid: 'playerbbbb', name: 'B', text: 'late', at: 1 } });
    expect(chat).toEqual([]);
    run(600_000); // (no renewal time in the last welcome)
    expect(FakeWs.all).toHaveLength(2);
  });

  it('when the next one cannot be opened or is refused, the present one goes on, and it is tried again', () => {
    const { s, first, statuses, errors, run, at } = session(230_000);
    run(230_500);
    at(1).drop(1006);
    s.sendChat('still here');
    expect(first.of('chat')).toHaveLength(1);
    run(15_000);
    expect(FakeWs.all).toHaveLength(3);
    // this one gets as far as its hello, and is refused
    at(2).open();
    s.sendChat('held');
    expect(first.of('chat')).toHaveLength(1);
    at(2).recv({ t: 'error', code: 'version' });
    at(2).drop(4002);
    expect(first.of('chat').map((m) => m.text)).toEqual(['still here', 'held']);
    // this one hangs, and is given up
    run(15_000);
    expect(FakeWs.all).toHaveLength(4);
    run(20_500);
    expect(at(3).readyState).toBe(3);
    expect(statuses).toEqual(['connected']);
    expect(errors).toEqual([]);
    expect(s.status).toBe('connected');
  });

  it('cut before the next one was welcomed: it takes over all the same, or the usual reconnecting begins', () => {
    const a = session(230_000);
    a.run(230_500);
    a.first.drop(1006);
    expect(a.s.status).toBe('connected');
    a.at(1).open();
    a.at(1).recv(welcome());
    expect(a.statuses).toEqual(['connected']);

    const b = session(230_000);
    b.run(230_500);
    b.at(1).open();
    b.first.recv({ t: 'error', code: 'replaced' });
    b.first.drop(4001);
    b.s.sendChat('kept');
    b.at(1).drop(1006);
    expect(b.s.status).toBe('reconnecting');
    b.run(500);
    b.at(2).open();
    b.at(2).recv(welcome());
    expect(b.at(2).of('chat').map((m) => m.text)).toEqual(['kept']);
    expect(b.statuses).toEqual(['connected', 'reconnecting', 'connected']);
  });

  it('cut while the next one takes its time: shown as reconnecting after a moment, and what was written meanwhile arrives', () => {
    const { s, first, statuses, run, at } = session(230_000);
    run(230_500);
    first.drop(1006);
    expect(s.sendChat('in between')).toBe(true);
    run(1000);
    expect(s.status).toBe('connected');
    run(1000);
    expect(s.status).toBe('reconnecting');
    expect(s.sendChat('the sheet keeps this one')).toBe(false);
    at(1).open();
    at(1).recv(welcome());
    expect(at(1).of('chat').map((m) => m.text)).toEqual(['in between']);
    expect(statuses).toEqual(['connected', 'reconnecting', 'connected']);
  });

  it('let go for a next one that then came to nothing: reconnects (this is not another tab); a real other tab still ends it', () => {
    const { s, first, errors, run, at } = session(230_000);
    run(230_500);
    at(1).open();
    at(1).drop(1006);
    // the word that the server let the first one go arrives after that
    first.recv({ t: 'error', code: 'replaced' });
    first.drop(4001);
    expect(s.status).toBe('reconnecting');
    run(500);
    at(2).open();
    at(2).recv(welcome());
    expect(s.status).toBe('connected');
    expect(errors).toEqual([]);
    at(2).recv({ t: 'error', code: 'replaced' });
    expect(s.status).toBe('failed');
    expect(errors).toEqual(['replaced']);
  });

  it('leaving in the middle of it says goodbye on both', () => {
    const { s, first, run, at } = session(230_000);
    run(230_500);
    at(1).open();
    s.leave();
    expect(first.sent.at(-1)).toEqual({ t: 'bye' });
    expect(at(1).sent.at(-1)).toEqual({ t: 'bye' });
    expect(s.status).toBe('closed');
    run(60_000);
    expect(FakeWs.all).toHaveLength(2);
  });

  it('a connection that is opened but never welcomed is given up and tried again', () => {
    FakeWs.all = [];
    let t = 0;
    const timers: (() => void)[] = [];
    const s = new SharedSession({ url: 'ws://relay', room: ROOM, pid: 'playeraaaa', name: 'Ali', look: null, pose: () => pose(), events: {}, open: (u) => new FakeWs(u), now: () => t, setTimeout: (fn) => timers.push(fn), clearTimeout: () => undefined });
    s.start();
    FakeWs.all[0].open();
    t = 21_000;
    s.tick();
    expect(FakeWs.all[0].readyState).toBe(3);
    timers.shift()!();
    expect(FakeWs.all).toHaveLength(2);
    expect(s.status).toBe('connecting');
  });
});

/** the browser's peer connection: enough to see who calls whom */
class FakePc {
  static all: FakePc[] = [];
  connectionState = 'new';
  signalingState = 'stable';
  localDescription: { toJSON(): object } | null = null;
  onicecandidate: unknown = null;
  onnegotiationneeded: (() => void) | null = null;
  ontrack: unknown = null;
  onconnectionstatechange: (() => void) | null = null;
  constructor() {
    FakePc.all.push(this);
  }
  addTrack() {
    queueMicrotask(() => this.onnegotiationneeded?.()); // (the browser asks for the offer a moment later)
  }
  async setLocalDescription() {
    this.localDescription = { toJSON: () => ({ type: 'offer', sdp: 'v=0' }) };
  }
  close() {
    this.connectionState = 'closed';
  }
  restartIce() {}
  becomes(state: string) {
    this.connectionState = state;
    this.onconnectionstatechange?.();
  }
}
const fakeMedia = () => {
  const track = { enabled: true, stopped: false, stop: () => void (track.stopped = true) };
  return { track, media: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) as unknown as MediaStream } };
};

describe('voice and the relay connection', () => {
  const mesh = async (self: string) => {
    FakePc.all = [];
    const sent: { to: string; d: unknown }[] = [];
    const v = new VoiceMesh({
      self,
      send: (to, d) => void sent.push({ to, d }),
      ice: async () => [],
      onPeer: () => undefined,
      onMic: () => undefined,
      media: fakeMedia().media,
      RTC: FakePc as unknown as typeof RTCPeerConnection,
      player: {
        unlock: () => void sounds.push('unlock'),
        play: (_stream, loud) => {
          sounds.push(`play ${loud}`);
          return { volume: (x) => void sounds.push(`volume ${x}`), stop: () => void sounds.push('stop') };
        },
        close: () => void sounds.push('close'),
      },
    });
    await v.enable();
    return { v, sent };
  };
  /** what the player of the voices was told, in order */
  let sounds: string[] = [];
  beforeEach(() => {
    sounds = [];
  });
  const speaks = (pc: FakePc) => (pc.ontrack as (e: object) => void)({ streams: [{}] });

  it('a call that got through goes on when either side comes back; one that did not starts again', async () => {
    const { v, sent } = await mesh('playeraaaa');
    const soon = () => new Promise((r) => setTimeout(r, 0));
    v.setRemote('playerbbbb', true);
    await soon();
    // whatever call the other side still has from before (it could not be told when this side closed it) ends first
    expect(sent.map((m) => Object.keys(m.d as object)[0])).toEqual(['end', 'sdp']);
    expect(FakePc.all).toHaveLength(1);
    FakePc.all[0].becomes('connected');
    v.revive('playerbbbb');
    expect(FakePc.all).toHaveLength(1);
    expect(v.peerState('playerbbbb')).toBe('connected');
    // the way between them broke while the relay could not be reached
    FakePc.all[0].becomes('failed');
    sent.length = 0;
    v.revive('playerbbbb');
    expect(FakePc.all).toHaveLength(2);
    expect(FakePc.all[0].connectionState).toBe('closed');
    expect(v.peerState('playerbbbb')).toBe('connecting');
    await soon();
    expect(sent.map((m) => Object.keys(m.d as object)[0])).toEqual(['end', 'sdp']);
  });

  it('the polite side waits for the call, and nobody is called whose voice is off', async () => {
    const { v } = await mesh('playerbbbb');
    v.setRemote('playeraaaa', true);
    v.revive('playeraaaa');
    expect(FakePc.all).toHaveLength(0);
    const other = await mesh('playeraaaa');
    other.v.revive('playerbbbb');
    expect(FakePc.all).toHaveLength(0);
  });

  it('each voice plays as loud as it is said, also when that was said before the call', async () => {
    const { v } = await mesh('playeraaaa');
    expect(sounds).toEqual(['unlock']); // (inside the tap that turned voice on)
    v.setRemote('playerbbbb', true);
    v.setVolume('playerbbbb', 0.25);
    speaks(FakePc.all[0]);
    v.setVolume('playerbbbb', 0.25);
    v.setVolume('playerbbbb', 0.1);
    v.setVolume('playercccc', 0.7); // (nobody is called that)
    expect(sounds.slice(1)).toEqual(['play 0.25', 'volume 0.1']);
    // the call starts again (a lost connection): just as loud
    FakePc.all[0].becomes('failed');
    v.revive('playerbbbb');
    speaks(FakePc.all[1]);
    expect(sounds.slice(3)).toEqual(['stop', 'play 0.1']);
    // someone who turned voice off and on again starts afresh
    v.setRemote('playerbbbb', false);
    v.setRemote('playerbbbb', true);
    speaks(FakePc.all[2]);
    expect(sounds.slice(5)).toEqual(['stop', 'play 1']);
    v.disable();
    expect(sounds.slice(7)).toEqual(['stop', 'close']);
  });
});

describe('how loud a friend is, by distance', () => {
  it('a normal conversation close by, then quieter with every step, and nothing from a third of the street on', () => {
    expect([0, 1, HEAR_FULL_M].map(hearing)).toEqual([1, 1, 1]);
    const steps = Array.from({ length: 60 }, (_, i) => hearing(HEAR_FULL_M + (i * (HEAR_NONE_M - HEAR_FULL_M)) / 60));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1]);
    // no step that would be heard as a jump: walking a metre changes it by less than a tenth
    for (let m = 0; m < 40; m++) expect(hearing(m) - hearing(m + 1)).toBeLessThan(0.1);
    expect([HEAR_NONE_M, 31, 500, Infinity, NaN].map(hearing)).toEqual([0, 0, 0, 0, 0]);
  });

  it('in another place (a home, another town) nobody is heard, however close the numbers are', () => {
    expect(apart(pose(3, 4), pose(0, 0))).toBe(5);
    expect(hearing(apart(pose(0, 0), pose(0, 0, 'tokyo/yuki')))).toBe(0);
    expect(hearing(apart(pose(0, 0, 'tokyo/yuki'), pose(1, 0, 'tokyo/yuki')))).toBe(1);
  });

  it('gets there within a second and a half, without going past it', () => {
    for (const [from, to] of [
      [0, 1],
      [1, 0],
      [0.2, 0.7],
    ]) {
      let now = from;
      const way: number[] = [];
      for (let i = 0; i < 15; i++) way.push((now = towards(now, to)));
      expect(way.at(-1)).toBe(to);
      for (const x of way) expect(Math.abs(x - to)).toBeLessThanOrEqual(Math.abs(from - to));
    }
    expect([1, 0.5, 0.49, 0.001, 0].map(hearOf)).toEqual(['near', 'near', 'low', 'low', 'none']);
  });
});

describe('playing the voices', () => {
  /** the browser's audio element; `ios`: a page cannot set its volume (it goes back to 1, at once or a moment later) */
  const browser = (ios: false | 'at once' | 'later') => {
    const els: { volume: number; muted: boolean; srcObject: unknown; paused: boolean }[] = [];
    const contexts: { gains: { gain: { value: number } }[]; state: string; closed: boolean }[] = [];
    class FakeAudio {
      v = 1;
      muted = false;
      paused = true;
      srcObject: unknown = null;
      autoplay = false;
      constructor() {
        els.push(this as unknown as (typeof els)[number]);
      }
      get volume() {
        return this.v;
      }
      set volume(x: number) {
        if (ios === 'at once') return;
        this.v = x;
        if (ios === 'later') queueMicrotask(() => (this.v = 1));
      }
      setAttribute() {}
      async play() {
        this.paused = false;
      }
      pause() {
        this.paused = true;
      }
    }
    class FakeContext {
      state = 'suspended';
      closed = false;
      gains: { gain: { value: number } }[] = [];
      destination = {};
      constructor() {
        contexts.push(this);
      }
      async resume() {
        this.state = 'running';
      }
      async close() {
        this.closed = true;
      }
      createMediaStreamSource() {
        return { connect: (n: object) => n, disconnect: () => undefined };
      }
      createGain() {
        const g = { gain: { value: 1 }, connect: (n: object) => n, disconnect: () => undefined };
        this.gains.push(g);
        return g;
      }
    }
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('AudioContext', FakeContext);
    return { els, contexts };
  };
  afterEach(() => vi.unstubAllGlobals());
  const later = () => new Promise((r) => setTimeout(r, 0));

  it('through the audio element where a page may turn it down', async () => {
    const { els, contexts } = browser(false);
    const p = new VoicePlayer();
    await later();
    p.unlock();
    const s = p.play({} as MediaStream, 0.6);
    const el = els.at(-1)!;
    expect([el.volume, el.muted, el.paused]).toEqual([0.6, false, false]);
    s.volume(0);
    expect(el.muted).toBe(true);
    s.volume(0.2);
    expect([el.volume, el.muted]).toEqual([0.2, false]);
    s.stop();
    expect([el.paused, el.srcObject]).toEqual([true, null]);
    expect(contexts).toHaveLength(0);
  });

  it.each(['at once', 'later'] as const)('through a gain where it may not (iPhone, iPad; the volume goes back %s)', async (how) => {
    const { els, contexts } = browser(how);
    const p = new VoicePlayer();
    await later();
    p.unlock();
    p.unlock();
    expect(contexts).toHaveLength(1);
    const s = p.play({} as MediaStream, 0.6);
    const gain = contexts[0].gains[0].gain;
    expect([gain.value, els.at(-1)!.muted]).toEqual([0.6, true]);
    s.volume(0.1);
    expect(gain.value).toBe(0.1);
    // a phone call stopped the sound: it goes on with the next change
    contexts[0].state = 'interrupted';
    s.volume(0.2);
    expect([gain.value, contexts[0].state]).toEqual([0.2, 'running']);
    p.close();
    expect(contexts[0].closed).toBe(true);
    p.unlock();
    expect(contexts).toHaveLength(2);
  });
});

describe('ready-made lines for the chat', () => {
  it('every language has all of them, each different, and their meaning is known in English and Arabic', () => {
    const ids = Object.keys(MEANING);
    for (const [target, lines] of Object.entries(SAID)) {
      expect(Object.keys(lines)).toEqual(ids);
      expect(new Set(Object.values(lines)).size).toBe(ids.length);
      for (const [id, text] of Object.entries(lines)) {
        expect(meaningOf(` ${text} `, 'en'), `${target} ${id}`).toBe(MEANING[id as keyof typeof MEANING].en);
        expect(meaningOf(text, 'ar')).toBe(MEANING[id as keyof typeof MEANING].ar);
      }
    }
    expect(quickPhrases('es', 'en')[0]).toEqual({ id: 'hello', text: '¡Hola!', meaning: 'Hello!' });
    expect(meaningOf('¡Hola! Soy Ali', 'en')).toBeNull();
    expect(meaningOf('constructor', 'en')).toBeNull();
  });
});

describe('the shared world in the app', () => {
  const b = { pid: 'playerbbbb', name: 'Ibrahim', look: null, x: 1, z: 1, h: 0, m: 0, place: 'tokyo', voice: true, away: false };
  const calls: string[] = [];
  const view: SharedWorldView = {
    playerPose: () => pose(),
    playerLook: () => null,
    setRemote: (pid) => void calls.push(`set ${pid}`),
    poseRemote: () => undefined,
    awayRemote: (pid, away) => void calls.push(`away ${pid} ${away}`),
    sayRemote: (pid, text) => void calls.push(`say ${pid} ${text}`),
    sayOwn: () => undefined,
    removeRemote: (pid) => void calls.push(`remove ${pid}`),
    clearRemotes: () => undefined,
  };
  let mic = fakeMedia();
  const state = () => useShared.getState();
  const last = () => FakeWs.all.at(-1)!;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('location', { protocol: 'https:', host: 'site.test', href: 'https://site.test/' });
    vi.stubGlobal('fetch', async () => ({ json: async () => ({ ice: [{ urls: ['stun:x'] }] }) }));
    vi.stubGlobal('RTCPeerConnection', FakePc);
    mic = fakeMedia();
    vi.stubGlobal('navigator', { mediaDevices: mic.media });
    FakeWs.all = [];
    FakePc.all = [];
    calls.length = 0;
    setSocketFactory((u) => new FakeWs(u));
    attachSharedWorld(view, 'Ali');
    state().join(ROOM);
    last().open();
    last().recv(welcome({ members: [b] }));
    await state().voiceOn();
    expect(state().mic).toBe('on');
    // (which side calls depends on this tab's random id: either way there is one call once the friend's offer is in)
    if (!FakePc.all.length) last().recv({ t: 'rtc', from: b.pid, d: { sdp: { type: 'offer', sdp: 'v=0' } } });
    FakePc.all[0].becomes('connected');
    expect(state().members[0].call).toBe('connected');
    calls.length = 0;
  });
  afterEach(() => {
    state().leave();
    attachSharedWorld(null, '');
    setSocketFactory(undefined);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('the microphone and the call stay on while the connection comes back, and the hello says so', () => {
    last().drop(1006);
    expect(state().status).toBe('reconnecting');
    expect(state().mic).toBe('on');
    expect(mic.track.stopped).toBe(false);
    vi.advanceTimersByTime(500);
    last().open();
    expect(last().of('hello')[0]).toMatchObject({ voice: true });
    last().recv(welcome({ members: [b] }));
    expect(state().members).toMatchObject([{ name: 'Ibrahim', voice: true, call: 'connected', away: false }]);
    expect(FakePc.all).toHaveLength(1);
    expect(calls).not.toContain('remove playerbbbb');
  });

  it('back online or in the foreground, it reconnects at once; once left, the page is not listened to any more', () => {
    const page = (events: Record<string, () => void>) => ({
      addEventListener: (type: string, fn: () => void) => void (events[type] = fn),
      removeEventListener: (type: string, fn: () => void) => void (events[type] === fn && delete events[type]),
    });
    const [win, doc]: Record<string, () => void>[] = [{}, {}];
    for (const [name, fn] of Object.entries(page(win))) vi.stubGlobal(name, fn);
    const document = { ...page(doc), hidden: true };
    vi.stubGlobal('document', document);
    state().join(ROOM);
    last().open();
    last().recv(welcome());
    const drop = () => {
      last().drop(1006);
      vi.advanceTimersByTime(500);
      last().drop(1006); // (now it would wait a second)
      return FakeWs.all.length;
    };
    let n = drop();
    doc.visibilitychange(); // hidden: nothing
    expect(FakeWs.all).toHaveLength(n);
    document.hidden = false;
    doc.visibilitychange();
    expect(FakeWs.all).toHaveLength(n + 1);
    last().open();
    last().recv(welcome());
    n = drop();
    win.online();
    expect(FakeWs.all).toHaveLength(n + 1);
    state().leave();
    expect([Object.keys(win), Object.keys(doc)]).toEqual([[], []]);
  });

  it('a friend who is not back yet after a restart of the relay shows as reconnecting, and the call goes on', () => {
    last().drop(1006);
    vi.advanceTimersByTime(500);
    last().open();
    last().recv(welcome());
    expect(state().members).toMatchObject([{ name: 'Ibrahim', away: true, call: 'connected' }]);
    vi.advanceTimersByTime(3000);
    last().recv({ t: 'join', m: b });
    expect(state().members).toMatchObject([{ name: 'Ibrahim', away: false, call: 'connected' }]);
    vi.advanceTimersByTime(20_000);
    expect(state().members).toHaveLength(1);
    expect(calls).toEqual(expect.arrayContaining(['away playerbbbb true', 'away playerbbbb false']));
    expect(calls).not.toContain('remove playerbbbb');
  });

  it('a friend who left meanwhile is gone after a few seconds, and so is the call', () => {
    last().drop(1006);
    vi.advanceTimersByTime(500);
    last().open();
    last().recv(welcome());
    vi.advanceTimersByTime(11_000);
    // (as long as the two still hear each other, the friend is there)
    expect(state().members).toMatchObject([{ name: 'Ibrahim', away: true, call: 'connected' }]);
    FakePc.all[0].becomes('disconnected');
    vi.advanceTimersByTime(200);
    expect(state().members).toEqual([]);
    expect(calls).toContain('remove playerbbbb');
    expect(FakePc.all[0].connectionState).toBe('closed');
    expect(state().mic).toBe('on'); // still this player's own choice
  });

  it('a friend gets quieter as they walk away, falls silent out of earshot or indoors, and is back when they are', async () => {
    const at = async (x: number, place = 'tokyo') => {
      last().recv({ t: 's', pid: b.pid, ...pose(x, 0, place) });
      vi.advanceTimersByTime(2000);
      return [(await voiceStats())[b.pid].loud, state().members[0].hear];
    };
    expect(await at(1)).toEqual([1, 'near']);
    const [mid] = await at(12);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.6);
    const [far, how] = await at(22);
    expect([far > 0 && far < 0.15, how]).toEqual([true, 'low']);
    expect(await at(35)).toEqual([0, 'none']);
    expect(await at(1)).toEqual([1, 'near']);
    expect(await at(1, 'tokyo/yuki')).toEqual([0, 'none']);
    // it fades: a friend who steps indoors is not cut off in the middle of a word
    await at(1);
    last().recv({ t: 's', pid: b.pid, ...pose(1, 0, 'tokyo/yuki') });
    vi.advanceTimersByTime(200);
    const soon = (await voiceStats())[b.pid].loud;
    expect(soon > 0.2 && soon < 0.8).toBe(true);
  });

  it('the chat: what friends write is counted until it is read, and opening the chat reads it', () => {
    const line = (id: string, text: string, pid = b.pid) => ({ id, pid, name: 'Ibrahim', text, at: 1 });
    last().recv({ t: 'chat', line: line('l1', 'hi') });
    last().recv({ t: 'chat', line: line('l2', 'mine', state().you) });
    last().recv({ t: 'chat', line: line('l3', 'where are you?') });
    expect([state().unread, state().chat.length, state().news?.text]).toEqual([2, 3, 'where are you?']);
    expect(calls).toEqual(['say playerbbbb hi', 'say playerbbbb where are you?']);
    state().openSheet(true);
    expect(state().unread).toBe(2); // (the sheet does not show them)
    state().openChat(true);
    expect([state().chatOpen, state().sheet, state().unread]).toEqual([true, false, 0]);
    state().openSheet(true);
    expect([state().chatOpen, state().sheet]).toEqual([false, true]);
    state().openChat(true);
    state().leave();
    expect([state().chatOpen, state().chat.length, state().news]).toEqual([false, 0, null]);
    state().openChat(true); // nobody to chat with in solo play
    expect(state().chatOpen).toBe(false);
  });

  it('the chat: what was written while the connection was down is news; what was there before one came in is not', () => {
    const line = (id: string, text: string) => ({ id, pid: b.pid, name: 'Ibrahim', text, at: 1 });
    last().recv({ t: 'chat', line: line('l1', 'one') });
    expect(state().unread).toBe(1);
    last().drop(1006);
    vi.advanceTimersByTime(500);
    last().open();
    last().recv(welcome({ members: [b], chat: [line('l1', 'one'), line('l2', 'two')] }));
    expect([state().unread, state().news?.text, state().chat.map((l) => l.text)]).toEqual([2, 'two', ['one', 'two']]);
    // into a room again (a reload does the same): the lines are there to read, none of them new
    state().join(ROOM);
    last().open();
    last().recv(welcome({ members: [b], chat: [line('l1', 'one'), line('l2', 'two')] }));
    expect([state().unread, state().news, state().chat.length]).toEqual([0, null, 2]);
  });

  it('the chat: "too many at once" goes away with the next line that gets through', () => {
    last().recv({ t: 'error', code: 'rate' });
    expect(state().error).toBe('rate');
    last().recv({ t: 'chat', line: { id: 'l1', pid: b.pid, name: 'Ibrahim', text: 'hi', at: 1 } });
    expect(state().error).toBe('rate');
    last().recv({ t: 'chat', line: { id: 'l2', pid: state().you, name: 'Ali', text: 'hi', at: 1 } });
    expect(state().error).toBeNull();
  });

  it('when the connection is given up, the microphone is released', () => {
    last().drop(4003);
    expect(state().status).toBe('failed');
    expect(state().mic).toBe('off');
    expect(mic.track.stopped).toBe(true);
    expect(FakePc.all[0].connectionState).toBe('closed');
  });
});

describe('the Redis link between relay instances: health check and log', () => {
  it('says connected only when both connections are ready, and down only when ioredis gave up', () => {
    expect(redisState('ready', 'ready')).toBe('connected');
    expect(redisState('ready', 'reconnecting')).toBe('connecting');
    expect(redisState('connecting', 'connect')).toBe('connecting');
    expect(redisState('close', 'ready')).toBe('connecting');
    expect(redisState('wait', 'wait')).toBe('connecting');
    expect(redisState('end', 'ready')).toBe('down');
    expect(redisState()).toBe('connecting');
  });

  it('never writes the password of REDIS_URL to the log', () => {
    const url = 'rediss://default:s3cr%2Ft@example-123.upstash.io:6379';
    expect(redisErrorText(new Error('WRONGPASS invalid username-password pair s3cr/t'), url)).toBe('WRONGPASS invalid username-password pair ***');
    expect(redisErrorText(new Error('getaddrinfo ENOTFOUND example-123.upstash.io'), url)).toBe('getaddrinfo ENOTFOUND example-123.upstash.io');
    expect(redisErrorText('plain words', 'not a url')).toBe('plain words');
    expect(redisErrorText(new Error('x'.repeat(500)), url)).toHaveLength(300);
  });

  it('a Redis that cannot be reached: the health check says connecting, the log gets one line per connection, close ends it', async () => {
    const lines: string[] = [];
    const bus = redisBus('redis://:hunter2@127.0.0.1:1', (line) => lines.push(line));
    try {
      await new Promise((r) => setTimeout(r, 500));
      expect(bus.state()).toBe('connecting');
      expect(lines).toHaveLength(2);
      expect(lines.some((l) => l.startsWith('[world] redis (pub): '))).toBe(true);
      expect(lines.some((l) => l.startsWith('[world] redis (sub): '))).toBe(true);
      expect(lines.join('\n')).not.toContain('hunter2');
      // publishing into a broken link is harmless: the rooms keep working on this instance
      expect(() => bus.publish('abcdefghjk', 'inst', { k: 'who' })).not.toThrow();
      // the health check waits for the link, but not for long
      const t = Date.now();
      await bus.linked(300);
      expect(Date.now() - t).toBeGreaterThanOrEqual(295);
      expect(bus.state()).toBe('connecting');
    } finally {
      bus.close();
    }
    expect(bus.state()).toBe('down');
    await bus.linked(60_000); // (nothing to wait for any more: at once)
  });
});
