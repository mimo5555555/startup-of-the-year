import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import { legalSite } from './src/legal/site';

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

// `--mode artifact` inlines everything into one HTML file (for the shareable sample). Otherwise the website's policy pages are served and
// built too (src/legal/site.ts), with the business's details from the environment (docs/LEGAL.md).
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'artifact' ? [viteSingleFile()] : [legalSite(process.env)])],
  resolve: {
    alias: {
      '@lw/core': p('../../packages/core/src/index.ts'),
      '@lw/content': p('../../packages/content/src/index.ts'),
      '@lw/engine': p('../../packages/engine/src/index.ts'),
      '@lw/game': p('../../packages/game/src/index.ts'),
      '@lw/world': p('../../packages/world/src/index.ts'),
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    outDir: mode === 'artifact' ? 'dist-artifact' : 'dist',
  },
  // the shared world's relay while developing (node tools/world-relay.mjs): the same address as on Vercel, /api/world
  server: { port: 5173, proxy: { '/api/world': { target: 'http://127.0.0.1:8787', ws: true } } },
}));
