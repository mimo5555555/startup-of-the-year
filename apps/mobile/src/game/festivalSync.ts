// The festival of Chapter 7 in the 3D world (docs/GAME_DESIGN.md §7.2, §6.4 festival dressing, §11.7 the towns). Every town has its own: Sakura-chō
// its matsuri in the park, by the content's festival-day rule (`festivalOpen`) and with the friends at two hearts or more (`festivalGuests`); the
// European towns the street party of their story (`GamePack.party`, `partyOn`) with their three friends. This module turns the world's dressing on
// and off with it, routes the stall and stage picks to the festival's conversations, and holds the festival on through the chapter's closing beat,
// which plays there (in Sakura-chō the chapter is over by then, so the day rule alone would already have turned it off). Pure functions plus
// `syncFestival`, the one that touches the world; `syncWorld` calls it on every state change.
import type { TokyoWorld } from '@lw/world';
import { FESTIVAL, FESTIVAL_ROWS, festivalGuests, festivalOpen, festivalReturned } from '@lw/content';
import { partyNews, partyOn, type GamePack, type GameState, type Gloss, type Interaction } from '@lw/game';
import { heartsOf } from './selectors';
import { DISTRICTS } from './town';

export { FESTIVAL, FESTIVAL_ROWS, festivalOpen };

/** Whether this is the story with the matsuri (its festival rules look at chapters and days only, so they may never be asked for another pack). */
const hasMatsuri = (pack: GamePack): boolean => pack.scenarioMeta.some((m) => m.id === FESTIVAL.speechScenario);

/** Whether the street is dressed for its festival now: Sakura-chō's park on a festival day, a town while its story's party is on. */
export const festivalOn = (pack: GamePack, state: GameState): boolean => (hasMatsuri(pack) ? festivalOpen(state) : partyOn(pack, state));

/**
 * Whether a Talk row is out of sight because its festival is not on: Kenji's stall and Hanako's speech outside the festival days, and a party's own
 * row once its chapter is over (in the chapter it is listed before the party begins, locked, and says what is still missing).
 */
export const festivalRowHidden = (pack: GamePack, state: GameState, it: Interaction): boolean =>
  FESTIVAL_ROWS.includes(it.id) ? !festivalOn(pack, state) : it.gate?.k === 'party' && state.chapter.n > (pack.party?.chapter ?? 0) && !partyOn(pack, state);

/** The festival's two scenarios (a stall, the stage speech): starting one files the visit `festival` (cc_matsuri). */
export const isFestivalScenario = (scenarioId: string): boolean => scenarioId === FESTIVAL.stallsScenario || scenarioId === FESTIVAL.speechScenario;

/**
 * Who stands at the festival now: the host and the guests of a party; in Sakura-chō Hanako, Kenji's stall and every friend at FESTIVAL.guestHearts or
 * more (the world ignores ids it cannot place).
 */
export const guestsFor = (pack: GamePack, state: GameState): string[] =>
  pack.party ? [pack.party.host, ...pack.party.guests] : festivalGuests(pack, (id) => heartsOf(state, id));

/** What the world should show: the festival (and who is there), or the ordinary street. `hold` keeps it on for the closing beat. */
export function festivalWanted(pack: GamePack, state: GameState, hold = false): { on: boolean; guests: string[] } {
  const on = hold || festivalOn(pack, state);
  return { on, guests: on ? guestsFor(pack, state) : [] };
}

/**
 * What to say when an event brought the festival, since the street turns to dusk by itself: a party that begins or is back (its own words), or the
 * matsuri back in the park on a Saturday after its chapter ('saturday': Chapter 7's own is announced by its beats). Null: nothing new.
 */
export const festivalNews = (pack: GamePack, before: GameState, after: GameState): Gloss | 'saturday' | null =>
  hasMatsuri(pack) ? (festivalReturned(before, after) ? 'saturday' : null) : partyNews(pack, before, after);

/** The closing beat that plays at the festival: Hanako's under the fireworks, a party's with or without them; null for every other beat. */
export function festivalBeatOf(pack: GamePack, beatId: string | undefined): { host: string; fireworks: boolean } | null {
  if (!beatId) return null;
  if (pack.party) return pack.party.beat === beatId ? { host: pack.party.host, fireworks: !!pack.party.fireworks } : null;
  return hasMatsuri(pack) && beatId === FESTIVAL.fireworksBeat ? { host: 'hanako', fireworks: true } : null;
}

// ---------------------------------------------------------------------------------------------------------------
// The world calls (memoised: syncWorld runs after every state change)
// ---------------------------------------------------------------------------------------------------------------

let applied: { world: TokyoWorld; key: string } | null = null;
let hold = false;
let fireworksTimer: ReturnType<typeof setTimeout> | null = null;
/** how long the learner takes to step from Hanako to the speaker's spot before the first shells go up (ms) */
const TO_STAGE_MS = 1400;
let lastArgs: { world: TokyoWorld; pack: GamePack; state: GameState } | null = null;

