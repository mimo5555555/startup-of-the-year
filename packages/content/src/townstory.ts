// The four conversations of Chapters 7 and 8 in every European town of the game (Madrid, Amsterdam, Berlin, Moscow): the street has a party,
// and a newcomer needs somebody who knows the way. The shape of each conversation is shared, as the shops' is (townshops.ts); each town
// brings its own lines and people (madrid/storytalks.ts and its three sisters). They teach what the first six chapters do not: the days of
// the week, the hours, how many people, left and right.
//   invite      a friend hears of the party: what, which day, what time, where, and what to bring. The poster has the right answers: a wrong
//               day is put right kindly by the friend, who has read it too
//   party       on the square in the evening: a compliment, a drink, the food, a dance, a toast
//   directions  a newcomer looks for the post office: straight on, on the left, next to what, how far; then where you are from, and a tip
//   booking     a table: how many, which day (closed on one), what time (one hour is full, another is offered), in whose name
// A sentence that says several things at once (「a table for five on Friday」) skips the questions it has answered. Every question that can be
// answered with a plain yes or a plain no understands both. The town's slots: `day`, `hour`, `guests`, `bring`, `partyDrink`, `toast`, `way`,
// `eatery` (and `country`, which it has already).
import type { Gloss, IntentDef, Line, Scenario, SceneNode, SlotOption, Suggestion } from './types';
import { asRecord, nameAlone, node, say } from './tokyo/dsl';

/** the options of the slots `day`, `hour` and `guests`: the same ids in every town (an hour by the clock, so 「halb neun」 and 「ocho y media」 are one) */
export const TOWN_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'today', 'tomorrow'] as const;
export const TOWN_HOURS = ['h17', 'h1730', 'h18', 'h1830', 'h19', 'h1930', 'h20', 'h2030', 'h21', 'h2130', 'h22'] as const;
export type TownDay = (typeof TOWN_DAYS)[number];
export type TownHour = (typeof TOWN_HOURS)[number];

type Opt = (id: string, ja: string, keys: string[], en: string[], ar: string[], gloss?: Gloss) => SlotOption;
type Numbers = Readonly<Record<number, string>>;
/** the first is how the option is said, the others are what else is heard as it */
type Said = [string, ...string[]];
const DAY_AR: Record<TownDay, string> = { monday: 'الاثنين', tuesday: 'الثلاثاء', wednesday: 'الأربعاء', thursday: 'الخميس', friday: 'الجمعة', saturday: 'السبت', sunday: 'الأحد', today: 'اليوم', tomorrow: 'غدًا' };
const NUMBER_EN: Numbers = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
const HOUR_AR: Numbers = { 5: 'الخامسة', 6: 'السادسة', 7: 'السابعة', 8: 'الثامنة', 9: 'التاسعة', 10: 'العاشرة' };
const PEOPLE_AR: Numbers = { 2: 'شخصين', 3: 'ثلاثة أشخاص', 4: 'أربعة أشخاص', 5: 'خمسة أشخاص', 6: 'ستة أشخاص', 7: 'سبعة أشخاص', 8: 'ثمانية أشخاص' };

/** a town's slot `day`: how each day is said (「el sábado」, 「am Samstag」) and what else is heard as it */
export const daySlot = (opt: Opt, said: Record<TownDay, Said>): SlotOption[] =>
  TOWN_DAYS.map((id) => {
    const [ja, ...keys] = said[id];
    const ar = DAY_AR[id];
    if (id === 'today' || id === 'tomorrow') return opt(id, ja, keys, id === 'today' ? ['today', 'tonight'] : ['tomorrow'], id === 'today' ? [ar, 'الليلة'] : [ar], { en: id, ar });
    const en = id.charAt(0).toUpperCase() + id.slice(1);
    return opt(id, ja, keys, [id, `on ${id}`], [ar, `يوم ${ar}`], { en: `on ${en}`, ar: `يوم ${ar}` });
  });
/** a town's slot `hour`: from its number words, how a full hour and a half hour are said (`next` is the word of the hour to come: 「halb neun」) */
export const hourSlot = (opt: Opt, numbers: Numbers, full: (word: string, n: number) => Said, half: (word: string, n: number, next: string) => Said): SlotOption[] =>
  TOWN_HOURS.map((id) => {
    const n = Number(id.slice(1, 3)) - 12;
    const isHalf = id.length > 3;
    const [ja, ...keys] = isHalf ? half(numbers[n]!, n, numbers[n + 1]!) : full(numbers[n]!, n);
    const en = isHalf ? `half past ${NUMBER_EN[n]}` : NUMBER_EN[n]!;
    const ar = isHalf ? `${HOUR_AR[n]} والنصف` : HOUR_AR[n]!;
    return opt(id, ja, keys, [en, `at ${en}`], [ar, `في ${ar}`], { en, ar });
  });
