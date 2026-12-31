// The street party of a town's story (Chapter 7 of the European towns, docs/GAME_DESIGN.md §11.7): when the street is dressed for it. The story says
// "on Saturday", but the game has no calendar of its own (a day is a play day, D3), so the rule is one that can never be missed or waited for:
//   - in its chapter the party begins when the player is ready for it: everything else the chapter asks for is done (the invitation, something to
//     wear, the shopping);
//   - it goes on until the chapter's closing beat has played, for that beat plays there;
//   - afterwards it comes back on its day (`PartyDef.returns`), for the people and the music: the story no longer needs it.
// The row of the party's conversation is gated by `{ k: 'party' }`, the app dresses the street by `partyOn`: one rule for both.
import { chapterDef, closingPlayed, nextChapterN, storyObjectives } from './objectives';
import type { ChapterDef, GamePack, GameState, Objective, PartyDef } from './types';

const parseDate = (localDate: string): { y: number; m: number; d: number; weekday: number } | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate ?? '');
  if (!m) return null;
  const [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  return { y, m: mo, d, weekday: new Date(Date.UTC(y, mo - 1, d)).getUTCDay() };
};

/** Whether a local date (YYYY-MM-DD) is one of the days a party comes back. */
export function isPartyDay(returns: PartyDef['returns'], localDate: string): boolean {
  const t = parseDate(localDate);
  if (!t) return false;
  if (returns === 'saturdays') return t.weekday === 6;
  // King's Day is 27 April; when that is a Sunday the country celebrates on the Saturday before
  return t.m === 4 && ((t.d === 27 && t.weekday !== 0) || (t.d === 26 && t.weekday === 6));
}

/** The goal of the chapter that is the party itself. */
export const isPartyGoal = (party: PartyDef, o: Objective): boolean => o.pred.k === 'scenario' && o.pred.id === party.scenario;

/** What the chapter asks for before the party: its other story goals. */
export const partyNeeds = (party: PartyDef, def: ChapterDef): Objective[] => storyObjectives(def).filter((o) => !isPartyGoal(party, o));

/** Whether the street party is on now (see the top of this file). False for a pack without one. */
export function partyOn(pack: GamePack, state: GameState): boolean {
  const { party } = pack;
  const def = party ? chapterDef(pack, party.chapter) : null;
  if (!party || !def || state.chapter.n < party.chapter) return false;
  const done = (o: Objective): boolean => state.chapter.done[o.id] !== undefined;
  // recorded goals, not what holds this minute: a scarf given away afterwards does not end the party
  if (state.chapter.n === party.chapter) return partyNeeds(party, def).every(done);
  if (state.chapter.n === nextChapterN(pack, party.chapter)) {
    if (storyObjectives(def).every(done) && !closingPlayed(def, state)) return true;
    // that evening is over with its closing beat, a party day or not: the next chapter opens with the photos of it
    if (state.chapter.began.dayIndex === state.clock.dayIndex) return false;
  }
  return isPartyDay(party.returns, state.clock.lastLocalDate);
}

/** What to tell the player when an event brought the party: it begins in its chapter, or is back on its day; null while nothing changed. */
export function partyNews(pack: GamePack, before: GameState, after: GameState): PartyDef['starts'] | null {
  if (!pack.party || partyOn(pack, before) || !partyOn(pack, after)) return null;
  return after.chapter.n === pack.party.chapter ? pack.party.starts : pack.party.back;
}
