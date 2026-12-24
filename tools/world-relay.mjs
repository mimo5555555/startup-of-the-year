#!/usr/bin/env node
// The shared world's relay on this computer, for development and the e2e tests: the very server of Vercel's /api/world function
// (api/world.ts, imported as it is), listening on a port. The app's dev server proxies /api/world here (apps/mobile/vite.config.ts).
//
//   node tools/world-relay.mjs                      ws://127.0.0.1:8787/api/world
//   node tools/world-relay.mjs --port 8788          a second relay
//   REDIS_URL=redis://127.0.0.1:6379 node tools/world-relay.mjs --port 8788
//                                                   relays that share their rooms through Redis, as Vercel's instances do
//   node tools/world-relay.mjs --limit 40           ends every connection after 40 s, as Vercel does after 300 s
import { register } from 'node:module';

register('./e2e/game/_tsresolve.mjs', import.meta.url);

const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? Number(process.argv[at + 1]) : 0;
};
const port = arg('--port') || Number(process.env.PORT) || 8787;
const limit = arg('--limit');
if (limit) process.env.WORLD_LIMIT_S = String(limit); // (read by api/world.ts when it is imported)
const { default: server, hub } = await import('../api/world.ts');

if (limit) server.on('upgrade', (_req, socket) => setTimeout(() => socket.destroy(), limit * 1000));
server.listen(port, '127.0.0.1', () => {
  console.log(
    `world relay: ws://127.0.0.1:${port}/api/world (instance ${hub.inst}, rooms shared between instances: ${hub.shared}${limit ? `, each connection ends after ${limit} s` : ''})`,
  );
});
const stop = () => {
  server.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