/** a town's slot `guests`: two to eight people. `hour`: the ways in which the same number is an hour (「um acht」, 「acht Uhr」) */
export const guestSlot = (opt: Opt, numbers: Numbers, said: (word: string, n: number) => Said, hour: (word: string, n: number) => string[]): SlotOption[] =>
  [2, 3, 4, 5, 6, 7, 8].map((n) => {
    const [ja, ...keys] = said(numbers[n]!, n);
    const en = `${NUMBER_EN[n]} people`;
    return { ...opt(`p${n}`, ja, keys, [en, `for ${en}`, NUMBER_EN[n]!], [PEOPLE_AR[n]!, `لـ${PEOPLE_AR[n]}`], { en, ar: PEOPLE_AR[n]! }), not: hour(numbers[n]!, n) };
  });

interface Common {
  id: string;
  locationId: string;
  characterId: string;
  title: Gloss;
  setup: Gloss;
  /** the town's slots: the words of a day or an hour are read from them */
  slots: Record<string, SlotOption[]>;
  /** the town's plain yes and plain no, as every question of these conversations hears them; and the yes that has a no in it (「why not?」) */
  yes: string[];
  no: string[];
  whyNot: string[];
}

/** every word of some options of a slot (of all of them without `ids`) */
const words = (c: Common, slot: string, ids?: readonly string[]): string[] => c.slots[slot]!.filter((o) => !ids || ids.includes(o.id)).flatMap((o) => o.keys.ja);
/** the same without the bare numbers: in one sentence 「for five at nine」 five is people and nine is the hour (「for five」, 「at nine」) */
const phrases = (c: Common, slot: string, ids?: readonly string[]): string[] => words(c, slot, ids).filter((k) => k.includes(' '));
const others = <T extends string>(all: readonly T[], not: string): T[] => all.filter((x) => x !== not);
const slot = (name: string, options?: readonly string[]): Pick<IntentDef, 'slot' | 'slotOptions' | 'slotRequired'> => ({ slot: name, ...(options ? { slotOptions: [...options] } : {}), slotRequired: true });

/** yes and no as two intents: a sentence with a no in it is never a yes, but for 「why not?」 */
const yesNo = (c: Common, yes: Partial<IntentDef> & { id: string }, no: Partial<IntentDef> & { id: string }, more: { yes?: string[]; no?: string[] } = {}): IntentDef[] => {
  const nos = [...c.no, ...(more.no ?? [])];
  return [
    { any: [...c.yes, ...(more.yes ?? [])], none: nos, ...yes },
    { any: nos, ...no },
    { ...yes, id: `${yes.id}_why_not`, any: c.whyNot, boost: 10 },
  ];
};
/** a line that puts something right: the conversation stays where it is, and the learner says it again */
const putRight = (id: string, reply: Line, more: Partial<IntentDef>): IntentDef => ({ id, stay: true, reply, ...more });
/** 「Oh yes!」 to what the poster or the map says */
const agreed = (c: Common, next: string, step?: string): IntentDef => ({ id: 'agreed', any: c.yes, none: c.no, next, ...(step ? { step } : {}) });

const story = (c: Common, rest: Pick<Scenario, 'level' | 'minutes' | 'steps'>, nodes: SceneNode[]): Scenario => ({
  id: c.id,
  locationId: c.locationId,
  characterId: c.characterId,
  title: c.title,
  setup: c.setup,
  ...rest,
  start: 'start',
  nodes: asRecord(nodes),
});

// ---------------------------------------------------------------------------------------------------------------
// the invitation
// ---------------------------------------------------------------------------------------------------------------

