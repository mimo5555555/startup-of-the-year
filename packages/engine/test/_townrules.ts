// What holds at every moment of every conversation of a town of Europe, whatever the player says there. The sentences themselves are in the towns' own
// files (madrid-say.test.ts and its sisters), with the talks that show how it goes.
import { COUNTRIES, type Country } from '@lw/content';
import { describe, expect, it } from 'vitest';
import { classifyInput, matchNodeIntent } from '../src';
import { TOWNS, at, blocks, costLines, counter, lastLine, moments, read, tell, turn, type Town, type TownId } from './_townsay';

export interface Words {
  yes: string;
  no: string;
  please: string;
  /** 「And the croissant?」 */
  and: (thing: string) => string;
  /** 「I'll take it.」 */
  take: string;
  again: string;
  /** 「I don't understand.」, 「More slowly, please.」 */
  lost: string[];
  /** 「I understand.」 */
  understood: string[];
  /** 「How much is it?」 */
  how: string[];
  /** 「The bill, please.」, 「That's all.」, 「Nothing else, thanks.」 */
  done: string[];
  cash: string;
  card: string;
  /** what asks for the price in the town's own price questions, before the thing */
  asks: RegExp;
  /** reply options that are written the same in English (L., Cheers!) */
  same: string[];
  /** reply options that ask about a thing and do not order it */
  about: string[];
}

/** Talks in the town's own language: each turn is 「said → answered | where the talk is then | what is in the basket」. */
export function townTalks(id: TownId, text: string): void {
  for (const b of blocks(text))
    it(`${b.title}: ${b.lines[0]![0]}`, () => {
      const x = at(TOWNS[id], b.where, b.have, { flags: b.flags });
      expect(b.lines.map(([said]) => `${said} → ${turn(tell(x.s, said), x.s, x.basket())}`)).toEqual(b.lines.map((l) => l.join(' → ')));
    });
}

/** What is said in English or Arabic at a moment, and the line it becomes (「~」 for the closest one, 「—」 for none). */
export function townReads(id: TownId, text: string): void {
  for (const b of blocks(text))
    it(b.title, () => {
      expect(b.lines.map(([said]) => `${said} → ${read(TOWNS[id], b.where, said, { flags: b.flags, priced: b.flags.priced })}`)).toEqual(b.lines.map((l) => l.join(' → ')));
    });
}

const plain = (s: string): string => s.replace(/[|+]/g, '');
const chipsOf = (m: ReturnType<typeof moments>[number]) => [...(m.node.suggestions ?? []), ...Object.values(m.node.suggestionsByL1 ?? {}).flatMap((l) => l ?? [])];
/** every shop, with what it sells */
const shops = (t: Town) => t.scenarios.map((sc) => ({ sc, ...counter(t, sc.id) })).filter((x) => x.shop);

