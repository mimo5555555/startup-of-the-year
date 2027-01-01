// The game's own Arabic never guesses the player's gender (GAME_DESIGN §8.5): menus, buttons, goals, steps, hints, culture cards and
// coaching are written with verbal nouns, passives and «لنـ…» instead of «اطلب / اطلبي». What a character says (`line`, `reply`, …) and
// the translation of a phrase (`phrase`, `gloss`, …) are not checked here: they follow the character's own voice.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { STRINGS } from '../src/i18n';
import { genderedWords } from './_arabicGender';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The content fields whose text the game shows in its own voice. */
const UI_FIELDS = new Set(['text', 'title', 'label', 'setup', 'hint', 'gives', 'note', 'tip', 'blurb', 'intro', 'uniqueStep', 'prompt']);

const contentModules = import.meta.glob<Record<string, unknown>>('../../../packages/content/src/**/*.ts', { eager: true });

/** Every { en, ar } text of the content packages that sits under a UI field, by where it was found. */
function contentUiTexts(): Record<string, string> {
  const out: Record<string, string> = {};
  const seen = new Set<object>();
  const visit = (v: unknown, where: string, field: string): void => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    const o = v as Record<string, unknown>;
    if (UI_FIELDS.has(field) && typeof o.ar === 'string') out[where] = o.ar;
    if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${where}[${i}]`, field));
    else for (const [k, x] of Object.entries(o)) if (typeof x !== 'function') visit(x, `${where}.${k}`, k);
  };
  for (const [file, mod] of Object.entries(contentModules)) {
    for (const [name, v] of Object.entries(mod)) visit(v, `${file.replace(/^.*content\/src\//, '')} ${name}`, name);
  }
  return out;
}

/** The Arabic string literals of the code that builds texts in functions (coaching, goal lists, rows), by file:line. */
function codeArabic(dirs: string[], skip: RegExp): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string): void => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(n) && !skip.test(relative(ROOT, p))) {
        const src = readFileSync(p, 'utf8');
        for (const m of src.matchAll(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g)) {
          if (!/[؀-ۿ]/.test(m[0])) continue;
          out[`${relative(ROOT, p)}:${src.slice(0, m.index).split('\n').length}`] = m[0];
        }
      }
    }
  };
  for (const d of dirs) walk(join(ROOT, d));
  return out;
}

describe('the Arabic of the game never guesses the player’s gender', () => {
  it('in every app string', () => {
    const texts = STRINGS.ar as Record<string, string>;
    expect(Object.keys(texts).length).toBeGreaterThan(1200);
    expect(genderedWords(texts)).toEqual([]);
  });

  it('in the goals, steps, hints, labels and culture cards of every city', () => {
    const texts = contentUiTexts();
    expect(Object.keys(texts).length).toBeGreaterThan(1300);
    // the walk reaches the goals and culture cards that the newer cities pass as plain arguments too
    const values = Object.values(texts);
    expect(values).toContain('شراء 4 أشياء بالحديث بالروسية');
    expect(values.some((v) => v.startsWith('كلمة «خيزيليخ» ليس لها مقابل واحد'))).toBe(true);
    expect(genderedWords(texts)).toEqual([]);
  });

  it('in the coaching, goal lists and rows that the code builds', () => {
    // The strings modules and the content are checked above. The word lists of the guide and of the reader of English and Arabic (sayit.ts) are
    // what a player may type, not what the game says.
    const texts = codeArabic(['packages/engine/src', 'packages/game/src', 'apps/mobile/src'], /^apps\/mobile\/src\/(strings\/|guide\/guideLogic\.ts$)|^packages\/engine\/src\/sayit\.ts$/);
    expect(Object.keys(texts).some((w) => w.startsWith('packages/engine/src/feedback.ts'))).toBe(true);
    expect(genderedWords(texts)).toEqual([]);
  });
});
