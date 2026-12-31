// The street parties of the towns' stories (Chapter 7, @lw/game party.ts): they begin when the player is ready, last until the chapter's closing
// beat has played, come back on their day, and only where the pack has one; and a save that finished the story while it had six chapters goes on.
import { describe, expect, it } from 'vitest';
import { BALANCE, createGameState, evalPred, isPartyDay, migrate, partyNeeds, partyNews, partyOn, reduce, storyObjectives, validatePack, validateState, type GamePack, type GameState, type GameView } from '@lw/game';
import { AMSTERDAM_PACK, BERLIN_PACK, JP_PACK, MADRID_PACK, MOSCOW_PACK } from '../src';

const TOWNS: Array<[string, GamePack]> = [
  ['Madrid', MADRID_PACK],
  ['Amsterdam', AMSTERDAM_PACK],
  ['Berlin', BERLIN_PACK],
  ['Moscow', MOSCOW_PACK],
];
const FREE = BALANCE.freeWalkChapter;
const VIEW: GameView = {
  vocab: { total: 0, known: new Set(), dueCount: 0, reviewedKeys: new Set(), reviewedSurfaces: new Set() },
  discovered: [],
  lessonsDone: [],
  streakDays: 0,
  profile: { age: 'adults', goal: 'casual', level: 'A1', createdAt: '2030-01-15T00:00:00.000Z' },
};
/** a Tuesday, a Saturday */
const TUESDAY = '2030-01-15';
const SATURDAY = '2030-01-19';
const at = (date: string) => new Date(`${date}T12:00:00`).getTime();

const chapter = (pack: GamePack, n: number) => pack.chapters.find((c) => c.n === n)!;
/** the goals of a chapter's story, filed as done */
const goals = (pack: GamePack, ...ns: number[]) => Object.fromEntries(ns.flatMap((n) => storyObjectives(chapter(pack, n)).map((o) => [o.id, 'd1'])));
const beats = (pack: GamePack, ...ns: number[]) => ns.flatMap((n) => [chapter(pack, n).beats.open, chapter(pack, n).beats.close]);
/** a save in chapter `n`, begun two play days ago */
const save = (pack: GamePack, n: number, over: { done?: Record<string, string>; beats?: string[]; date?: string; began?: number } = {}): GameState => {
  const s = createGameState(pack, at(over.date ?? TUESDAY));
  return {
    ...s,
    clock: { ...s.clock, dayIndex: 40, lastLocalDate: over.date ?? TUESDAY },
    beats: over.beats ?? [],
    chapter: { ...s.chapter, n, done: over.done ?? {}, completed: pack.chapters.filter((c) => c.n < n).map((c) => c.n), began: { dayIndex: over.began ?? 38, activeDays: 30 } },
  };
};
const day = (pack: GamePack, s: GameState, date: string) => reduce(s, { t: 'day_observed', nowMs: at(date) }, { pack, now: at(date), view: VIEW, rng: () => 0.5 });

describe('the days a party comes back', () => {
  it('every Saturday, or King’s Day: 27 April, and the Saturday before when that is a Sunday', () => {
    expect(isPartyDay('saturdays', SATURDAY)).toBe(true);
    expect(isPartyDay('saturdays', TUESDAY)).toBe(false);
    expect(isPartyDay('kings_day', '2026-04-27')).toBe(true); // a Monday
    expect(isPartyDay('kings_day', '2026-04-26')).toBe(false); // the Sunday before it
    expect(isPartyDay('kings_day', '2025-04-27')).toBe(false); // a Sunday
    expect(isPartyDay('kings_day', '2025-04-26')).toBe(true);
    expect(isPartyDay('kings_day', SATURDAY)).toBe(false);
    for (const bad of ['', 'soon', '2026-4-27']) expect(isPartyDay('kings_day', bad) || isPartyDay('saturdays', bad), bad).toBe(false);
  });
});

