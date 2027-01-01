// Moscow's Russian content (Russian step 1): every word of every line, chip, reaction and slot option is in the Russian dictionary, « »
// and the dash — are punctuation, a hyphenated word (по-арабски) is one word, a word is found whatever its letter case, each word carries
// its reading aid with the stress (привет → privét), and the slots, characters and scenarios hang together.
import { describe, expect, it } from 'vitest';
import { MOSCOW_CHARACTERS, MOSCOW_SCENARIOS, RU_FRIENDLY, RU_LEXICON, RU_REACTIONS, RU_SLOTS, RU_WORDS, plainText, tokenize } from '../src';

function allLines(): string[] {
  const out: string[] = [...Object.values(RU_REACTIONS), ...Object.values(RU_FRIENDLY)].map((l) => l.ja);
  for (const sc of MOSCOW_SCENARIOS) {
    for (const n of Object.values(sc.nodes)) {
      for (const v of n.say) out.push(v.line.ja);
      for (const s of n.suggestions ?? []) out.push(s.ja);
      for (const it of n.intents) {
        if (it.reply) out.push(it.reply.ja);
        if (it.ideal) out.push(it.ideal.ja);
      }
    }
  }
  for (const opts of Object.values(RU_SLOTS)) for (const o of opts) out.push(o.ja);
  return out;
}

describe('Moscow content', () => {
  it('every word is in the Russian dictionary', () => {
    const missing = new Set<string>();
    const vars = { total: { ja: '120 ₽', raw: true }, name: { ja: 'Сэм', raw: true }, country: { ja: 'Египта', raw: true } };
    for (const line of allLines()) for (const m of tokenize(line, RU_LEXICON, vars).missing) missing.add(`${m} (${line})`);
    expect([...missing]).toEqual([]);
  });

  it('« », the dash and the hyphen: punctuation, and one word', () => {
    const r = tokenize('Карту «Тройка», пожалуйста.', RU_LEXICON);
    expect(r.missing).toEqual([]);
    expect(r.tokens.map((t) => t.s)).toEqual(['Карту', '«', 'Тройка', '»', ',', 'пожалуйста', '.']);
    expect(plainText(r.tokens)).toBe('Карту «Тройка», пожалуйста.');
    const d = tokenize('Одна поездка — девяносто рублей.', RU_LEXICON);
    expect(d.missing).toEqual([]);
    expect(d.tokens.find((t) => t.s === '—')?.punct).toBe(true);
    expect(tokenize('Ты говоришь по-арабски?', RU_LEXICON).tokens.map((t) => t.s)).toContain('по-арабски');
  });

  it('a word is found whatever its letter case, with its reading aid stressed', () => {
    expect(RU_LEXICON.get('Привет')?.s).toBe('привет');
    expect(RU_LEXICON.get('привет')?.rom).toBe('privét');
    expect(RU_LEXICON.get('Здравствуйте')?.rom).toBe('zdrávstvuyte');
    expect(RU_LEXICON.get('да')?.rom).toBe('da');
    // a word with ё needs no mark: ё is always stressed
    expect(RU_LEXICON.get('ещё')?.rom).toBe('eshchyo');
    // every word of two or more vowels shows where its stress falls (a word with ё has it there)
    const vowels = (w: string) => (w.match(/[аеёиоуыэюя]/giu) ?? []).length;
    const unmarked = RU_WORDS.filter((e) => vowels(e.s) > 1 && !/ё/i.test(e.s) && !/[áéíóúý]/i.test(e.rom ?? '')).map((e) => e.s);
    expect(unmarked).toEqual([]);
  });

  it('every slot option has a gloss and is its own key; the characters and scenarios are unique', () => {
    for (const [slot, opts] of Object.entries(RU_SLOTS)) {
      expect(new Set(opts.map((o) => o.id)).size, slot).toBe(opts.length);
      for (const o of opts) {
        expect(o.gloss.en && o.gloss.ar, `${slot}.${o.id}`).toBeTruthy();
        expect(o.keys.ja[0], `${slot}.${o.id}`).toBe(o.ja);
      }
    }
    expect(new Set(MOSCOW_SCENARIOS.map((s) => s.id)).size).toBe(MOSCOW_SCENARIOS.length);
    expect(new Set(MOSCOW_CHARACTERS.map((c) => c.id)).size).toBe(MOSCOW_CHARACTERS.length);
    for (const sc of MOSCOW_SCENARIOS) expect(MOSCOW_CHARACTERS.some((c) => c.id === sc.characterId), sc.id).toBe(true);
  });
});
