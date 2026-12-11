import type { Interaction, Pred } from '@lw/game';

// The full interaction table (docs/GAME_DESIGN.md §6.1, chapter gates of §4.5 / §7.2). One NPC, several things to do: the Interaction
// sheet lists the ones that are open now, and only opens when there are two or more (else Talk starts the one option directly).
//
//  - `ch` is the chapter from which the option is listed (chapter.n >= ch); `gate` is an extra predicate (hearts, a finished scenario).
//  - ids of scenarios and jobs that later slices build are named here already: the app hides an option whose target is not
//    registered yet, and `validatePack` ignores unresolved ids below level 5 (§14.5).
//  - order matters: the first open option is the primary (what Talk does for a character with one open option).
//  - ids: `<npc>_<what>`; the trip keeps `trip_hikarigaoka` and the home visits `home_<friend>` because the objective engine finds
//    them by those names (`visit trip:hikarigaoka`, `visit home:*`), so chapter 5 / 6 `opens` list those ids.

const hearts = (friend: string, atLeast: number): Pred => ({ k: 'hearts', friend, atLeast });

const scenario = (id: string, scenarioId: string, en: string, ar: string, more: Partial<Interaction> = {}): Interaction => ({
  id,
  kind: 'scenario',
  scenarioId,
  label: { en, ar },
  ...more,
});

const gift = (who: string): Interaction => ({ id: `${who}_gift`, kind: 'gift', label: { en: 'Give a gift', ar: 'تقديم هدية' }, ch: 3 });
const talk = (who: string, more: Partial<Interaction> = {}): Interaction =>
  scenario(`${who}_talk`, `smalltalk_${who}`, 'Small talk', 'دردشة', { ch: 3, ...more });
const hang = (who: string, scenarioId: string): Interaction => scenario(`${who}_hang`, scenarioId, 'Hang out', 'اقضيا وقتًا معًا', { ch: 3, gate: hearts(who, 3) });
// listed from Chapter 3 like the hang-out: the door in the street is active at ♥4 whatever the chapter (§8.8), so the Talk list must agree with it
// (a Release 1 player reaches ♥4 in Free Walk, and Chapter 6's `visit home:*` objective is then already met)
const home = (who: string): Interaction => ({ id: `home_${who}`, kind: 'visit', scenarioId: `home_${who}`, label: { en: 'Visit home', ar: 'زيارة البيت' }, ch: 3, gate: hearts(who, 4) });
const shift = (who: string, jobId: string, ch: number): Interaction => ({ id: `${who}_shift`, kind: 'shift', jobId, label: { en: 'Work a shift', ar: 'العمل في وردية' }, ch });
const lesson = (lessonId: string, en: string, ar: string, ch: number): Interaction => ({ id: `lesson_${lessonId}`, kind: 'lesson', lessonId, label: { en, ar }, ch });
const peek = (who: string, shopId: string): Interaction => ({ id: `${who}_window`, kind: 'window', shopId, label: { en: 'Look through the window', ar: 'نظرة عبر النافذة' }, ch: 2 });