export interface InviteLines extends Common {
  /** the party's own words: they are the invitation */
  partyKeys: string[];
  /** what the poster says */
  day: TownDay;
  hour: TownHour;
  hello: Line;
  helloChips: Suggestion[];
  inviteIdeal: Line;
  /** a word about the day before the invitation */
  chatKeys: string[];
  chat: Line;
  askDay: Line;
  dayChips: Suggestion[];
  dayIdeal: Line;
  dayWrong: Line;
  askHour: Line;
  hourChips: Suggestion[];
  hourIdeal: Line;
  hourWrong: Line;
  askPlace: Line;
  placeChips: Suggestion[];
  placeKeys: string[];
  placeIdeal: Line;
  /** other places of the street */
  wrongPlaceKeys: string[];
  placeWrong: Line;
  /** 「Shall I bring something?」: a yes, a no, or the thing itself (slot `bring`: music, drink, food) */
  askBring: Line;
  bringChips: Suggestion[];
  bringIdeal: Line;
  bringWhat: Line;
  bringWhatChips: Suggestion[];
  nothingKeys: string[];
  /** the whole plan said back, with what the friend brings */
  plan: Record<'music' | 'drink' | 'food' | 'nothing', Line>;
  planChips: Suggestion[];
  planKeys: string[];
  planIdeal: Line;
  end: Line;
}

export function buildInvite(c: InviteLines): Scenario {
  const hourKeys = phrases(c, 'hour', [c.hour]);
  const day = slot('day', [c.day]);
  const hour = slot('hour', [c.hour]);
  const invited = { next: 'day', step: 'invite', ideal: c.inviteIdeal };
  const bring: IntentDef = { id: 'bring', ...slot('bring'), next: 'plan', step: 'bring', request: true, ideal: c.bringIdeal };
  const plan = (id: string, says: SceneNode['say']): SceneNode =>
    node({
      id,
      emotion: 'excited',
      say: says,
      suggestions: c.planChips,
      intents: [{ id: 'see_you', any: [...c.planKeys, ...c.yes], next: 'end', ideal: c.planIdeal }],
    });
  return story(
    c,
    {
      level: 'A1',
      minutes: 4,
      steps: [
        { id: 'invite', text: { en: 'Invite your friend to the party', ar: 'دعوة إلى الحفلة' } },
        { id: 'plan', text: { en: 'Say the day, the time and the place', ar: 'ذكر اليوم والساعة والمكان' } },
        { id: 'bring', text: { en: 'Say what to bring', ar: 'ما يمكن إحضاره' } },
      ],
    },
    [
      node({
        id: 'start',
        emotion: 'happy',
        say: [say(c.hello)],
        suggestions: c.helloChips,
        intents: [
          { ...invited, id: 'invite', any: c.partyKeys },
          { ...invited, ...day, id: 'invite_day', all: [c.partyKeys], next: 'hour' },
          { ...invited, ...day, id: 'invite_day_hour', all: [c.partyKeys, hourKeys], next: 'place' },
          { ...invited, ...day, id: 'invite_all', all: [c.partyKeys, hourKeys, c.placeKeys], next: 'bring' },
          putRight('chat', c.chat, { any: [...c.chatKeys, ...c.yes, ...c.no] }),
        ],
      }),
      node({
        id: 'day',
        emotion: 'excited',
        say: [say(c.askDay)],
        suggestions: c.dayChips,
        intents: [
          { ...day, id: 'day', early: true, next: 'hour', ideal: c.dayIdeal },
          { ...day, id: 'day_hour', all: [hourKeys], next: 'place' },
          { ...day, id: 'day_hour_place', all: [hourKeys, c.placeKeys], next: 'bring' },
          putRight('day_wrong', c.dayWrong, slot('day', others(TOWN_DAYS, c.day))),
          agreed(c, 'hour'),
        ],
      }),
      node({
        id: 'hour',
        say: [say(c.askHour)],
        suggestions: c.hourChips,
        intents: [
          { ...hour, id: 'hour', early: true, next: 'place', ideal: c.hourIdeal },
          { ...hour, id: 'hour_place', all: [c.placeKeys], next: 'bring' },
          putRight('hour_wrong', c.hourWrong, slot('hour', others(TOWN_HOURS, c.hour))),
          agreed(c, 'place'),
        ],
      }),
      node({
        id: 'place',
        say: [say(c.askPlace)],
        suggestions: c.placeChips,
        intents: [
          { id: 'place', early: c.placeKeys, any: c.placeKeys, next: 'bring', ideal: c.placeIdeal },
          putRight('place_wrong', c.placeWrong, { any: c.wrongPlaceKeys, none: c.placeKeys }),
          agreed(c, 'bring'),
        ],
      }),
      node({
        id: 'bring',
        step: 'plan',
        emotion: 'happy',
        say: [say(c.askBring)],
        suggestions: c.bringChips,
        intents: [bring, ...yesNo(c, { id: 'bring_yes', next: 'bring_what' }, { id: 'bring_nothing', next: 'plan_nothing', step: 'bring' }, { no: c.nothingKeys })],
      }),
      node({
        id: 'bring_what',
        say: [say(c.bringWhat)],
        suggestions: c.bringWhatChips,
        intents: [bring, { id: 'bring_nothing', any: [...c.no, ...c.nothingKeys], next: 'plan_nothing', step: 'bring' }],
      }),
      plan('plan', [say(c.plan.music, { slot: 'bring', in: ['music'] }), say(c.plan.drink, { slot: 'bring', in: ['drink'] }), say(c.plan.food)]),
      plan('plan_nothing', [say(c.plan.nothing)]),
      node({ id: 'end', end: true, emotion: 'happy', say: [say(c.end)], intents: [] }),
    ],
  );
}

