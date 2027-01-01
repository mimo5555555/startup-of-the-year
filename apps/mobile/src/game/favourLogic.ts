// The favour of the day on the screens (docs/GAME_DESIGN.md §11.7; the rules are in packages/game/src/favours.ts): the row in the friend's Talk list,
// the card in Quests, what the debrief says after one of its conversations or its shopping, and the word on the street in the morning. Pure functions
// over the pack and the game state. What the friend needs is for the player to find out by listening: until then the screens say only who asks.
import type { Character } from '@lw/content';
import { favourNow, nextBestGoals, type DerivedEvent, type GamePack, type GameState, type GameView, type Gloss, type NextGoal } from '@lw/game';
import { displayName, scenarioById } from '../content';
import type { UiLang } from '../i18n';
import type { OptionRow } from './worldSync';

export const FAVOUR_ROW_ID = 'favour';

/** A friend by the first name, as the goals say it: 「Lucía」, not 「Lucía García」. */
export const firstName = (c: Character, lang: UiLang): string => displayName(c, lang).split(' ')[0]!;

/** The row in the friend's list: the favour can be asked for, or handed over. While the shopping is still to be done it is locked, and says what to buy. */
export function favourRow(pack: GamePack, state: GameState, characterId: string): OptionRow | null {
  const now = favourNow(pack, state);
  if (!now || now.def.friend !== characterId) return null;
  const scenarioId = now.scenario ?? now.def.asks;
  const label = scenarioById(scenarioId)?.title;
  return label ? { it: { id: FAVOUR_ROW_ID, kind: 'scenario', scenarioId, label }, lock: now.scenario ? null : { note: now.def.buy } } : null;
}

/** The goal of the favour that is open now, with the person to walk to: the friend, or while the shopping is to be done the shopkeeper. */
export const favourGoal = (pack: GamePack, state: GameState, view: GameView): NextGoal | null => nextBestGoals(pack, state, view).find((g) => g.kind === 'favour') ?? null;

export interface FavourCardData {
  friend: string;
  steps: Array<{ id: string; text: Gloss; done: boolean }>;
  /** whom to walk to now; null when today's favour is done, or the shop has nobody in it */
  to: string | null;
  done: boolean;
  /** favours done in all */
  total: number;
}

/** The card in Quests: the favour's steps as far as the player knows them; null without one (a town or a chapter that has none yet). */
export function favourCard(pack: GamePack, state: GameState, view: GameView): FavourCardData | null {
  const f = state.favour;
  const def = f && pack.favours?.list.find((x) => x.id === f.id);
  if (!f || !def) return null;
  const steps = [
    { id: 'ask', text: pack.favours!.ask[def.friend]!, done: f.step > 0 },
    ...(f.step > 0 ? [{ id: 'buy', text: def.buy, done: f.step > 1 }] : []),
    // (it says what it cost: the player hears that at the till first)
    ...(f.step > 1 ? [{ id: 'bring', text: def.bring, done: f.step > 2 }] : []),
  ];
  const done = f.step === 3;
  return { friend: def.friend, steps, to: done ? null : (favourGoal(pack, state, view)?.pin?.friend ?? null), done, total: f.done };
}

export type FavourNews = { t: 'next'; friend: string } | { t: 'done'; friend: string; paid: number; treat: boolean };

/** What a debrief says about the favour: it went on in this conversation (promised, or bought), or it is done. */
export function favourNews(pack: GamePack, derived: readonly DerivedEvent[]): FavourNews | null {
  for (const e of [...derived].reverse()) {
    if (e.t === 'favour_done') return { t: 'done', friend: e.friendId, paid: e.paid, treat: e.treat };
    if (e.t === 'favour_step') {
      const friend = pack.favours?.list.find((x) => x.id === e.id)?.friend;
      return friend ? { t: 'next', friend } : null;
    }
  }
  return null;
}

/** The friend who needs something from today on: this event has drawn a new favour. */
export function favourDrawn(pack: GamePack, before: GameState, after: GameState): string | null {
  const now = favourNow(pack, after);
  if (!now || now.step !== 0) return null;
  return before.favour?.id === after.favour!.id && before.favour.day === after.favour!.day ? null : now.def.friend;
}
