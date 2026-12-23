// The shared world's relay (api/_lib/worldhub.ts), its protocol checks (worldproto.ts) and the app's connection (src/net/sharedSession.ts),
// with fake sockets and a fake clock. The browser test with two independent browsers is tools/e2e/game/shared-world.mjs.
import { describe, expect, it } from 'vitest';
import { createHub, type Bus, type BusMsg, type Sock } from '../../../api/_lib/worldhub';
import { redisBus, redisErrorText, redisState } from '../../../api/_lib/worldbus';
import {
  AWAY_GRACE_MS,
  CHAT_MAX,
  NAME_MAX,
  ROOM_MAX,
  WORLD_PROTO,
  cleanName,
  cleanPose,
  cleanRoomCode,
  cleanText,
  newRoomCode,
  parseClientMsg,
  type ServerMsg,
} from '../../../api/_lib/worldproto';
import { SharedSession, type WsLike } from '../src/net/sharedSession';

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

function setup(opts: { bus?: Bus; inst?: string } = {}) {
  let t = 1_000_000;
  const hub = createHub({ now: () => t, bus: opts.bus, inst: opts.inst, id: (() => { let n = 0; return () => `line${++n}`; })() });
  const join = (pid: string, room = ROOM, name = pid, at = pose()) => {
    const sock = new FakeSock();
    const conn = hub.connect(sock);
    conn.message(JSON.stringify({ t: 'hello', v: WORLD_PROTO, room, pid, name, look: { top: '#123456' }, pose: at }));
    return { sock, conn, send: (m: object) => conn.message(JSON.stringify(m)) };
  };
  return { hub, join, advance: (ms: number) => (t += ms), now: () => t };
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

describe('the relay across two server instances (a Redis-like bus)', () => {
  function memoryBus() {
    const subs = new Map<string, Set<(from: string, msg: BusMsg) => void>>();
    let published = 0;
    const bus: Bus = {
      publish(room, from, msg) {
        published++;
        for (const fn of subs.get(room) ?? []) fn(from, JSON.parse(JSON.stringify(msg)));
      },
      subscribe(room, fn) {
        if (!subs.has(room)) subs.set(room, new Set());
        subs.get(room)!.add(fn);
        return () => subs.get(room)!.delete(fn);
      },
    };
    return { bus, count: () => published };
  }

  it('players on different instances meet, move, chat and leave as if on one', () => {
    const { bus } = memoryBus();
    const one = setup({ bus, inst: 'one' });
    const two = setup({ bus, inst: 'two' });
    const a = one.join('playeraaaa', ROOM, 'Ali', pose(1, 1));
    const b = two.join('playerbbbb', ROOM, 'Ibrahim', pose(2, 2));
    expect(a.sock.of('join')[0].m).toMatchObject({ pid: 'playerbbbb', name: 'Ibrahim' });
    // b's instance learned of a through the roll call (in its welcome, or as a join when the answer comes after it)
    expect([...b.sock.of('welcome')[0].members.map((m) => m.pid), ...b.sock.of('join').map((j) => j.m.pid)]).toContain('playeraaaa');
    a.sock.clear();
    b.send({ t: 's', x: 9, z: 9, h: 0, m: 4, place: 'tokyo' });
    expect(a.sock.of('s')[0]).toMatchObject({ pid: 'playerbbbb', x: 9 });
    a.send({ t: 'chat', text: 'hi' });
    expect(b.sock.of('chat')[0].line.text).toBe('hi');
    b.send({ t: 'bye' });
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
  });

  it('a room on one instance only sends no positions through the bus', () => {
    const { bus, count } = memoryBus();
    const one = setup({ bus, inst: 'one' });
    const a = one.join('playeraaaa');
    one.join('playerbbbb');
    const before = count();
    for (let i = 0; i < 20; i++) a.send({ t: 's', x: i, z: 0, h: 0, m: 4, place: 'tokyo' });
    expect(count()).toBe(before);
  });

  it('players of an instance that went silent are dropped after the heartbeat timeout', () => {
    const { bus } = memoryBus();
    const one = setup({ bus, inst: 'one' });
    const two = setup({ bus, inst: 'two' });
    const a = one.join('playeraaaa');
    two.join('playerbbbb');
    a.sock.clear();
    // instance two stops (no ticks, no heartbeats); instance one ticks on
    for (let s = 0; s < 40; s++) {
      one.advance(1000);
      one.hub.tick();
    }
    expect(a.sock.of('leave')).toEqual([{ t: 'leave', pid: 'playerbbbb' }]);
  });
});

describe('the app connection', () => {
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
  }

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
      setTimeout: (fn, ms) => timers.push({ at: t + ms, fn }),
      clearTimeout: () => undefined,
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

  it('notices a connection that went silent (a phone that changed networks) and reconnects', () => {
    const { s, ws, run } = session();
    s.start();
    ws().open();
    ws().recv({ t: 'welcome', you: 'playeraaaa', room: ROOM, members: [], chat: [], shared: false });
    const first = ws();
    run(41_000);
    s.tick();
    expect(s.status).toBe('reconnecting');
    run(500);
    expect(ws()).not.toBe(first);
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
    } finally {
      bus.close();
    }
    expect(bus.state()).toBe('down');
  });
});