// ---------------------------------------------------------------------------------------------------------------
// the party
// ---------------------------------------------------------------------------------------------------------------

export interface PartyLines extends Common {
  hello: Line;
  helloChips: Suggestion[];
  likeKeys: string[];
  likeIdeal: Line;
  dislikeKeys: string[];
  /** the compliment, 「Is it new?」; `outfitCheer` with a word to somebody who does not like the party yet */
  outfit: Line;
  outfitCheer: Line;
  outfitChips: Suggestion[];
  newKeys: string[];
  oldKeys: string[];
  newIdeal: Line;
  /** what there is to drink, after a yes and after a no (slot `partyDrink`) */
  drinkNew: Line;
  drinkOld: Line;
  drinkChips: Suggestion[];
  drinkIdeal: Line;
  whatKeys: string[];
  drinks: Line;
  food: Line;
  foodChips: Suggestion[];
  goodKeys: string[];
  goodIdeal: Line;
  badKeys: string[];
  /** 「Shall we dance?」; `danceShh` with a whisper to somebody who found fault with the food */
  dance: Line;
  danceShh: Line;
  danceChips: Suggestion[];
  danceKeys: string[];
  danceIdeal: Line;
  sitKeys: string[];
  /** 「What shall we drink to?」, after a dance and without one (slot `toast`: friends, street, town) */
  toastDance: Line;
  toastSit: Line;
  toastChips: Suggestion[];
  toastIdeal: Line;
  /** a plain 「Cheers!」 */
  cheersKeys: string[];
  end: Record<'friends' | 'street' | 'town' | 'cheers', Line>;
}

