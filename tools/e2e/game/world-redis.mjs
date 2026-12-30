#!/usr/bin/env node
// The link between relay instances over a real Redis (api/_lib/worldbus.ts and worldhub.ts), without a browser. Every "instance" here is a
// hub with its own two connections, as each Vercel function instance has. Redis runs with TLS, a user and a password, like the address
// Upstash gives (rediss://default:…@host:port), and behind a small proxy that adds network delay, different for every connection.
//
//   node tools/e2e/game/world-redis.mjs            all parts, side by side (about half a minute); needs redis-server (6+, with TLS) and openssl
//   node tools/e2e/game/world-redis.mjs --part 2   one part only: 1 two instances, 2 cold starts, 3 an outage, 4 Redis comes up late,
//                                                  5 Redis cuts the connections, 6 a player reconnects through a third instance,
//                                                  7 the health check (GET /api/world) of an instance that has just started,
//                                                  8 the daily job (GET /api/daily) that keeps a free database in use
//
// What must hold: two players of one room on different instances see each other, move and chat, however the connections come up, and again
// after Redis was away; a newcomer finds everyone in the first list they get; and nobody is said to leave who did not.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import http from 'node:http';
import { register } from 'node:module';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PARTS = 8;
const at = process.argv.indexOf('--part');
const PART = at > 0 ? Number(process.argv[at + 1]) : 0;
if (!PART) {
  const runs = Array.from({ length: PARTS }, (_, i) => {
    const p = spawn(process.execPath, [process.argv[1], '--part', String(i + 1)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    return new Promise((ok) => p.on('close', (code) => (process.stdout.write(out), ok(code === 0))));
  });
  const ok = (await Promise.all(runs)).every(Boolean);
  console.log(`world-redis: ${ok ? 'PASS' : 'FAILED'}`);
  process.exit(ok ? 0 : 1);
}

const dir = mkdtempSync(join(tmpdir(), 'lw-redis-'));
const sh = (...a) => execFileSync('openssl', a, { cwd: dir, stdio: 'pipe' });
sh('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=lw test ca', '-keyout', 'ca.key', '-out', 'ca.crt');
sh('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', 'r.key', '-out', 'r.csr');
sh('x509', '-req', '-in', 'r.csr', '-CA', 'ca.crt', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '2', '-copy_extensions', 'copy', '-out', 'r.crt');
// Node reads extra certificate authorities only when it starts: start again with ours
if (!process.env.LW_REDIS_CHILD) {
  const again = spawn(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, LW_REDIS_CHILD: dir, NODE_EXTRA_CA_CERTS: join(dir, 'ca.crt') } });
  const code = await new Promise((ok) => again.on('exit', (c) => ok(c ?? 1)));
  rmSync(dir, { recursive: true, force: true });
  process.exit(code);
}
rmSync(dir, { recursive: true, force: true });
const certs = process.env.LW_REDIS_CHILD;

register('./_tsresolve.mjs', import.meta.url);
const { createHub } = await import('../../../api/_lib/worldhub.ts');
const { redisBus } = await import('../../../api/_lib/worldbus.ts');
const { newRoomCode } = await import('../../../api/_lib/worldproto.ts');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((r) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  });
const PORT = await freePort();