/** Pack data: characterId -> interactions: the full table (2B). */
export const INTERACTIONS: Record<string, Interaction[]> = {
  tanaka: [
    scenario('tanaka_shop', 'konbini', 'Buy something', 'شراء شيء'),
    shift('tanaka', 'job_konbini', 2),
    talk('tanaka', { gate: hearts('tanaka', 1) }),
    gift('tanaka'),
  ],
  yuki: [scenario('yuki_shop', 'cafe', 'Order a drink', 'طلب مشروب'), shift('yuki', 'job_cafe', 3), talk('yuki'), gift('yuki'), hang('yuki', 'hang_yuki_jam')],
  sato: [
    scenario('sato_info', 'station', 'Ask about trains', 'سؤال عن القطارات'),
    scenario('sato_ic', 'station_ic', 'Get or top up an IC card', 'بطاقة IC: شراء أو شحن'),
    scenario('sato_way', 'sato_directions', 'Ask the way', 'سؤال عن الطريق', { ch: 3 }),
    { id: 'trip_hikarigaoka', kind: 'trip', scenarioId: 'trip_hikarigaoka', label: { en: 'Take the train', ar: 'ركوب القطار' }, ch: 5 },
    // the Kyoto Journey (Goen stage 1): listed only while it is owned; the app charges the Shinkansen round trip in yen, then the Kyoto map
    { id: 'trip_kyoto', kind: 'trip', scenarioId: 'kyoto_ryokan', label: { en: 'Kyoto by Shinkansen', ar: 'إلى كيوتو بالشينكانسن' }, gate: { k: 'goen', item: 'journey_kyoto' } },
    shift('sato', 'job_station', 5),
    talk('sato'),
    gift('sato'),
  ],
  kenji: [
    scenario('kenji_shop', 'ramen', 'Eat ramen', 'وجبة رامن'),
    talk('kenji'),
    gift('kenji'),
    hang('kenji', 'hang_kenji_cook'),
    home('kenji'),
    // the festival row is listed only while the park is the festival (`festival.ts`: FESTIVAL_ROWS, festivalOpen); the stall picks of the world start it too
    scenario('kenji_stall', 'matsuri_stalls', 'Festival food', 'طعام المهرجان', { ch: 7 }),
  ],
  hanako: [
    lesson('greetings', 'Greetings', 'التحيات', 1),
    lesson('numbers', 'Numbers and money', 'الأرقام والمال', 1),
    lesson('shopping', 'Shopping phrases', 'عبارات التسوق', 1),
    lesson('polite_casual', 'Polite and casual', 'مهذب وعادي', 3),
    lesson('directions', 'Directions', 'الاتجاهات', 3),
    lesson('home_manners', 'Manners at home', 'آداب البيت', 5),
    // "small talk after a lesson": the first lesson has to be done
    talk('hanako', { gate: { k: 'lesson', id: 'greetings' } }),
    gift('hanako'),
    // the capstone, on the festival stage (listed only while the park is the festival, like `kenji_stall`; the stage pick starts it too)
    scenario('hanako_speech', 'matsuri_speech', 'Give your speech', 'إلقاء كلمتك', { ch: 7 }),
  ],
  mio: [scenario('mio_meet', 'park', 'Talk in the park', 'حديث في الحديقة'), talk('mio'), gift('mio'), hang('mio', 'hang_mio_photo'), home('mio')],
  aoi: [scenario('aoi_shop', 'denki_phone', 'Look for a phone', 'البحث عن هاتف'), peek('aoi', 'denki')],
  daichi: [scenario('daichi_shop', 'hobby_figures', 'Look at figures', 'نظرة على المجسّمات')],
  shota: [scenario('shota_crane', 'arcade_crane', 'Buy goes at the crane game', 'شراء محاولات في لعبة الرافعة')],
  // the izakaya: an evening with a friend, from Chapter 6 (the shop opens then)
  misaki: [scenario('misaki_dinner', 'izakaya_dinner', 'An evening with a friend', 'أمسية مع صديق', { ch: 6 })],
  // the public bath: the bandai, then (once you have bathed) the after-bath milk
  genzo: [
    scenario('genzo_desk', 'sento_desk', 'Take a bath', 'حمّام ساخن'),
    scenario('genzo_after', 'sento_after', 'After the bath: a bottle of milk', 'بعد الحمّام: زجاجة حليب', { gate: { k: 'scenario', id: 'sento_desk', complete: true } }),
  ],
  // the karaoke desk: open once a friend has a heart (someone to sing with)
  nanami: [scenario('nanami_desk', 'karaoke_desk', 'Book a karaoke room', 'حجز غرفة كاريوكي', { ch: 3, gate: { k: 'hearts_count', atLeast: 1, n: 1 } })],
  rin: [
    scenario('rin_shop', 'fuku_clothes', 'Shop for clothes', 'التسوّق للملابس'),
    scenario('rin_home', 'fuku_home', 'Second-hand furniture', 'أثاث مستعمل', { ch: 5 }),
    talk('rin'),
    gift('rin'),
  ],
  aiko: [
    // the tea house opens with Chapter 2 (the flat rows below wait for their scenarios: the app hides an option whose target is not registered)
    scenario('aiko_shop', 'aiko_tea', 'Tea house and gifts', 'بيت الشاي والهدايا', { ch: 2 }),
    scenario('aiko_viewing', 'aiko_viewing', 'See the room at Ono-sō', 'معاينة الغرفة في أونو-سو', { ch: 6 }),
    scenario('aiko_contract', 'aiko_contract', 'Sign for the room', 'توقيع عقد الغرفة', { ch: 6, gate: { k: 'scenario', id: 'aiko_viewing', complete: true } }),
    talk('aiko'),
    gift('aiko'),
    hang('aiko', 'hang_aiko_wagashi'),
    home('aiko'),
  ],
  nakamura: [
    // after the first visit Talk offers the bike first (§6.1): the bike is listed before the visit and opens once the visit is done
    scenario('nakamura_bike', 'motors_bike', 'Buy a bike', 'شراء دراجة', { ch: 5, gate: { k: 'scenario', id: 'motors_visit', complete: true } }),
    scenario('nakamura_visit', 'motors_visit', 'Look around the garage', 'جولة في الورشة', { ch: 5 }),
    // the design browses the cars from Chapter 7 (body price only); that browse is not built, so the car row opens with the cars, at Free Walk
    scenario('nakamura_car', 'motors_car', 'Look at the cars', 'مشاهدة السيارات', { ch: 9 }),
    talk('nakamura'),
    gift('nakamura'),
    peek('nakamura', 'motors'),
  ],
  // trip only: no spawn in the district, the trip panel starts this scenario
  kato: [scenario('kato_trip', 'trip_hikarigaoka', 'Chat with Kato', 'حديث مع كاتو')],
  // the Kyoto Journey's three conversations (Goen stage 1), started from the Kyoto map of the trip panel
  fujiwara: [scenario('fujiwara_checkin', 'kyoto_ryokan', 'Check in', 'تسجيل الوصول', { gate: { k: 'goen', item: 'journey_kyoto' } })],
  ishida: [scenario('ishida_counter', 'kyoto_temple', 'At the temple counter', 'عند شبّاك المعبد', { gate: { k: 'goen', item: 'journey_kyoto' } })],
  mori: [scenario('mori_cafe', 'kyoto_matcha', 'Order matcha', 'طلب الماتشا', { gate: { k: 'goen', item: 'journey_kyoto' } })],
  // the shrine's wish (the Shrine panel starts it with the chosen item's `startNode`, wish_<itemId>)
  kannushi: [scenario('kannushi_wish', 'shrine_wish', 'Make a wish', 'أمنية')],
};