export function buildParty(c: PartyLines): Scenario {
  const outfit = (id: string, line: Line): SceneNode =>
    node({
      id,
      emotion: 'excited',
      say: [say(line)],
      suggestions: c.outfitChips,
      intents: yesNo(c, { id: 'new', next: 'drink_new', step: 'thanks', ideal: c.newIdeal }, { id: 'old', next: 'drink_old', step: 'thanks' }, { yes: c.newKeys, no: c.oldKeys }),
    });
  const drink = (id: string, line: Line): SceneNode =>
    node({
      id,
      emotion: 'happy',
      say: [say(line)],
      suggestions: c.drinkChips,
      intents: [
        { id: 'drink', ...slot('partyDrink'), next: 'food', step: 'drink', request: true, ideal: c.drinkIdeal },
        putRight('what_drinks', c.drinks, { any: c.whatKeys, boost: 6 }),
        putRight('drink_yes_no', c.drinks, { any: [...c.yes, ...c.no] }),
      ],
    });
  const dance = (id: string, line: Line): SceneNode =>
    node({
      id,
      emotion: 'excited',
      say: [say(line)],
      suggestions: c.danceChips,
      intents: yesNo(c, { id: 'dance', next: 'toast', ideal: c.danceIdeal }, { id: 'sit', next: 'toast_sit' }, { yes: c.danceKeys, no: c.sitKeys }),
    });
  const toast = (id: string, line: Line): SceneNode =>
    node({
      id,
      emotion: 'happy',
      say: [say(line)],
      suggestions: c.toastChips,
      intents: [
        { id: 'toast', ...slot('toast'), next: 'end', step: 'toast', ideal: c.toastIdeal },
        { id: 'cheers', any: c.cheersKeys, next: 'end_cheers', step: 'toast' },
      ],
    });
  return story(
    c,
    {
      level: 'A1',
      minutes: 4,
      steps: [
        { id: 'like', text: { en: 'Say how you like the party', ar: 'رأيك في الحفلة' } },
        { id: 'thanks', text: { en: 'Answer a compliment', ar: 'الرد على مجاملة' } },
        { id: 'drink', text: { en: 'Say what you would like to drink', ar: 'المشروب المطلوب' } },
        { id: 'toast', text: { en: 'Raise a glass', ar: 'نخب للجميع' } },
      ],
    },
    [
      node({
        id: 'start',
        emotion: 'excited',
        say: [say(c.hello)],
        suggestions: c.helloChips,
        intents: yesNo(c, { id: 'like', next: 'outfit', step: 'like', ideal: c.likeIdeal }, { id: 'dislike', next: 'outfit_cheer', step: 'like' }, { yes: c.likeKeys, no: c.dislikeKeys }),
      }),
      outfit('outfit', c.outfit),
      outfit('outfit_cheer', c.outfitCheer),
      drink('drink_new', c.drinkNew),
      drink('drink_old', c.drinkOld),
      node({
        id: 'food',
        emotion: 'happy',
        say: [say(c.food)],
        suggestions: c.foodChips,
        intents: yesNo(c, { id: 'good', next: 'dance', ideal: c.goodIdeal }, { id: 'bad', next: 'dance_shh' }, { yes: c.goodKeys, no: c.badKeys }),
      }),
      dance('dance', c.dance),
      dance('dance_shh', c.danceShh),
      toast('toast', c.toastDance),
      toast('toast_sit', c.toastSit),
      node({ id: 'end', end: true, emotion: 'excited', say: [say(c.end.friends, { slot: 'toast', in: ['friends'] }), say(c.end.street, { slot: 'toast', in: ['street'] }), say(c.end.town)], intents: [] }),
      node({ id: 'end_cheers', end: true, emotion: 'excited', say: [say(c.end.cheers)], intents: [] }),
    ],
  );
}

// ---------------------------------------------------------------------------------------------------------------
// the way to the post office
// ---------------------------------------------------------------------------------------------------------------

export interface DirectionLines extends Common {
  /** 「Can you help me?」 */
  hello: Line;
  helloChips: Suggestion[];
  helpKeys: string[];
  helpIdeal: Line;
  /** to a plain no: just a minute, please */
  please: Line;
  /** 「I’m looking for the post office. Do you know where it is?」 (slot `way`: straight, left, right; it is straight on and then on the left) */
  where: Line;
  whereChips: Suggestion[];
  wayIdeal: Line;
  /** to a plain yes: which way, then? */
  whichWay: Line;
  dontKnowKeys: string[];
  /** no idea: the map comes out, 「Straight on?」 */
  map: Line;
  mapChips: Suggestion[];
  mapStraight: Line;
  /** straight on, and then? */
  side: Line;
  sideChips: Suggestion[];
  sideIdeal: Line;
  /** the wrong side, put right by the map */
  mapLeft: Line;
  /** what is next to it? */
  landmark: Line;
  landmarkChips: Suggestion[];
  landmarkKeys: string[];
  landmarkIdeal: Line;
  /** other places of the street */
  wrongLandmarkKeys: string[];
  mapLandmark: Line;
  far: Line;
  farChips: Suggestion[];
  nearKeys: string[];
  farKeys: string[];
  nearIdeal: Line;
  /** where are you from?, after 「it’s near」 and after 「it’s far」 */
  from: Line;
  fromFar: Line;
  fromChips: Suggestion[];
  fromIdeal: Line;
  /** 「I live here」 */
  localKeys: string[];
  /** 「Where do people eat well here?」, with {country} and to somebody from here (slot `eatery`) */
  tip: Line;
  tipLocal: Line;
  tipChips: Suggestion[];
  tipIdeal: Line;
  /** no idea: and where do you have breakfast? */
  tipAsk: Line;
  end: Line;
}

