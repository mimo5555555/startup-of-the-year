// Content schema. Everything a language pack contains is plain data described here.

export type L1 = 'en' | 'ar';
export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type Emotion = 'neutral' | 'happy' | 'surprised' | 'confused' | 'excited' | 'sad';

export interface Gloss {
  en: string;
  ar: string;
}

/** A dictionary entry. `r` (kana reading) is required when `s` contains kanji. */
export interface LexEntry {
  s: string;
  r?: string;
  /** romaji override for words whose spelling differs from their sound (は as "wa") */
  rom?: string;
  en: string;
  ar: string;
  /** grammar/function word: shown in lines but not offered for saving */
  g?: boolean;
}

/** One unit of display text after tokenising authored markup. */
export interface Token {
  s: string;
  r?: string;
  rom: string;
  gloss?: Gloss;
  grammar?: boolean;
  /** user-supplied text (a name) or ASCII text without a dictionary entry */
  raw?: boolean;
  punct?: boolean;
  /** a space before this token (a language that spaces its words: German); never set in Japanese */
  sp?: boolean;
}

/** A line of text: `ja` is markup, tokens separated by `|` and resolved against the lexicon. */
export interface Line {
  ja: string;
  en: string;
  ar: string;
  /** spoken form when it differs from the written text */
  tts?: string;
}

export type Vars = Record<string, { ja: string; raw?: boolean; gloss?: Gloss }>;

export interface SlotOption {
  id: string;
  /** markup shown in Japanese lines */
  ja: string;
  gloss: Gloss;
  keys: { ja: string[]; en: string[]; ar: string[] };
  /** phrases in which one of its words is something else: 「acht Uhr」 is an hour, not eight people. They are taken out of a sentence before
   * this option is looked for (whole words) */
  not?: string[];
}

export type HairStyle = 'short' | 'bob' | 'ponytail' | 'bun' | 'spiky' | 'long' | 'bald';
export type Accessory = 'apron' | 'glasses' | 'headband' | 'cap' | 'scarf' | 'backpack' | 'camera' | 'tie' | 'mask' | 'beanie' | 'helmet' | 'kimono' | 'skirt' | 'coat';

export interface AvatarSpec {
  skin: string;
  hair: { style: HairStyle; color: string };
  top: string;
  bottom: string;
  shoes: string;
  accent: string;
  accessories: Accessory[];
  /** body build/height multiplier (1 = average) */
  height?: number;
  stocky?: number;
}

export interface Character {
  id: string;
  name: { ja: string; reading: string; en: string; ar: string };
  age: number;
  job: Gloss;
  bio: Gloss;
  personality: Gloss;
  interests: string[]; // topic ids
  speaking: { rate: number; pitch: number; voice: 'f' | 'm' };
  avatar: AvatarSpec;
  locationId: string;
  scenarioId?: string;
  lessonId?: string;
  /** somebody who comes to the street with a chapter of the story (absent: there from the first day) */
  fromChapter?: number;
}

export interface GoalStep {
  id: string;
  text: Gloss;
}

export interface Suggestion {
  ja: string;
  en: string;
  ar: string;
  tts?: string;
  /** shown only while this flag is on (a shopkeeper who remembers what you bought: the chips that answer him) */
  when?: { flag: string };
}

/** What an intent asks of the game's economy hooks (`SessionGameHooks.intent`, docs/GAME_DESIGN.md §6.2). */
/**
 * `in_stock`: the item the learner has picked can be sold right now (open shop, chapter, age, stars, the helmet the e-bike needs); `ok: false`
 * routes to `nextIfNo`, so a shop that cannot sell it yet says so instead of walking the learner through a sale that cannot end.
 */
export type IntentEcon = 'say_total' | 'ask_total' | 'haggle' | 'use_points' | 'ask_taxfree' | 'accept_delivery' | 'in_stock';

