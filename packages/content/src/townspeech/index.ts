// 「Say it your way」 in the European towns: what a learner says or types in English or Arabic, put into the town's language. Nothing is translated word
// by word. The answer is always a whole line somebody wrote: a reply option of the conversation, one of the town's everyday lines, or a line for a
// thing that no reply option names. The reader (packages/engine/src/sayit.ts) finds the one that says what the learner said, and shows what it means.
import type { Line, SlotOption } from '../types';
import { COUNTRIES, type Country } from './countries';
import type { SayingId } from './sayings';

export * from './countries';
export * from './sayings';

export interface TownSpeech {
  /** the town's line for an everyday saying; two where it depends on who is spoken to: a friend, a stranger */
  says: Partial<Record<SayingId, string | readonly [friend: string, stranger: string]>>;
  /** 「My name is Sam」, with {name} */
  name: string;
  /** 「I'm from Tunisia」 and 「To Tunisia」 */
  from(country: Country): string;
  to(country: Country): string;
  /** slot → option → the line that asks for it or says it */
  options: Record<string, Record<string, Line>>;
  /** slot → option → the line that asks what it costs */
  costs: Record<string, Record<string, Line>>;
}

const line = (ja: string, en: string, ar: string): Line => ({ ja, en, ar });
const big = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** a line for every option of a slot: the words around it, in the three languages */
export const sayEach = (options: readonly SlotOption[], say: (word: string, id: string) => string, en: (gloss: string) => string, ar: (gloss: string) => string): Record<string, Line> =>
  Object.fromEntries(options.map((o) => [o.id, line(big(say(o.ja, o.id)), big(en(o.gloss.en)), ar(o.gloss.ar))]));

/** Arabic for a thing in general has its article: 「أحب البيتزا」 and 「البطاطا المقلية」; a foreign name in « » goes without */
export const withThe = (gloss: string): string =>
  /(?:^| )ال/.test(gloss) ? gloss : gloss.replace(/«[^»]*»|(^| )(?=[\u0621-\u064a])/g, (m, space?: string) => (space === undefined ? m : `${space}ال`));

/** what the four towns share: a day, an hour, a number of people, a hobby, a dish (each with the town's own words around it) */
export const sayDays = (options: readonly SlotOption[], say: (word: string) => string): Record<string, Line> => sayEach(options, say, (g) => `${g}.`, (g) => `${g}.`);
export const sayHours = (options: readonly SlotOption[], say: (word: string) => string): Record<string, Line> =>
  sayEach(options, say, (g) => `at ${g}${g.startsWith('half') ? '' : ' o’clock'}.`, (g) => `في ${g}.`);
export const sayGuests = (options: readonly SlotOption[], say: (word: string) => string): Record<string, Line> => sayEach(options, say, (g) => `for ${g}.`, (g) => `ل${g}.`);
export const sayLikes = (options: readonly SlotOption[], say: (word: string, id: string) => string): Record<string, Line> => sayEach(options, say, (g) => `I like ${g}.`, (g) => `أحب ${withThe(g)}.`);
export const sayPlease = (options: readonly SlotOption[], say: (word: string) => string): Record<string, Line> => sayEach(options, say, (g) => `${g}, please.`, (g) => `${g} من فضلك.`);

/** things on sale as the town calls them in 「How much is …?」, with their articles: slot → option → 「la tostada con tomate」 */
export type Priced = Record<string, Record<string, string>>;

/** 「How much is the toast with tomato?」 for every thing on sale; `many` are those that there are several of (「¿Cuánto cuestan las fresas?」) */
export const sayCosts = (slots: Record<string, SlotOption[]>, { one, many }: { one: Priced; many: Priced }, ask: (thing: string, many: boolean) => string): Record<string, Record<string, Line>> => {
  const out: Record<string, Record<string, Line>> = {};
  for (const [things, several] of [[one, false], [many, true]] as const)
    for (const [slot, of] of Object.entries(things))
      for (const [id, thing] of Object.entries(of)) {
        const { en, ar } = slots[slot].find((o) => o.id === id)!.gloss;
        // (a gloss explains itself in brackets: 「cortado (coffee with a dash of milk)」)
        const [thingEn, thingAr] = [en, ar].map((g) => g.replace(/ ?\(.*?\) ?/g, ' ').trim());
        (out[slot] ??= {})[id] = line(ask(thing, several), `How much ${several ? 'are' : 'is'} ${/^an? /.test(thingEn) ? '' : 'the '}${thingEn}?`, `كم سعر ${thingAr}؟`);
      }
  return out;
};

/** every line a town can put into a learner's mouth, as it is said (the voices record these, and the tests read them) */
export const speechLines = (speech: TownSpeech): string[] => [
  ...Object.values(speech.says).flat(),
  speech.name,
  ...[...Object.values(speech.options), ...Object.values(speech.costs)].flatMap((of) => Object.values(of).map((l) => l.ja)),
  ...COUNTRIES.flatMap((c) => [speech.from(c), speech.to(c)]),
];
