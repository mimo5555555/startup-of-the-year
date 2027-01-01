// The favours of the day in the four towns (packages/content/src/favours.ts) through the real engine: every chip of all 120 conversations, EN and AR,
// and what people really type: a yes and a no in their many forms, 「where is that?」, the price in words, in digits and without the currency, a wrong
// price, 「nothing, it’s a present」, 「I don’t remember」.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import type { FavourDef, GamePack } from '@lw/game';
import { DE, ES, NL, RU, saysAmount, type ConversationSession, type TargetLanguage } from '../src';
import { last, open, say, walk, type Town } from './_townshops';

interface Words {
  yes: string[];
  no: string[];
  /** to 「do you know where it is?」 */
  know: string[];
  where: string[];
  /** to the way */
  thanks: string[];
  again: string[];
  hand: string[];
  notYet: string[];
  nothing: string[];
  forgot: string[];
  /** favour id → what says its price */
  prices: Record<string, string[]>;
  /** favour id → what says another price */
  wrong: Record<string, string[]>;
}

const TOWNS: Array<[string, TargetLanguage, GamePack, Pick<Town, 'scenario' | 'character'>, Words]> = [
  [
    'Madrid',
    ES,
    content.MADRID_PACK,
    { scenario: content.madridScenarioById, character: content.madridCharacterById },
    {
      yes: ['Sí.', 'Claro que sí.', 'Vale, ahora voy.', '¡Por supuesto!', 'Sí, te la traigo.', '¿Por qué no?', 'De acuerdo.', 'Sin problema.', 'vale'],
      no: ['No.', 'No puedo, lo siento.', 'Ahora no.', 'Hoy no puedo.', 'Más tarde.', 'Lo siento, otro día.'],
      know: ['Sí.', 'Sí, lo sé.', 'Claro.', 'Ya sé dónde está.'],
      where: ['No.', 'No, ¿dónde está?', '¿Dónde?', 'No lo sé.', '¿Cómo voy?', 'Ni idea.'],
      thanks: ['Vale.', 'Sí, gracias.', 'Gracias.', 'Entendido.', 'Vale, muchas gracias.'],
      again: ['¿Otra vez?', 'No entiendo.', '¿Dónde?', '¿Puedes repetir, por favor?', 'No.'],
      hand: ['Sí.', 'Aquí tienes.', 'Toma.', 'Sí, aquí está.', 'Mira, para ti.'],
      notYet: ['No.', 'Todavía no.', 'No, lo siento.', 'Aún no.'],
      nothing: ['Nada.', 'Es un regalo.', 'No me debes nada.', 'Nada, invito yo.', 'No hace falta.', 'Gratis.'],
      forgot: ['No lo sé.', 'No me acuerdo.', 'No recuerdo el precio.'],
      prices: {
        lucia_barra: ['1,10', 'Uno con diez.', 'Un euro diez.', '1,10 €', 'Cuesta un euro con diez.', 'Un euro y diez céntimos.', '1 euro 10'],
        javi_diez: ['12,20', 'Doce con veinte.', 'Son doce euros con veinte.', 'doce veinte'],
        javi_naranjas: ['0,95', '95 céntimos', 'Noventa y cinco.', 'Son noventa y cinco céntimos.', '95'],
        nadia_cabeza: ['2,50', 'Dos cincuenta.', 'Dos euros y medio.'],
        lucia_napolitana: ['Uno cincuenta.', 'Un euro y medio.', '1,5'],
      },
      wrong: { lucia_barra: ['Dos euros.', '1,50', 'Diez euros.', '10'], javi_naranjas: ['Noventa y cinco euros.', '95 euros', 'Un euro.', 'Nueve céntimos.'], javi_diez: ['Doce euros.', '20'], lucia_napolitana: ['Dos euros y medio.', 'Un euro.'] },
    },
  ],
  [
    'Amsterdam',
    NL,
    content.AMSTERDAM_PACK,
    { scenario: content.amsterdamScenarioById, character: content.amsterdamCharacterById },
    {
      yes: ['Ja.', 'Ja hoor.', 'Natuurlijk!', 'Ja, doe ik.', 'Waarom niet?', 'Oké, ik ga.', 'Is goed.', 'Geen probleem.', 'ok'],
      no: ['Nee.', 'Nee, sorry.', 'Ik heb geen tijd.', 'Nu niet.', 'Later misschien.', 'Ik heb het druk.'],
      know: ['Ja.', 'Ja, dat weet ik.', 'Natuurlijk.', 'Ik weet het.'],
      where: ['Nee.', 'Nee, waar is dat?', 'Waar?', 'Dat weet ik niet.', 'Hoe kom ik daar?', 'Geen idee.'],
      thanks: ['Oké.', 'Ja, bedankt.', 'Dank je wel.', 'Begrepen.'],
      again: ['Nog een keer?', 'Ik begrijp het niet.', 'Waar?', 'Nee.'],
      hand: ['Ja.', 'Alsjeblieft.', 'Hier.', 'Ja, ik heb het.', 'Kijk, voor jou.'],
      notYet: ['Nee.', 'Nog niet.', 'Nee, sorry.'],
      nothing: ['Niks.', 'Het is een cadeau.', 'Niets, ik trakteer.', 'Laat maar.', 'Dat hoeft niet.'],
      forgot: ['Dat weet ik niet.', 'Ik ben het vergeten.', 'Geen idee.'],
      prices: {
        sanne_jong: ['4,50', 'Vier vijftig.', '€ 4,50', 'Het kost vier euro vijftig.', 'vier euro en vijftig cent'],
        daan_kroket: ['3', 'Drie euro.', '3 euro', 'Drie.', '€3,00'],
        daan_dag: ['9,50', 'Negen vijftig.', 'Negenenhalve euro.'],
        daan_wafel: ['Tweeënhalve euro.', 'Twee en een halve euro.'],
        sanne_kaartje: ['1,65', 'Een vijfenzestig.', 'Een euro vijfenzestig.'],
      },
      wrong: { sanne_jong: ['Vier euro.', '4,15', 'Vijf euro.'], daan_kroket: ['Dertig euro.', '13'], daan_dag: ['Negen euro.'] },
    },
  ],
  [
    'Berlin',
    DE,
    content.BERLIN_PACK,
    { scenario: content.berlinScenarioById, character: content.berlinCharacterById },
    {
      yes: ['Ja.', 'Ja, klar.', 'Natürlich!', 'Mach ich.', 'Warum nicht?', 'Okay, ich gehe.', 'Gern.', 'Kein Problem.', 'ok'],
      no: ['Nein.', 'Nein, leider nicht.', 'Ich habe keine Zeit.', 'Jetzt nicht.', 'Später vielleicht.', 'Tut mir leid.'],
      know: ['Ja.', 'Ja, das weiß ich.', 'Klar.', 'Ich weiß.'],
      where: ['Nein.', 'Nein, wo ist das?', 'Wo?', 'Das weiß ich nicht.', 'Wie komme ich da hin?', 'Keine Ahnung.'],
      thanks: ['Okay.', 'Ja, danke.', 'Danke schön.', 'Verstanden.'],
      again: ['Noch einmal?', 'Ich verstehe nicht.', 'Wo?', 'Nein.'],
      hand: ['Ja.', 'Hier, bitte.', 'Bitte.', 'Ja, ich habe alles.', 'Schau mal, für dich.'],
      notYet: ['Nein.', 'Noch nicht.', 'Nein, leider nicht.'],
      nothing: ['Nichts.', 'Das ist ein Geschenk.', 'Nichts, ich lade dich ein.', 'Lass mal.', 'Schon gut.'],
      forgot: ['Das weiß ich nicht.', 'Ich habe es vergessen.', 'Keine Ahnung.'],
      prices: {
        lena_brezel: ['1,20', 'Eins zwanzig.', '1,20 €', 'Das kostet einen Euro zwanzig.', 'ein Euro zwanzig'],
        lena_broetchen: ['0,45', '45 Cent', 'Fünfundvierzig.', '45'],
        lena_tageskarte: ['10,60', 'Zehn sechzig.'],
        kofi_doener: ['6,50', 'Sechs fünfzig.', 'Sechs Euro und fünfzig Cent.', 'Sechseinhalb Euro.'],
      },
      wrong: { lena_brezel: ['Zwei Euro.', '1,50'], lena_broetchen: ['Fünfundvierzig Euro.', '54 Cent', '45 Euro'], lena_tageskarte: ['Zehn Euro sechzehn.', 'Sechzig Euro.'] },
    },
  ],
  [
    'Moscow',
    RU,
    content.MOSCOW_PACK,
    { scenario: content.moscowScenarioById, character: content.moscowCharacterById },
    {
      yes: ['Да.', 'Да, конечно.', 'Конечно!', 'Хорошо, куплю.', 'Почему бы и нет?', 'Ладно.', 'Без проблем.', 'ок'],
      no: ['Нет.', 'Нет, извини.', 'Сейчас не могу.', 'Потом.', 'Не сегодня.'],
      know: ['Да.', 'Да, знаю.', 'Конечно.', 'Знаю.'],
      where: ['Нет.', 'Нет, а где это?', 'Где?', 'Не знаю.', 'Как пройти?'],
      thanks: ['Хорошо.', 'Да, спасибо.', 'Спасибо.', 'Понятно.'],
      again: ['Ещё раз?', 'Не понимаю.', 'Где?', 'Нет.'],
      hand: ['Да.', 'Вот.', 'Держи.', 'Да, пожалуйста.', 'Вот, это тебе.'],
      notYet: ['Нет.', 'Ещё нет.', 'Пока нет.'],
      nothing: ['Ничего.', 'Это подарок.', 'Ничего, я угощаю.', 'Не надо.', 'Бесплатно.'],
      forgot: ['Не знаю.', 'Не помню.'],
      prices: {
        anya_baton: ['60', 'Шестьдесят.', '60 рублей', 'С тебя шестьдесят рублей.'],
        anya_kapuchino: ['250', 'Двести пятьдесят.', '250 ₽'],
        misha_kashel: ['420', 'Четыреста двадцать рублей.'],
      },
      wrong: { anya_baton: ['Шесть рублей.', '600'], anya_kapuchino: ['Двести.', 'Пятьдесят рублей.'], misha_kashel: ['Четыреста.'] },
    },
  ],
];

