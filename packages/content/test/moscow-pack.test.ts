// The Moscow game pack (Russian step 2): it validates at the strictest level against Moscow's own content (scenarios, intents, slots,
// characters), its Russian is all in the Russian dictionary, its menu is what the conversations sell, and its money is rubles and kopecks
// written the Russian way.
import { describe, expect, it } from 'vitest';
import { createGameState, haggleLimit, priceDisplay, quote, validatePack, type ContentIndex, type GameView } from '@lw/game';
import { AMSTERDAM_PACK, BERLIN_PACK, JP_PACK, MADRID_PACK, MOSCOW_CHARACTERS, MOSCOW_PACK, MOSCOW_SCENARIOS, RU_LANGUAGE, RU_LEXICON, RU_SLOTS, tokenize } from '../src';

const index = (): ContentIndex => ({
  scenarios: Object.fromEntries(
    MOSCOW_SCENARIOS.map((s) => [
      s.id,
      { steps: s.steps.map((x) => x.id), intents: Object.values(s.nodes).flatMap((n) => n.intents.map((i) => i.id)), characterId: s.characterId },
    ]),
  ),
  lexiconSurfaces: new Set(RU_LEXICON.all().map((e) => e.s)),
  slots: Object.fromEntries(Object.entries(RU_SLOTS).map(([k, v]) => [k, v.map((o) => o.id)])),
  characters: MOSCOW_CHARACTERS.map((c) => c.id),
  unknownWords: (ja) => tokenize(ja, RU_LEXICON, { name: { ja: 'Leila', raw: true } }).missing,
});

const missing = (ja: string) => tokenize(ja, RU_LEXICON, { name: { ja: 'Leila', raw: true } }).missing;