export function townRules(id: TownId, w: Words): void {
  const t = TOWNS[id];
  const all = moments(t);

  describe('at every moment', () => {
    it('a reply option said in English or Arabic is that reply option', () => {
      const wrong: string[] = [];
      const same = new Set<string>();
      const gift = { gift: { ja: 'GIFT', gloss: { en: 'the gift', ar: 'الهدية' } } };
      for (const m of all) {
        const chips = chipsOf(m);
        for (const c of chips)
          for (const l1 of ['en', 'ar'] as const) {
            const name = l1 === 'en' ? 'Sam' : 'سامي';
            const text = c[l1].replace('{name}', name).replace('{gift}', gift.gift.gloss[l1]);
            const got = read(t, m.where, text, { flags: c.when && 'flag' in c.when ? { [c.when.flag]: true } : {}, vars: gift });
            // (two options may mean the same)
            const right = chips.filter((x) => x[l1] === c[l1]).map((x) => x.ja.replace('{name}', `{${name}}`).replace('{gift}', '{GIFT}'));
            if (got === 'ja') same.add(text);
            else if (!right.includes(got.replace(/^~ /, ''))) wrong.push(`${m.where}: ${text} → ${got}`);
          }
      }
      expect(wrong).toEqual([]);
      expect([...same].sort()).toEqual([...w.same].sort());
    });

    it('a reply option that names a thing orders it, and is no yes or no', () => {
      const about = new Set<string>();
      for (const m of all)
        for (const c of chipsOf(m)) {
          const text = plain(c.ja).replace('{name}', 'Sam').replace('{gift}', 'GIFT');
          const thing = matchNodeIntent({ ...m.node, intents: m.node.intents.filter((i) => i.slotRequired) }, text, t.lang);
          const hit = matchNodeIntent(m.node, text, t.lang);
          if (thing && hit && hit.intent.slot !== thing.intent.slot) about.add(text);
        }
      expect([...about].sort()).toEqual([...w.about].sort());
    });

    it('a question that can be answered with yes or no understands both', () => {
      const deaf: string[] = [];
      let asked = 0;
      for (const m of all)
        for (const v of m.node.say) {
          const question = (v.line.en.match(/[^.!?]+\?/g) ?? []).at(-1);
          if (!question || /\b(?:what|which|who|whose|where|when|why|how|or|in Arabic)\b/i.test(question)) continue;
          const when = v.when && 'flag' in v.when ? { [v.when.flag]: true } : {};
          for (const text of [w.yes, w.no]) {
            asked++;
            const { s } = at(t, m.where, {}, { flags: when });
            if (tell(s, text).character.kind === 'fallback') deaf.push(`${m.where}: ${question.trim()} ${text}`);
          }
        }
      expect(deaf).toEqual([]);
      expect(asked).toBeGreaterThan(150);
    });

    it('who does not understand gets the sentence again, and has answered nothing', () => {
      const taken: string[] = [];
      for (const m of all)
        for (const text of w.lost) {
          const x = at(t, m.where);
          const r = tell(x.s, text);
          if (r.ended || r.stepsDone.length || r.character.kind === 'fallback' || x.s.nodeId !== m.node.id) taken.push(`${m.where}: ${text} → ${r.character.line.written}`);
        }
      expect(taken).toEqual([]);
    });

    it('who understands gets the question once more, and is called Understood nowhere', () => {
      const wrong: string[] = [];
      for (const m of all) {
        for (const text of w.understood) {
          // (a friend who has explained a favour is glad to hear it)
          if (matchNodeIntent(m.node, text, t.lang)) continue;
          const x = at(t, m.where);
          const asked = lastLine(x.s).written;
          const r = tell(x.s, text);
          if (r.character.line.written !== asked) wrong.push(`${m.where}: ${text} → ${r.character.line.written}`);
        }
        for (const yes of m.node.intents.some((i) => i.capture) ? t.lang.yes : []) {
          const text = `${yes[0]!.toUpperCase()}${yes.slice(1)}.`;
          const hit = matchNodeIntent(m.node, text, t.lang);
          if (hit?.rawName || hit?.rawCountry) wrong.push(`${m.where}: ${text} is ${hit.rawName ?? hit.rawCountry}`);
        }
      }
      expect(wrong).toEqual([]);
    });
  });

  describe('the lines it puts English and Arabic into', () => {
    const speech = t.lang.say!.speech;
    it('are the language of the town, and understood where the thing is asked for', () => {
      const wrong: string[] = [];
      for (const [slot, options] of Object.entries(speech.options))
        for (const [option, line] of Object.entries(options)) {
          const asking = all.filter(({ node }) => node.intents.some((i) => i.slot === slot && (!i.slotOptions || i.slotOptions.includes(option))));
          const heard = asking.map(({ node }) => matchNodeIntent(node, line.ja, t.lang)).filter((h) => !!h);
          const right = heard.filter((h) => (h.intent.slot === slot && h.option?.id === option) || h.also?.some((a) => a.slot === slot && a.option.id === option));
          if (asking.length && (!right.length || right.length < heard.length)) wrong.push(`${slot}/${option}: ${line.ja} (${right.length} of ${heard.length})`);
          if (classifyInput(line.ja, t.lang).kind === 'l1') wrong.push(`not the language: ${line.ja}`);
        }
      expect(wrong).toEqual([]);
    });

    it('name every country', () => {
      const wrong: string[] = [];
      for (const c of COUNTRIES as Country[])
        for (const [line, heard] of [
          [speech.from(c), t.lang.captureCountry(speech.from(c))],
          [speech.to(c), t.lang.captureDestination?.(speech.to(c))],
        ] as const)
          if (!heard || classifyInput(line, t.lang).kind === 'l1') wrong.push(`${c.id}: ${line}`);
      expect(wrong).toEqual([]);
    });
  });

  describe('in every shop', () => {
    it('the first question hears everything that is sold, and a later one a second thing', () => {
      const deaf: string[] = [];
      for (const { sc, shop, kinds } of shops(t)) {
        const sold = kinds.filter((k) => k === shop!.itemSlot || shop!.several).flatMap((k) => (t.lang.slots[k] ?? []).filter((o) => shop!.itemMap[o.id]).map((o) => ({ slot: k, o })));
        for (const { o } of sold) {
          const x = at(t, `${sc.id}/${sc.start}`);
          if (tell(x.s, `${plain(o.ja)}, ${w.please}.`).character.kind === 'fallback') deaf.push(`${sc.id}/${sc.start}: ${o.ja}`);
        }
        const [first, ...others] = sold.filter((x) => x.slot === shop!.itemSlot);
        // (not where that very question is asked, with nothing in hand yet, and not at the round that is on the house)
        const later = all.filter((m) => m.sc === sc && m.node.id !== 'later' && !m.node.intents.some((i) => i.slot === shop!.itemSlot && i.next && !i.when));
        for (const { where } of later)
          for (const { o } of others) {
            const weighed = !!shop!.qtySlot && shop!.qtySlot !== 'qty';
            const x = at(t, where, { [first!.slot]: first!.o.id, ...(weighed ? { [shop!.qtySlot!]: 'one' } : {}) });
            const r = tell(x.s, `${plain(o.ja)}, ${w.please}.`);
            const basket = x.till.basket(x.slots()).map((b) => b.id);
            const one = shop!.itemMap[first!.o.id]!;
            const two = shop!.itemMap[o.id]!;
            // (「kaart」 is a card to write and one to pay with)
            if (one !== two && matchNodeIntent(all.find((m) => m.where === where)!.node, `${plain(o.ja)}, ${w.please}.`, t.lang)?.intent.slot === 'payMethod') continue;
            // on top of the first where both can be had, in its place elsewhere
            const right = basket.includes(two) && (one === two || basket.includes(one) === !!shop!.several);
            if (r.character.kind === 'fallback' || !right) deaf.push(`${where}: ${o.ja} → ${r.character.line.written} (${basket.join(' + ')})`);
          }
      }
      expect(deaf).toEqual([]);
    });

    it('everything that is sold can be ordered in English and in Arabic, one of it or two', () => {
      const plural = (s: string): string => (/s$/.test(s) ? s : /(?:sh|ch|x)$/.test(s) ? `${s}es` : /[^aeiou]y$/.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`);
      const wrong: string[] = [];
      for (const { sc } of shops(t))
        for (const [slot, option] of costLines(t, sc.id)) {
          const { en, ar } = t.lang.slots[slot]!.find((o) => o.id === option)!.keys;
          const names = (line: string): boolean =>
            Object.values(sc.nodes).some((n) => {
              const hit = matchNodeIntent(n, line, t.lang);
              return [...(hit?.option ? [`${hit.intent.slot}/${hit.option.id}`] : []), ...(hit?.also ?? []).map((a) => `${a.slot}/${a.option.id}`)].includes(`${slot}/${option}`);
            });
          for (const text of [`a ${en[0]} please`, `two ${plural(en[0]!)} please`, `can I have some ${plural(en[0]!)}?`, `${ar[0]} من فضلك`, `أريد ${ar[0]}`, `اثنين ${ar[0]}`]) {
            const got = read(t, `${sc.id}/${sc.start}`, text, { flags: { adult: true } });
            if (!names(got.replace(/^~ /, ''))) wrong.push(`${sc.id}: ${text} → ${got}`);
            // (a beer is put into the town's words for a grown-up only)
            const beer = Object.values(sc.nodes).some((n) => n.intents.some((i) => i.id === 'beer_minor' && i.slotOptions?.includes(option)));
            const minor = read(t, `${sc.id}/${sc.start}`, text, { flags: { minor: true } });
            if (names(minor.replace(/^~ /, '')) === beer) wrong.push(`${sc.id}, a minor: ${text} → ${minor}`);
          }
        }
      expect(wrong).toEqual([]);
    });

    it('「Anything else?」 is over with the bill, with 「that is all」 and with the money; 「how much is it?」 is told', () => {
      const stuck: string[] = [];
      let asked = 0;
      for (const { sc, shop } of shops(t))
        for (const { where, node } of all.filter((m) => m.sc === sc)) {
          const first = { [shop!.itemSlot]: t.lang.slots[shop!.itemSlot]!.find((o) => shop!.itemMap[o.id])!.id };
          if (!/anything else\?/i.test(lastLine(at(t, where, first).s).en)) continue;
          asked++;
          for (const text of [w.no, ...w.done, w.cash, w.card]) {
            const x = at(t, where, first);
            const r = tell(x.s, text);
            if (r.character.kind === 'fallback' || x.s.nodeId === node.id || r.ended) stuck.push(`${where}: ${text} → ${r.character.line.written}`);
          }
          for (const text of w.how) {
            const r = tell(at(t, where, first).s, text);
            if (!/\d/.test(r.character.line.written)) stuck.push(`${where}: ${text} → ${r.character.line.written}`);
          }
        }
      expect(stuck).toEqual([]);
      expect(asked).toBeGreaterThanOrEqual(2);
    });

    it('「…, that is all」 is an order, and the last one; on its own it is an answer, and no goodbye to what is in hand', () => {
      const wrong: string[] = [];
      for (const { sc, shop, kinds } of shops(t)) {
        const sold = kinds.filter((k) => k === shop!.itemSlot || shop!.several).flatMap((k) => (t.lang.slots[k] ?? []).filter((o) => shop!.itemMap[o.id]).map((o) => ({ slot: k, o })));
        const first = sold.find((x) => x.slot === shop!.itemSlot)!;
        const ids = (x: ReturnType<typeof at>): string[] => x.till.basket(x.slots()).map((b) => b.id);
        const asksMore = (x: ReturnType<typeof at>): boolean => !x.s.ended && /anything else\?|what .*(?:eat|drink)\?|(?:with|to go with) (?:it|that)\?|as well\?/i.test(lastLine(x.s).en);
        // (the bill, and 「that is all」 in two ways)
        for (const done of w.done.slice(0, 3)) {
          for (const { o } of sold) {
            const x = at(t, `${sc.id}/${sc.start}`);
            const r = tell(x.s, `${plain(o.ja)}, ${done}`);
            if (r.character.kind === 'fallback' || !ids(x).includes(shop!.itemMap[o.id]!) || asksMore(x)) wrong.push(`${sc.id}/${sc.start}: ${o.ja}, ${done} → ${r.character.line.written} (${x.basket()})`);
            // in a breath of its own
            const y = at(t, `${sc.id}/${sc.start}`);
            tell(y.s, plain(o.ja));
            const then = tell(y.s, done);
            if (then.character.kind === 'fallback' || then.ended || !ids(y).includes(shop!.itemMap[o.id]!) || asksMore(y)) wrong.push(`${sc.id}/${sc.start}: ${o.ja} // ${done} → ${then.character.line.written} (${y.basket()})`);
          }
          for (const { where, node } of all.filter((m) => m.sc === sc && m.node.id !== sc.start)) {
            const x = at(t, where, { [first.slot]: first.o.id });
            const more = asksMore(x);
            const r = tell(x.s, done);
            // (the till and the farewell after it are an end as well)
            const gone = r.ended && !node.intents.some((i) => i.slot === 'payMethod' && i.next === x.s.nodeId);
            if (r.character.kind === 'fallback' || gone || /welcome/i.test(r.character.line.en) || (more && asksMore(x))) wrong.push(`${where}: ${done} → ${r.character.line.written}`);
            // (the last round in a pub is on the house)
            const second = more && shop!.several ? sold.find((y) => shop!.itemMap[y.o.id] !== shop!.itemMap[first.o.id] && node.intents.some((i) => i.slot === y.slot && !i.forget)) : undefined;
            if (!second) continue;
            const y = at(t, where, { [first.slot]: first.o.id });
            const both = tell(y.s, `${plain(second.o.ja)}, ${done}`);
            if (both.character.kind === 'fallback' || !ids(y).includes(shop!.itemMap[first.o.id]!) || !ids(y).includes(shop!.itemMap[second.o.id]!) || asksMore(y)) wrong.push(`${where}: ${second.o.ja}, ${done} → ${both.character.line.written} (${y.basket()})`);
          }
        }
      }
      expect(wrong).toEqual([]);
    });

    it('the till says its price once more, and a yes will do where it takes only the one kind of money', () => {
      const wrong: string[] = [];
      for (const { sc, shop } of shops(t)) {
        const till = all.find((m) => m.sc === sc && m.node.intents.some((i) => i.slot === 'payMethod'));
        if (!till) continue;
        const first = { [shop!.itemSlot]: t.lang.slots[shop!.itemSlot]!.find((o) => shop!.itemMap[o.id])!.id };
        for (const text of w.how) {
          const x = at(t, till.where, first);
          const r = tell(x.s, text);
          const price = /\d[\d,.]*/.exec(lastLine(at(t, till.where, first).s).written)?.[0];
          if (!price || !r.character.line.written.includes(price) || x.s.nodeId !== till.node.id) wrong.push(`${till.where}: ${text} → ${r.character.line.written}`);
        }
        for (const [flag, refused, pays] of [
          ['cashOnly', w.card, 'cash'],
          ['pinOnly', w.cash, 'card'],
        ] as const) {
          if (!till.node.intents.some((i) => i.when && 'flag' in i.when && i.when.flag === flag)) continue;
          const x = at(t, till.where, first, { flags: { [flag]: true } });
          const no = tell(x.s, refused);
          const ok = no.ended ? null : tell(x.s, w.yes);
          if (no.ended || !ok?.ended || x.slots().payMethod !== pays) wrong.push(`${till.where} ${flag}: ${refused} → ${no.character.line.written} → ${w.yes} → ${ok?.character.line.written}`);
        }
      }
      expect(wrong).toEqual([]);
    });
  });

  describe('a price', () => {
    it('is asked in English and Arabic as well', () => {
      const wrong: string[] = [];
      for (const { sc } of shops(t))
        for (const { where } of all.filter((m) => m.sc === sc))
          for (const [, , line] of costLines(t, sc.id)) for (const l1 of ['en', 'ar'] as const) if (read(t, where, line[l1]) !== line.ja) wrong.push(`${where}: ${line[l1]} → ${read(t, where, line[l1])}`);
      expect(wrong).toEqual([]);
    });

    it('is told for everything that is sold and orders nothing; it is heard again, and the next one is asked', () => {
      const wrong: string[] = [];
      for (const { sc, shop } of shops(t)) {
        const costs = costLines(t, sc.id);
        for (const { where, node } of all.filter((m) => m.sc === sc))
          for (const [i, [slot, option, line]] of costs.entries()) {
            // something else is in hand already, as it would be after the first question
            const other = node.id === sc.start ? undefined : costs.find((x) => x[0] === shop!.itemSlot && x[1] !== option);
            const x = at(t, where, other ? { [other[0]]: other[1] } : {}, { tags: true });
            const before = x.basket();
            const say = (text: string): string => tell(x.s, text).character.line.written;
            const first = say(line.ja);
            // (where the conversation tells the price itself: the ticket office, and the flea market that puts the thing on the table with it)
            if (!first.includes('<')) {
              if (!/\d|euro|рубл/.test(first)) wrong.push(`${where}: ${line.ja} → ${first}`);
              continue;
            }
            const again = say(w.again);
            const next = costs[(i + 1) % costs.length]!;
            const then = say(w.and(next[2].ja.replace(w.asks, '$1')));
            const ok = [first, again].every((a) => a.includes(`<${option}>`)) && (next[1] === option || then.includes(`<${next[1]}>`)) && x.basket() === before && x.s.nodeId === node.id;
            if (!ok) wrong.push(`${where}: ${line.ja} → ${first} → ${again} → ${then} (${x.basket()})`);
            void slot;
          }
      }
      expect(wrong).toEqual([]);
    });

    it('and then the thing is taken', () => {
      const wrong: string[] = [];
      for (const { sc } of shops(t))
        for (const [slot, option, line] of costLines(t, sc.id)) {
          const x = at(t, `${sc.id}/${sc.start}`);
          // (a kompot is asked about in its turn, whoever orders it first)
          const named = at(t, `${sc.id}/${sc.start}`);
          tell(named.s, `${plain(t.lang.slots[slot]!.find((o) => o.id === option)!.ja)}, ${w.please}.`);
          if (!named.basket()) continue;
          tell(x.s, line.ja);
          const r = tell(x.s, w.take);
          if (r.character.kind === 'fallback' || (x.slots()[slot] !== option && !x.basket())) wrong.push(`${sc.id}: ${line.ja} ${w.take} → ${r.character.line.written} (${x.basket()})`);
        }
      expect(wrong).toEqual([]);
    });
  });

  it('a talk that fails ends in the language of the town', () => {
    for (const sc of t.scenarios) {
      const { s } = at(t, `${sc.id}/${sc.start}`);
      let last = '';
      for (let i = 0; i < 12 && !s.ended; i++) last = tell(s, 'xyzzy plugh').character.line.written;
      expect(s.ended, sc.id).toBe(true);
      expect(last, sc.id).not.toMatch(/[぀-ヿ一-鿿]/);
    }
  });
}