it('a price in the line: as one number, or the whole part and the cents after it', () => {
  for (const [numbers, amount, yes] of [
    [[2.5], 2.5, true],
    [[2, 50], 2.5, true],
    [[1, 10], 1.1, true],
    [[1, 5], 1.05, true],
    [[2], 2.5, false],
    [[50], 2.5, false],
    [[2, 5], 2.5, false],
    [[50, 2], 2.5, false],
    [[2.5, 50], 3, false],
    [[3], 3, true],
    [[3, 0], 3, true],
    [[95], 0.95, false],
    [[0.95], 0.95, true],
    [[0, 95], 0.95, true],
    [[], 2.5, false],
    [[250], 250, true],
    [[2, 250], 250, true],
  ] as Array<[number[], number, boolean]>)
    expect(saysAmount(numbers, amount), `${JSON.stringify(numbers)} for ${amount}`).toBe(yes);
});

describe.each(TOWNS)('the favours in %s', (_, lang, pack, who, words) => {
  const town: Town = { ...who, lang, prices: {}, clothes: '', post: '', stand: '', standSlots: [] };
  const { list } = pack.favours!;
  const def = (id: string): FavourDef => list.find((x) => x.id === id)!;
  /** a fresh conversation, led by these chips to the place of the test */
  const at = (id: string, ...chips: number[]): ConversationSession => {
    const s = open(town, id);
    for (const i of chips) s.pickSuggestion(i);
    return s;
  };
  const line = (id: string, node: string) => who.scenario(id)!.nodes[node]!.say[0]!.line.ja.replace(/\+/g, '');
  const shown = (s: ConversationSession) => last(s).replace(/Sam/g, '{name}');
  const typed = (s: ConversationSession, text: string) => {
    const r = say(town, s, text);
    expect(r.character.kind, `「${text}」 is understood`).not.toBe('fallback');
    return r;
  };

  it('every chip is understood, EN and AR; every word has its gloss; every node is reached', () => {
    for (const f of list)
      for (const id of [f.asks, f.takes])
        for (const l1 of ['en', 'ar'] as const) {
          const w = walk(() => open(town, id, l1));
          expect(w.problems, `${id} ${l1}`).toEqual([]);
          expect([...w.nodes].sort(), id).toEqual(Object.keys(who.scenario(id)!.nodes).sort());
        }
  });

  it('a yes is a promise, in whatever words; naming the thing is one too', () => {
    for (const f of [list[0]!, list[6]!, list[12]!]) {
      for (const text of [...words.yes, who.scenario(f.asks)!.nodes.start!.suggestions![0]!.ja.replace(/\+/g, '')]) {
        const s = at(f.asks);
        typed(s, text);
        expect(s.nodeId, `${f.id}: 「${text}」`).toBe('way');
        expect([...s.stepsDone]).toEqual(['promise']);
      }
    }
  });

  it('a no is a no, and the friend does not mind', () => {
    for (const f of [list[0]!, list[6]!, list[12]!])
      for (const text of words.no) {
        const s = at(f.asks);
        typed(s, text);
        expect(shown(s), `${f.id}: 「${text}」`).toBe(line(f.asks, 'later'));
        expect([...s.stepsDone]).toEqual([]);
        expect(s.ended).toBe(true);
      }
  });

  it('the way: known, asked for, and asked for again', () => {
    const f = list[0]!;
    for (const text of words.know) {
      const s = at(f.asks, 0);
      typed(s, text);
      expect(shown(s), text).toBe(line(f.asks, 'agreed'));
      expect([...s.stepsDone].sort()).toEqual(['promise', 'way']);
    }
    for (const text of words.where) {
      const s = at(f.asks, 0);
      typed(s, text);
      expect(s.nodeId, text).toBe('where');
    }
    for (const text of words.thanks) {
      const s = at(f.asks, 0, 1);
      typed(s, text);
      expect(shown(s), text).toBe(line(f.asks, 'agreed'));
      expect([...s.stepsDone].sort()).toEqual(['promise', 'way']);
    }
    for (const text of words.again) {
      const s = at(f.asks, 0, 1);
      const { character } = typed(s, text);
      expect(s.nodeId, text).toBe('where');
      // (to 「No entiendo」 it is said again, slowly, after a word of its own)
      expect((character.followUp ?? character.line).written, text).toBe(line(f.asks, 'where'));
    }
  });

  it('「where is that?」 as the very first answer is a yes and a question', () => {
    const f = list[0]!;
    const s = at(f.asks);
    typed(s, words.where[2]!);
    expect(s.nodeId).toBe('where');
    expect([...s.stepsDone]).toEqual(['promise']);
  });

  it('handed over, or not yet', () => {
    for (const f of [list[0]!, list[6]!, list[12]!]) {
      for (const text of words.hand) {
        const s = at(f.takes);
        typed(s, text);
        expect(s.nodeId, `${f.id}: 「${text}」`).toBe('pay');
      }
      for (const text of words.notYet) {
        const s = at(f.takes);
        typed(s, text);
        expect(shown(s), `${f.id}: 「${text}」`).toBe(line(f.takes, 'not_yet'));
        expect([...s.stepsDone]).toEqual([]);
      }
    }
  });

  it('the price: in words, in digits, without the currency', () => {
    for (const [id, texts] of Object.entries(words.prices))
      for (const text of texts) {
        const s = at(def(id).takes, 0);
        const r = typed(s, text);
        expect(shown(s), `${id}: 「${text}」`).toBe(line(def(id).takes, 'paid'));
        expect([...s.stepsDone].sort(), `${id}: 「${text}」`).toEqual(['hand', 'settle']);
        expect(r.learner.intentId, `${id}: 「${text}」`).toMatch(/^price/);
      }
  });

  it('another price: the friend reads the receipt, and the right one may be said after it', () => {
    for (const f of list) {
      const { pay } = who.scenario(f.takes)!.nodes;
      const receipt = pay!.intents.find((i) => i.id === 'wrong')!.reply!.ja.replace(/\+/g, '');
      const right = pay!.intents.find((i) => i.id === 'price')!.ideal!.ja;
      const wrong = pay!.suggestions!.filter((x) => x.ja !== right)[0]!.ja;
      for (const text of [wrong, ...(words.wrong[f.id] ?? []), ...words.forgot]) {
        const s = at(f.takes, 0);
        typed(s, text.replace(/\+/g, ''));
        expect(shown(s), `${f.id}: 「${text}」`).toBe(receipt);
        expect([...s.stepsDone], `${f.id}: 「${text}」`).toEqual(['hand']);
        expect(s.ended).toBe(false);
        typed(s, right.replace(/\+/g, ''));
        expect(shown(s), f.id).toBe(line(f.takes, 'paid'));
      }
    }
  });

  it('「nothing」 makes it a present', () => {
    for (const f of [list[0]!, list[6]!, list[12]!])
      for (const text of words.nothing) {
        const s = at(f.takes, 0);
        const r = typed(s, text);
        expect(shown(s), `${f.id}: 「${text}」`).toBe(line(f.takes, 'treat'));
        expect(r.learner.intentId).toBe('treat');
        expect([...s.stepsDone].sort()).toEqual(['hand', 'settle']);
      }
  });
});
