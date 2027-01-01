// What a player says to the people of the four towns of Europe, in whatever words: in English or Arabic (packages/engine/src/sayit.ts) and in the
// town's own language (dialogue.ts, matching.ts). What the tests of the towns share: a counter as the app keeps it, a session at any moment of any
// conversation, and the two kinds of transcript the tests are written in. One test file a town (madrid-say.test.ts and its sisters), so that they
// run side by side.
import * as content from '@lw/content';
import type { Character, L1, Line, Scenario, SceneNode, SlotOption, Vars } from '@lw/content';
import { ConversationSession, DE, ES, NL, RU, classifyInput, type SessionGameHooks, type SubmitResult, type TargetLanguage, type Turn } from '../src';

export type TownId = 'es' | 'nl' | 'de' | 'ru';
interface Shop {
  itemSlot: string;
  extraSlots?: string[];
  qtySlot?: string;
  several?: boolean;
  itemMap: Record<string, string>;
}
interface Pack {
  items: Array<{ id: string; price: number }>;
  menu: Array<{ id: string; price: number }>;
  scenarioMeta: Array<{ id: string; register?: 'polite' | 'casual'; shop?: Shop }>;
}
export interface Town {
  id: TownId;
  lang: TargetLanguage;
  scenarios: Scenario[];
  characters: Character[];
  pack: Pack;
}
const c = content as unknown as Record<string, never>;
const town = (id: TownId, lang: TargetLanguage, name: string): Town => ({
  id,
  lang,
  scenarios: c[`${name}_SCENARIOS`] as Scenario[],
  characters: c[`${name}_CHARACTERS`] as Character[],
  pack: c[`${name}_PACK`] as Pack,
});
export const TOWNS: Record<TownId, Town> = { es: town('es', ES, 'MADRID'), nl: town('nl', NL, 'AMSTERDAM'), de: town('de', DE, 'BERLIN'), ru: town('ru', RU, 'MOSCOW') };

/** the session's own ways to put something in hand and to stand at a moment of the conversation */
interface Inside {
  setSlot(slot: string, option: SlotOption | undefined): void;
  refreshVars(): void;
  enter(node: string, steps: string[]): Turn;
  lastSay(): { line: { written: string; en: string } } | undefined;
  slotIds: Record<string, string>;
}
const inside = (s: ConversationSession): Inside => s as unknown as Inside;

const QTY: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
type Slots = Record<string, string>;
export interface Thing {
  id: string;
  qty: number;
}
const money = (cents: number, tag = ''): Vars[string] => ({ ja: `${(cents / 100).toFixed(2).replace('.', ',')}€${tag}`, raw: true });

/** A counter without the wallet: what is in hand, what was put aside for it, what it costs (apps/mobile/src/game/convoHooks.ts). `tags` names what a price is of. */
export function counter(t: Town, scenarioId: string, tags = false) {
  const shop = t.pack.scenarioMeta.find((m) => m.id === scenarioId)?.shop;
  const aside: Thing[] = [];
  const price = (id: string): number => (t.pack.items.find((i) => i.id === id) ?? t.pack.menu.find((i) => i.id === id))?.price ?? 0;
  const kinds = shop ? [shop.itemSlot, ...(shop.extraSlots ?? [])].filter(Boolean) : [];
  const sold = (slots: Slots, slot: string): string | undefined => shop?.itemMap[slots[slot] ?? ''];
  const amountOf = (slots: Slots, slot: string): number => (slot === shop?.itemSlot ? (QTY[slots[shop.qtySlot ?? ''] ?? 'one'] ?? 1) : 1);
  const basket = (slots: Slots): Thing[] => {
    const all = kinds.filter((k) => sold(slots, k)).map((k) => ({ id: sold(slots, k)!, qty: amountOf(slots, k) }));
    for (const a of aside) {
      const same = all.find((x) => x.id === a.id);
      if (same) same.qty += a.qty;
      else all.push({ ...a });
    }
    return all;
  };
  const sum = (things: Thing[]): number => things.reduce((n, x) => n + price(x.id) * x.qty, 0);
  const hooks: SessionGameHooks = {
    vars: (slots): Vars => {
      const things = basket(slots ?? {});
      return things.length ? { total: money(sum(things)), price: money(sum(things)) } : {};
    },
    charge: () => ({ ok: true }),
    priceOf: (asked, chosen) => {
      const qtySlot = shop?.qtySlot;
      const amount = qtySlot ? asked[qtySlot] : undefined;
      const named = kinds.filter((k) => sold(asked, k));
      const inHand = shop ? sold(chosen, shop.itemSlot) : undefined;
      const things: Thing[] = named.length
        ? named.map((k) => ({ id: sold(asked, k)!, qty: k === shop!.itemSlot ? (QTY[amount ?? 'one'] ?? 1) : 1 }))
        : amount && inHand
          ? [{ id: inHand, qty: QTY[amount] ?? 1 }]
          : Object.keys(asked).length
            ? []
            : basket(chosen);
      if (!things.length) return null;
      const weighed = qtySlot && qtySlot !== 'qty' && !amount && things.length === 1 && (named.length ? named[0] === shop!.itemSlot : inHand && !chosen[qtySlot]);
      return { price: money(sum(things), tags ? named.map((k) => `<${asked[k]}>`).join('') : ''), ...(weighed ? { per: { slot: qtySlot, option: 'one' } } : {}) };
    },
    another: (slot, slots) => {
      const id = sold(slots, slot);
      const amount = slot === shop?.itemSlot ? shop.qtySlot : undefined;
      if (!shop?.several || !id || (amount && amount !== 'qty' && !slots[amount])) return [];
      aside.push({ id, qty: amountOf(slots, slot) });
      return amount ? [amount] : [];
    },
  };
  return { shop, hooks, basket, kinds };
}

