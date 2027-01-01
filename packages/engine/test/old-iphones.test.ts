// The app opens on iPhones older than iOS 16.4 (an iPhone 7 stays on iOS 15): their Safari cannot read a lookbehind in a pattern. One of them
// anywhere in the code stops the whole script, and the page stays blank. From the first European town until this test there were nine.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../..');
const sources = ['packages/core/src', 'packages/content/src', 'packages/engine/src', 'packages/game/src', 'packages/world/src', 'apps/mobile/src'].flatMap((dir) =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(ROOT, dir, f)),
);

describe('what Safari before iOS 16.4 cannot read', () => {
  it('is nowhere in the code of the app', () => {
    expect(sources.length).toBeGreaterThan(300);
    const found = sources.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => (/\(\?<[=!]|\bstatic\s*\{/.test(line) ? [`${relative(ROOT, file)}:${i + 1}: ${line.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });
});