/** Puts the festival dressing and its guests in line with the state. Safe to call often: the world is touched only on a change. */
export function syncFestival(world: TokyoWorld, pack: GamePack, state: GameState): void {
  lastArgs = { world, pack, state };
  const want = festivalWanted(pack, state, hold);
  const key = `${want.on ? 1 : 0}:${want.guests.join(',')}`;
  if (applied?.world === world && applied.key === key) return;
  const wasOn = applied?.world === world && applied.key.startsWith('1');
  applied = { world, key };
  if (want.on) {
    // the guests first: the world remembers them while the festival is off and places them as it turns on
    world.setFestivalGuests(want.guests);
    // a reload on the festival day (or a world rebuilt) shows the dressing at once; the first evening of play fades in
    if (!wasOn) world.setFestival(true);
  } else if (wasOn) {
    // a world that never had the festival is the plain park already (a new world starts without it)
    world.setFestival(false);
  }
}

/** The world WorldScreen published (a beat or the Letter screen reaches it from outside the world's React tree). */
export const currentWorld = (): TokyoWorld | null => (typeof window === 'undefined' ? null : ((window as unknown as { __world?: TokyoWorld }).__world ?? null));

/**
 * Chapter 7's closing beat plays at the festival (`festivalBeatOf`), under the fireworks where there are some: the festival stays on while it plays,
 * the learner stands by the stage beside the host and the world keeps drawing behind the beat card. Off: the fireworks stop and the festival follows
 * its rule again.
 */
export function festivalBeat(on: boolean, pack: GamePack, at: { host: string; fireworks: boolean }): void {
  const world = currentWorld();
  hold = on;
  if (!world) return;
  world.setBeat(on);
  if (lastArgs?.world === world) syncFestival(world, lastArgs.pack, lastArgs.state);
  else if (on) world.setFestival(true);
  if (fireworksTimer) clearTimeout(fireworksTimer);
  fireworksTimer = null;
  if (on) {
    // the beat is a screen of its own: the world would freeze its last frame behind the card (WorldScreen sets it inactive off the street)
    world.setActive(true);
    // the shot is designed from the spot the district keeps for it (Sakura-chō: the speaker's, so the camera stands in the open aisle, not in the crowd)
    const spot = Object.values(DISTRICTS).find((d) => d.id === pack.district)?.festival?.stage;
    if (pack.party) {
      if (spot) world.placeAt(spot.x, spot.z, spot.heading);
      else world.teleportNear(at.host);
    } else {
      world.teleportNear(at.host);
      if (spot) world.walkTo(spot.x, spot.z);
    }
    if (!at.fireworks) return;
    fireworksTimer = setTimeout(() => {
      fireworksTimer = null;
      if (hold) world.fireworks(true);
    }, TO_STAGE_MS);
  } else {
    world.fireworks(false);
  }
}

/** Test seam: forget what was applied (a new world, a reset). */
export function resetFestivalSync(): void {
  if (fireworksTimer) clearTimeout(fireworksTimer);
  fireworksTimer = null;
  applied = null;
  hold = false;
  lastArgs = null;
}

// ---------------------------------------------------------------------------------------------------------------
// The festival picks (world pick ids `stall:<id>` and `festival:stage`)
// ---------------------------------------------------------------------------------------------------------------

export type FestivalPick = { t: 'stall'; stall: string } | { t: 'stage' };

export function festivalPickOf(id: string): FestivalPick | null {
  if (id === 'festival:stage') return { t: 'stage' };
  const m = /^stall:(.+)$/.exec(id);
  return m ? { t: 'stall', stall: m[1]! } : null;
}

/**
 * What a tap on a stall that sells no food says: the goldfish scoop (金魚すくい) is a game, so it has a line of its own instead of Kenji's food
 * conversation (regression, review: it opened matsuri_stalls). Null for the food stalls and the stage.
 */
export const festivalLineOf = (pick: FestivalPick): 'fest.kingyo' | null => (pick.t === 'stall' && pick.stall === 'kingyo' ? 'fest.kingyo' : null);

/**
 * The Talk row a festival pick stands for: the food stalls are Kenji's row (matsuri_stalls), the stage is Hanako's (the speech), a party's stage its
 * host's; none for the goldfish scoop.
 */
export const festivalRowOf = (pack: GamePack, pick: FestivalPick): { characterId: string; scenarioId: string } | null =>
  festivalLineOf(pick)
    ? null
    : pack.party
      ? { characterId: pack.party.host, scenarioId: pack.party.scenario }
      : pick.t === 'stage'
        ? { characterId: 'hanako', scenarioId: FESTIVAL.speechScenario }
        : { characterId: 'kenji', scenarioId: FESTIVAL.stallsScenario };
