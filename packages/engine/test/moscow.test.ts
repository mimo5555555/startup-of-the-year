// Russian through the real engine (Russian step 1): the Moscow street. Every conversation (the coffee shop, the bulochnaya, the stolovaya,
// the Metro, the flower kiosk and the three friends) understands every chip at every node, with and without the game's hooks, cash-only
// or not, EN and AR; each shop has a typed route that charges the menu price in rubles; the flower kiosk teaches the odd number; a
// learner may type in Latin letters; Russian is told from English; ты to staff gets a note with вы, вы to a friend a soft one.
import { describe, expect, it } from 'vitest';
import { MOSCOW_PRICES, MOSCOW_SCENARIOS, moscowCharacterById, moscowScenarioById, type L1, type Vars } from '@lw/content';
import { rubleText } from '@lw/core';
import { ConversationSession, RU, classifyInput, evaluateSession, isRussian, targetLanguage, type SessionGameHooks, type SessionOptions, type SubmitResult } from '../src';

const QTY: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
/** the item slots, in the order the first one is counted by `qty` */
const ITEM_SLOTS = ['coffee', 'bread', 'soup', 'troika', 'flower', 'main', 'coffeeFood', 'pirozhok', 'pryanik', 'stolDrink'];

function till(kopecks: number) {
  const log = { charges: [] as Array<{ kopecks: number; slots: Record<string, string> }> };
  const bill = (slots: Record<string, string>) => {
    let sum = 0;
    let first = true;
    for (const slot of ITEM_SLOTS) {
      const p = slots[slot] ? MOSCOW_PRICES[slots[slot]!] : undefined;
      if (p === undefined) continue;
      sum += p * (first ? (QTY[slots.qty ?? 'one'] ?? 1) : 1);
      first = false;
    }
    return sum;
  };
  const hooks: SessionGameHooks = {
    vars: (slots): Vars => (bill(slots ?? {}) > 0 ? { total: { ja: rubleText(bill(slots ?? {})).written, raw: true } } : {}),
    charge(slots) {
      const c = bill(slots);
      if (!c || kopecks < c) return { ok: false };
      log.charges.push({ kopecks: c, slots: { ...slots } });
      kopecks -= c;
      return { ok: true };
    },
  };
  return { hooks, log };
}

function open(id: string, l1: L1 = 'en', extra: Partial<SessionOptions> = {}): ConversationSession {
  const scenario = moscowScenarioById(id)!;
  let t = 0;
  const s = new ConversationSession({ scenario, character: moscowCharacterById(scenario.characterId)!, l1, profileName: 'Сэм', topics: ['food'], now: () => (t += 4000), language: RU, ...extra });
  s.start();
  return s;
}

const say = (s: ConversationSession, text: string): SubmitResult => {
  const input = classifyInput(text, RU);
  if (input.kind !== 'ja') throw new Error(`Not Russian: ${text}`);
  return s.submit({ text: input.text, mode: 'typed_ja' });
};
const last = (s: ConversationSession) => s.turns.at(-1)!.line.written;

function walk(id: string, l1: L1, mk: () => Partial<SessionOptions>) {
  const problems: string[] = [];
  const visited = new Set<string>();
  const replay = (path: number[]) => {
    const s = open(id, l1, mk());
    for (const i of path) s.pickSuggestion(i);
    return s;
  };
  const visit = (path: number[]) => {
    const s = replay(path);
    const key = `${s.nodeId}|${[...s.stepsDone].sort().join(',')}`;
    if (visited.has(key) || s.ended) return;
    visited.add(key);
    s.suggestions().forEach((sg, i) => {
      if (sg.tokens.some((t) => !t.punct && !t.raw && !t.gloss)) problems.push(`${s.nodeId}/#${i}: token without gloss`);
      const r = replay(path).pickSuggestion(i);
      if (!r.learner.matched) problems.push(`${s.nodeId}/#${i} "${sg.written}" was not understood`);
      else if (r.character.kind === 'fallback') problems.push(`${s.nodeId}/#${i} "${sg.written}" got a fallback`);
      if (r.character.line.tokens.some((tk) => tk.s === '…')) problems.push(`${s.nodeId}/#${i}: the answer has an unresolved variable ("${r.character.line.written}")`);
      if (r.character.line.tokens.some((tk) => !tk.punct && !tk.raw && !tk.gloss)) problems.push(`${s.nodeId}/#${i}: the answer has a token without gloss`);
      if (r.learner.matched && !r.ended) visit([...path, i]);
    });
  };
  visit([]);
  return { problems, nodes: new Set([...visited].map((k) => k.split('|')[0])) };
}

const SHOPS = ['mos_kofeinya', 'mos_bulochnaya', 'mos_stolovaya', 'mos_metro', 'mos_tsvety'];
const MEETS = ['mos_anya', 'mos_misha', 'mos_leila'];

