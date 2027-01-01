// What Moscow's shop conversations share (Russian step 1): how you pay (картой, by card, or наличными, cash; a cash-only kiosk refuses the
// card kindly), the end of a sale and the end when the money is not there. The staff ask 「С вас …」 (you owe …), as Moscow's tills do.
import type { IntentDef, Line, SceneNode } from '../types';
import { L, S, node, say } from '../tokyo/dsl';

export const PAY_CHIPS_RU = [S('Картой, пожалуйста.', 'By card, please.', 'بالبطاقة من فضلك.'), S('Наличными.', 'In cash.', 'نقدًا.')];

/** 「nothing else」 in answer to a shop's question; a question about a thing, which is no order for it (townshops.ts `saidEarly`) */
export const ENOUGH_RU = ['нет', 'ничего', 'все', 'больше ничего', 'это все', 'не надо', 'только'];
export const QUESTIONS_RU = ['что такое', 'что это', 'сколько', 'почем'];
/** who asks for the bill wants nothing else */
export const BILL_RU = ['счет', 'рассчитайте', 'посчитайте', 'оплатить', 'заплатить', 'сколько с меня', 'сколько всего', 'сколько это стоит', 'сколько стоит все', 'сколько я долж'];

/**
 * Card or cash (the slot `payMethod`, read by the game's charge); 「Вот, пожалуйста」 with the money in your hand is cash. With the flag
 * `cashOnly` a card is refused kindly and the conversation stays for the cash.
 */
export const payIntentsRu = (next: string): IntentDef[] => [
  { id: 'pay_card', slot: 'payMethod', slotOptions: ['card'], slotRequired: true, next },
  { id: 'pay_cash', slot: 'payMethod', slotOptions: ['cash'], slotRequired: true, next },
  {
    id: 'card_refused',
    when: { flag: 'cashOnly' },
    slot: 'payMethod',
    slotOptions: ['card'],
    slotRequired: true,
    forget: true,
    stay: true,
    boost: 20,
    reply: L('Извините, только наличные.', 'Sorry, cash only.', 'آسف، نقدًا فقط.'),
  },
  { id: 'cash_then', when: { flag: 'cashOnly' }, plainYes: true, gives: { payMethod: 'cash' }, next },
  { id: 'pay_ok', any: ['вот', 'держите'], next },
];

/** the line that asks for the money: with the total when the game prices the sale (`priced`), without it otherwise */
export const askToPayRu = (): SceneNode['say'] => [
  say(L('С вас {total}. Картой или наличными?', 'That’s {total}. Card or cash?', 'المجموع {total}. بالبطاقة أم نقدًا؟'), { flag: 'priced' }),
  say(L('Картой или наличными?', 'Card or cash?', 'بالبطاقة أم نقدًا؟')),
];

/** the sale: the game charges on entering; short of money, `short` instead */
export const saleDoneRu = (line: Line): SceneNode =>
  node({ id: 'bye', end: true, emotion: 'happy', step: 'pay', econ: 'charge', onShort: 'short', say: [say(line)], intents: [] });

export const shortOfMoneyRu = (line = L('Ой, не хватает. Ничего страшного, в другой раз!', 'Oh, that’s not enough. Never mind, another time!', 'أوه، هذا لا يكفي. لا بأس، في مرة أخرى!')): SceneNode =>
  node({ id: 'short', end: true, say: [say(line)], intents: [] });
