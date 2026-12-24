// The shared world's relay (docs/SHARED_WORLD.md): one WebSocket per player, private rooms by invitation code. It forwards names, looks,
// positions, chat lines and voice-call signals between the people in a room and keeps them in memory only while someone is there.
//
//   GET       /api/world  -> { ok, v, shared, redis, ice }   (a health check, and the servers a voice call uses to find a way between two
//                                                       networks; redis: 'off' without REDIS_URL, else 'connected' | 'connecting' | 'down')
//   WebSocket /api/world  -> the protocol of api/_lib/worldproto.ts
//
// WebSockets on Vercel need Fluid compute (on by default for this project); a connection lasts at most the function's maxDuration
// (vercel.json). The app is told so in its welcome and opens the next connection before that, which takes over as the same player; one that
// is cut all the same reconnects by itself within the 30 s grace (worldproto AWAY_GRACE_MS).
// Env (all optional): REDIS_URL, a Redis for the instances to share rooms (Upstash from Vercel's Marketplace sets it; without it each
// instance relays only the players connected to it). WORLD_TURN_URLS (comma-separated turn:/turns: URLs), WORLD_TURN_USERNAME and
// WORLD_TURN_CREDENTIAL, a TURN server for voice between networks that block direct connections. WORLD_ORIGINS, extra origins
// allowed to connect (comma-separated). WORLD_OFF=1 turns the relay off. (WORLD_LIMIT_S, the time limit of a connection, is for the tests:
// tools/world-relay.mjs --limit.)
import http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { createHub } from './_lib/worldhub';
import { redisBus } from './_lib/worldbus';
import { CONNECTION_LIMIT_S, FRAME_MAX, WORLD_PROTO, renewAfterMs } from './_lib/worldproto';

const env = process.env;
const off = env.WORLD_OFF === '1';
const bus = !off && env.REDIS_URL ? redisBus(env.REDIS_URL) : null;
export const hub = createHub({ bus, renewMs: renewAfterMs(Number(env.WORLD_LIMIT_S) || CONNECTION_LIMIT_S) });

/** The servers a voice call may use: public STUN (finds each side's public address), plus TURN when one is configured. */
export function iceServers(e: NodeJS.ProcessEnv = env): { urls: string[]; username?: string; credential?: string }[] {
  const list: { urls: string[]; username?: string; credential?: string }[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const turn = (e.WORLD_TURN_URLS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^turns?:/.test(s));
  if (turn.length && e.WORLD_TURN_USERNAME && e.WORLD_TURN_CREDENTIAL) list.push({ urls: turn, username: e.WORLD_TURN_USERNAME, credential: e.WORLD_TURN_CREDENTIAL });
  return list;
}

/** Only the app's own pages (and localhost while developing) may open a connection. */
export function originAllowed(origin: string | undefined, host: string | undefined, extra = env.WORLD_ORIGINS ?? ''): boolean {
  if (!origin) return true; // not a browser page (a test client, a health probe)
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  if (host && o.host === host) return true;
  if (o.hostname === 'localhost' || o.hostname === '127.0.0.1') return true;
  return extra
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(o.origin);
}

const PER_ADDRESS = 8;
const PING_MS = 10_000;
/** how long the health check waits for an instance that is still connecting to Redis */
const HEALTH_WAIT_MS = 2_000;
const open = new Map<string, number>();
const addressOf = (req: http.IncomingMessage) => (String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || '?');

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  // the app's own pages (and localhost) may read it from another origin: a tab pointed at another relay while developing
  const origin = req.headers.origin;
  if (origin && originAllowed(origin, req.headers.host)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'method' }));
    return;
  }
  // Vercel pauses an instance that has answered and serves nobody. One that has just started would so never get to Redis, and would say
  // 'connecting' each time it is looked at: it finishes connecting first. (Not with a player on it: it is awake, and a call may be waiting
  // for the servers below.)
  if (bus && !wss.clients.size) await bus.linked(HEALTH_WAIT_MS);
  res.end(JSON.stringify({ ok: !off, v: WORLD_PROTO, shared: hub.shared, redis: bus ? bus.state() : 'off', ice: iceServers() }));
});

const wss = new WebSocketServer({
  server,
  maxPayload: FRAME_MAX,
  verifyClient: (info: { origin: string; req: http.IncomingMessage }, done: (ok: boolean, code?: number) => void) => {
    if (off) return done(false, 503);
    if (!originAllowed(info.origin, info.req.headers.host)) return done(false, 403);
    if ((open.get(addressOf(info.req)) ?? 0) >= PER_ADDRESS) return done(false, 429);
    done(true);
  },
});

wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
  const addr = addressOf(req);
  open.set(addr, (open.get(addr) ?? 0) + 1);
  let alive = true;
  const conn = hub.connect({
    send: (s) => {
      if (ws.readyState === ws.OPEN) ws.send(s);
    },
    close: (code, reason) => ws.close(code, reason),
  });
  ws.on('pong', () => (alive = true));
  ws.on('message', (data, binary) => conn.message(binary ? '' : String(data)));
  ws.on('error', () => undefined);
  ws.on('close', () => {
    clearInterval(ping);
    const n = (open.get(addr) ?? 1) - 1;
    if (n > 0) open.set(addr, n);
    else open.delete(addr);
    conn.close();
  });
  // a phone that lost its network never says goodbye: a ping without an answer until the next one is due (so within 10 to 20 s) and the
  // connection is closed (the player shows as reconnecting)
  const ping = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ws.ping();
  }, PING_MS);
});

const tick = setInterval(() => hub.tick(), 1000);
tick.unref?.();

export default server;