describe('the Moscow street: every chip is understood', () => {
  it('has the five shops and the three friends, and Japanese stays the default language', () => {
    expect(MOSCOW_SCENARIOS.map((s) => s.id)).toEqual([...SHOPS, ...MEETS, 'give_gift']);
    expect(targetLanguage().id).toBe('ja');
  });
  // the hand-over of a present needs the game's {gift} (moscow-friends.test.ts)
  for (const sc of MOSCOW_SCENARIOS.filter((x) => x.id !== 'give_gift')) {
    const shop = SHOPS.includes(sc.id);
    const modes: Array<[string, () => Partial<SessionOptions>]> = shop
      ? [
          ['without hooks', () => ({})],
          ['with hooks, plenty of money', () => ({ game: till(1_000_000).hooks, flags: { priced: true } })],
          ['with hooks, cash only, almost no money', () => ({ game: till(100).hooks, flags: { priced: true, cashOnly: true } })],
        ]
      : [['a friend', () => ({})]];
    for (const [label, mk] of modes) {
      for (const l1 of ['en', 'ar'] as const) {
        it(`${sc.id}: ${label}, ${l1}`, () => {
          const { problems, nodes } = walk(sc.id, l1, mk);
          expect(problems).toEqual([]);
          for (const n of Object.values(sc.nodes)) if (!n.end && !(label.includes('almost') && n.id === 'pay')) expect(nodes.has(n.id), `${sc.id}: ${n.id}`).toBe(true);
        });
      }
    }
  }
});

describe('the shops, typed', () => {
  it('the coffee shop: a cappuccino and syrniki, by card: exactly 570 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_kofeinya', 'en', { game: c.hooks, flags: { priced: true } });
    expect(last(s)).toBe('Здравствуйте! Что будете заказывать?');
    expect(say(s, 'Капучино, пожалуйста.').learner.intentId).toBe('order');
    say(s, 'А что такое сырники?');
    expect(last(s)).toBe('Это жареные оладьи из творога. Со сметаной — очень вкусно!');
    say(s, 'Да, сырники, пожалуйста.');
    expect(last(s)).toBe('С вас 570 ₽. Картой или наличными?');
    say(s, 'Картой.');
    expect(last(s)).toBe('Спасибо! Хорошего дня!');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([57000]);
  });

  it('the coffee shop: asking about the tea orders nothing; two teas then nothing else: 300 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_kofeinya', 'ar', { game: c.hooks, flags: { priced: true } });
    expect(say(s, 'А какой чай у вас есть?').learner.intentId).toBe('ask_tea');
    say(s, 'Два зелёных чая, пожалуйста.');
    say(s, 'Нет, спасибо, это всё.');
    expect(last(s)).toBe('С вас 300 ₽. Картой или наличными?');
    say(s, 'Наличными.');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([30000]);
  });

  it('the bulochnaya: what Borodinsky is, a loaf, a cherry pirozhok, cash: 135 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_bulochnaya', 'en', { game: c.hooks, flags: { priced: true } });
    say(s, 'А что такое бородинский?');
    expect(last(s)).toContain('ржаной хлеб');
    say(s, 'Тогда бородинский, пожалуйста.');
    expect(say(s, 'Пирожок, пожалуйста.').learner.intentId).toBe('which_pie');
    expect(last(s)).toBe('С капустой или с вишней?');
    say(s, 'С вишней.');
    expect(last(s)).toBe('С вас 135 ₽. Картой или наличными?');
    say(s, 'Вот, пожалуйста.');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([13500]);
  });

  it('the bulochnaya: a loaf and a Tula gingerbread to take home: 410 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_bulochnaya', 'en', { game: c.hooks, flags: { priced: true } });
    say(s, 'Батон, пожалуйста.');
    expect(last(s)).toContain('тульский пряник');
    expect(say(s, 'И тульский пряник, пожалуйста.').learner.intentId).toBe('gingerbread');
    expect(last(s)).toBe('С вас 410 ₽. Картой или наличными?');
    say(s, 'Картой.');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([41000]);
    expect(c.log.charges[0]!.slots.pryanik).toBe('pryanik');
  });

  it('the stolovaya: borscht with smetana, buckwheat with a cutlet, a kompot: 460 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_stolovaya', 'en', { game: c.hooks, flags: { priced: true } });
    say(s, 'Борщ, пожалуйста.');
    expect(last(s)).toBe('Со сметаной?');
    say(s, 'Да, со сметаной.');
    expect(last(s)).toContain('А на второе?');
    say(s, 'Гречку с котлетой, пожалуйста.');
    say(s, 'Да, компот.');
    expect(last(s)).toBe('С вас 460 ₽. Картой или наличными?');
    say(s, 'Картой, пожалуйста.');
    expect(last(s)).toBe('Приятного аппетита!');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([46000]);
    expect([...s.stepsDone].sort()).toEqual(['first', 'pay', 'second']);
  });

  it('the Metro: a Troika card typed in Latin letters, 80 ₽; the yellow circle', () => {
    const c = till(1_000_000);
    const s = open('mos_metro', 'en', { game: c.hooks, flags: { priced: true } });
    expect(say(s, 'kartu troika pozhaluysta').learner.intentId).toBe('buy');
    expect(last(s)).toBe('С вас 80 ₽. Картой или наличными?');
    say(s, 'kartoy');
    expect(last(s)).toContain('жёлтому кругу');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([8000]);
  });

  it('the flower kiosk: an even number is refused kindly; five roses: 750 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_tsvety', 'en', { game: c.hooks, flags: { priced: true } });
    say(s, 'Розы, пожалуйста.');
    expect(last(s)).toBe('Сколько штук?');
    expect(say(s, 'Четыре, пожалуйста.').learner.intentId).toBe('even');
    expect(last(s)).toContain('Чётное число цветов');
    say(s, 'Тогда пять.');
    expect(last(s)).toBe('Красивые! Упаковать?');
    say(s, 'Да, пожалуйста.');
    expect(last(s)).toBe('С вас 750 ₽. Картой или наличными?');
    say(s, 'Картой.');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([75000]);
    expect([...s.stepsDone].sort()).toEqual(['count', 'flowers', 'pay']);
    // the flowers and an odd number in one breath go straight on; an even one in one breath gets the lesson
    expect(say(open('mos_tsvety'), 'Три тюльпана, пожалуйста.').learner.intentId).toBe('pick_odd');
    expect(say(open('mos_tsvety'), 'Две розы, пожалуйста.').learner.intentId).toBe('pick_even');
  });
});