export function buildDirections(c: DirectionLines): Scenario {
  const straight = words(c, 'way', ['straight']);
  const left = words(c, 'way', ['left']);
  const unknown = [...c.dontKnowKeys, ...c.no];
  const right = putRight('way_right', c.mapLeft, { ...slot('way', ['right']), none: left });
  const way: IntentDef[] = [
    { id: 'way_all', all: [straight, left], next: 'landmark', step: 'way', ideal: c.wayIdeal },
    { id: 'way_straight', ...slot('way', ['straight']), none: left, next: 'side', ideal: c.wayIdeal },
    { id: 'way_left', ...slot('way', ['left']), none: straight, next: 'landmark', step: 'way', ideal: c.wayIdeal },
    right,
  ];
  const from = (id: string, line: Line): SceneNode =>
    node({
      id,
      emotion: 'happy',
      say: [say(line)],
      suggestions: c.fromChips,
      intents: [
        { id: 'country', slot: 'country', capture: 'country', slotRequired: true, next: 'tip', step: 'chat', ideal: c.fromIdeal },
        { id: 'local', any: c.localKeys, next: 'tip_local', step: 'chat' },
      ],
    });
  const tip = (id: string, line: Line): SceneNode =>
    node({
      id,
      say: [say(line)],
      suggestions: c.tipChips,
      intents: [{ id: 'tip', ...slot('eatery'), next: 'end', step: 'tip', ideal: c.tipIdeal }, putRight('tip_none', c.tipAsk, { any: unknown })],
    });
  return story(
    c,
    {
      level: 'A2',
      minutes: 5,
      steps: [
        { id: 'help', text: { en: 'Offer your help', ar: 'عرض المساعدة' } },
        { id: 'way', text: { en: 'Say which way to go', ar: 'وصف الطريق' } },
        { id: 'landmark', text: { en: 'Say what is next to it', ar: 'ذكر ما بجانب المكان' } },
        { id: 'chat', text: { en: 'Say where you are from', ar: 'ذكر بلدك' } },
        { id: 'tip', text: { en: 'Recommend a place to eat', ar: 'التوصية بمكان للأكل' } },
      ],
    },
    [
      node({
        id: 'start',
        emotion: 'neutral',
        say: [say(c.hello)],
        suggestions: c.helloChips,
        intents: yesNo(c, { id: 'help', next: 'where', step: 'help', ideal: c.helpIdeal }, { id: 'no_time', stay: true, reply: c.please }, { yes: c.helpKeys }),
      }),
      node({
        id: 'where',
        emotion: 'happy',
        say: [say(c.where)],
        suggestions: c.whereChips,
        intents: [...way, { id: 'dont_know', any: unknown, next: 'map' }, putRight('i_know', c.whichWay, { any: c.yes, none: unknown })],
      }),
      node({
        id: 'map',
        say: [say(c.map)],
        suggestions: c.mapChips,
        intents: [...way, agreed(c, 'side'), putRight('map_no', c.mapStraight, { any: unknown })],
      }),
      node({
        id: 'side',
        say: [say(c.side)],
        suggestions: c.sideChips,
        intents: [
          { id: 'side_left', ...slot('way', ['left']), next: 'landmark', step: 'way', ideal: c.sideIdeal },
          right,
          putRight('side_unknown', c.mapLeft, { any: c.dontKnowKeys }),
          agreed(c, 'landmark', 'way'),
        ],
      }),
      node({
        id: 'landmark',
        emotion: 'happy',
        say: [say(c.landmark)],
        suggestions: c.landmarkChips,
        intents: [
          { id: 'landmark', any: c.landmarkKeys, next: 'far', step: 'landmark', ideal: c.landmarkIdeal },
          putRight('landmark_wrong', c.mapLandmark, { any: [...c.wrongLandmarkKeys, ...unknown], none: c.landmarkKeys }),
          agreed(c, 'far', 'landmark'),
        ],
      }),
      node({
        id: 'far',
        say: [say(c.far)],
        suggestions: c.farChips,
        intents: yesNo(c, { id: 'far', next: 'from_far' }, { id: 'near', next: 'from', ideal: c.nearIdeal }, { yes: c.farKeys, no: c.nearKeys }),
      }),
      from('from', c.from),
      from('from_far', c.fromFar),
      tip('tip', c.tip),
      tip('tip_local', c.tipLocal),
      node({ id: 'end', end: true, emotion: 'excited', say: [say(c.end)], intents: [] }),
    ],
  );
}

// ---------------------------------------------------------------------------------------------------------------
// the table
// ---------------------------------------------------------------------------------------------------------------

