// Moscow: Russian content (Russian step 1). Kept apart from Tokyo's, Berlin's, Amsterdam's and Madrid's registries: the engine reads it
// through the `RU` target language.
export { RU_LEXICON, RU_WORDS } from './lexicon';
export { RU_SLOTS } from './slots';
export { DASHA, GALINA, MOSCOW_PRICES, MOS_BULOCHNAYA, MOS_KOFEINYA, MOS_METRO, MOS_STOLOVAYA, MOS_TSVETY, NINA, OLGA, RUSTAM } from './shops';
export { ANYA, ANYA_MEET, LEILA, LEILA_MEET, MISHA, MISHA_MEET, RU_REACTIONS } from './friends';
export { PAY_CHIPS_RU, askToPayRu, payIntentsRu } from './common';

import type { Character, Scenario } from '../types';
import { DASHA, GALINA, MOS_BULOCHNAYA, MOS_KOFEINYA, MOS_METRO, MOS_STOLOVAYA, MOS_TSVETY, NINA, OLGA, RUSTAM } from './shops';
import { ANYA, ANYA_MEET, LEILA, LEILA_MEET, MISHA, MISHA_MEET } from './friends';

/** the street's shops, then the friends' first meetings */
export const MOSCOW_SCENARIOS: Scenario[] = [MOS_KOFEINYA, MOS_BULOCHNAYA, MOS_STOLOVAYA, MOS_METRO, MOS_TSVETY, ANYA_MEET, MISHA_MEET, LEILA_MEET];
export const MOSCOW_CHARACTERS: Character[] = [DASHA, GALINA, NINA, OLGA, RUSTAM, ANYA, MISHA, LEILA];
export const moscowScenarioById = (id: string): Scenario | undefined => MOSCOW_SCENARIOS.find((s) => s.id === id);
export const moscowCharacterById = (id: string): Character | undefined => MOSCOW_CHARACTERS.find((c) => c.id === id);
