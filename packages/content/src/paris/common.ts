// What Paris's shop conversations share (French step 1): how you pay (par carte, by card, or en espèces, cash; a cash-only market stall
// refuses the card kindly), the end of a sale and the end when the money is not there. French markup: spaced words, an elided word
// written onto the next (l’addition, s’il) and split off by the tokenizer, and a space before ? ! : ; as France prints them.
import type { IntentDef, Line, SceneNode } from '../types';
import { L, S, node, say } from '../tokyo/dsl';

export const PAY_CHIPS_FR = [S('Par carte, s’il vous plaît.', 'By card, please.', 'بالبطاقة من فضلك.'), S('En espèces.', 'In cash.', 'نقدًا.')];

/**
 * Card or cash (the slot `payMethod`, read by the game's charge); 「Voilà」 or 「Tenez」 with the money in your hand is cash. With the flag
 * `cashOnly` (a market stall) a card is refused kindly and the conversation stays for the cash.
 */
export const payIntentsFr = (next: string): IntentDef[] => [
  { id: 'pay_card', slot: 'payMethod', slotOptions: ['card'], slotRequired: true, next },
  { id: 'pay_cash', slot: 'payMethod', slotOptions: ['cash'], slotRequired: true, next },
  {
    id: 'card_refused',
    when: { flag: 'cashOnly' },
    slot: 'payMethod',
    slotOptions: ['card'],
    slotRequired: true,
    stay: true,
    boost: 20,
    reply: L('Ah non, ici, c’est seulement en espèces.', 'Oh no, it’s cash only here.', 'آه لا، هنا الدفع نقدًا فقط.'),
  },
  { id: 'pay_ok', any: ['voilà', 'voici', 'tenez', 'tiens'], next },
];

/** the line that asks for the money: with the total when the game prices the sale (`priced`), without it otherwise */
export const askToPayFr = (): SceneNode['say'] => [
  say(L('Ça fait {total}. Par carte ou en espèces ?', 'That’s {total}. Card or cash?', 'المجموع {total}. بالبطاقة أم نقدًا؟'), { flag: 'priced' }),
  say(L('Par carte ou en espèces ?', 'Card or cash?', 'بالبطاقة أم نقدًا؟')),
];

/** the sale: the game charges on entering; short of money, `short` instead */
export const saleDoneFr = (line: Line): SceneNode =>
  node({ id: 'bye', end: true, emotion: 'happy', step: 'pay', econ: 'charge', onShort: 'short', say: [say(line)], intents: [] });

export const shortOfMoneyFr = (line = L('Oh, il manque un peu. Ce n’est pas grave, une autre fois !', 'Oh, it’s a little short. Never mind, another time!', 'أوه، المبلغ ناقص قليلًا. لا بأس، في مرة أخرى!')): SceneNode =>
  node({ id: 'short', end: true, say: [say(line)], intents: [] });
