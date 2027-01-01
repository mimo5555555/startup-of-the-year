// The four conversations of Chapters 7 and 8 in every European town (packages/content/src/townstory.ts) through the real engine. What each
// town's test shares: a typed route (what is said -> a part of what comes back), and the checks of the shape that hold in every town: every
// chip at every node, every step ticked on every way through, a plain yes and a plain no understood wherever one can be said. One file a
// town (madrid-story.test.ts and its sisters), so that they run side by side.
import { describe, expect, it } from 'vitest';
import type { Character, Scenario } from '@lw/content';
import type { ConversationSession, SubmitResult, TargetLanguage } from '../src';
import { last, open, say, walk, type Town } from './_townshops';

export interface StoryTown {
  lang: TargetLanguage;
  scenario: (id: string) => Scenario | undefined;
  character: (id: string) => Character | undefined;
  invite: string;
  party: string;
  directions: string;
  booking: string;
  yes: string;
  no: string;
}
/** the places where a plain yes, a plain no, is no answer (「at what time?」); everywhere else both are understood */
const ASKED = ['people', 'people_day', 'day', 'hour', 'hour_again', 'name', 'change', 'change_people', 'change_day', 'change_hour'];
const NO_YES: Record<'invite' | 'party' | 'directions' | 'booking', string[]> = {
  invite: ['bring_what'],
  party: ['toast', 'toast_sit'],
  directions: ['from', 'from_far', 'tip', 'tip_local'],
  booking: ['start', ...ASKED],
};
const NO_NO: typeof NO_YES = {
  invite: ['day', 'hour', 'place', 'plan', 'plan_nothing'],
  party: ['toast', 'toast_sit'],
  directions: ['side', 'from', 'from_far'],
  booking: ['start', ...ASKED],
};

const asTown = (t: StoryTown): Town => ({ ...t, prices: {}, clothes: '', post: '', stand: '', standSlots: [] });
export const start = (t: StoryTown, id: string, l1: 'en' | 'ar' = 'en'): ConversationSession => open(asTown(t), id, l1);

/** a typed conversation: what is said -> what comes back (a part of it), `node` when the place matters more than the words */
export function talk(t: StoryTown, id: string, lines: Array<[string, string]>) {
  const s = start(t, id);
  for (const [text, reply] of lines) {
    const r: SubmitResult = say(asTown(t), s, text);
    expect(last(s), `after 「${text}」`).toContain(reply);
    expect(r.character.kind, `after 「${text}」`).not.toBe('fallback');
  }
  return { s, steps: [...s.stepsDone].sort(), ended: s.ended };
}

/** every way through the chips to an end: the steps that were ticked on it */
function endings(t: StoryTown, id: string): Array<{ path: string; missing: string[] }> {
  const out: Array<{ path: string; missing: string[] }> = [];
  const all = t.scenario(id)!.steps.map((x) => x.id);
  const seen = new Set<string>();
  const queue: number[][] = [[]];
  for (let path = queue.shift(); path; path = queue.shift()) {
    const s = start(t, id);
    for (const i of path) s.pickSuggestion(i);
    const missing = all.filter((x) => !s.stepsDone.has(x));
    if (s.ended) {
      out.push({ path: path.join('-'), missing });
      continue;
    }
    // the same place with the same steps open is the same moment
    const key = `${s.nodeId}|${missing.join()}`;
    if (seen.has(key) || path.length > 14) continue;
    seen.add(key);
    s.suggestions().forEach((_, i) => queue.push([...path, i]));
  }
  return out;
}

export function everyStory(name: string, t: StoryTown): void {
  const kinds = ['invite', 'party', 'directions', 'booking'] as const;
  describe(`${name}: the story's conversations keep their shape`, () => {
    for (const kind of kinds) {
      const id = t[kind];
      it(`${id}: every chip is understood, EN and AR, and every node is reached`, () => {
        for (const l1 of ['en', 'ar'] as const) {
          const w = walk(() => start(t, id, l1));
          expect(w.problems, `${id} ${l1}`).toEqual([]);
          for (const n of Object.keys(t.scenario(id)!.nodes)) expect(w.nodes.has(n), `${id}: ${n}`).toBe(true);
        }
      });
      it(`${id}: whatever way is taken, every step is ticked at the end`, () => {
        const e = endings(t, id);
        expect(e.length).toBeGreaterThan(0);
        expect(e.filter((x) => x.missing.length)).toEqual([]);
      });
      it(`${id}: a plain yes and a plain no are answers`, () => {
        const sc = t.scenario(id)!;
        const odd: string[] = [];
        for (const n of Object.values(sc.nodes)) {
          if (n.end) continue;
          for (const [word, skip] of [
            [t.yes, NO_YES[kind]],
            [t.no, NO_NO[kind]],
          ] as const) {
            const s = start(t, id);
            s.nodeId = n.id;
            const r = say(asTown(t), s, word);
            // (a yes that answers nothing gets 「Go ahead」, a no that answers nothing 「Sorry?」)
            const answers = r.character.kind !== 'fallback' && !(r.learner.global && r.learner.intentId === 'yes');
            if (answers === skip.includes(n.id)) odd.push(`${n.id}: 「${word}」 -> ${last(s)}`);
          }
        }
        expect(odd).toEqual([]);
      });
    }
  });
}
