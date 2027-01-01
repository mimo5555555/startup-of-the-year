import type { Gloss } from '@lw/content';

export type UiLang = 'en' | 'ar';

import * as core from './strings/core';
import * as wallet from './strings/wallet';
import * as quests from './strings/quests';
import * as social from './strings/social';
import * as jobs from './strings/jobs';
import * as culture from './strings/culture';
import * as audio from './strings/audio';
import * as hud from './strings/hud';
import * as debrief from './strings/debrief';
import * as prepare from './strings/prepare';
import * as phone from './strings/phone';
import * as home from './strings/home';
import * as story from './strings/story';
import * as friendsVisit from './strings/friends-visit';
import * as homeOwn from './strings/home-own';
import * as trip from './strings/trip';
import * as storyC1 from './strings/story-c1';
import * as storyC2 from './strings/story-c2';
import * as letter from './strings/letter';
import * as festival from './strings/festival';
import * as goen from './strings/goen';
import * as goenContent from './strings/goen-content';
import * as goenPay from './strings/goen-pay';
import * as ears from './strings/ears';
import * as calls from './strings/calls';
import * as guide from './strings/guide';
import * as legal from './strings/legal';
import * as shared from './strings/shared';
import { TARGET } from './target';

type Key =
  | keyof typeof core.en
  | keyof typeof wallet.en
  | keyof typeof quests.en
  | keyof typeof social.en
  | keyof typeof jobs.en
  | keyof typeof culture.en
  | keyof typeof audio.en
  | keyof typeof hud.en
  | keyof typeof debrief.en
  | keyof typeof prepare.en
  | keyof typeof phone.en
  | keyof typeof home.en
  | keyof typeof story.en
  | keyof typeof friendsVisit.en
  | keyof typeof homeOwn.en
  | keyof typeof trip.en
  | keyof typeof storyC1.en
  | keyof typeof storyC2.en
  | keyof typeof letter.en
  | keyof typeof festival.en
  | keyof typeof goen.en
  | keyof typeof goenContent.en
  | keyof typeof goenPay.en
  | keyof typeof ears.en
  | keyof typeof calls.en
  | keyof typeof guide.en
  | keyof typeof legal.en
  | keyof typeof shared.en;

/** One module per key prefix (docs/GAME_DESIGN.md §7.6); each owner edits only its own file. */
const MODULES = [core, wallet, quests, social, jobs, culture, audio, hud, debrief, prepare, phone, home, story, friendsVisit, homeOwn, trip, storyC1, storyC2, letter, festival, goen, goenContent, goenPay, ears, calls, guide, legal, shared];
const merge = (lang: UiLang) => Object.assign({}, ...MODULES.map((m) => m[lang])) as Record<Key, string>;
export const STRINGS: Record<UiLang, Record<Key, string>> = { en: merge('en'), ar: merge('ar') };
export type StringKey = Key;

/**
 * Learning German or Dutch, the app's own words name the language and the city being learned: "Japanese" reads "German" or "Dutch",
 * Tokyo reads Berlin or Amsterdam (the screens that are Tokyo's alone are not reachable from there), and the yen reads as the pack's own
 * money ("Not enough rubles"). Longest words first, so 「باليابانية」 is not cut.
 */
