// Moscow's friends after the first meeting, through the real engine: the hand-over of a present (`give_gift`, Russian step 2) naming
// what it is, in ты, every chip understood to the end, the reaction by taste; the chat of the day (`smalltalk_<friend>`, Russian step 3)
// at every topic the app can enter, every chip understood to the end; a revealed fact after the reaction; the greeting's callbacks
// answered; the favourite food and the sport remembered from your own words; the hang-outs at three hearts (Russian step 4): the
// courtyards with Anya (вы to the old lady on the bench, noted as said to a stranger), hockey with Misha, chak-chak with Leila.
import { describe, expect, it } from 'vitest';
import { MOSCOW_PACK, RU_GIVE_GIFT, RU_SLOTS, RU_SMALLTALK, RU_SMALLTALK_FRIENDS, moscowCharacterById, moscowScenarioById, type L1, type Vars } from '@lw/content';
import { ConversationSession, RU, classifyInput, evaluateSession, type SessionGameHooks, type SessionOptions, type SubmitResult } from '../src';

function open(id: string, characterId: string, o: { l1?: L1; flags?: Record<string, boolean>; startNode?: string; vars?: Vars; seen?: Array<Record<string, string>> } = {}): ConversationSession {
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
    ...(o.startNode ? { startNode: o.startNode } : {}),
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
  // breadth first: every state by its shortest way
  const queue: number[][] = [[]];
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
      if (r.learner.matched && !r.ended) queue.push([...path, i]);
    });
  };
  for (let path = queue.shift(); path; path = queue.shift()) visit(path);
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

describe('a chat with a friend (smalltalk_<friend>)', () => {
  const topics = (f: string) => Object.keys(moscowScenarioById(`smalltalk_${f}`)!.nodes).filter((n) => n.startsWith('g_')).map((n) => n.slice(2));
  it('exists for each of the three friends, with their own topic on top of the shared ones', () => {
    expect(RU_SMALLTALK.map((s) => s.id)).toEqual(RU_SMALLTALK_FRIENDS.map((f) => `smalltalk_${f}`));
    expect(topics('anya')).toContain('anya_dvory');
    expect(topics('misha')).toContain('misha_hockey');
    expect(topics('leila')).toContain('leila_arabic');
    expect(topics('anya')).not.toContain('misha_hockey');
    for (const f of RU_SMALLTALK_FRIENDS) expect(topics(f).length, f).toBe(9);
  });

  for (const f of RU_SMALLTALK_FRIENDS) {
    for (const t of topics(f)) {
      const start = `g_${t}`;
      it(`${f}, ${t}: every chip is understood to the end, EN and AR`, () => {
        for (const l1 of ['en', 'ar'] as const) {
          const { problems, nodes } = walk(() => open(`smalltalk_${f}`, f, { l1, startNode: start }));
          expect(problems, `${f} ${start} ${l1}`).toEqual([]);
          expect([...nodes].sort()).toEqual([start, `t_${t}`, `f_${t}`, 'close'].sort());
        }
      });
    }
  }

  it('greets, asks, reacts with a revealed fact, says goodbye; every step is done', () => {
    const s = open('smalltalk_anya', 'anya', { startNode: 'g_weekend', flags: { rev_courtyards: true } });
    expect(last(s)).toBe('Привет, Сэм! Как дела?');
    say(s, 'Привет! Хорошо, спасибо.');
    expect(last(s)).toBe('Что будешь делать в выходные?');
    say(s, 'Встречусь с друзьями в парке.');
    expect(last(s)).toBe('Здорово! А я в субботу буду рисовать на Чистых прудах. Я рисую московские дворы.');
    say(s, 'Правда? Как здорово!');
    expect(last(s)).toBe('Было очень приятно поболтать! До завтра!');
    expect(say(s, 'До завтра!').ended).toBe(true);
    expect([...s.stepsDone].sort()).toEqual(['answer', 'greet', 'react']);
  });

  it('quotes a remembered hobby, food or the dream in the greeting, and an answer to it counts', () => {
    const cook = RU_SLOTS.hobby!.find((o) => o.id === 'cooking')!;
    const hobby = open('smalltalk_misha', 'misha', { startNode: 'g_music', flags: { cb_hobby: true }, vars: { hobby: { ja: cook.ja, gloss: cook.gloss } } });
    expect(last(hobby)).toBe('Привет, Сэм! Ты всё ещё любишь готовить?');
    expect(say(hobby, 'Да, конечно!').learner.intentId).toBe('cb');
    const films = RU_SLOTS.hobby!.find((o) => o.id === 'movies')!;
    expect(last(open('smalltalk_misha', 'misha', { startNode: 'g_music', flags: { cb_hobby: true }, vars: { hobby: { ja: films.ja, gloss: films.gloss } } }))).toBe('Привет, Сэм! Ты всё ещё любишь кино?');
    const pizza = RU_SLOTS.chatfood!.find((o) => o.id === 'pizza')!;
    const food = open('smalltalk_leila', 'leila', { startNode: 'g_travel', flags: { cb_food: true }, vars: { food: { ja: pizza.ja, gloss: pizza.gloss } } });
    expect(last(food)).toBe('Привет, Сэм! Хочешь сегодня пиццу?');
    expect(say(food, 'Хочу!').learner.intentId).toBe('cb');
    const dream = open('smalltalk_anya', 'anya', { startNode: 'g_study', flags: { cb_dream: true } });
    expect(last(dream)).toBe('Привет, Сэм! Как твоя мечта?');
  });

  it('remembers the favourite food and the sport from your own words, in either case or in Latin letters', () => {
    const s = open('smalltalk_anya', 'anya', { startNode: 'g_food' });
    say(s, 'Привет!');
    expect(say(s, 'Я обожаю шаурму.').learner.intentId).toBe('food_named');
    expect(s.remembered.favFood).toBe('shawarma');
    expect(last(s)).toBe('Вкусно! А я обожаю бабушкины блины.');
    const nom = open('smalltalk_leila', 'leila', { startNode: 'g_food' });
    say(nom, 'Привет!');
    expect(say(nom, 'Мне нравится пицца.').learner.intentId).toBe('food_named');
    expect(nom.remembered.favFood).toBe('pizza');
    const sp = open('smalltalk_misha', 'misha', { startNode: 'g_sports' });
    say(sp, 'privet!');
    expect(say(sp, 'da, ya igrayu v futbol').learner.intentId).toBe('hobby_named');
    expect(sp.remembered.hobby).toBe('sports');
  });

  it('a friend says ты, and the learner’s ты with a friend gets no note; Leila learns Arabic', () => {
    const s = open('smalltalk_leila', 'leila', { startNode: 'g_leila_arabic' });
    say(s, 'Привет! Отлично, а у тебя?');
    expect(last(s)).toBe('Научишь меня одному слову по-арабски?');
    say(s, '«Шукран» значит «спасибо».');
    expect(last(s)).toBe('Здорово! Сейчас запишу.');
    expect(evaluateSession(s, { register: 'casual', friend: true }).corrections).toEqual([]);
  });

  it('is offered once the first meeting is done, and Talk does it from then on', () => {
    for (const [f, met] of [['anya', 'mos_anya'], ['misha', 'mos_misha'], ['leila', 'mos_leila']] as const) {
      const its = MOSCOW_PACK.interactions[f]!;
      expect(its[0]).toMatchObject({ id: `${f}_talk`, scenarioId: `smalltalk_${f}`, ch: 1, gate: { k: 'scenario', id: met, complete: true } });
      expect(its[1]).toMatchObject({ id: `${f}_meet`, scenarioId: met });
      expect(MOSCOW_PACK.scenarioMeta.find((m) => m.id === `smalltalk_${f}`)).toMatchObject({ kind: 'talk', friendId: f });
    }
  });
});

