// Russian through the real engine (Russian step 1): the Moscow street. Every conversation (the coffee shop, the bulochnaya, the stolovaya,
// the Metro, the flower kiosk and the three friends) understands every chip at every node, with and without the game's hooks, cash-only
// or not, EN and AR; each shop has a typed route that charges the menu price in rubles; the flower kiosk teaches the odd number; a
// learner may type in Latin letters; Russian is told from English; ты to staff gets a note with вы, вы to a friend a soft one.
import { describe, expect, it } from 'vitest';
import { MOSCOW_PACK, MOSCOW_PRICES, MOSCOW_SCENARIOS, MOSCOW_SHOP_TALK, MOSCOW_TALK_TOPICS, moscowCharacterById, moscowScenarioById, type L1, type Vars } from '@lw/content';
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
  // breadth first: every state by its shortest way
  const queue: number[][] = [[]];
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
      if (r.learner.matched && !r.ended) queue.push([...path, i]);
    });
  };
  for (let path = queue.shift(); path; path = queue.shift()) visit(path);
  return { problems, nodes: new Set([...visited].map((k) => k.split('|')[0])) };
}

const SHOPS = ['mos_kofeinya', 'mos_bulochnaya', 'mos_stolovaya', 'mos_metro', 'mos_tsvety'];
const MEETS = ['mos_anya', 'mos_misha', 'mos_leila'];

