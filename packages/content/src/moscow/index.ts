// Moscow: Russian content (Russian step 1). Kept apart from Tokyo's, Berlin's, Amsterdam's and Madrid's registries: the engine reads it
// through the `RU` target language.
export { RU_LEXICON, RU_WORDS } from './lexicon';
export { RU_SLOTS } from './slots';
export { DASHA, GALINA, MOSCOW_PRICES, MOS_BULOCHNAYA, MOS_KOFEINYA, MOS_METRO, MOS_STOLOVAYA, MOS_TSVETY, NINA, OLGA, RUSTAM } from './shops';
export { ANYA, ANYA_MEET, LEILA, LEILA_MEET, MISHA, MISHA_MEET, RU_REACTIONS } from './friends';
export { PAY_CHIPS_RU, askToPayRu, payIntentsRu } from './common';
export { RU_GIVE_GIFT, RU_SMALLTALK, RU_SMALLTALK_CALLBACKS, RU_SMALLTALK_FRIENDS, RU_TOPICS } from './social';
export { MOSCOW_SHOP_TALK, MOSCOW_TALK_TOPICS, withMoscowTalk } from './smalltalk';

import type { Character, Scenario, SignDef } from '../types';
import { RU_GIVE_GIFT, RU_SMALLTALK } from './social';
import { withMoscowTalk } from './smalltalk';
import { DASHA, GALINA, MOS_BULOCHNAYA, MOS_KOFEINYA, MOS_METRO, MOS_STOLOVAYA, MOS_TSVETY, NINA, OLGA, RUSTAM } from './shops';
import { ANYA, ANYA_MEET, LEILA, LEILA_MEET, MISHA, MISHA_MEET } from './friends';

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
];

/** the street's shops (with their regulars' greetings and small talk), the friends' first meetings and chats of the day, the hand-over of a present */
export const MOSCOW_SCENARIOS: Scenario[] = [
  ...[MOS_KOFEINYA, MOS_BULOCHNAYA, MOS_STOLOVAYA, MOS_METRO, MOS_TSVETY].map(withMoscowTalk),
  ANYA_MEET,
  MISHA_MEET,
  LEILA_MEET,
  ...RU_SMALLTALK,
  RU_GIVE_GIFT,
];
export const MOSCOW_CHARACTERS: Character[] = [DASHA, GALINA, NINA, OLGA, RUSTAM, ANYA, MISHA, LEILA];
export const moscowScenarioById = (id: string): Scenario | undefined => MOSCOW_SCENARIOS.find((s) => s.id === id);
export const moscowCharacterById = (id: string): Character | undefined => MOSCOW_CHARACTERS.find((c) => c.id === id);
export { MOSCOW_PACK, RU_LANGUAGE, RUB } from './game';