describe('hang-outs at three hearts (Russian step 4)', () => {
  const HANG: Array<[string, string, string[]]> = [
    ['hang_anya_dvory', 'anya', ['Да, с удовольствием!', 'Как красиво!', 'Жёлтый, как солнце!', 'Здравствуйте! Хотите посмотреть?', 'Да, очень нравятся!']],
    ['hang_misha_khokkey', 'misha', ['Конечно! Во сколько матч?', 'Горячий шоколад, пожалуйста.', 'Шайбу! Шайбу!', 'Ура! Вот это гол!', 'Очень понравилось!']],
    ['hang_leila_chakchak', 'leila', ['Спасибо, с удовольствием!', 'Без сахара, пожалуйста.', 'Очень вкусно!', 'Рахмат! По-арабски — «шукран».']],
  ];
  for (const [id, who, typed] of HANG) {
    it(`${id}: every chip is understood to the end, EN and AR`, () => {
      for (const l1 of ['en', 'ar'] as const) {
        const { problems, nodes } = walk(() => open(id, who, { l1 }));
        expect(problems, `${id} ${l1}`).toEqual([]);
        for (const n of Object.values(moscowScenarioById(id)!.nodes)) if (!n.end) expect(nodes.has(n.id), `${id}: ${n.id}`).toBe(true);
      }
    });
    it(`${id}: typed in your own words, it ends with every step done`, () => {
      const s = open(id, who);
      let r: SubmitResult | undefined;
      for (const line of typed) {
        r = say(s, line);
        expect(r.learner.matched, `${id}: "${line}"`).toBe(true);
      }
      expect(r!.ended).toBe(true);
      expect([...s.stepsDone].sort()).toEqual(moscowScenarioById(id)!.steps.map((x) => x.id).sort());
    });
  }

  it('Anya’s wall: yellow and pink lead to their own lines; 「не жёлтый, а розовый」 is pink', () => {
    const y = open('hang_anya_dvory', 'anya');
    say(y, 'Да!');
    say(y, 'Как красиво!');
    say(y, 'Жёлтый.');
    expect(last(y)).toBe('Жёлтый? Отлично, как старые дома в центре! Ой, смотри: бабушка на скамейке хочет посмотреть рисунок. Предложи ей — на «вы».');
    const p = open('hang_anya_dvory', 'anya');
    say(p, 'Конечно!');
    say(p, 'Какой тихий двор!');
    expect(say(p, 'Не жёлтый, а розовый.').learner.intentId).toBe('pink');
    expect(last(p)).toBe('Розовый? Красиво, пусть будет розовый дом! Ой, смотри: бабушка на скамейке хочет посмотреть рисунок. Предложи ей — на «вы».');
  });

  it('ты to the old lady: Anya whispers the вы form, and the feedback notes it, though the conversation is with a friend', () => {
    const s = open('hang_anya_dvory', 'anya');
    say(s, 'Да, с удовольствием!');
    say(s, 'Как красиво!');
    say(s, 'Розовый!');
    expect(say(s, 'Привет! Хочешь посмотреть?').learner.intentId).toBe('ty_slip');
    expect(last(s)).toBe('Ой, с бабушкой лучше на «вы»: «Здравствуйте! Хотите посмотреть?»');
    expect(s.nodeId).toBe('pink');
    say(s, 'Здравствуйте! Хотите посмотреть?');
    expect(s.nodeId).toBe('bench');
    const notes = evaluateSession(s, { register: 'casual', friend: true }).corrections.filter((x) => x.kind === 'register');
    expect(notes.map((x) => x.better), JSON.stringify(notes)).toEqual(['Здравствуйте! Хотите посмотреть?']);
  });

  it('вы to the stranger gets no note, even with a friend at your side', () => {
    const s = open('hang_anya_dvory', 'anya');
    say(s, 'Да, с удовольствием!');
    say(s, 'Как красиво!');
    say(s, 'Жёлтый, как солнце!');
    say(s, 'Здравствуйте! Хотите посмотреть?');
    expect(evaluateSession(s, { register: 'casual', friend: true }).corrections).toEqual([]);
  });

  it('Leila’s tea: with sugar and without lead to their own lines', () => {
    const sweet = open('hang_leila_chakchak', 'leila');
    say(sweet, 'Спасибо, с удовольствием!');
    expect(say(sweet, 'С сахаром, пожалуйста.').learner.intentId).toBe('sweet');
    expect(last(sweet)).toBe('С сахаром? Ну ты сладкоежка! Попробуй чак-чак.');
    const plain = open('hang_leila_chakchak', 'leila');
    say(plain, 'Чак-чак? А что это?');
    expect(last(plain)).toBe('Чак-чак — это татарская сладость: тесто и мёд. А тебе чай с сахаром или без?');
    expect(say(plain, 'Без сахара.').learner.intentId).toBe('plain');
    expect(last(plain)).toBe('Правильно! Чак-чак и так очень сладкий. Попробуй!');
  });

  it('Misha’s match: the chant, the goal, the win; 「болеть」 is to cheer', () => {
    const s = open('hang_misha_khokkey', 'misha');
    say(s, 'Да, пойдём!');
    expect(last(s)).toBe('В семь. На арене холодно! Тебе чай или горячий шоколад?');
    say(s, 'Чай, пожалуйста.');
    say(s, 'Давай, давай!');
    expect(last(s)).toBe('Гол! Гол! Мы забили!');
    say(s, 'Молодцы!');
    expect(last(s)).toBe('Мы выиграли! Три — два! Тебе понравилось?');
    expect(say(s, 'Да, очень!').ended).toBe(true);
    expect(last(s)).toBe('Теперь ты умеешь болеть! В следующую субботу — опять на хоккей, Сэм!');
  });

  it('is a hang-out of the pack at three hearts, listed from Chapter 4', () => {
    for (const [id, who] of HANG) {
      expect(MOSCOW_PACK.scenarioMeta.find((m) => m.id === id)).toMatchObject({ kind: 'hangout', heart: 3, friendId: who, pay: 'none' });
      expect(MOSCOW_PACK.interactions[who]!.find((x) => x.scenarioId === id)).toMatchObject({ ch: 4, gate: { k: 'hearts', friend: who, atLeast: 3 } });
    }
  });
});