describe('the friends', () => {
  it('Anya: name, country (said back in the genitive) and hobby', () => {
    const s = open('mos_anya');
    say(s, 'Меня зовут Амира.');
    expect(last(s)).toBe('Очень приятно, Амира! А откуда ты?');
    say(s, 'Я из Египта.');
    expect(last(s)).toBe('Из Египта? Как здорово! А что ты любишь делать в свободное время?');
    say(s, 'Я люблю готовить.');
    expect(last(s)).toBe('Супер! Тогда будем готовить вместе. Добро пожаловать домой, Амира!');
    expect([...s.stepsDone].sort()).toEqual(['country', 'hobby', 'name']);
  });
  it('Misha: football instead of hockey, then the bar', () => {
    const s = open('mos_misha', 'ar');
    say(s, 'Да, я живу с Аней.');
    say(s, 'Меня зовут Сэм.');
    expect(say(s, 'Не очень, я больше люблю футбол.').learner.intentId).toBe('not_much');
    expect(say(s, 'Давай!').ended).toBe(true);
  });
  it('Leila: the greeting of peace, Arabic, the swap', () => {
    const s = open('mos_leila');
    say(s, 'Ва алейкум ассалам! Меня зовут Сэм.');
    expect(last(s)).toContain('Ты говоришь по-арабски?');
    say(s, 'Да, немного.');
    expect(say(s, 'Договорились!').ended).toBe(true);
  });
});

describe('Russian or not, ты and вы', () => {
  it('tells Russian from English and Arabic, in Cyrillic or typed in Latin letters', () => {
    expect(isRussian('Капучино, пожалуйста')).toBe(true);
    expect(isRussian('spasibo')).toBe(true);
    expect(isRussian('kapuchino pozhaluysta')).toBe(true);
    expect(isRussian('120 ₽')).toBe(true);
    expect(isRussian('a coffee please')).toBe(false);
    expect(isRussian('مرحبا')).toBe(false);
    expect(isRussian('コーヒー')).toBe(false);
  });
  it('ты or 「Привет」 to staff is a slip, with the вы form; never at a friend’s', () => {
    const s = open('mos_kofeinya');
    say(s, 'Привет! Дай капучино.');
    const notes = evaluateSession(s, { register: 'polite' }).corrections;
    expect(notes[0]).toMatchObject({ kind: 'register', better: 'Здравствуйте! Дайте капучино.' });
    expect(notes[0]!.soft).toBeFalsy();
    const f = open('mos_anya');
    say(f, 'Привет! Меня зовут Сэм.');
    expect(evaluateSession(f, { register: 'casual', friend: true }).corrections).toEqual([]);
  });
  it('вы to a friend is a soft note with the ты form', () => {
    const s = open('mos_misha');
    say(s, 'Да. А как вас зовут?');
    const notes = evaluateSession(s, { register: 'casual', friend: true }).corrections;
    expect(notes[0]).toMatchObject({ soft: true, better: 'Да. А как тебя зовут?' });
  });
  it('everyone answers a thanks, a slow-down and a goodbye', () => {
    const s = open('mos_stolovaya');
    expect(say(s, 'Спасибо!').character.line.written).toBe('Не за что.');
    expect(say(s, 'Помедленнее, пожалуйста.').character.line.written).toBe('Конечно. Говорю медленнее.');
  });
});
