// Moscow's friends after the first meeting (Russian step 2), through the real engine: the hand-over of a present (`give_gift`) naming
// what it is, in ты, every chip understood to the end, the reaction by taste.
import { describe, expect, it } from 'vitest';
import { MOSCOW_PACK, RU_GIVE_GIFT, RU_SLOTS, moscowCharacterById, moscowScenarioById, type L1, type Vars } from '@lw/content';
import { ConversationSession, RU, classifyInput, type SessionGameHooks, type SessionOptions, type SubmitResult } from '../src';

function open(id: string, characterId: string, o: { l1?: L1; flags?: Record<string, boolean>; vars?: Vars; seen?: Array<Record<string, string>> } = {}): ConversationSession {
  const scenario = moscowScenarioById(id)!;
  let t = 0;
  const game: SessionGameHooks = {
    vars: (slots) => {
      o.seen?.push({ ...(slots ?? {}) });
      return o.vars ?? {};
    },
    charge: () => ({ ok: true }),
  };
  const opts: SessionOptions = {
    scenario,
    character: moscowCharacterById(characterId)!,
    l1: o.l1 ?? 'en',
    profileName: 'Сэм',
    topics: ['food'],
    now: () => (t += 4000),
    language: RU,
    game,
    flags: { casual: true, ...(o.flags ?? {}) },
  };
  const s = new ConversationSession(opts);
  s.start();
  return s;
}
const say = (s: ConversationSession, text: string): SubmitResult => {
  const input = classifyInput(text, RU);
  if (input.kind !== 'ja') throw new Error(`Not Russian: ${text}`);
  return s.submit({ text: input.text, mode: 'typed_ja' });
};
const last = (s: ConversationSession) => s.turns.at(-1)!.line.written;

function walk(mk: () => ConversationSession) {
  const problems: string[] = [];
  const seen = new Set<string>();
  const replay = (path: number[]) => {
    const s = mk();
    for (const i of path) s.pickSuggestion(i);
    return s;
  };
  const visit = (path: number[]) => {
    const s = replay(path);
    if (seen.has(s.nodeId) || s.ended) return;
    seen.add(s.nodeId);
    s.suggestions().forEach((sg, i) => {
      if (sg.tokens.some((t) => !t.punct && !t.raw && !t.gloss)) problems.push(`${s.nodeId}/#${i}: a chip word without gloss in "${sg.written}"`);
      const r = replay(path).pickSuggestion(i);
      if (!r.learner.matched) problems.push(`${s.nodeId}/#${i} "${sg.written}" was not understood`);
      else if (r.character.kind === 'fallback') problems.push(`${s.nodeId}/#${i} "${sg.written}" got a fallback`);
      if (r.character.line.tokens.some((tk) => tk.s === '…')) problems.push(`${s.nodeId}/#${i}: unresolved variable in "${r.character.line.written}"`);
      if (r.character.line.tokens.some((tk) => !tk.punct && !tk.raw && !tk.gloss)) problems.push(`${s.nodeId}/#${i}: a word without gloss in "${r.character.line.written}"`);
      if (r.learner.matched && !r.ended) visit([...path, i]);
    });
  };
  visit([]);
  return { problems, nodes: seen };
}

describe('a present for a friend (give_gift)', () => {
  const vishnya = { gift: { ja: 'пирожок с вишней', gloss: { en: 'a pirozhok with cherries', ar: 'فطيرة بالكرز' } } };
  it('names the present, gets the reaction by taste, and every chip is understood', () => {
    for (const r of ['loved', 'liked', 'neutral', 'disliked'] as const)
      for (const l1 of ['en', 'ar'] as const) expect(walk(() => open('give_gift', 'anya', { l1, flags: { [`gift_${r}`]: true }, vars: vishnya })).problems, `${r} ${l1}`).toEqual([]);
    const s = open('give_gift', 'anya', { flags: { gift_loved: true }, vars: vishnya });
    expect(last(s)).toBe('Привет, Сэм! Как дела?');
    expect(say(s, 'У меня для тебя пирожок с вишней!').learner.intentId).toBe('give_food');
    expect(last(s)).toBe('Правда? Как здорово! Огромное спасибо!');
    say(s, 'Не за что!');
    expect(last(s)).toBe('Спасибо, Сэм! Ты золото.');
    expect(say(s, 'Пока!').ended).toBe(true);
  });

  it('the gingerbread is a giftItem; a hand-over that names nothing still works; a rose is not a tulip; typed in Latin letters', () => {
    const pryanik = { gift: { ja: 'тульский пряник', gloss: { en: 'a Tula gingerbread', ar: 'كعكة «تولا» بالعسل' } } };
    const s = open('give_gift', 'misha', { flags: { gift_loved: true }, vars: pryanik });
    expect(say(s, 'Вот, тульский пряник. Это тебе!').learner.intentId).toBe('give_item');
    const b = open('give_gift', 'leila', { flags: { gift_neutral: true }, vars: pryanik });
    expect(say(b, 'Это тебе, маленький подарок!').learner.intentId).toBe('give_bare');
    const seen: Array<Record<string, string>> = [];
    const z = open('give_gift', 'leila', { flags: { gift_liked: true }, vars: pryanik, seen });
    expect(say(z, 'u menya dlya tebya roza').learner.intentId).toBe('give_food');
    expect(seen.at(-1)!.giftFood).toBe('rozy');
    expect(last(z)).toBe('Ой, спасибо! Как мило!');
  });

  it('can name everything the street sells that a friend can be given', () => {
    const named = new Set([...RU_SLOTS.giftItem!, ...RU_SLOTS.giftFood!].map((o) => o.id));
    for (const m of MOSCOW_PACK.menu) if (m.giftable !== false) expect(named.has(m.option), m.id).toBe(true);
    for (const it of MOSCOW_PACK.items.filter((x) => x.cat === 'gift')) {
      const options = MOSCOW_PACK.scenarioMeta.flatMap((m) => Object.entries(m.shop?.itemMap ?? {}).filter(([, id]) => id === it.id).map(([o]) => o));
      expect(options.some((o) => named.has(o)), it.id).toBe(true);
    }
    expect(moscowScenarioById('give_gift')).toBe(RU_GIVE_GIFT);
  });

  it('is offered from Chapter 3 to every friend', () => {
    for (const f of ['anya', 'misha', 'leila']) {
      const gift = MOSCOW_PACK.interactions[f]!.find((i) => i.kind === 'gift');
      expect(gift?.ch, f).toBe(3);
    }
    const ch3 = MOSCOW_PACK.chapters.find((c) => c.n === 3)!;
    expect(ch3.opens.filter((o) => o.kind === 'interaction').map((o) => o.id)).toEqual(['anya_gift', 'misha_gift', 'leila_gift']);
  });
});
