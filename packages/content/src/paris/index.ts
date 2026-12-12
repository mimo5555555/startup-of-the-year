// Paris: French content (French step 1). Kept apart from the other cities' registries: the engine reads it through the `FR` target
// language.
export { FR_LEXICON, FR_WORDS } from './lexicon';
export { FR_SLOTS } from './slots';
export { PAY_CHIPS_FR, askToPayFr, payIntentsFr, saleDoneFr, shortOfMoneyFr } from './common';
export { ANTOINE, MARTINE, PARIS_PRICES, PAR_BOULANGERIE, PAR_CAFE, PAR_CREPERIE, PAR_MARCHE, PAR_METRO, RACHID, SYLVIE, YANN } from './shops';
export { CAMILLE, CAMILLE_MEET, FR_REACTIONS, LUCAS, LUCAS_MEET, THEO, THEO_MEET } from './friends';

import type { Character, Scenario } from '../types';
import { ANTOINE, MARTINE, PAR_BOULANGERIE, PAR_CAFE, PAR_CREPERIE, PAR_MARCHE, PAR_METRO, RACHID, SYLVIE, YANN } from './shops';
import { CAMILLE, CAMILLE_MEET, LUCAS, LUCAS_MEET, THEO, THEO_MEET } from './friends';

/** the street's five shops, then the three friends' first meetings */
export const PARIS_SCENARIOS: Scenario[] = [PAR_BOULANGERIE, PAR_CAFE, PAR_MARCHE, PAR_CREPERIE, PAR_METRO, CAMILLE_MEET, LUCAS_MEET, THEO_MEET];
export const PARIS_CHARACTERS: Character[] = [MARTINE, ANTOINE, RACHID, YANN, SYLVIE, CAMILLE, LUCAS, THEO];
export const parisScenarioById = (id: string): Scenario | undefined => PARIS_SCENARIOS.find((s) => s.id === id);
export const parisCharacterById = (id: string): Character | undefined => PARIS_CHARACTERS.find((c) => c.id === id);
