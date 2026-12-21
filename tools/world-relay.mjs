#!/usr/bin/env node
// The shared world's relay on this computer, for development and the e2e tests: the very server of Vercel's /api/world function
// (api/world.ts, imported as it is), listening on a port. The app's dev server proxies /api/world here (apps/mobile/vite.config.ts).
//
//   node tools/world-relay.mjs                      ws://127.0.0.1:8787/api/world
//   node tools/world-relay.mjs --port 8788          a second relay
//   REDIS_URL=redis://127.0.0.1:6379 node tools/world-relay.mjs --port 8788
//                                                   relays that share their rooms through Redis, as Vercel's instances do
import { register } from 'node:module';

register('./e2e/game/_tsresolve.mjs', import.meta.url);

const at = process.argv.indexOf('--port');
const port = (at > 0 && Number(process.argv[at + 1])) || Number(process.env.PORT) || 8787;
const { default: server, hub } = await import('../api/world.ts');

server.listen(port, '127.0.0.1', () => {
  console.log(`world relay: ws://127.0.0.1:${port}/api/world (instance ${hub.inst}, rooms shared between instances: ${hub.shared})`);
});
const stop = () => {
  server.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