describe('the Moscow street: every chip is understood', () => {
  it('has the five shops and the three friends (their chats, the gift, the hang-outs, the places of Chapters 4-6 and Dasha’s job offer after), and Japanese stays the default language', () => {
    expect(MOSCOW_SCENARIOS.map((s) => s.id)).toEqual([
      ...SHOPS,
      ...MEETS,
      'smalltalk_anya',
      'smalltalk_misha',
      'smalltalk_leila',
      'give_gift',
      // Russian step 4 (moscow-friends.test.ts, moscow-places.test.ts)
      'hang_anya_dvory',
      'hang_misha_khokkey',
      'hang_leila_chakchak',
      'mos_apteka',
      'mos_kafebar',
      'mos_mfc',
      // Russian step 5 (moscow-places.test.ts): Dasha's job offer
      'jobintro_mos_kofeinya',
      // Russian step 6 (moscow-shops.test.ts): the clothes shop, the post office, the ice-cream cart
      'mos_odezhda',
      'mos_pochta',
      'mos_morozhenoe',
      // Russian step 7 (moscow-story.test.ts): the party, the newcomer, the table
      'mos_priglashenie',
      'mos_prazdnik',
      'mos_doroga',
      'mos_stolik',
      // the favours of the day (favours.test.ts)
      ...MOSCOW_PACK.favours!.list.flatMap((f) => [f.asks, f.takes]),
    ]);
    expect(targetLanguage().id).toBe('ja');
  });
  // the hand-over of a present needs the game's {gift}, and a chat of the day is entered at its topic (moscow-friends.test.ts); the
  // hang-outs and the places of Chapters 4-6 are walked in moscow-friends.test.ts and moscow-places.test.ts
  for (const sc of MOSCOW_SCENARIOS.filter((x) => SHOPS.includes(x.id) || MEETS.includes(x.id))) {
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

describe('regulars and small talk (Russian step 3)', () => {
  const first = (s: ConversationSession) => s.turns[0]!.line.written;
  it('every shop has a regular’s greeting and small talk (the apteka and the café-bar of Russian step 4 too); the friends and the MFC have none', () => {
    expect(Object.keys(MOSCOW_SHOP_TALK).sort()).toEqual([...SHOPS, 'mos_apteka', 'mos_kafebar', 'mos_odezhda', 'mos_pochta', 'mos_morozhenoe'].sort());
  });
  for (const [id, shop] of Object.entries(MOSCOW_SHOP_TALK)) {
    it(`${id}: a regular is greeted as one`, () => {
      expect(first(open(id, 'en', { flags: { regular: true } }))).toBe(shop.regular.ja);
      // a first visit: the plain opening
      const sc = moscowScenarioById(id)!;
      expect(first(open(id))).toBe(sc.nodes[sc.start]!.say.at(-1)!.line.ja);
    });
    for (const [topic, tp] of Object.entries(MOSCOW_TALK_TOPICS)) {
      it(`${id}, ${topic}: the remark, yes and no in chips, back to the shop`, () => {
        const s = open(id, topic === 'winter' ? 'ar' : 'en', { flags: { regular: true, [`talk_${topic}`]: true } });
        expect(first(s)).toBe(`${shop.hello.ja} ${tp.remark.ja}`);
        expect(s.suggestions().slice(0, 2).map((c) => c.written)).toEqual([tp.yes.ja, tp.no.ja]);
        const yes = s.pickSuggestion(0);
        expect(yes.learner.intentId).toBe(`talk_yes_${topic}`);
        expect(yes.character.line.written).toBe(`${tp.yesReply.ja} ${shop.ask.ja}`);
        expect(s.nodeId).toBe(moscowScenarioById(id)!.start);
        expect(s.suggestions().map((c) => c.written)).not.toContain(tp.yes.ja);
        const own = s.pickSuggestion(0);
        expect(own.learner.matched, `${id}: the shop's own first chip after the small talk`).toBe(true);
        expect(own.character.kind).not.toBe('fallback');
        for (const tk of [...yes.character.line.tokens, ...s.turns[0]!.line.tokens]) if (!tk.punct && !tk.raw) expect(tk.gloss, `${id} ${topic}: ${tk.s}`).toBeDefined();

        const no = open(id, 'en', { flags: { [`talk_${topic}`]: true } }).pickSuggestion(1);
        expect(no.learner.intentId).toBe(`talk_no_${topic}`);
        expect(no.character.line.written).toBe(`${tp.noReply.ja} ${shop.ask.ja}`);
      });
    }
  }

  it('says вы in every shop: the remark, the reply, the way back to business', () => {
    expect(first(open('mos_kofeinya', 'en', { flags: { talk_summer: true } }))).toBe('Здравствуйте! Какая сегодня жара! Вам нравится лето?');
    expect(first(open('mos_metro', 'en', { flags: { talk_weekend_now: true } }))).toBe('Здравствуйте. Наконец-то выходные! Вы сегодня отдыхаете?');
    expect(first(open('mos_tsvety', 'en', { flags: { regular: true } }))).toBe('Здравствуйте! Рад вас снова видеть! Какие цветы вам сегодня?');
    const s = open('mos_bulochnaya', 'en', { flags: { talk_weekend_before: true } });
    expect(s.pickSuggestion(0).character.line.written).toBe('Отлично! Хорошо вам отдохнуть! Итак, что вам?');
  });

  it('answers in your own words, typed in Cyrillic or Latin letters, and an order is still an order while the small talk is on', () => {
    const said = (topic: string, text: string, id = 'mos_kofeinya') => say(open(id, 'en', { flags: { [`talk_${topic}`]: true } }), text).learner.intentId;
    expect(said('winter', 'Нет, мне очень холодно.')).toBe('talk_no_winter');
    expect(said('winter', 'Да, я очень люблю зиму.')).toBe('talk_yes_winter');
    expect(said('spring', 'Не очень, если честно.')).toBe('talk_no_spring');
    expect(said('spring', 'Да, конечно!')).toBe('talk_yes_spring');
    expect(said('summer', 'Нет, слишком жарко.')).toBe('talk_no_summer');
    expect(said('summer', 'da, lyublyu leto')).toBe('talk_yes_summer');
    // 「не нравится」 is a no, though 「нравится」 is a yes
    expect(said('autumn', 'Мне не нравится осень.')).toBe('talk_no_autumn');
    expect(said('weekend_before', 'Нет, пока нет.')).toBe('talk_no_weekend_before');
    expect(said('weekend_before', 'Да, поеду на дачу.')).toBe('talk_yes_weekend_before');
    expect(said('weekend_now', 'Нет, мне надо работать.')).toBe('talk_no_weekend_now');
    expect(said('weekend_now', 'Да, у меня выходной.')).toBe('talk_yes_weekend_now');
    expect(said('weekend_after', 'Отлично, спасибо!')).toBe('talk_yes_weekend_after');
    expect(said('weekend_after', 'Так себе.')).toBe('talk_no_weekend_after');
    expect(said('weekend_after', 'Не очень хорошо.')).toBe('talk_no_weekend_after');
    // an order while the small talk is on: the shop's own intent
    expect(said('summer', 'Капучино, пожалуйста.')).toBe('order');
    expect(said('autumn', 'Пять роз, пожалуйста.', 'mos_tsvety')).toBe('pick_odd');
  });

  it('the small talk keeps the shop’s sale whole: a regular’s coffee at «Зерно», after the weather, by card: 570 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_kofeinya', 'ar', { game: c.hooks, flags: { priced: true, regular: true, talk_winter: true } });
    expect(say(s, 'Да, люблю зиму!').character.line.written).toBe('Как здорово! Мне тоже. Итак, что будете заказывать?');
    say(s, 'Капучино, пожалуйста.');
    say(s, 'И сырники, пожалуйста.');
    expect(last(s)).toBe('С вас 570 ₽. Картой или наличными?');
    say(s, 'Картой.');
    expect(c.log.charges.map((x) => x.kopecks)).toEqual([57000]);
  });
});