export interface BookingLines extends Common {
  hello: Line;
  helloChips: Suggestion[];
  /** 「a table」, 「to book」 */
  bookKeys: string[];
  bookIdeal: Line;
  /** closed on this day; full at this hour */
  closedDay: TownDay;
  closed: Line;
  fullHour: TownHour;
  people: Line;
  peopleChips: Suggestion[];
  peopleIdeal: Line;
  day: Line;
  dayChips: Suggestion[];
  dayIdeal: Line;
  hour: Line;
  hourChips: Suggestion[];
  hourIdeal: Line;
  /** that hour is full: would another one do? The hour that is offered is the one `confirmOffer` names */
  full: Line;
  fullChips: Suggestion[];
  hourAgain: Line;
  againChips: Suggestion[];
  name: Line;
  nameChips: Suggestion[];
  nameKeys: string[];
  nameIdeal: Line;
  /** all of it said back, with {guests}, {day}, {hour} and {name}: 「Is that right?」 */
  confirm: Line;
  confirmOffer: Line;
  confirmChips: Suggestion[];
  rightKeys: string[];
  confirmIdeal: Line;
  /** no: what shall we change, the people, the day or the hour? The words that name one of them; and a change to the full hour */
  change: Line;
  changeChips: Suggestion[];
  peopleWords: string[];
  dayWords: string[];
  hourWords: string[];
  fullHere: Line;
  end: Line;
}

