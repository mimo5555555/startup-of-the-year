// Moscow's places of Chapters 4-6 (Russian step 4) through the real engine: the apteka (say what is wrong, take the remedy, its price, вы),
// the café-bar «Огонёк» (a drink, a beer only for an adult, something to go with it, a toast that starts with 「За …!」, never 「На
// здоровье!」, the bill) and the MFC «Мои документы» (the registration: the queue ticket, the passport and migration card, the street, the
// house and the flat, a signature). Every chip at every node, EN and AR, with and without the game's hooks; typed routes with their exact
// charges; ты to the staff gets a note with the вы form.
import { describe, expect, it } from 'vitest';
import { RU_PLACES_PRICES, moscowCharacterById, moscowScenarioById, type L1, type Vars } from '@lw/content';
import { rubleText } from '@lw/core';
import { ConversationSession, RU, classifyInput, evaluateSession, type SessionGameHooks, type SessionOptions, type SubmitResult } from '../src';

/** the item slots, in the order the first one is counted by `qty` */
const SLOTS = ['simptom', 'barDrink', 'zakuska'];
const QTY: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };

function till(kopecks: number) {
  const log = { charges: [] as number[] };
  const bill = (slots: Record<string, string>) => {
    let sum = 0;
    let first = true;
    for (const slot of SLOTS) {
      const p = slots[slot] ? RU_PLACES_PRICES[slots[slot]!] : undefined;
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
      log.charges.push(c);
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
    const key = `${s.nodeId}|${[...s.stepsDone].sort().join(',')}`;
    if (seen.has(key) || s.ended) return;
    seen.add(key);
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
  return { problems, nodes: new Set([...seen].map((k) => k.split('|')[0])) };
}

describe('every chip at every node', () => {
  const cases: Array<[string, () => Partial<SessionOptions>]> = [
    ['no hooks, an adult', () => ({ flags: { adult: true } })],
    ['no hooks, a younger player', () => ({ flags: { minor: true } })],
    ['hooks, plenty of money, an adult', () => ({ game: till(1_000_000).hooks, flags: { priced: true, adult: true } })],
    ['hooks, almost no money', () => ({ game: till(100).hooks, flags: { priced: true, minor: true } })],
    ['a regular, small talk on', () => ({ flags: { regular: true, talk_winter: true, adult: true } })],
  ];
  for (const id of ['mos_apteka', 'mos_kafebar', 'mos_mfc']) {
    for (const [name, mk] of cases) {
      it(`${id}, ${name}: understood, EN and AR`, () => {
        for (const l1 of ['en', 'ar'] as const) expect(walk(() => open(id, l1, mk())).problems, `${id} ${name} ${l1}`).toEqual([]);
      });
    }
    it(`${id}: every node is reached by its chips`, () => {
      const { nodes } = walk(() => open(id, 'en', { game: till(1_000_000).hooks, flags: { priced: true, adult: true } }));
      const short = walk(() => open(id, 'en', { game: till(10).hooks, flags: { priced: true, adult: true } })).nodes;
      const sc = moscowScenarioById(id)!;
      for (const n of Object.values(sc.nodes)) if (!n.end) expect(nodes.has(n.id) || short.has(n.id), `${id}: ${n.id}`).toBe(true);
    });
  }
});

describe('the apteka (вы)', () => {
  it('a sore throat: the lozenges, how to take them, by card, 350 ₽; 「Выздоравливайте!」', () => {
    const c = till(1_000_000);
    const s = open('mos_apteka', 'en', { game: c.hooks, flags: { priced: true } });
    expect(last(s)).toBe('Здравствуйте. Что вас беспокоит?');
    expect(say(s, 'У меня болит горло.').learner.intentId).toBe('symptom');
    expect(last(s)).toBe('Понятно. Советую вот эти леденцы от горла. Будете брать?');
    expect(say(s, 'А как принимать?').learner.intentId).toBe('dose');
    expect(last(s)).toBe('Три раза в день. Всё написано на коробке.');
    say(s, 'Да, пожалуйста.');
    expect(last(s)).toBe('С вас 350 ₽. Картой или наличными?');
    say(s, 'Картой.');
    expect(last(s)).toBe('Вот, пожалуйста. Выздоравливайте!');
    expect(c.log.charges).toEqual([35000]);
    expect([...s.stepsDone].sort()).toEqual(['pay', 'remedy', 'symptom']);
  });

  it('a headache is paracetamol (60 ₽), a runny nose the nasal spray, a cough the syrup; 「Нет, спасибо」 leaves without buying', () => {
    const c = till(1_000_000);
    const h = open('mos_apteka', 'en', { game: c.hooks, flags: { priced: true } });
    say(h, 'У меня болит голова.');
    expect(last(h)).toContain('парацетамол');
    say(h, 'Да, давайте.');
    say(h, 'Наличными.');
    expect(c.log.charges).toEqual([6000]);
    const n = open('mos_apteka');
    say(n, 'У меня насморк.');
    expect(last(n)).toContain('спрей для носа');
    const k = open('mos_apteka', 'ar');
    say(k, 'У меня кашель.');
    expect(last(k)).toContain('сироп от кашля');
    expect(say(k, 'Нет, спасибо.').ended).toBe(true);
    expect(last(k)).toBe('Хорошо. Пейте тёплый чай с мёдом и отдыхайте. Выздоравливайте!');
  });

  it('typed in Latin letters, a sore throat is still a sore throat', () => {
    expect(say(open('mos_apteka'), 'u menya bolit gorlo').learner.intentId).toBe('symptom');
  });

  it('ты to the pharmacist gets a note with the вы form', () => {
    const s = open('mos_apteka');
    say(s, 'У тебя есть что-нибудь от горла?');
    const notes = evaluateSession(s, { register: 'polite' }).corrections.filter((x) => x.kind === 'register');
    expect(notes.map((x) => x.better), JSON.stringify(notes)).toEqual(['У вас есть что-нибудь от горла?']);
    expect(notes[0]!.soft).toBeFalsy();
  });
});

describe('the café-bar «Огонёк» (вы)', () => {
  it('an adult: a beer, what draniki are, draniki, 「На здоровье」 is not a toast, 「За дружбу!」, the bill, cash: 700 ₽', () => {
    const c = till(1_000_000);
    const s = open('mos_kafebar', 'en', { game: c.hooks, flags: { priced: true, adult: true } });
    expect(last(s)).toBe('Добрый вечер! Что будете пить?');
    expect(s.suggestions()[0]!.written).toBe('Пиво, пожалуйста.');
    expect(say(s, 'Пиво, пожалуйста.').learner.intentId).toBe('order_beer');
    expect(last(s)).toBe('Пожалуйста! Что-нибудь к напитку? Есть гренки с чесноком и драники.');
    expect(say(s, 'А что такое драники?').learner.intentId).toBe('what_draniki');
    expect(last(s)).toBe('Это картофельные оладьи со сметаной. Очень вкусно!');
    say(s, 'Драники, пожалуйста.');
    expect(last(s)).toBe('Приятного вечера! Ну, за что пьём?');
    expect(say(s, 'На здоровье!').learner.intentId).toBe('na_zdorovye');
    expect(last(s)).toBe('Ха! «На здоровье» отвечают на «спасибо». А тост — это «За …!»: «За дружбу!»');
    expect(s.nodeId).toBe('toast');
    expect(say(s, 'За дружбу!').learner.intentId).toBe('toast');
    expect(last(s)).toBe('Что-нибудь ещё?');
    say(s, 'Нет, спасибо. Счёт, пожалуйста.');
    expect(last(s)).toBe('С вас 700 ₽. Картой или наличными?');
    say(s, 'Наличными.');
    expect(last(s)).toBe('Спасибо! Хорошего вечера!');
    expect(c.log.charges).toEqual([70000]);
    expect([...s.stepsDone].sort()).toEqual(['bill', 'order', 'pay', 'toast']);
  });

  it('a younger player: no beer chip, a typed beer gets a kind no; a mors it is', () => {
    const s = open('mos_kafebar', 'en', { flags: { minor: true } });
    expect(s.suggestions().map((x) => x.written)).not.toContain('Пиво, пожалуйста.');
    expect(say(s, 'Пиво, пожалуйста.').learner.intentId).toBe('beer_minor');
    expect(last(s)).toBe('Извините, пиво только с восемнадцати лет. Может, морс?');
    expect(say(s, 'Хорошо, морс, пожалуйста.').learner.intentId).toBe('order');
  });

  it('asking what mors or tarkhun is orders nothing; two mors and nothing else are 400 ₽', () => {
    const q = open('mos_kafebar', 'en', { flags: { adult: true } });
    expect(say(q, 'А что такое морс?').learner.intentId).toBe('what_mors');
    expect(q.nodeId).toBe('start');
    expect(say(q, 'А что такое тархун?').learner.intentId).toBe('what_tarkhun');
    expect(last(q)).toBe('Тархун — это зелёный лимонад с эстрагоном. Его все любят с детства!');
    expect(q.nodeId).toBe('start');
    const c = till(1_000_000);
    const s = open('mos_kafebar', 'ar', { game: c.hooks, flags: { priced: true, adult: true } });
    say(s, 'Два морса, пожалуйста.');
    say(s, 'Нет, спасибо.');
    say(s, 'За нас!');
    say(s, 'Можно счёт?');
    expect(last(s)).toBe('С вас 400 ₽. Картой или наличными?');
    say(s, 'Картой.');
    expect(c.log.charges).toEqual([40000]);
  });
});

describe('the MFC «Мои документы» (вы)', () => {
  it('the ticket, the registration, the papers (why the migration card?), the address, the flat, the signature', () => {
    const s = open('mos_mfc');
    expect(last(s)).toBe('Здравствуйте. У вас есть талон?');
    say(s, 'Да, вот мой талон.');
    expect(last(s)).toBe('Хорошо. Чем могу помочь?');
    say(s, 'Мне нужна регистрация.');
    expect(last(s)).toBe('Ваш паспорт и миграционную карту, пожалуйста.');
    expect(say(s, 'А зачем миграционная карта?').learner.intentId).toBe('why');
    expect(last(s)).toBe('Там дата въезда в Россию. Без неё нельзя.');
    say(s, 'Вот, пожалуйста.');
    expect(last(s)).toBe('Спасибо. По какому адресу вы живёте?');
    say(s, 'Мясницкая улица, дом десять.');
    expect(last(s)).toBe('А какая квартира?');
    say(s, 'Квартира двенадцать.');
    expect(last(s)).toBe('Проверьте, всё правильно? И распишитесь вот здесь.');
    expect(say(s, 'А где расписаться?').learner.intentId).toBe('where');
    expect(last(s)).toBe('Вот здесь, внизу.');
    say(s, 'Да, всё правильно.');
    expect(last(s)).toBe('Готово! Вот ваша регистрация. Добро пожаловать в Москву, Сэм!');
    expect(say(s, 'Большое спасибо!').ended).toBe(true);
    expect(last(s)).toBe('Всего доброго! До свидания.');
    expect([...s.stepsDone].sort()).toEqual(['address', 'papers', 'purpose', 'talon']);
  });

  it('without a ticket: no queue right now, come in', () => {
    const s = open('mos_mfc', 'ar');
    expect(say(s, 'Нет, извините.').learner.intentId).toBe('no_talon');
    expect(last(s)).toBe('Без талона нельзя, но сейчас очереди нет. Проходите! Чем могу помочь?');
    expect(say(s, 'Я живу в Москве недавно. Мне нужна регистрация.').learner.intentId).toBe('purpose');
  });

  it('ты to the clerk gets a note with the вы form', () => {
    const s = open('mos_mfc');
    say(s, 'Да, вот талон.');
    say(s, 'Мне нужна регистрация.');
    say(s, 'А зачем тебе миграционная карта?');
    const notes = evaluateSession(s, { register: 'polite' }).corrections.filter((x) => x.kind === 'register');
    expect(notes.map((x) => x.better), JSON.stringify(notes)).toEqual(['А зачем вам миграционная карта?']);
  });
});

describe('Dasha’s offer (the coffee-shop job, Russian step 5)', () => {
  const ID = 'jobintro_mos_kofeinya';
  it('every chip is understood to the end, EN and AR, and reaches every node', () => {
    for (const l1 of ['en', 'ar'] as const) expect(walk(() => open(ID, l1)).problems, l1).toEqual([]);
    const { nodes } = walk(() => open(ID));
    for (const n of Object.values(moscowScenarioById(ID)!.nodes)) if (!n.end) expect(nodes.has(n.id), n.id).toBe(true);
  });

  it('typed: what to do, yes, then ты among the staff and вы to the guests: the welcome and the thanks; every step done', () => {
    const s = open(ID);
    expect(last(s)).toBe('Здравствуйте! Сегодня у нас очень много гостей. Хотите у нас поработать?');
    say(s, 'А что надо делать?');
    expect(last(s)).toBe('Гости заказывают кофе, чай и сырники. Вы говорите, сколько это стоит, и берёте деньги. Хотите попробовать?');
    say(s, 'Да, давайте попробую!');
    expect(last(s)).toBe('Отлично! Давай на «ты»: мы тут все на «ты». А гостям говорим «вы». Вот гость. Скажи: «Здравствуйте!»');
    say(s, 'Добрый день!');
    expect(last(s)).toBe('Молодец! Гость платит и уходит. Скажи: «Спасибо! Приходите ещё!»');
    expect(say(s, 'Спасибо! Приходите ещё!').ended).toBe(true);
    expect(last(s)).toBe('Отлично! Можешь начать прямо сейчас.');
    expect([...s.stepsDone].sort()).toEqual(['accept', 'greet', 'thanks']);
  });

  it('「Привет!」 or 「Пока!」 to a guest is whispered back with the вы form, and the feedback notes it', () => {
    const s = open(ID);
    say(s, 'Да, конечно!');
    expect(say(s, 'Привет!').learner.intentId).toBe('ty_slip');
    expect(last(s)).toBe('Ой, гостю лучше «Здравствуйте!»: с гостями мы на «вы».');
    say(s, 'Здравствуйте!');
    expect(say(s, 'Спасибо! Пока!').learner.intentId).toBe('ty_slip');
    expect(last(s)).toBe('Ой, гостю лучше «До свидания!» или «Приходите ещё!»: с гостями мы на «вы».');
    expect(say(s, 'Спасибо! До свидания!').ended).toBe(true);
    const notes = evaluateSession(s, { register: 'polite' }).corrections.filter((x) => x.kind === 'register');
    expect(notes.map((x) => x.better), JSON.stringify(notes)).toContain('Здравствуйте!');
  });

  it('「Может быть, потом」, a no or a 「не хочу」 leaves the offer for another day; 「Хорошо, давайте!」 is a yes', () => {
    expect(say(open(ID), 'Может быть, потом.').ended).toBe(true);
    expect(say(open(ID), 'Нет, сейчас не могу.').ended).toBe(true);
    expect(say(open(ID), 'Не хочу.').ended).toBe(true);
    expect(say(open(ID), 'Хорошо, давайте!').learner.intentId).toBe('accept');
    expect(last(open(ID))).not.toMatch(/\bты\b/);
  });
});
