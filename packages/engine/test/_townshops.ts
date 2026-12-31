// The three shops every European town has beside its own (packages/content/src/townshops.ts): the clothes shop with a fitting room, the post
// office and the stand in the street, through the real engine. What each town's test shares: a till, a typed route with its exact charges,
// and the walk through every chip at every node, EN and AR, with and without the game's hooks. One file a town (madrid-shops.test.ts and its
// sisters), so that they run side by side.
import { describe, expect, it } from 'vitest';
import { TOWN_FITTING, type Character, type L1, type Scenario, type Vars } from '@lw/content';
import * as content from '@lw/content';
import { ConversationSession, classifyInput, type SessionGameHooks, type SessionOptions, type SubmitResult, type TargetLanguage } from '../src';

export interface Town {
  lang: TargetLanguage;
  prices: Record<string, number>;
  scenario: (id: string) => Scenario | undefined;
  character: (id: string) => Character | undefined;
  clothes: string;
  post: string;
  stand: string;
  /** the slots of the stand that cost money */
  standSlots: string[];
}
/** a till with `cents` in the wallet: what was named, one of each, as the game's meta has it */
export function till(town: Town, cents: number) {
  const log = { charges: [] as number[], slots: {} as Record<string, string> };
  const slotsOf = ['clothes', 'post', 'postSpeed', ...town.standSlots];
  const bill = (slots: Record<string, string>) => slotsOf.reduce((sum, s) => sum + (slots[s] ? (town.prices[slots[s]!] ?? 0) : 0), 0);
  const money = (n: number) => ({ ja: `${(n / 100).toFixed(2)}`, raw: true as const });
  const hooks: SessionGameHooks = {
    vars: (slots): Vars => {
      const b = bill(slots ?? {});
      return b > 0 ? { price: money(b), total: money(b) } : {};
    },
    charge(slots) {
      const c = bill(slots);
      if (!c || cents < c) return { ok: false };
      log.charges.push(c);
      log.slots = { ...slots };
      cents -= c;
      return { ok: true };
    },
  };
  return { hooks, log };
}

export function open(town: Town, id: string, l1: L1 = 'en', extra: Partial<SessionOptions> = {}): ConversationSession {
  const scenario = town.scenario(id)!;
  let t = 0;
  const s = new ConversationSession({ scenario, character: town.character(scenario.characterId)!, l1, profileName: 'Sam', topics: ['food'], now: () => (t += 4000), language: town.lang, ...extra });
  s.start();
  return s;
}
export const say = (town: Town, s: ConversationSession, text: string): SubmitResult => {
  const input = s.takesName(text) ? ({ kind: 'ja', text } as const) : classifyInput(text, town.lang);
  if (input.kind !== 'ja') throw new Error(`Not the town's language: ${text}`);
  return s.submit({ text: input.text, mode: 'typed_ja' });
};
export const last = (s: ConversationSession) => s.turns.at(-1)!.line.written;

export function walk(mk: () => ConversationSession) {
  const problems: string[] = [];
  const seen = new Set<string>();
  const nodes = new Set<string>();
  const replay = (path: number[]) => {
    const s = mk();
    for (const i of path) s.pickSuggestion(i);
    return s;
  };
  // the shortest way to every moment first: a clothes shop has a way back to its shelves, and a long path is slow to replay
  const queue: number[][] = [[]];
  for (let path = queue.shift(); path; path = queue.shift()) {
    const s = replay(path);
    nodes.add(s.nodeId);
    // the same place with the same line on the screen is the same moment, whatever was ticked on the way
    const key = `${s.nodeId}|${last(s)}`;
    if (seen.has(key) || s.ended) continue;
    seen.add(key);
    for (const [i, sg] of s.suggestions().entries()) {
      if (sg.tokens.some((t) => !t.punct && !t.raw && !t.gloss)) problems.push(`${s.nodeId}/#${i}: a chip word without gloss in "${sg.written}"`);
      const r = replay(path).pickSuggestion(i);
      if (!r.learner.matched) problems.push(`${s.nodeId}/#${i} "${sg.written}" was not understood`);
      else if (r.character.kind === 'fallback') problems.push(`${s.nodeId}/#${i} "${sg.written}" got a fallback`);
      if (r.character.line.tokens.some((tk) => tk.s === '…')) problems.push(`${s.nodeId}/#${i}: unresolved variable in "${r.character.line.written}"`);
      if (r.character.line.tokens.some((tk) => !tk.punct && !tk.raw && !tk.gloss)) problems.push(`${s.nodeId}/#${i}: a word without gloss in "${r.character.line.written}"`);
      if (r.learner.matched) queue.push([...path, i]);
    }
  }
  return { problems, nodes };
}

export function everyChip(name: string, town: Town): void {
  describe(`${name}: every chip at every node`, () => {
    const cases: Array<[string, () => Partial<SessionOptions>]> = [
      ['no hooks', () => ({})],
      ['plenty of money', () => ({ game: till(town, 500000).hooks, flags: { priced: true } })],
      ['almost no money', () => ({ game: till(town, 100).hooks, flags: { priced: true } })],
      ['a piece that hangs at home already', () => ({ game: till(town, 0).hooks, flags: { priced: true, owned_already: true } })],
      ['a regular, small talk on', () => ({ flags: { regular: true, talk_winter: true } })],
    ];
    for (const id of [town.clothes, town.post, town.stand]) {
      for (const [name, mk] of cases) {
        it(`${id}, ${name}: understood, EN and AR`, () => {
          for (const l1 of ['en', 'ar'] as const) expect(walk(() => open(town, id, l1, mk())).problems, `${id} ${name} ${l1}`).toEqual([]);
        });
      }
      it(`${id}: every node is reached by its chips`, () => {
        const rich = walk(() => open(town, id, 'en', { game: till(town, 500000).hooks, flags: { priced: true } })).nodes;
        const poor = walk(() => open(town, id, 'en', { game: till(town, 10).hooks, flags: { priced: true } })).nodes;
        for (const n of Object.keys(town.scenario(id)!.nodes)) expect(rich.has(n) || poor.has(n), `${id}: ${n}`).toBe(true);
      });
    }

    it('the fitting room names nodes and a slot the clothes shop has', () => {
      const sc = town.scenario(town.clothes)!;
      for (const n of TOWN_FITTING.nodes) expect(sc.nodes[n], n).toBeDefined();
      expect(town.lang.slots[TOWN_FITTING.colourSlot]!.map((o) => o.id)).toEqual(Object.keys(content.TOWN_COLOURS));
      expect(town.lang.slots.clothes!.map((o) => o.id).sort()).toEqual(['cap', 'coat', 'jeans', 'jumper', 'scarf', 'tee', 'trainers']);
    });
  });
}

/** a typed conversation: what is said -> what comes back (a part of it) */
export function route(town: Town, id: string, cents: number, lines: Array<[string, string]>, flags: Record<string, boolean> = {}) {
  const c = till(town, cents);
  const s = open(town, id, 'en', { game: c.hooks, flags: { priced: true, ...flags } });
  for (const [text, reply] of lines) {
    say(town, s, text);
    expect(last(s), `after 「${text}」`).toContain(reply);
  }
  return { s, charges: c.log.charges, slots: c.log.slots, steps: [...s.stepsDone].sort() };
}