export function buildBooking(c: BookingLines): Scenario {
  const openDays = others(TOWN_DAYS, c.closedDay);
  const freeHours = others(TOWN_HOURS, c.fullHour);
  const dayKeys = words(c, 'day', openDays);
  const freeKeys = phrases(c, 'hour', freeHours);
  const fullKeys = phrases(c, 'hour', [c.fullHour]);
  const guestKeys = phrases(c, 'guests');
  const people = { ...slot('guests'), request: true, ideal: c.peopleIdeal };
  const day = { ...slot('day', openDays), request: true, ideal: c.dayIdeal };
  const hour = { ...slot('hour', freeHours), request: true, ideal: c.hourIdeal };
  const table = { ...people, step: 'table' };
  const closed = putRight('day_closed', c.closed, slot('day', [c.closedDay]));
  /** how many: `next` is the day, or the hour when the day was said with the first sentence */
  const askPeople = (id: string, next: string): SceneNode =>
    node({
      id,
      emotion: 'happy',
      say: [say(c.people)],
      suggestions: c.peopleChips,
      intents: [{ ...table, id: 'people', early: true, next }, ...(next === 'day' ? [{ ...table, id: 'people_day', all: [dayKeys], alsoSlots: ['day'], next: 'hour' }] : [])],
    });
  const askHour = (id: string, line: Line, chips: Suggestion[]): SceneNode =>
    node({
      id,
      say: [say(line)],
      suggestions: chips,
      intents: [
        { ...hour, id: 'hour', early: true, next: 'name' },
        { id: 'hour_full', early: true, ...slot('hour', [c.fullHour]), next: 'full' },
      ],
    });
  /** one thing said differently (「there are six of us」), or named (「the time」): the whole booking is read back once more */
  const newPeople: IntentDef = { ...people, id: 'new_people', none: c.yes, next: 'confirm' };
  const newDay: IntentDef[] = [{ ...day, id: 'new_day', none: c.yes, next: 'confirm' }, { ...closed, none: c.yes }];
  const newHour: IntentDef[] = [{ ...hour, id: 'new_hour', none: c.yes, next: 'confirm' }, putRight('new_hour_full', c.fullHere, { ...slot('hour', [c.fullHour]), none: c.yes })];
  const change: IntentDef[] = [
    newPeople,
    ...newDay,
    ...newHour,
    { id: 'change_people', any: c.peopleWords, none: c.yes, next: 'change_people' },
    { id: 'change_day', any: c.dayWords, none: c.yes, next: 'change_day' },
    { id: 'change_hour', any: c.hourWords, none: c.yes, next: 'change_hour' },
  ];
  return story(
    c,
    {
      level: 'A2',
      minutes: 4,
      steps: [
        { id: 'table', text: { en: 'Ask for a table and say for how many people', ar: 'طلب طاولة مع ذكر عدد الأشخاص' } },
        { id: 'when', text: { en: 'Agree on a day and a time', ar: 'الاتفاق على اليوم والساعة' } },
        { id: 'name', text: { en: 'Give your name and confirm', ar: 'ذكر الاسم وتأكيد الحجز' } },
      ],
    },
    [
      node({
        id: 'start',
        emotion: 'happy',
        say: [say(c.hello)],
        suggestions: c.helloChips,
        intents: [
          { id: 'book', any: c.bookKeys, next: 'people', request: true, ideal: c.bookIdeal },
          { ...day, id: 'book_day', all: [c.bookKeys], next: 'people_day' },
          { ...table, id: 'book_people', all: [c.bookKeys, guestKeys], next: 'day' },
          { ...table, id: 'book_people_day', all: [c.bookKeys, guestKeys, dayKeys], alsoSlots: ['day'], next: 'hour' },
          { ...table, id: 'book_all', all: [c.bookKeys, guestKeys, dayKeys, freeKeys], alsoSlots: ['day', 'hour'], next: 'name' },
          { ...table, id: 'book_all_full', all: [c.bookKeys, guestKeys, dayKeys, fullKeys], none: freeKeys, alsoSlots: ['day', 'hour'], next: 'full' },
          // whoever tells a restaurant for how many, or for when, wants a table
          { ...day, id: 'day_first', none: c.bookKeys, next: 'people_day', boost: -30 },
          { ...closed, id: 'day_first_closed', none: c.bookKeys, boost: -30 },
          { ...table, id: 'people_first', all: [guestKeys], none: c.bookKeys, next: 'day', boost: -20 },
          { ...table, id: 'people_day_first', all: [guestKeys, dayKeys], none: c.bookKeys, alsoSlots: ['day'], next: 'hour', boost: -20 },
          { ...table, id: 'all_first', all: [guestKeys, dayKeys, freeKeys], none: c.bookKeys, alsoSlots: ['day', 'hour'], next: 'name', boost: -20 },
          { ...table, id: 'all_first_full', all: [guestKeys, dayKeys, fullKeys], none: [...c.bookKeys, ...freeKeys], alsoSlots: ['day', 'hour'], next: 'full', boost: -20 },
        ],
      }),
      askPeople('people', 'day'),
      askPeople('people_day', 'hour'),
      node({
        id: 'day',
        say: [say(c.day)],
        suggestions: c.dayChips,
        intents: [
          { ...day, id: 'day', early: true, next: 'hour' },
          { ...day, id: 'day_hour', all: [freeKeys], alsoSlots: ['hour'], next: 'name' },
          { ...day, id: 'day_hour_full', all: [fullKeys], none: freeKeys, alsoSlots: ['hour'], next: 'full' },
          closed,
        ],
      }),
      askHour('hour', c.hour, c.hourChips),
      node({
        id: 'full',
        emotion: 'surprised',
        say: [say(c.full)],
        suggestions: c.fullChips,
        intents: [
          // another hour, or the offered one said out loud; a yes alone takes the offer, and the full hour stays in the slot (`confirmOffer`)
          { ...hour, id: 'hour', next: 'name', boost: 6 },
          ...yesNo(c, { id: 'offer_yes', next: 'name' }, { id: 'offer_no', next: 'hour_again' }),
        ],
      }),
      askHour('hour_again', c.hourAgain, c.againChips),
      node({
        id: 'name',
        step: 'when',
        say: [say(c.name)],
        suggestions: c.nameChips,
        intents: [
          { id: 'name', any: c.nameKeys, capture: 'name', next: 'confirm', ideal: c.nameIdeal },
          nameAlone('confirm'),
        ],
      }),
      node({
        id: 'confirm',
        emotion: 'happy',
        say: [say(c.confirmOffer, { slot: 'hour', in: [c.fullHour] }), say(c.confirm)],
        suggestions: c.confirmChips,
        intents: [...yesNo(c, { id: 'right', next: 'end', step: 'name', ideal: c.confirmIdeal }, { id: 'wrong', next: 'change' }, { yes: c.rightKeys }), ...change],
      }),
      node({ id: 'change', say: [say(c.change)], suggestions: c.changeChips, intents: change }),
      node({ id: 'change_people', say: [say(c.people)], suggestions: c.peopleChips, intents: [newPeople] }),
      node({ id: 'change_day', say: [say(c.day)], suggestions: c.dayChips, intents: newDay }),
      node({ id: 'change_hour', say: [say(c.hourAgain)], suggestions: c.againChips, intents: newHour }),
      node({ id: 'end', end: true, emotion: 'happy', say: [say(c.end)], intents: [] }),
    ],
  );
}