// ---------------- Redis, and the network in front of it ----------------
let redis = null;
async function redisUp() {
  redis = spawn(
    'redis-server',
    ['--port', '0', '--tls-port', String(PORT), '--tls-cert-file', join(certs, 'r.crt'), '--tls-key-file', join(certs, 'r.key'), '--tls-ca-cert-file', join(certs, 'ca.crt'),
      '--tls-auth-clients', 'no', '--requirepass', 's3cret-password', '--save', '', '--appendonly', 'no'],
    { stdio: 'ignore' },
  );
  for (let i = 0; i < 100; i++) {
    const ok = await new Promise((r) => {
      const c = net.connect(PORT, '127.0.0.1', () => (c.destroy(), r(true)));
      c.on('error', () => r(false));
    });
    if (ok) return;
    await wait(50);
  }
  throw new Error('redis-server did not start');
}
async function redisDown() {
  const gone = new Promise((r) => redis.on('exit', r));
  redis.kill();
  await gone;
}
/** each connection takes up to `jitter` ms longer to open, and every piece of data `lag` ms each way */
const line = { jitter: 0, lag: 0 };
const lines = new Set();
const proxy = net.createServer(async (a) => {
  a.on('error', () => undefined);
  lines.add(a);
  a.on('close', () => lines.delete(a));
  const { jitter, lag } = line;
  a.pause();
  await wait(Math.random() * jitter);
  const b = net.connect(PORT, '127.0.0.1');
  b.on('error', () => a.destroy());
  a.on('close', () => b.destroy());
  b.on('close', () => a.destroy());
  const pass = (from, to) => from.on('data', (d) => (lag ? setTimeout(() => to.writable && to.write(d), lag) : to.write(d)));
  pass(a, b);
  pass(b, a);
  a.resume();
});
await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
const URL_ = `rediss://default:s3cret-password@localhost:${proxy.address().port}`;

