// Madrid: Spanish content (Spanish step 1). Kept apart from Tokyo's, Berlin's and Amsterdam's registries: the engine reads it through the
// `ES` target language.
export { ES_LEXICON, ES_WORDS } from './lexicon';
export { ES_SLOTS } from './slots';
export { ES_SPEECH } from './speech';
export { ANDRES, CARMEN, LOLA, MADRID_PRICES, MAD_BAR, MAD_CHURRERIA, MAD_MERCADO, MAD_METRO, MAD_PANADERIA, MARISA, RAFA } from './shops';
export { ES_FRIENDLY, ES_REACTIONS, JAVI, JAVI_MEET, LUCIA, LUCIA_MEET, NADIA, NADIA_MEET } from './friends';
export { MADRID_SHOP_TALK, MADRID_TALK_TOPICS, MADRID_TALK_TOPICS_TU, withMadridTalk } from './smalltalk';
export { ES_GIVE_GIFT, ES_SMALLTALK, ES_SMALLTALK_CALLBACKS, ES_SMALLTALK_FRIENDS, ES_TOPICS } from './social';
export { ES_HANGOUTS, HANG_JAVI, HANG_LUCIA, HANG_NADIA } from './hangouts';
export { CONCHA, ES_PLACES, ES_PLACE_PEOPLE, MAD_FARMACIA, MAD_PADRON, MAD_TABERNA, MANOLO, PILAR, PLACES_PRICES } from './places';
export { JOBINTRO_MAD_CHURRERIA } from './jobs';
export { ES_STORY_PEOPLE, ES_STORY_TALKS, GIULIA, MAD_DIRECCION, MAD_FIESTA, MAD_INVITAR, MAD_RESERVA } from './storytalks';
export { BEGONA, ES_CLOTHES, ES_NEWSHOPS, ES_NEWSHOP_PEOPLE, MAD_CORREOS, MAD_HELADOS, MAD_ROPA, NEWSHOP_PRICES_ES, SOFIA, TONI } from './newshops';

import type { Character, Scenario, SignDef } from '../types';
import { ANDRES, CARMEN, LOLA, MAD_BAR, MAD_CHURRERIA, MAD_MERCADO, MAD_METRO, MAD_PANADERIA, MARISA, RAFA } from './shops';
import { JAVI, JAVI_MEET, LUCIA, LUCIA_MEET, NADIA, NADIA_MEET } from './friends';
import { withMadridTalk } from './smalltalk';
import { ES_GIVE_GIFT, ES_SMALLTALK } from './social';
import { ES_HANGOUTS } from './hangouts';
import { CONCHA, MAD_FARMACIA, MAD_PADRON, MAD_TABERNA, MANOLO, PILAR } from './places';
import { JOBINTRO_MAD_CHURRERIA } from './jobs';
import { ES_NEWSHOPS, ES_NEWSHOP_PEOPLE } from './newshops';
import { ES_FAVOURS } from './favours';
import { ES_STORY_PEOPLE, ES_STORY_TALKS } from './storytalks';

/** things on the Madrid street to tap and read (the world's pick id -> the dictionary word), like Tokyo's signs */
export const MADRID_SIGNS: SignDef[] = [
  { id: 'bar', lex: 'bar' },
  { id: 'panaderia', lex: 'panadería' },
  { id: 'churreria', lex: 'churrería' },
  { id: 'metro', lex: 'metro' },
  { id: 'metro_sign', lex: 'metro' },
  { id: 'mercado', lex: 'mercado' },
  { id: 'balcon', lex: 'balcón' },
  { id: 'calle', lex: 'calle' },
  { id: 'portal', lex: 'portal' },
  { id: 'intercambio_sign', lex: 'intercambio' },
  { id: 'terraza', lex: 'terraza' },
  { id: 'plaza_sign', lex: 'plaza' },
  { id: 'fuente', lex: 'fuente' },
  { id: 'arbol', lex: 'árbol' },
  { id: 'banco', lex: 'banco' },
  { id: 'farola', lex: 'farola' },
  { id: 'papelera', lex: 'papelera' },
  // Spanish step 4: the new fronts
  { id: 'farmacia', lex: 'farmacia' },
  { id: 'cruz', lex: 'cruz' },
  { id: 'taberna', lex: 'taberna' },
  { id: 'padron', lex: 'ayuntamiento' },
  { id: 'bandera', lex: 'bandera' },
  // Spanish step 6: the clothes shop, the post office with its yellow letter box, the ice-cream cart
  { id: 'ropa', lex: 'ropa' },
  { id: 'probador', lex: 'probador' },
  { id: 'correos', lex: 'correos' },
  { id: 'buzon', lex: 'buzón' },
  { id: 'helados', lex: 'helados' },
];

/** the street's shops (with their regulars' greetings and small talk, `smalltalk.ts`), the friends' first meetings, then their chats and
 * the hand-over of a present (`social.ts`), the hang-outs (`hangouts.ts`), the places of Chapters 4-6 (`places.ts`), Rafa's job offer
 * (`jobs.ts`), the clothes shop, the post office and the ice-cream cart (`newshops.ts`), and the party, the newcomer and the table of
 * Chapters 7 and 8 (`storytalks.ts`) */
export const MADRID_SCENARIOS: Scenario[] = [
  ...[MAD_BAR, MAD_PANADERIA, MAD_MERCADO, MAD_CHURRERIA, MAD_METRO].map(withMadridTalk),
  LUCIA_MEET,
  JAVI_MEET,
  NADIA_MEET,
  ...ES_SMALLTALK,
  ES_GIVE_GIFT,
  ...ES_HANGOUTS,
  ...[MAD_FARMACIA, MAD_TABERNA].map(withMadridTalk),
  MAD_PADRON,
  JOBINTRO_MAD_CHURRERIA,
  ...ES_NEWSHOPS.map(withMadridTalk),
  ...ES_STORY_TALKS,
  ...ES_FAVOURS.scenarios,
];
export const MADRID_CHARACTERS: Character[] = [LOLA, CARMEN, ANDRES, RAFA, MARISA, LUCIA, JAVI, NADIA, PILAR, MANOLO, CONCHA, ...ES_NEWSHOP_PEOPLE, ...ES_STORY_PEOPLE];
export const madridScenarioById = (id: string): Scenario | undefined => MADRID_SCENARIOS.find((s) => s.id === id);
export const madridCharacterById = (id: string): Character | undefined => MADRID_CHARACTERS.find((c) => c.id === id);
export { ES_LANGUAGE, EUR_ES, MADRID_PACK } from './game';