describe('the Moscow pack', () => {
  it('validates at level 5 with no error and no warning', () => {
    const issues = validatePack(MOSCOW_PACK, { level: 5, index: index() });
    expect(issues.map((i) => `${i.severity} ${i.code} ${i.path}: ${i.message}`)).toEqual([]);
  });

  it('is its own pack: rubles and kopecks, Russian, Moscow; nothing of the other cities', () => {
    expect(MOSCOW_PACK).toMatchObject({ id: 'ru', language: 'ru', district: 'moscow', currency: { code: 'RUB', minorPerMajor: 100, symbolPlacement: 'suffix' } });
    expect(MOSCOW_PACK.release).toEqual({ lastChapter: 6, epilogue: 'b_rc6_close' });
    // the hand-over of a present is the one conversation every city shares by id
    const others = new Set([...JP_PACK.scenarioMeta, ...BERLIN_PACK.scenarioMeta, ...AMSTERDAM_PACK.scenarioMeta, ...MADRID_PACK.scenarioMeta].map((m) => m.id));
    for (const m of MOSCOW_PACK.scenarioMeta) if (m.id !== 'give_gift') expect(others.has(m.id), m.id).toBe(false);
    expect(MOSCOW_PACK.scenarioMeta.map((m) => m.id).sort()).toEqual(MOSCOW_SCENARIOS.map((s) => s.id).sort());
  });

  it('every Russian line of the pack is in the Russian dictionary: beats, friends’ facts, culture phrases, names of things', () => {
    const lines: Array<[string, string]> = [];
    for (const b of Object.values(MOSCOW_PACK.beats)) for (const l of b.lines) lines.push([b.id, l.line.ja]);
    for (const f of MOSCOW_PACK.friends) for (const [k, l] of Object.entries(f.factLines ?? {})) lines.push([`${f.id}.${k}`, l.ja]);
    for (const c of MOSCOW_PACK.culture) lines.push([c.id, c.phrase.ja]);
    for (const m of MOSCOW_PACK.menu) lines.push([m.id, m.name.ja]);
    for (const i of MOSCOW_PACK.items) lines.push([i.id, i.name.ja]);
    for (const c of MOSCOW_PACK.chapters) lines.push([`c${c.n}`, c.title.ja]);
    for (const t of MOSCOW_PACK.titles) lines.push([t.id, t.name.ja]);
    for (const d of MOSCOW_PACK.dreams) lines.push([d.id, d.name.ja]);
    expect(lines.flatMap(([where, ja]) => missing(ja).map((w) => `${where}: ${w}`))).toEqual([]);
    for (const [tag, words] of Object.entries(MOSCOW_PACK.wordTags)) for (const w of words) expect(RU_LEXICON.get(w), `${tag}: ${w}`).toBeDefined();
  });

  it('every option of every item slot of a shop is on the menu (or the catalog); every shop says вы', () => {
    for (const m of MOSCOW_PACK.scenarioMeta) {
      if (!m.shop) continue;
      for (const slot of [m.shop.itemSlot!, ...(m.shop.extraSlots ?? [])]) for (const o of RU_SLOTS[slot]!) expect(m.shop.itemMap[o.id], `${m.id}: ${slot}.${o.id}`).toBeDefined();
      expect(m.register, m.id).toBe('polite');
    }
    expect(MOSCOW_PACK.items.find((i) => i.id === 'mos_pryanik')?.price).toBe(35000);
    // every present the hand-over can name is something the street sells, and giftable
    for (const o of [...RU_SLOTS.giftFood!, ...RU_SLOTS.giftItem!]) {
      const sold = MOSCOW_PACK.scenarioMeta.some((m) => Object.keys(m.shop?.itemMap ?? {}).includes(o.id));
      expect(sold, o.id).toBe(true);
    }
  });

  it('reads and writes money the Russian way, in kopecks', () => {
    expect(RU_LANGUAGE.priceMarkup(25000, MOSCOW_PACK.currency)).toEqual({ markup: '250 ₽', reading: 'двести пятьдесят рублей', gloss: { en: '250 rubles', ar: '250 روبل' } });
    expect(missing(RU_LANGUAGE.priceMarkup(123400, MOSCOW_PACK.currency).markup)).toEqual([]);
    expect(RU_LANGUAGE.parseNumbers('С вас двести пятьдесят рублей.').numbers).toEqual([25000]);
    expect(RU_LANGUAGE.parseNumbers('1 200 ₽').numbers).toEqual([120000]);
    expect(RU_LANGUAGE.readNumber(35)).toBe('тридцать пять');
    expect(RU_LANGUAGE.speechNormalize('Капучино, пожалуйста!')).toBe(RU_LANGUAGE.speechNormalize('kapuchino pozhaluysta'));
  });

  it('the game prices it in kopecks: a start of 3 000 ₽, flowers by the stem, the Metro only from Chapter 2, prices shown the Russian way', () => {
    const view: GameView = {
      vocab: { total: 0, known: new Set(), dueCount: 0, reviewedKeys: new Set(), reviewedSurfaces: new Set() },
      discovered: [],
      lessonsDone: [],
      streakDays: 0,
      profile: { age: 'adults', goal: 'casual', level: 'A1', createdAt: '2030-01-15T00:00:00.000Z' },
    };
    const state = createGameState(MOSCOW_PACK, new Date(2030, 0, 15, 12).getTime());
    expect(state.wallet.cash).toBe(300000);
    expect(state.packId).toBe('ru');
    expect(quote(MOSCOW_PACK, state, view, { shopId: 'kofeinya', itemId: 'kofeinya:kapuchino', qty: 2 }).total).toBe(50000);
    expect(quote(MOSCOW_PACK, state, view, { shopId: 'metro', itemId: 'metro:karta' }).total).toBe(0);
    const ch3 = { ...state, chapter: { ...state.chapter, n: 3 } };
    expect(quote(MOSCOW_PACK, ch3, view, { shopId: 'metro', itemId: 'metro:karta' }).total).toBe(8000);
    expect(quote(MOSCOW_PACK, ch3, view, { shopId: 'tsvety', itemId: 'tsvety:rozy', qty: 5 }).total).toBe(75000);
    expect(haggleLimit(MOSCOW_PACK, 'tsvety', 15000, false)).toBe(0);
    expect(priceDisplay(25000, MOSCOW_PACK.currency, MOSCOW_PACK.economy).text).toBe('250 ₽');
    expect(priceDisplay(123450, MOSCOW_PACK.currency, MOSCOW_PACK.economy).text).toBe('1 234,50 ₽');
  });

  it('Chapters 4-6: the apteka from Chapter 4, the café-bar from Chapter 5, the MFC free; the hang-outs pay hearts', () => {
    const view: GameView = {
      vocab: { total: 0, known: new Set(), dueCount: 0, reviewedKeys: new Set(), reviewedSurfaces: new Set() },
      discovered: [],
      lessonsDone: [],
      streakDays: 0,
      profile: { age: 'adults', goal: 'casual', level: 'A1', createdAt: '2030-01-15T00:00:00.000Z' },
    };
    const state = createGameState(MOSCOW_PACK, new Date(2030, 0, 15, 12).getTime());
    const at = (n: number) => ({ ...state, chapter: { ...state.chapter, n } });
    expect(quote(MOSCOW_PACK, at(3), view, { shopId: 'apteka', itemId: 'apteka:gorlo' }).total).toBe(0);
    expect(quote(MOSCOW_PACK, at(4), view, { shopId: 'apteka', itemId: 'apteka:gorlo' }).total).toBe(35000);
    expect(quote(MOSCOW_PACK, at(4), view, { shopId: 'kafebar', itemId: 'kafebar:mors' }).total).toBe(0);
    expect(quote(MOSCOW_PACK, at(5), view, { shopId: 'kafebar', itemId: 'kafebar:mors', qty: 2 }).total).toBe(40000);
    // a remedy is not a present; medicines pay the reduced НДС
    expect(MOSCOW_PACK.menu.filter((m) => m.shop === 'apteka').every((m) => m.giftable === false && m.taxClass === 'medicine')).toBe(true);
    expect(MOSCOW_PACK.tax.rates.medicine).toBe(0.1);
    const meta = (id: string) => MOSCOW_PACK.scenarioMeta.find((m) => m.id === id);
    expect(meta('mos_mfc')).toMatchObject({ kind: 'story', pay: 'none', register: 'polite' });
    for (const id of ['hang_anya_dvory', 'hang_misha_khokkey', 'hang_leila_chakchak']) expect(meta(id), id).toMatchObject({ kind: 'hangout', pay: 'none', heart: 3, register: 'casual' });
    expect(MOSCOW_PACK.chapters.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(MOSCOW_PACK.chapters.find((c) => c.n === 3)?.beats.close).toBe('b_rc3_close');
  });
});
