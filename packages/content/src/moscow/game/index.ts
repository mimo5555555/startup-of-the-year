// The Moscow (Russian) game pack, Chapters 1-8 (Russian steps 2, 4 and 7), and Dasha's coffee-shop job (Russian step 5). Every table is
// Moscow's own; the age profiles are the game's.
import type { GamePack } from '@lw/game';
import { JP_AGE_PROFILES } from '../../tokyo/game/economy';
import { RU_FAVOURS } from '../favours';
import { RU_ITEMS, RU_MENU, RU_SHOPS } from './catalog';
import { RU_ECONOMY, RU_LANGUAGE, RU_RULES, RU_TAX, RUB } from './economy';
import { RU_FRIENDS, RU_INTERACTIONS, RU_SCENARIO_META } from './people';
import { RU_JOBS } from './jobs';
import { RU_BEATS, RU_CHAPTERS, RU_CULTURE, RU_DAILY, RU_DREAMS, RU_EPILOGUE, RU_PARTY, RU_TITLES, RU_WORD_TAGS } from './story';

export { RU_LANGUAGE, RUB } from './economy';
export { RU_FRIENDS } from './people';

export const MOSCOW_PACK: GamePack = {
  schema: 1,
  id: 'ru',
  language: 'ru',
  district: 'moscow',
  name: { en: 'Chistye Prudy, Moscow', ar: 'تشيستيي برودي، موسكو' },
  currency: RUB,
  economy: RU_ECONOMY,
  tax: RU_TAX,
  rules: RU_RULES,
  lang: RU_LANGUAGE,
  menu: RU_MENU,
  items: RU_ITEMS,
  shops: RU_SHOPS,
  fares: {},
  jobs: RU_JOBS,
  chapters: RU_CHAPTERS,
  dreams: RU_DREAMS,
  daily: RU_DAILY,
  beats: RU_BEATS,
  friends: RU_FRIENDS,
  interactions: RU_INTERACTIONS,
  scenarioMeta: RU_SCENARIO_META,
  pockets: {},
  wordTags: RU_WORD_TAGS,
  culture: RU_CULTURE,
  titles: RU_TITLES,
  ageProfiles: JP_AGE_PROFILES,
  // Chapters 1-8 are played, then Free Walk
  release: { lastChapter: 8, epilogue: RU_EPILOGUE },
  // no waiting days: the story goes on as soon as a chapter's goals are done
  storyPace: 'free',
  party: RU_PARTY,
  favours: RU_FAVOURS.def,
};
