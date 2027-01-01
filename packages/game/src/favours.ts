// The favour of the day (docs/GAME_DESIGN.md §11.7): in a town with `GamePack.favours`, one friend a day needs something from a shop. The friend asks
// (step 0), the player has promised it (1), has bought it by talking (2), hands it over and says what it cost (3): the friend pays it back with a
// little on top, and is closer to the player. The story comes first; when it is over, this is what the goal card leads to, day after day.
//   - A promise never runs out: a favour that was promised or bought stays until it is handed over. One nobody has asked for by the end of the day
//     is replaced by the next day's.
//   - What was bought for a friend is the friend's from the moment it is paid for: it never lies in the player's own bag, so it cannot be given to
//     somebody else, and a ticket or a cough syrup (which the bag does not keep) works like a loaf of bread.
//   - The price is the shop's own: what the player hears at the till is what the player says to the friend.
import { BALANCE } from './balance';
import { applyFavour } from './friends';
import { consumeItem } from './inventory';
import { applyLedger, dayKey, LEDGER_IDS } from './ledger';
import { walletLimits } from './money';
import { isOpen } from './objectives';
import type { ConversationFacts, DerivedEvent, FavourDef, GamePack, GameState, Gloss, ReduceCtx, UiEffect } from './types';

/** What the conversations of a favour tell the game: the step of the promise, the step that settles it, and the intent of a player who wants nothing for it. */
export const FAVOUR_STEPS = { promise: 'promise', settle: 'settle' } as const;
export const FAVOUR_TREAT = 'treat';

export interface FavourNow {
  def: FavourDef;
  /** 0 to be asked for, 1 to be bought, 2 to be handed over */
  step: 0 | 1 | 2;
  /** the conversation with the friend that is open now; none while the shopping is still to be done */
  scenario: string | null;
}

const defOf = (pack: GamePack, id: string | undefined): FavourDef | undefined => pack.favours?.list.find((x) => x.id === id);

/** The favour that is open now, and how far it is; null without one, or when today's is done. */
export function favourNow(pack: GamePack, state: GameState): FavourNow | null {
  const f = state.favour;
  const def = f && f.step < 3 ? defOf(pack, f.id) : undefined;
  return def ? { def, step: f!.step as 0 | 1 | 2, scenario: f!.step === 0 ? def.asks : f!.step === 2 ? def.takes : null } : null;
}

/** What the goal card, the row in the Talk list and the Quests screen say about it. */
export const favourText = (pack: GamePack, now: FavourNow): Gloss => (now.step === 0 ? pack.favours!.ask[now.def.friend]! : now.step === 1 ? now.def.buy : now.def.bring);

/** A small stable number out of a text: the same day asks for the same favour, however often the game is opened. */
function hashOf(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * The day's favour: drawn once a day, from what a friend the player has met can ask for, in a shop that is open. Not one of the last ones, and from
 * somebody else than the last time when there is somebody else. Safe to call after every event.
 */
export function drawFavour(pack: GamePack, state: GameState): GameState {
  const { favours } = pack;
  if (!favours || state.chapter.n < favours.fromChapter) return state;
  const day = state.clock.dayIndex;
  const f = state.favour;
  if (f && defOf(pack, f.id) && (f.day === day || f.step === 1 || f.step === 2)) return state;
  const ready = favours.list.filter((x) => {
    const shop = pack.menu.find((m) => m.id === x.item)?.shop;
    return !!shop && !!state.friends[x.friend]?.met && isOpen(pack, state, 'shop', shop);
  });
  if (ready.length === 0) return state;
  const recent = f?.recent ?? [];
  const lately = new Set(recent.slice(0, Math.floor(favours.list.length / 2)));
  const last = defOf(pack, recent[0])?.friend;
  const narrow = (list: FavourDef[], keep: (x: FavourDef) => boolean): FavourDef[] => (list.some(keep) ? list.filter(keep) : list);
  const from = narrow(narrow(ready, (x) => !lately.has(x.id)), (x) => x.friend !== last);
  const done = f?.done ?? 0;
  const pick = from[hashOf(`${pack.id}:${day}:${done}`) % from.length]!;
  return { ...state, favour: { day, id: pick.id, step: 0, done, recent: [pick.id, ...recent.filter((id) => id !== pick.id)].slice(0, favours.list.length) } };
}

interface FavourResult {
  state: GameState;
  derived: DerivedEvent[];
  effects: UiEffect[];
}

/** Something was bought: is it what a friend is waiting for? Then it is theirs (and leaves the bag, where the shop has just put it). */
export function favourBought(pack: GamePack, state: GameState, itemId: string): FavourResult {
  const now = favourNow(pack, state);
  if (!now || now.step !== 1 || now.def.item !== itemId) return { state, derived: [], effects: [] };
  return { state: { ...consumeItem(state, itemId).state, favour: { ...state.favour!, step: 2 } }, derived: [{ t: 'favour_step', id: now.def.id, step: 2 }], effects: [] };
}

/** A favour's conversation is over: the promise, or the hand-over with the friend's money and the hearts. */
export function favourTalk(state: GameState, facts: ConversationFacts, ctx: ReduceCtx): FavourResult {
  const { pack } = ctx;
  const now = favourNow(pack, state);
  const same = { state, derived: [], effects: [] };
  if (!now || facts.abandoned || facts.scenarioId !== now.scenario) return same;
  const did = (step: string): boolean => facts.turns.some((t) => t.stepIds.includes(step));
  if (now.step === 0 && did(FAVOUR_STEPS.promise)) {
    // one in the bag already will do
    const have = consumeItem(state, now.def.item);
    const step = have.ok ? 2 : 1;
    return { ...same, state: { ...have.state, favour: { ...state.favour!, step } }, derived: [{ t: 'favour_step', id: now.def.id, step }] };
  }
  if (now.step !== 2 || !did(FAVOUR_STEPS.settle)) return same;
  const treat = facts.turns.some((t) => t.intentId === FAVOUR_TREAT);
  const derived: DerivedEvent[] = [];
  let next: GameState = { ...state, favour: { ...state.favour!, day: state.clock.dayIndex, step: 3, done: state.favour!.done + 1 } };
  const price = pack.menu.find((m) => m.id === now.def.item)?.price ?? 0;
  const amount = treat ? 0 : price + pack.favours!.tip;
  if (amount > 0) {
    const cash = next.wallet.cash;
    const r = applyLedger(next, { id: LEDGER_IDS.favour(dayKey(state.clock.dayIndex), now.def.id), at: ctx.now, kind: 'favour', delta: amount, pocket: 'cash', ref: now.def.id }, walletLimits(next, pack));
    next = r.state;
    if (r.applied) derived.push({ t: 'wallet_changed', delta: next.wallet.cash - cash, balance: next.wallet.cash, kind: 'favour' });
  }
  derived.push({ t: 'favour_done', id: now.def.id, friendId: now.def.friend, paid: next.wallet.cash - state.wallet.cash, treat });
  const hearts = applyFavour(next, now.def.friend, treat ? BALANCE.ap.favour.treat : BALANCE.ap.favour.done, ctx);
  return { state: hearts.state, derived: [...derived, ...hearts.derived], effects: hearts.effects };
}
