// Which lines are the town's language (packages/engine/src/known.ts). In Spanish, Dutch, German and French only the words can tell, and the dictionary
// does not have them all: 「Exacto」, 「Tuurlijk」, 「Verstanden」 and 「20:00」 were answers the conversations knew, and the player got the English panel.
import { describe, expect, it } from 'vitest';
import { AMSTERDAM_SCENARIOS, BERLIN_SCENARIOS, MADRID_SCENARIOS, MOSCOW_SCENARIOS, PARIS_SCENARIOS, type Scenario } from '@lw/content';
import { DE, ES, FR, NL, RU, classifyInput, type TargetLanguage } from '../src';

const TOWNS: Array<[string, TargetLanguage, Scenario[], string[]]> = [
  ['Spanish', ES, MADRID_SCENARIOS, ['Exacto.', '¡Estupendo!', 'Fenomenal', 'Interesante.', 'Reino Unido', 'Entendido.', 'Ok', 'A las 20:00.']],
  ['Dutch', NL, AMSTERDAM_SCENARIOS, ['Tuurlijk!', 'Jazeker.', 'Precies.', 'Gisteren.', 'ok', 'Om 20:00 uur.']],
  ['German', DE, BERLIN_SCENARIOS, ['Verstanden.', 'Sicher!', 'Moin!', 'Jo.', 'Langweilig.', 'Fahrkarte', 'ok', 'Um 20 Uhr.']],
  ['French', FR, PARIS_SCENARIOS, ['Bonjour', '20h', '20h30']],
  ['Russian', RU, MOSCOW_SCENARIOS, ['Точно.', 'Понятно.', 'Ponyatno.', 'spasibo', 'da', 'net', 'В 20:00.', 'menya zovut Sam', 'M', 'XL']],
];

describe.each(TOWNS)('%s or not', (_, lang, scenarios, typed) => {
  const nodes = scenarios.flatMap((s) => Object.values(s.nodes));

  it('every answer a conversation listens for is taken as it stands', () => {
    const keys = new Set(nodes.flatMap((n) => n.intents.flatMap((it) => [...(it.any ?? []), ...(it.all ?? []).flat()])));
    for (const options of Object.values(lang.slots)) for (const o of options) o.keys.ja.forEach((k) => keys.add(k));
    for (const g of lang.globalIntents) g.any.forEach((k) => keys.add(k));
    // (a topic is no word; 「mmm」 is none in any language)
    const missed = [...keys].filter((k) => !k.startsWith('#') && !/^m+h?$/.test(k)).filter((k) => !lang.isTarget(k.replace(/\$$/, '')));
    expect(missed).toEqual([]);
  });

  it('what people type, and bare times and prices', () => {
    for (const t of [...typed, '8', '20:00', '8:30', '17.30', '2,50 €']) expect(classifyInput(t, lang).kind, t).toBe('ja');
  });

  it('English and Arabic still get the help', () => {
    for (const t of ['hello', 'yes', 'a coffee please', 'I would like two of those', 'where is the station?', 'thank you', 'good morning', 'how much is it?', 'I do not understand', 'نعم', 'أين المحطة؟', '']) expect(classifyInput(t, lang).kind, t).toBe('l1');
    // the English side of the chips: sentences with a name or a dish of the town in them, and no more than those (a French menu is full of them)
    if (lang === FR) return;
    const english = [...new Set(nodes.flatMap((n) => (n.suggestions ?? []).map((s) => s.en)))];
    const taken = english.filter((t) => lang.isTarget(t));
    expect(taken.length / english.length, taken.join(' | ')).toBeLessThan(0.15);
  });
});
