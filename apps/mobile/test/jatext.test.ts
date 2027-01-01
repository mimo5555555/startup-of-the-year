// How a line of the language is laid out (components/JaText.tsx): each word is a box of its own, and its marks stay with it. (「Супер, ты просто
// чудо!」 had its 「!」 at the beginning of the next line on a phone.)
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { putSaved, wipeSaved } from './_fakeStorage';

afterEach(() => {
  wipeSaved();
  vi.resetModules();
});

async function pieces(target: string, line: string, romaji = true): Promise<string[]> {
  if (target !== 'ja') putSaved('lw.target', target);
  const [{ JaText }, { LEXICON }, { tokenize }] = await Promise.all([import('../src/components/JaText'), import('../src/target'), import('@lw/content')]);
  const { tokens } = tokenize(line, LEXICON);
  const html = renderToStaticMarkup(createElement(JaText, { tokens, furigana: false, romaji, onTap: () => undefined }));
  const inner = html.replace(/^<span class="ja[^>]*>/, '').replace(/<\/span>$/, '');
  // the boxes a line may break between: a word and its marks in one of them, or a word alone
  const out: string[] = [];
  let depth = 0;
  let box = '';
  for (const part of inner.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (/^<\//.test(part)) depth--;
    else if (part.startsWith('<')) depth++;
    box += part;
    if (depth === 0) {
      const words = [...box.matchAll(/class="jp">([^<]*)</g)].map((m) => m[1]).join('');
      if (words) out.push(words);
      box = '';
    }
  }
  return out;
}

describe('a mark stands on the line of its words', () => {
  // (the 「、」 and 「。」 of every Japanese line with readings hung at the height of the readings, 11 px too low)
  it.each([
    ['ru', 'Привет! Как дела?'],
    ['ja', 'ようこそ、桜町|へ|。'],
  ])('in %s each mark has an empty reading row under it, as each word has a reading', async (target, line) => {
    if (target !== 'ja') putSaved('lw.target', target);
    const [{ JaText }, { LEXICON }, { tokenize }] = await Promise.all([import('../src/components/JaText'), import('../src/target'), import('@lw/content')]);
    const { tokens } = tokenize(line, LEXICON);
    const render = (romaji: boolean) => renderToStaticMarkup(createElement(JaText, { tokens, furigana: false, romaji }));
    const rows = (html: string) => html.match(/class="rm"/g)?.length ?? 0;
    expect(tokens.some((t) => t.punct)).toBe(true);
    expect(rows(render(true))).toBe(tokens.length);
    expect(rows(render(false))).toBe(0);
  });
});

describe('a word and its marks are one box', () => {
  it.each([
    ['ru', 'Супер, ты просто чудо! Жду тебя здесь.', ['Супер,', 'ты', 'просто', 'чудо!', 'Жду', 'тебя', 'здесь.']],
    ['es', '¡Hola, Sam! ¿Me traes una barra?', ['¡Hola,', 'Sam!', '¿Me', 'traes', 'una', 'barra?']],
    ['de', 'Hallo! Hat alles geklappt?', ['Hallo!', 'Hat', 'alles', 'geklappt?']],
    ['ja', '「|ありがとう|」|と|言います|。', ['「ありがとう」', 'と', '言います。']],
  ])('%s', async (target, line, want) => {
    expect(await pieces(target, line)).toEqual(want);
    expect(await pieces(target, line, false)).toEqual(want);
  });
});