export const scenarioOf = (t: Town, id: string): Scenario => {
  const sc = t.scenarios.find((s) => s.id === id);
  if (!sc) throw new Error(`no conversation ${id}`);
  return sc;
};
export const nodeOf = (t: Town, where: string): { sc: Scenario; node: SceneNode } => {
  const [id, node] = where.split('/') as [string, string];
  const sc = scenarioOf(t, id);
  if (!sc.nodes[node]) throw new Error(`no moment ${where}`);
  return { sc, node: sc.nodes[node]! };
};

/** A session at one moment of a conversation, with something in hand: `mad_bar/food`, `{ bar: 'cafe' }`. */
export function at(t: Town, where: string, have: Slots = {}, opts: { tags?: boolean; flags?: Record<string, boolean>; l1?: L1 } = {}) {
  const { sc, node } = nodeOf(t, where);
  const till = counter(t, sc.id, opts.tags);
  const s = new ConversationSession({
    scenario: sc,
    language: t.lang,
    character: t.characters.find((x) => x.id === sc.characterId)!,
    l1: opts.l1 ?? 'en',
    topics: [],
    flags: { priced: true, adult: true, ...opts.flags },
    profileName: 'Sam',
    game: till.hooks,
  });
  s.start();
  for (const [slot, id] of Object.entries(have)) {
    const option = t.lang.slots[slot]?.find((o) => o.id === id);
    if (!option) throw new Error(`no ${slot} ${id}`);
    inside(s).setSlot(slot, option);
  }
  inside(s).refreshVars();
  inside(s).enter(node.id, []);
  return { s, till, slots: (): Slots => inside(s).slotIds, basket: (): string => till.basket(inside(s).slotIds).map((x) => `${x.qty}×${x.id}`).join(' + ') };
}
/** the sentence on the table */
export const lastLine = (s: ConversationSession): { written: string; en: string } => inside(s).lastSay()!.line;
/** in the town's language, as it is typed */
export const tell = (s: ConversationSession, text: string): SubmitResult => s.submit({ text, mode: 'typed_ja' });

const people = (sc: Scenario, node: SceneNode, t: Town): boolean => (node.register ? node.register === 'polite' : !!t.lang.say?.polite(sc.id));
/** what English or Arabic becomes at a moment: the line with the name in braces, 「~」 before it when it is only the closest one, 「—」 when there is none, 「ja」 for a text that is the town's language */
export function read(t: Town, where: string, text: string, { flags = {}, vars = {}, priced = false }: { flags?: Record<string, boolean>; vars?: Vars; priced?: boolean } = {}): string {
  const { sc, node } = nodeOf(t, where);
  const input = classifyInput(text, t.lang, { scenario: sc, nodeId: node.id, flags, polite: people(sc, node, t), vars, priced });
  if (input.kind !== 'l1') return 'ja';
  const tr = input.translation;
  if (!tr) return '—';
  const line = tr.ja.replace(/\{(\w+)\}/g, (all, k: string) => (tr.vars?.[k] ? `{${tr.vars[k]!.ja}}` : all));
  return tr.exact ? line : `~ ${line}`;
}

/** One turn of a talk as the tests write it: what the character says | where the conversation is | what is in the basket */
export const turn = (r: SubmitResult, s: ConversationSession, basket: string): string => [r.character.line.written, s.ended ? 'end' : s.nodeId, basket].filter(Boolean).join(' | ');

interface Block {
  title: string;
  where: string;
  have: Slots;
  flags: Record<string, boolean>;
  lines: Array<[said: string, heard: string]>;
}
/** Blocks with a blank line between them. The first line is the moment, with what is in hand and the flags (`mad_bar/food bar=cafe !adult`), the others are 「said → heard」. */
export const blocks = (text: string): Block[] =>
  text
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const [title, ...lines] = block.split('\n').map((l) => l.trim());
      const [where, ...more] = title!.split(/\s+/);
      return {
        title: title!,
        where: where!,
        have: Object.fromEntries(more.filter((m) => m.includes('=')).map((m) => m.split('=') as [string, string])),
        flags: Object.fromEntries(more.filter((m) => !m.includes('=')).map((m) => [m.replace('!', ''), !m.startsWith('!')])),
        lines: lines.map((l) => {
          const i = l.indexOf(' → ');
          if (i < 0) throw new Error(`no arrow: ${l}`);
          return [l.slice(0, i), l.slice(i + 3)];
        }),
      };
    });

/** every moment of the town at which the player can say something */
export const moments = (t: Town): Array<{ where: string; sc: Scenario; node: SceneNode }> =>
  t.scenarios.flatMap((sc) => Object.values(sc.nodes).filter((n) => !n.end && n.intents.length > 0).map((node) => ({ where: `${sc.id}/${node.id}`, sc, node })));

/** the lines that ask what something of the shop costs: [slot, option, line] */
export const costLines = (t: Town, scenarioId: string): Array<[string, string, Line]> => {
  const { shop, kinds } = counter(t, scenarioId);
  const costs = t.lang.say?.speech.costs ?? {};
  return kinds.flatMap((slot) => (t.lang.slots[slot] ?? []).filter((o) => shop!.itemMap[o.id] && costs[slot]?.[o.id]).map((o): [string, string, Line] => [slot, o.id, costs[slot]![o.id]!]));
};
