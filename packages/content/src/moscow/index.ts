// Moscow: Russian content (Russian step 1). Kept apart from Tokyo's, Berlin's, Amsterdam's and Madrid's registries: the engine reads it
// through the `RU` target language.
export { RU_LEXICON, RU_WORDS } from './lexicon';
export { RU_SLOTS } from './slots';
export { RU_SPEECH } from './speech';
export { DASHA, GALINA, MOSCOW_PRICES, MOS_BULOCHNAYA, MOS_KOFEINYA, MOS_METRO, MOS_STOLOVAYA, MOS_TSVETY, NINA, OLGA, RUSTAM } from './shops';
export { ANYA, ANYA_MEET, LEILA, LEILA_MEET, MISHA, MISHA_MEET, RU_FRIENDLY, RU_REACTIONS } from './friends';
export { PAY_CHIPS_RU, askToPayRu, payIntentsRu } from './common';
export { RU_GIVE_GIFT, RU_SMALLTALK, RU_SMALLTALK_CALLBACKS, RU_SMALLTALK_FRIENDS, RU_TOPICS } from './social';
export { MOSCOW_SHOP_TALK, MOSCOW_TALK_TOPICS, withMoscowTalk } from './smalltalk';
export { HANG_ANYA, HANG_LEILA, HANG_MISHA, RU_HANGOUTS } from './hangouts';
export { BORIS, KOSTYA, MOS_APTEKA, MOS_KAFEBAR, MOS_MFC, RU_PLACES, RU_PLACES_PRICES, RU_PLACE_PEOPLE, SVETLANA } from './places';
export { JOBINTRO_MOS_KOFEINYA } from './jobs';
export { ARMAN, MOS_DOROGA, MOS_PRAZDNIK, MOS_PRIGLASHENIE, MOS_STOLIK, RU_STORY_PEOPLE, RU_STORY_TALKS } from './storytalks';
export { GOSHA, MOS_MOROZHENOE, MOS_ODEZHDA, MOS_POCHTA, NEWSHOP_PRICES_RU, RU_CLOTHES, RU_NEWSHOPS, RU_NEWSHOP_PEOPLE, TIMOFEY, VIKA } from './newshops';

import type { Character, Scenario, SignDef } from '../types';
import { RU_GIVE_GIFT, RU_SMALLTALK } from './social';
import { withMoscowTalk } from './smalltalk';
import { DASHA, GALINA, MOS_BULOCHNAYA, MOS_KOFEINYA, MOS_METRO, MOS_STOLOVAYA, MOS_TSVETY, NINA, OLGA, RUSTAM } from './shops';
import { ANYA, ANYA_MEET, LEILA, LEILA_MEET, MISHA, MISHA_MEET } from './friends';
import { RU_HANGOUTS } from './hangouts';
import { BORIS, KOSTYA, MOS_APTEKA, MOS_KAFEBAR, MOS_MFC, SVETLANA } from './places';
import { JOBINTRO_MOS_KOFEINYA } from './jobs';
import { RU_NEWSHOPS, RU_NEWSHOP_PEOPLE } from './newshops';
import { RU_FAVOURS } from './favours';
import { RU_STORY_PEOPLE, RU_STORY_TALKS } from './storytalks';

/** things on the Moscow street to tap and read (the world's pick id -> the dictionary word), like Tokyo's signs */
export const MOSCOW_SIGNS: SignDef[] = [
  { id: 'kofeinya', lex: 'кофейня' },
  { id: 'bulochnaya', lex: 'булочная' },
  { id: 'stolovaya', lex: 'столовая' },
  { id: 'metro', lex: 'метро' },
  { id: 'metro_sign', lex: 'метро' },
  { id: 'tsvety', lex: 'цветы' },
  { id: 'kiosk', lex: 'киоск' },
  { id: 'podezd', lex: 'подъезд' },
  { id: 'dvor', lex: 'двор' },
  { id: 'klub_sign', lex: 'клуб' },
  { id: 'ulitsa', lex: 'улица' },
  { id: 'bulvar', lex: 'бульвар' },
  { id: 'prud', lex: 'пруд' },
  { id: 'derevo', lex: 'дерево' },
  { id: 'skameyka', lex: 'скамейка' },
  { id: 'fonar', lex: 'фонарь' },
  { id: 'urna', lex: 'урна' },
  // Russian step 4: the new fronts
  { id: 'apteka', lex: 'аптека' },
  { id: 'krest', lex: 'крест' },
  { id: 'kafebar', lex: 'кафе' },
  { id: 'mfc', lex: 'документы' },
  { id: 'talon', lex: 'талон' },
  // Russian step 6: the clothes shop and its fitting room, the post office and its letter box, the ice-cream cart
  { id: 'odezhda', lex: 'одежда' },
  { id: 'primerochnaya', lex: 'примерочная' },
  { id: 'pochta', lex: 'почта' },
  { id: 'yashchik', lex: 'ящик' },
  { id: 'morozhenoe', lex: 'мороженое' },
];

/**
 * the street's shops (with their regulars' greetings and small talk), the friends' first meetings and chats of the day, the hand-over of a
 * present, the hang-outs at three hearts (`hangouts.ts`), the places of Chapters 4-6 (`places.ts`: the MFC is an office, without the
 * shop talk), Dasha's job offer (`jobs.ts`), and the clothes shop, the post office and the ice-cream cart (`newshops.ts`)
 */
export const MOSCOW_SCENARIOS: Scenario[] = [
  ...[MOS_KOFEINYA, MOS_BULOCHNAYA, MOS_STOLOVAYA, MOS_METRO, MOS_TSVETY].map(withMoscowTalk),
  ANYA_MEET,
  MISHA_MEET,
  LEILA_MEET,
  ...RU_SMALLTALK,
  RU_GIVE_GIFT,
  ...RU_HANGOUTS,
  ...[MOS_APTEKA, MOS_KAFEBAR].map(withMoscowTalk),
  MOS_MFC,
  JOBINTRO_MOS_KOFEINYA,
  ...RU_NEWSHOPS.map(withMoscowTalk),
  ...RU_STORY_TALKS,
  ...RU_FAVOURS.scenarios,
];
export const MOSCOW_CHARACTERS: Character[] = [DASHA, GALINA, NINA, OLGA, RUSTAM, ANYA, MISHA, LEILA, BORIS, KOSTYA, SVETLANA, ...RU_NEWSHOP_PEOPLE, ...RU_STORY_PEOPLE];
export const moscowScenarioById = (id: string): Scenario | undefined => MOSCOW_SCENARIOS.find((s) => s.id === id);
export const moscowCharacterById = (id: string): Character | undefined => MOSCOW_CHARACTERS.find((c) => c.id === id);
export { MOSCOW_PACK, RU_LANGUAGE, RUB } from './game';