const TO_GERMAN: Array<[string, string]> = [
  ['Japanese', 'German'],
  ['Japan', 'Germany'],
  ['Tokyo', 'Berlin'],
  ['日本語', 'Deutsch'],
  // the example of something to say into the microphone
  ['こんにちは', 'Hallo'],
  ['باليابانية', 'بالألمانية'],
  ['اليابانية', 'الألمانية'],
  ['الياباني', 'الألماني'],
  ['يابانيًا', 'ألمانيًا'],
  ['يابانية', 'ألمانية'],
  ['ياباني', 'ألماني'],
  ['اليابان', 'ألمانيا'],
  ['طوكيو', 'برلين'],
  // the money: a word that names the yen names the pack's euros
  ['yen', 'euros'],
  ['Yen', 'Euros'],
  ['الين', 'اليورو'],
  // the words of a receipt, and the door that is shut
  ['小計', 'Zwischensumme'],
  ['消費税', 'MwSt.'],
  ['合計', 'Summe'],
  ['お預かり', 'Gegeben'],
  ['お釣り', 'Rückgeld'],
  ['ありがとうございました', 'Vielen Dank!'],
  ['まだ入れません', 'Noch nicht offen'],
];
const TO_DUTCH: Array<[string, string]> = [
  ['Japanese', 'Dutch'],
  ['Japan', 'the Netherlands'],
  ['Tokyo', 'Amsterdam'],
  ['日本語', 'Nederlands'],
  ['こんにちは', 'Hallo'],
  ['باليابانية', 'بالهولندية'],
  ['اليابانية', 'الهولندية'],
  ['الياباني', 'الهولندي'],
  ['يابانيًا', 'هولنديًا'],
  ['يابانية', 'هولندية'],
  ['ياباني', 'هولندي'],
  ['اليابان', 'هولندا'],
  ['طوكيو', 'أمستردام'],
  // the money: a word that names the yen names the pack's euros
  ['yen', 'euros'],
  ['Yen', 'Euros'],
  ['الين', 'اليورو'],
  // the words of a receipt, and the door that is shut
  ['小計', 'Subtotaal'],
  ['消費税', 'btw'],
  ['合計', 'Totaal'],
  ['お預かり', 'Betaald'],
  ['お釣り', 'Wisselgeld'],
  ['ありがとうございました', 'Bedankt!'],
  ['まだ入れません', 'Nog niet open'],
];
const TO_SPANISH: Array<[string, string]> = [
  ['Japanese', 'Spanish'],
  ['Japan', 'Spain'],
  ['Tokyo', 'Madrid'],
  ['日本語', 'Español'],
  ['こんにちは', 'Hola'],
  ['باليابانية', 'بالإسبانية'],
  ['اليابانية', 'الإسبانية'],
  ['الياباني', 'الإسباني'],
  ['يابانيًا', 'إسبانيًا'],
  ['يابانية', 'إسبانية'],
  ['ياباني', 'إسباني'],
  ['اليابان', 'إسبانيا'],
  ['طوكيو', 'مدريد'],
  // the money: a word that names the yen names the pack's euros
  ['yen', 'euros'],
  ['Yen', 'Euros'],
  ['الين', 'اليورو'],
  // the words of a receipt, and the door that is shut
  ['小計', 'Subtotal'],
  ['消費税', 'IVA'],
  ['合計', 'Total'],
  ['お預かり', 'Entregado'],
  ['お釣り', 'Cambio'],
  ['ありがとうございました', '¡Gracias!'],
  ['まだ入れません', 'Todavía está cerrado'],
];
const TO_RUSSIAN: Array<[string, string]> = [
  ['Japanese', 'Russian'],
  ['Japan', 'Russia'],
  ['Tokyo', 'Moscow'],
  ['日本語', 'Русский'],
  ['こんにちは', 'Привет'],
  ['باليابانية', 'بالروسية'],
  ['اليابانية', 'الروسية'],
  ['الياباني', 'الروسي'],
  ['يابانيًا', 'روسيًا'],
  ['يابانية', 'روسية'],
  ['ياباني', 'روسي'],
  ['اليابان', 'روسيا'],
  ['طوكيو', 'موسكو'],
  // the money: a word that names the yen names the pack's rubles
  ['yen', 'rubles'],
  ['Yen', 'Rubles'],
  ['الين', 'الروبل'],
  // the words of a receipt, and the door that is shut
  ['小計', 'Подытог'],
  ['消費税', 'НДС'],
  ['合計', 'Итого'],
  ['お預かり', 'Получено'],
  ['お釣り', 'Сдача'],
  ['ありがとうございました', 'Спасибо!'],
  ['まだ入れません', 'Пока закрыто'],
];
const SWAPS = { ja: null, de: TO_GERMAN, nl: TO_DUTCH, es: TO_SPANISH, ru: TO_RUSSIAN }[TARGET];
/** (a word the town and the screen share is said once: 「Total · Total」) */
const forTarget = (s: string): string => (SWAPS ? SWAPS.reduce((acc, [a, b]) => acc.replaceAll(a, b), s).replace(/^(.+) · \1$/, '$1') : s);

/** cents as the language being learned writes them: German and Spanish 3000 -> 30,00 €, Dutch 3000 -> € 30,00; Russian kopecks 300000 -> 3 000 ₽ */
const euros = (cents: number): string => {
  const neg = cents < 0;
  const c = Math.abs(Math.round(cents));
  if (TARGET === 'ru') {
    const rubles = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return `${neg ? '−' : ''}${rubles}${c % 100 ? `,${String(c % 100).padStart(2, '0')}` : ''} ₽`;
  }
  const whole = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const body = `${whole},${String(c % 100).padStart(2, '0')}`;
  return `${neg ? '−' : ''}${TARGET === 'nl' ? `€ ${body}` : `${body} €`}`;
};

/** strings that name the languages one can learn: they say what they say whichever language is being learned */
const OWN_WORDS = new Set<string>(['app.tagline.ja', 'app.tagline.de', 'app.tagline.nl', 'app.tagline.es', 'app.tagline.ru', 'ob.learn.ja', 'ob.learn.de', 'ob.learn.nl', 'ob.learn.es', 'ob.learn.ru', 'ob.learn.title', 'ob.learn.note', 'st.learn']);

export function translate(lang: UiLang, key: StringKey, vars?: Record<string, string | number>): string {
  const raw = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  let s = OWN_WORDS.has(key) ? raw : forTarget(raw);
  // learning German, Dutch or Spanish, an amount the string writes as yen (¥{n}) is the pack's cents: it reads in euros (Russian: kopecks, in rubles)
  if (TARGET !== 'ja' && vars)
    s = s.replace(/¥\{(\w+)\}/g, (m, k: string) => {
      const v = vars[k];
      const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d-]/g, ''));
      return v !== undefined && Number.isFinite(n) ? euros(n) : m;
    });
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export const pickGloss = (g: Gloss, lang: UiLang) => g[lang];
export const dirOf = (lang: UiLang) => (lang === 'ar' ? 'rtl' : 'ltr');

/** Western digits throughout: they read the same in both languages and match the Japanese lines. */
export const num = (n: number) => String(n);