export interface IntentDef {
  id: string;
  /** every group must match: any alternative inside a group is enough */
  all?: string[][];
  /** at least one must match */
  any?: string[];
  /** none may match */
  none?: string[];
  slot?: string;
  /** extra slots filled opportunistically from the same utterance (「コーヒーをふたつ」 fills `item` and `qty`); they never block the turn */
  alsoSlots?: string[];
  /** limit which slot options count for this intent */
  slotOptions?: string[];
  /** asking what the thing costs is this very move (the flea market): the question is not answered for it */
  tellsPrice?: true;
  /** matched by a yes and nothing more (「Ja, graag」): the answer to an offer, which need not name what it takes */
  plainYes?: true;
  /** what that yes takes: the option that was offered, by slot (「Bitterballen with it?」). Without a `when` of its own it stands until that slot is filled */
  gives?: Record<string, string>;
  slotRequired?: boolean;
  /**
   * capture a spoken name or country as raw text when no slot option matched: `country` hears where somebody is from (「Soy de Islandia」),
   * `destination` where something goes (「A Islandia」, a bare 「Islandia」)
   */
  capture?: 'name' | 'country' | 'destination';
  /** with `capture: 'name'`: matched only when the line really gives a name (「サムです」, 「サムと申します」) */
  captureRequired?: boolean;
  /**
   * a price in the line, as the town says it (「dos euros con cincuenta」, 「zwei fünfzig」, 「2,50 €」): this one, in the currency's main unit (2.5), or any
   * number at all (`other`; this one wins over it)
   */
  amount?: number | 'other';
  next?: string;
  step?: string;
  /** answer without changing node */
  stay?: boolean;
  reply?: Line;
  /** a request that should sound polite (feeds naturalness feedback) */
  request?: boolean;
  /** a model answer for corrections */
  ideal?: Line;
  /** asks the game hook (`SessionGameHooks.intent`); `ok: false` routes to `nextIfNo` */
  econ?: IntentEcon;
  nextIfNo?: string;
  /** keeps what the learner said as a fact the friend remembers: the slot option id, the captured text or a literal */
  remember?: { fact: string; from: 'slot' | 'capture' | 'literal'; value?: string };
  /** matched only while this flag is on (an answer to a question that is only asked then), or once one of these options has been said */
  when?: Known;
  /** turns this flag on when matched: what `reply` has just offered, for the intents that answer it (`when`) */
  flag?: string;
  /** turns this flag off when matched (the question is answered: its chips and its answer intent go away) */
  unflag?: string;
  /** the option of its slot is heard and not kept: it changes nothing in what was ordered (a beer for a minor, a round on the house) */
  forget?: true;
  /**
   * said before it is asked about, it is not asked any more (「a coffee to go」): by these words, or by an option of its slot (`true`). In a shop, whoever
   * names a thing may say all there is to say about it (the size, the colour) without this.
   */
  early?: string[] | true;
  /** added to the match score: the answer to a question just asked wins a close call over the node's other intents (a real order,
   * which also names its item, still outscores it) */
  boost?: number;
}

/** what the conversation knows by now: one of these options of a slot was said, or a flag is on */
export type Known = { slot: string; in: string[] } | { flag: string };

export interface SayVariant {
  line: Line;
  when?: Known;
}

export interface SceneNode {
  id: string;
  say: SayVariant[];
  emotion?: Emotion;
  suggestions?: Suggestion[];
  suggestionsByL1?: Partial<Record<L1, Suggestion[]>>;
  /** suggestions are replaced by ones built from the learner's topics when a hobby slot is open */
  topicSuggestions?: boolean;
  intents: IntentDef[];
  step?: string;
  end?: boolean;
  /** entering the node charges the learner (`SessionGameHooks.charge`); when the money is not there the engine enters `onShort` instead */
  econ?: 'charge';
  onShort?: string;
  /**
   * whom the learner speaks to at this node when it is not the conversation's character: 'polite' for a stranger met during a friend's
   * hang-out (the feedback then treats the line as said to a stranger, not to the friend)
   */
  register?: 'casual' | 'polite';
}

export interface Scenario {
  id: string;
  locationId: string;
  characterId: string;
  level: Cefr;
  title: Gloss;
  setup: Gloss;
  steps: GoalStep[];
  start: string;
  nodes: Record<string, SceneNode>;
  minutes: number;
}

export interface PhraseEntry {
  id: string;
  ja: string; // markup, may contain {slot} variables
  tts?: string;
  en: string[];
  ar: string[];
  slot?: string;
  /** slot values must come from the slot list (otherwise free text is accepted) */
  closedSlot?: boolean;
}

export interface LessonCard {
  ja: string;
  en: string;
  ar: string;
  note?: Gloss;
}

export interface Lesson {
  id: string;
  title: Gloss;
  intro: Gloss;
  cards: LessonCard[];
  sayCount: number;
}

export interface SignDef {
  id: string;
  lex: string; // lexicon surface
}

export interface Topic {
  id: string;
  name: Gloss;
  hobby?: string; // slot option id for hobby suggestions
  adult?: boolean;
}

export interface AgeGroup {
  id: 'kids' | 'teens' | 'adults' | 'seniors';
  name: Gloss;
  range: string;
}
