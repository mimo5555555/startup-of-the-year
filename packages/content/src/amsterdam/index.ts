// Amsterdam: Dutch content (Dutch step 1). Kept apart from Tokyo's and Berlin's registries: the engine reads it through the `NL` target language.
export { NL_LEXICON, NL_WORDS } from './lexicon';
export { NL_SLOTS } from './slots';
export { NL_SPEECH } from './speech';
export { AMSTERDAM_PRICES, AMS_CAFE, AMS_GVB, AMS_KAAS, AMS_MARKT, AMS_SNACKBAR, FEMKE, INGRID, JESSE, KEES, MO } from './shops';
export { DAAN, DAAN_MEET, NL_FRIENDLY, NL_REACTIONS, NOOR, NOOR_MEET, SANNE, SANNE_MEET } from './friends';
export { AMSTERDAM_SHOP_TALK, AMSTERDAM_TALK_TOPICS, AMSTERDAM_TALK_TOPICS_JE, withAmsterdamTalk } from './smalltalk';
export { NL_GIVE_GIFT, NL_SMALLTALK, NL_SMALLTALK_CALLBACKS, NL_SMALLTALK_FRIENDS, NL_TOPICS } from './social';
export { HANG_DAAN, HANG_NOOR, HANG_SANNE, NL_HANGOUTS } from './hangouts';
export { AMS_DROGIST, AMS_GEMEENTE, AMS_KROEG, DROGIST_PRICES, ILSE, JOOP, KROEG_PRICES, MIRJAM, NL_PLACES } from './places';
export { JOBINTRO_AMS_CAFE } from './jobs';
export { AMS_KONINGSDAG, AMS_RESERVEREN, AMS_UITNODIGEN, AMS_WEG, NL_STORY_PEOPLE, NL_STORY_TALKS, TIAGO } from './storytalks';
export { AMS_BLOEMEN, AMS_KLEDING, AMS_POST, LOTTE, MARLOES, NEWSHOP_PRICES_NL, NL_CLOTHES, NL_NEWSHOPS, NL_NEWSHOP_PEOPLE, WILLEM } from './newshops';

import type { Character, Scenario, SignDef } from '../types';
import { AMS_CAFE, AMS_GVB, AMS_KAAS, AMS_MARKT, AMS_SNACKBAR, FEMKE, INGRID, JESSE, KEES, MO } from './shops';
import { DAAN, DAAN_MEET, NOOR, NOOR_MEET, SANNE, SANNE_MEET } from './friends';
import { withAmsterdamTalk } from './smalltalk';
import { NL_GIVE_GIFT, NL_SMALLTALK } from './social';
import { NL_HANGOUTS } from './hangouts';
import { AMS_DROGIST, AMS_GEMEENTE, AMS_KROEG, ILSE, JOOP, MIRJAM } from './places';
import { JOBINTRO_AMS_CAFE } from './jobs';
import { NL_NEWSHOPS, NL_NEWSHOP_PEOPLE } from './newshops';
import { NL_FAVOURS } from './favours';
import { NL_STORY_PEOPLE, NL_STORY_TALKS } from './storytalks';

/** things on the Amsterdam street to tap and read (the world's pick id -> the dictionary word), like Tokyo's and Berlin's signs */
export const AMSTERDAM_SIGNS: SignDef[] = [
  { id: 'cafe', lex: 'Café' },
  { id: 'kaas', lex: 'Kaashandel' },
  { id: 'markt', lex: 'Stroopwafels' },
  { id: 'snackbar', lex: 'Snackbar' },
  { id: 'gvb', lex: 'Kaartjes' },
  { id: 'tram_sign', lex: 'Tram' },
  { id: 'gracht', lex: 'Gracht' },
  { id: 'brug', lex: 'Brug' },
  { id: 'woonboot', lex: 'Woonboot' },
  { id: 'fiets', lex: 'Fiets' },
  { id: 'fietsenrek', lex: 'Fietsenrek' },
  { id: 'lantaarn', lex: 'Lantaarnpaal' },
  { id: 'iep', lex: 'Iep' },
  { id: 'bloemen', lex: 'Bloemen' },
  { id: 'fietspad', lex: 'Fietspad' },
  { id: 'prullenbak', lex: 'Prullenbak' },
  // Dutch step 4: the new fronts
  { id: 'drogist', lex: 'Drogist' },
  { id: 'bruincafe', lex: 'Kroeg' },
  { id: 'gemeente', lex: 'Gemeente' },
  // Dutch step 6: the clothes shop, the post counter with its orange letter box, Willem's flower stall
  { id: 'kleding', lex: 'kleding' },
  { id: 'paskamer', lex: 'paskamer' },
  { id: 'post', lex: 'post' },
  { id: 'brievenbus', lex: 'brievenbus' },
  { id: 'tulpen', lex: 'tulpen' },
];

/** the street's shops (with their regulars' greetings and small talk, `smalltalk.ts`), the friends' first meetings, then their chats and
 * the hand-over of a present (`social.ts`), the hang-outs (`hangouts.ts`), the places of Chapters 4-6 (`places.ts`), Femke's job offer
 * (`jobs.ts`), and the clothes shop, the post counter and the flower stall (`newshops.ts`) */
export const AMSTERDAM_SCENARIOS: Scenario[] = [
  ...[AMS_CAFE, AMS_KAAS, AMS_MARKT, AMS_SNACKBAR, AMS_GVB, AMS_DROGIST, AMS_KROEG].map(withAmsterdamTalk),
  AMS_GEMEENTE,
  SANNE_MEET,
  DAAN_MEET,
  NOOR_MEET,
  ...NL_SMALLTALK,
  NL_GIVE_GIFT,
  ...NL_HANGOUTS,
  JOBINTRO_AMS_CAFE,
  ...NL_NEWSHOPS.map(withAmsterdamTalk),
  ...NL_STORY_TALKS,
  ...NL_FAVOURS.scenarios,
];
export const AMSTERDAM_CHARACTERS: Character[] = [FEMKE, KEES, JESSE, MO, INGRID, SANNE, DAAN, NOOR, MIRJAM, JOOP, ILSE, ...NL_NEWSHOP_PEOPLE, ...NL_STORY_PEOPLE];
export const amsterdamScenarioById = (id: string): Scenario | undefined => AMSTERDAM_SCENARIOS.find((s) => s.id === id);
export const amsterdamCharacterById = (id: string): Character | undefined => AMSTERDAM_CHARACTERS.find((c) => c.id === id);
export { AMSTERDAM_PACK, EUR_NL, NL_LANGUAGE } from './game';