// ---------------- instances and players ----------------
const instances = new Set();
/** `speed`: how fast the hub's clock runs (its timeouts are tens of seconds) */
function instance(speed = 1) {
  const t0 = Date.now();
  const bus = redisBus(URL_, () => undefined);
  const hub = createHub({ bus, now: () => t0 + (Date.now() - t0) * speed });
  const timer = setInterval(() => hub.tick(), 1000 / speed);
  const it = { bus, hub, stop: () => (clearInterval(timer), bus.close(), instances.delete(it)) };
  instances.add(it);
  return it;
}
const pose = (x) => ({ x, z: -7.7, h: 0, m: 0, place: 'tokyo' });
/** a player as the app keeps the room: who is there, where, and the chat; and every kind of message they got */
function player(inst, room, pid, name, x) {
  const there = new Map();
  const chat = [];
  const got = [];
  const p = { pid, there, chat, got, first: null, waited: null, code: null };
  const t0 = Date.now();
  const conn = inst.hub.connect({
    send: (raw) => {
      const m = JSON.parse(raw);
      got.push(m.t);
      if (m.t === 'welcome') {
        p.first ??= m.members.map((o) => o.pid);
        p.waited ??= Date.now() - t0;
        there.clear();
        for (const o of m.members) there.set(o.pid, o);
        chat.push(...m.chat.map((l) => l.text));
      } else if (m.t === 'join') there.set(m.m.pid, m.m);
      else if (m.t === 'leave') there.delete(m.pid);
      else if (m.t === 'away' && there.has(m.pid)) there.get(m.pid).away = m.away;
      else if (m.t === 's' && there.has(m.pid)) Object.assign(there.get(m.pid), { x: m.x });
      else if (m.t === 'chat') chat.push(m.line.text);
    },
    close: (code) => (p.code = code),
  });
  const say = (msg) => conn.message(JSON.stringify(msg));
  say({ t: 'hello', v: 1, room, pid, name, look: {}, pose: pose(x) });
  return Object.assign(p, { say, move: (to) => say({ t: 's', ...pose(to) }), close: () => conn.close() });
}
const until = async (what, ms) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (what()) return Date.now() - t;
    await wait(5);
  }
  return null;
};
const see = (a, b) => a.there.has(b.pid) && b.there.has(a.pid);
const up = (...list) => until(() => list.every((i) => i.bus.state() === 'connected'), 8000);
const newRoom = () => newRoomCode((n) => randomBytes(n));
const results = [];
const check = (name, ok, detail = '') => (results.push(ok), console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`));

try {
  await redisUp();

  // 1. two warm instances, over TLS with a user and a password
  if (PART === 1) {
    const one = instance();
    const two = instance();
    check('TLS with user and password connects', (await up(one, two)) !== null);
    const room = newRoom();
    const ali = player(one, room, 'aliplayer1', 'Ali', 4);
    await wait(600);
    ali.say({ t: 'chat', text: 'anyone?' });
    const ibr = player(two, room, 'ibrplayer1', 'Ibrahim', 6);
    check('two warm instances: both see each other', (await until(() => see(ali, ibr), 2000)) !== null);
    check('the newcomer finds Ali and the chat in the first list', ibr.first?.includes(ali.pid) && ibr.chat.includes('anyone?'), `after ${ibr.waited} ms`);
    ali.move(3);
    ibr.say({ t: 'chat', text: 'konnichiwa' });
    check('a step and a message cross', (await until(() => ibr.there.get(ali.pid)?.x === 3 && ali.chat.includes('konnichiwa'), 2000)) !== null);
    ibr.say({ t: 'bye' });
    check('leaving crosses', (await until(() => !ali.there.has(ibr.pid), 2000)) !== null);
  }

  // 2. an instance that has just started: the player says hello while its connections to Redis are still coming up
  for (const [jitter, lag, rounds] of PART === 2 ? [[0, 0, 40], [15, 1, 60], [120, 4, 40]] : []) {
    Object.assign(line, { jitter, lag });
    const warm = instance();
    await up(warm);
    let missed = 0;
    let newcomers = 0;
    let late = 0;
    let slowest = 0;
    const round = async () => {
      const room = newRoom();
      const ali = player(warm, room, 'aliplayer1', 'Ali', 4);
      await wait(20 + Math.random() * 800);
      // (Ali may still be coming in himself: then the two hear of each other a moment after their first lists)
      const aliIn = ali.first !== null;
      if (aliIn) newcomers++;
      const cold = instance();
      const ibr = player(cold, room, 'ibrplayer1', 'Ibrahim', 6);
      const took = await until(() => see(ali, ibr), 2500);
      if (took === null) missed++;
      else slowest = Math.max(slowest, took);
      if (aliIn && !ibr.first?.includes(ali.pid)) late++;
      ibr.say({ t: 'bye' });
      ali.say({ t: 'bye' });
      cold.stop();
    };
    for (let i = 0; i < rounds; i += 5) await Promise.all(Array.from({ length: 5 }, round));
    const name = `an instance that has just started (connections up to ${jitter} ms apart, ${lag} ms away)`;
    check(`${name}: both see each other`, missed === 0, `${rounds - missed} of ${rounds}, slowest ${slowest} ms`);
    check(`${name}: whoever was in is in the newcomer's first list`, late === 0, `${newcomers - late} of ${newcomers}`);
    warm.stop();
  }
  Object.assign(line, { jitter: 5, lag: 1 });

  // 3. Redis goes away in the middle of a session, long enough for each side to give the other up, and comes back
  if (PART === 3) {
    const one = instance(20);
    const two = instance(20);
    await up(one, two);
    const room = newRoom();
    const ali = player(one, room, 'aliplayer1', 'Ali', 4);
    const ibr = player(two, room, 'ibrplayer1', 'Ibrahim', 6);
    assert.ok((await until(() => see(ali, ibr), 2000)) !== null, 'they met before the outage');
    await redisDown();
    await until(() => !ali.there.has(ibr.pid) && !ibr.there.has(ali.pid), 8000);
    ali.say({ t: 'chat', text: 'are you there?' });
    await wait(200);
    await redisUp();
    const back = await up(one, two);
    const took = await until(() => see(ali, ibr), 4000);
    check('Redis back after an outage: both see each other again', took !== null, took === null ? `links back after ${back} ms, players never` : `${took} ms after the links`);
    check('a message written during the outage arrives, once', (await until(() => ibr.chat.includes('are you there?'), 1500)) !== null && ibr.chat.length === 1);
    ali.move(9);
    check('and they see each other move', (await until(() => ibr.there.get(ali.pid)?.x === 9, 1500)) !== null);
  }

  // 4. Redis not there when the room opens (each instance keeps serving its own players), then it comes up
  if (PART === 4) {
    await redisDown();
    const one = instance();
    const two = instance();
    const room = newRoom();
    const ali = player(one, room, 'aliplayer1', 'Ali', 4);
    const near = player(one, room, 'nearplayer', 'Chika', 5);
    const ibr = player(two, room, 'ibrplayer1', 'Ibrahim', 6);
    check('without Redis, players on the same instance see each other', (await until(() => see(ali, near), 2500)) !== null, `let in after ${ali.waited} ms`);
    await wait(1000);
    await redisUp();
    await up(one, two);
    check('Redis comes up later: the open room is linked', (await until(() => see(ali, ibr) && see(near, ibr), 4000)) !== null);
  }

  // 5. Redis closes the instances' connections (a hosted one does that to idle ones) while they play: nobody may be said to leave
  if (PART === 5) {
    const one = instance();
    const two = instance();
    await up(one, two);
    const room = newRoom();
    const ali = player(one, room, 'aliplayer1', 'Ali', 4);
    const ibr = player(two, room, 'ibrplayer1', 'Ibrahim', 6);
    assert.ok((await until(() => see(ali, ibr), 2000)) !== null, 'they met before the cuts');
    let missed = 0;
    let slowest = 0;
    for (let i = 1; i <= 25; i++) {
      // all four, or some of them
      for (const c of [...lines]) if (i % 5 === 0 || Math.random() < 0.6) c.destroy();
      await wait(Math.random() * 60);
      ali.say({ t: 'chat', text: `line ${i}` });
      ali.move(i);
      const took = await until(() => ibr.chat.includes(`line ${i}`) && ibr.there.get(ali.pid)?.x === i, 3000);
      if (took === null) missed++;
      else slowest = Math.max(slowest, took);
      await wait(1050); // (five lines in five seconds is the limit)
    }
    check('Redis cuts connections 25 times: every line and position arrives', missed === 0, `${25 - missed} of 25, slowest ${slowest} ms`);
    check('nobody was said to leave', !ali.got.includes('leave') && !ibr.got.includes('leave'));
  }

  // 6. Ibrahim's connection drops and he comes back through a third instance, while the one he left still counts him as reconnecting
  if (PART === 6) {
    const [one, two, three] = [instance(), instance(), instance()];
    await up(one, two, three);
    let wrong = 0;
    let late = 0;
    let left = 0;
    const round = async (i) => {
      const room = newRoom();
      const ali = player(one, room, 'aliplayer1', 'Ali', 4);
      const old = player(two, room, 'ibrplayer1', 'Ibrahim', 6);
      await until(() => see(ali, old), 2500);
      // half of the time the old connection is still open (the app opens the next one before the old one ends)
      if (i % 2) old.close();
      await wait(Math.random() * 40);
      const ibr = player(three, room, 'ibrplayer1', 'Ibrahim', 7);
      await until(() => ibr.first && ali.there.get(ibr.pid)?.x === 7, 2500);
      await wait(300);
      ibr.move(8);
      const ok = await until(() => ali.there.get(ibr.pid)?.x === 8 && !ali.there.get(ibr.pid).away, 1500);
      if (ok === null) wrong++;
      if (!ibr.first?.includes(ali.pid)) late++;
      if (ali.got.includes('leave') || (i % 2 === 0 && (ali.got.includes('away') || old.code !== 4001))) left++;
      ali.say({ t: 'bye' });
      ibr.say({ t: 'bye' });
    };
    for (let i = 0; i < 40; i += 10) await Promise.all(Array.from({ length: 10 }, (_, k) => round(i + k)));
    check('back through a third instance: Ali sees Ibrahim there and moving', wrong === 0, `${40 - wrong} of 40`);
    check('Ibrahim finds Ali in the first list', late === 0, `${40 - late} of 40`);
    check('nobody was said to leave, nor to reconnect when the next connection came first', left === 0, `${40 - left} of 40`);
  }

  // 7. The relay itself, paused as soon as it has answered, as Vercel does with an instance that serves nobody. Whoever looks at its health
  // right after a deployment must not read 'connecting' while Redis is fine.
  if (PART === 7) {
    Object.assign(line, { jitter: 150, lag: 4 });
    const port = await freePort();
    const relay = spawn(process.execPath, [fileURLToPath(new URL('../../world-relay.mjs', import.meta.url)), '--port', String(port)], {
      env: { ...process.env, REDIS_URL: URL_ },
    });
    let said = '';
    for (const from of [relay.stdout, relay.stderr]) from.on('data', (d) => (said += d));
    const health = async (awake = 0) => {
      relay.kill('SIGCONT');
      await wait(awake);
      const t = Date.now();
      const { redis: state } = await (await fetch(`http://127.0.0.1:${port}/api/world`)).json();
      relay.kill('SIGSTOP');
      return { state, ms: Date.now() - t };
    };
    try {
      assert.ok((await until(() => said.includes('world relay:'), 10_000)) !== null, 'the relay started');
      const first = await health();
      check('an instance that has just started: its first health check says connected', first.state === 'connected', `${first.state} after ${first.ms} ms`);
      check('and its log has no error', !said.includes('redis ('), said.split('\n').find((l) => l.includes('redis (')));
      await redisDown();
      const away = await health(300);
      check('Redis away: the health check says connecting, within three seconds', away.state === 'connecting' && away.ms < 3000, `${away.state} after ${away.ms} ms`);
    } finally {
      relay.kill('SIGKILL');
    }
  }

  // 8. The daily job (api/daily.ts), as Vercel calls it: one key with the time of the run, and a failed run when Redis refuses it.
  if (PART === 8) {
    Object.assign(line, { jitter: 100, lag: 45 }); // (from Washington to Frankfurt)
    const { default: daily } = await import('../../../api/daily.ts');
    const { default: Redis } = await import('ioredis');
    const server = http.createServer(daily);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const run = async (url, by = 'vercel-cron/1.0') => {
      process.env.REDIS_URL = url;
      const t = Date.now();
      const res = await fetch(`http://127.0.0.1:${server.address().port}/api/daily`, { headers: { 'User-Agent': by } });
      return { status: res.status, ...(await res.json()), ms: Date.now() - t };
    };
    const said = [];
    const log = console.log;
    const look = new Redis(URL_);
    const calls = async (cmd) => Number(new RegExp(`cmdstat_${cmd}:calls=(\\d+)`).exec(await look.info('commandstats'))?.[1] ?? 0);
    try {
      console.log = (l) => said.push(l);
      const wrong = await run(URL_.replace('s3cret-password', 'another-password'));
      const byHand = await run(URL_, 'curl/8');
      const before = await calls('set');
      const first = await run(URL_);
      const once = await calls('set');
      const again = await run(URL_);
      const after = await calls('set');
      const seen = await run(URL_, 'curl/8');
      const reads = await calls('get');
      console.log = log;
      check('a wrong password: a failed run, quickly, with the reason in the log', wrong.status === 503 && !wrong.ok && wrong.ms < 6000 && /WRONGPASS/.test(said[0]), `${wrong.status} after ${wrong.ms} ms; ${said[0]}`);
      check('no password is in the log', !/another-password|s3cret-password/.test(said.join()));
      check('a call by hand before the first run says that there was none, and writes nothing', byHand.status === 200 && byHand.lastRun === null && before === 0);
      check('the daily run writes its time once', first.status === 200 && first.redis === 'used' && Date.now() - Date.parse(first.lastRun) < 20_000 && once === 1, `${first.status} after ${first.ms} ms, ${first.lastRun}`);
      check('a second run right after it writes nothing', again.status === 200 && after === 1, `${after - once} written`);
      check('a call by hand shows when the last run was', seen.lastRun === first.lastRun && reads === 1, `${seen.lastRun}, ${reads} read`);
      const [keys, ttl] = [await look.keys('*'), await look.ttl('lw:daily:last')];
      check('one key is stored, and it goes by itself', keys.join() === 'lw:daily:last' && ttl > 0 && ttl <= 60 * 86_400, `${keys.join(' ')}, ${Math.round(ttl / 86_400)} days`);
      const clients = (await look.client('LIST')).trim().split('\n').length;
      check('and its connection is closed', clients === 1, `${clients - 1} left open`);
    } finally {
      console.log = log;
      look.disconnect();
      server.close();
    }
  }
} finally {
  for (const i of [...instances]) i.stop();
  proxy.close();
  redis?.kill();
}
process.exit(results.length && results.every(Boolean) ? 0 : 1);