describe.each(TOWNS)('the party in %s', (_, pack) => {
  const party = pack.party!;
  const def = chapter(pack, party.chapter);
  const needs = partyNeeds(party, def).map((o) => o.id);
  const ready = Object.fromEntries(needs.map((id) => [id, 'd1']));
  /** a day of this town's party after the story */
  const partyDate = party.returns === 'saturdays' ? SATURDAY : '2030-04-27';
  const row = pack.interactions[party.host]!.find((it) => it.scenarioId === party.scenario)!;
  const open = (s: GameState) => evalPred(row.gate!, s, { pack, view: VIEW });

  it('waits for the invitation, something to wear and the shopping, then begins; never before its chapter', () => {
    expect(needs).toHaveLength(3);
    for (const date of [TUESDAY, SATURDAY, partyDate]) {
      expect(partyOn(pack, save(pack, party.chapter - 1, { date, done: ready }))).toBe(false);
      expect(partyOn(pack, save(pack, party.chapter, { date }))).toBe(false);
      for (const id of needs) expect(partyOn(pack, save(pack, party.chapter, { date, done: Object.fromEntries(needs.filter((x) => x !== id).map((x) => [x, 'd1'])) })), id).toBe(false);
      expect(partyOn(pack, save(pack, party.chapter, { date, done: ready }))).toBe(true);
    }
  });

  it('its host’s row opens with it, says what is missing until then, and stands in the story', () => {
    expect(open(save(pack, party.chapter))).toBe(false);
    expect(open(save(pack, party.chapter, { done: ready }))).toBe(true);
    expect(row.lockNote?.en && row.lockNote.ar).toBeTruthy();
    expect(row.story).toBe(true);
    expect(row.ch).toBe(party.chapter);
  });

  it('goes on until the closing beat has played, then comes back on its day', () => {
    const over = { done: goals(pack, party.chapter), beats: beats(pack, 1, 2, 3, 4, 5, 6) };
    const next = save(pack, party.chapter + 1, over);
    expect(partyOn(pack, next)).toBe(true); // the beat plays there
    const seen = { ...next, beats: [...next.beats, party.beat] };
    expect(partyOn(pack, seen)).toBe(false);
    for (const n of [party.chapter + 1, FREE]) {
      expect(partyOn(pack, save(pack, n, { ...over, beats: seen.beats, date: partyDate }))).toBe(true);
      expect(partyOn(pack, save(pack, n, { ...over, beats: seen.beats, date: TUESDAY }))).toBe(false);
    }
    // the evening it all happened is over with the beat, even on a party day: the next chapter opens with the photos of it
    const tonight = { ...over, date: partyDate, began: 40 };
    expect(partyOn(pack, save(pack, party.chapter + 1, tonight))).toBe(true);
    expect(partyOn(pack, save(pack, party.chapter + 1, { ...tonight, beats: seen.beats }))).toBe(false);
  });

  it('tells the news once: as it begins, and on a day it is back', () => {
    const before = save(pack, party.chapter, { done: Object.fromEntries(needs.slice(1).map((id) => [id, 'd1'])) });
    const begun = save(pack, party.chapter, { done: ready });
    expect(partyNews(pack, before, begun)).toEqual(party.starts);
    expect(partyNews(pack, begun, begun)).toBeNull();
    const story = { done: goals(pack, 7, 8), beats: beats(pack, 7, 8) };
    const eve = save(pack, FREE, { ...story, date: '2030-01-18' });
    const back = day(pack, eve, partyDate).state;
    expect(back.clock.lastLocalDate).toBe(partyDate);
    expect(partyNews(pack, eve, back)).toEqual(party.back);
    expect(partyNews(pack, back, eve)).toBeNull(); // the end of it is no news
  });

  it('a save that finished the story while it had six chapters goes on with Chapter 7, and hears its opening', () => {
    const old = save(pack, FREE, { done: goals(pack, 1, 2, 3, 4, 5, 6), beats: beats(pack, 1, 2, 3, 4, 5, 6) });
    const s = migrate(JSON.parse(JSON.stringify(old)), 1, pack);
    expect(s.chapter.n).toBe(7);
    expect(s.chapter.completed).toEqual([1, 2, 3, 4, 5, 6]);
    expect(s.wallet).toEqual(old.wallet);
    expect(validateState(s, pack)).toEqual([]);
    const r = day(pack, s, '2030-01-16');
    expect(r.effects.filter((e) => e.t === 'beat')).toEqual([{ t: 'beat', id: chapter(pack, 7).beats.open }]);
    // the second load changes nothing
    expect(migrate(JSON.parse(JSON.stringify(s)), 1, pack).chapter).toEqual(s.chapter);
  });

  it('a save that played all eight chapters stays in Free Walk, and so does one that knows of none', () => {
    const done = save(pack, FREE, { done: goals(pack, 1, 2, 3, 4, 5, 6, 7, 8), beats: beats(pack, 1, 2, 3, 4, 5, 6, 7, 8) });
    expect(migrate(done, 1, pack).chapter.n).toBe(FREE);
    // Chapter 8 was begun (its opening played) though nothing of it is filed: it is not begun again
    expect(migrate({ ...done, chapter: { ...done.chapter, done: goals(pack, 1, 2, 3, 4, 5, 6, 7) } }, 1, pack).chapter.n).toBe(FREE);
    expect(migrate(save(pack, FREE), 1, pack).chapter.n).toBe(FREE);
    // seven chapters played: only the eighth is new
    const seven = save(pack, FREE, { done: goals(pack, 1, 2, 3, 4, 5, 6, 7), beats: beats(pack, 1, 2, 3, 4, 5, 6, 7) });
    expect(migrate(seven, 1, pack).chapter.n).toBe(8);
  });

  it('a party that does not fit its chapter is caught by the pack check', () => {
    const codes = (over: Partial<GamePack['party'] & object>, more: Partial<GamePack> = {}) =>
      validatePack({ ...pack, party: { ...party, ...over }, ...more }, { level: 4 }).map((i) => i.code);
    expect(codes({})).toEqual([]);
    expect(codes({ guests: [...party.guests, 'nobody'] })).toContain('party_guest');
    expect(codes({ host: party.guests[0]!, guests: [party.host] })).toContain('party_row');
    expect(codes({ beat: 'b_other' })).toContain('party_beat');
    expect(codes({ chapter: 6 })).toEqual(expect.arrayContaining(['party_beat', 'party_goal', 'party_row']));
    expect(validatePack({ ...pack, party: undefined }, { level: 4 }).map((i) => i.code)).toContain('party_row');
  });
});

describe('a pack without a street party', () => {
  it('has none on any day (Sakura-chō’s festival has rules of its own), and a finished save stays in Free Walk', () => {
    for (const n of [7, 8, FREE]) expect(partyOn(JP_PACK, save(JP_PACK, n, { date: SATURDAY }))).toBe(false);
    const old = save(JP_PACK, FREE, { done: goals(JP_PACK, 1, 2, 3, 4), beats: beats(JP_PACK, 1, 2, 3, 4) });
    expect(migrate(old, 1, JP_PACK).chapter.n).toBe(FREE);
  });
});
