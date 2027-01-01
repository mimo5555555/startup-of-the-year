import type { IntentDef, Line, SayVariant, SceneNode, Suggestion } from '../types';

// ---------- authoring helpers ----------
export const L = (ja: string, en: string, ar: string, tts?: string): Line => ({ ja, en, ar, tts });
export const S = (ja: string, en: string, ar: string): Suggestion => ({ ja, en, ar });
export const say = (line: Line, when?: SayVariant['when']): SayVariant => ({ line, when });
export const node = (n: SceneNode): SceneNode => n;
export const asRecord = (nodes: SceneNode[]) => Object.fromEntries(nodes.map((n) => [n.id, n]));
/** the name alone (「Sam.」), beside the intent that hears 「My name is Sam」 */
export const nameAlone = (next: string, step?: string): IntentDef => ({ id: 'name_alone', capture: 'name', captureRequired: true, next, ...(step ? { step } : {}) });
/** a no, with what the character says to it: the question stays open */
export const butNo = (any: string[], reply: Line): IntentDef => ({ id: 'no', any, stay: true, reply });
/** 「いいえ」 to a question that has only its yes among the reply options: on to a moment there is already, or a line she has already */
export const iie = (to: Pick<IntentDef, 'next' | 'stay' | 'reply' | 'step' | 'gives' | 'when'>): IntentDef => ({ id: 'no', any: ['いいえ', 'ううん'], ...to });

export const REPEAT_S = S('もう一度|お願いします。', 'One more time, please.', 'مرة أخرى من فضلك.');
export const PAY_ANY = ['げんきん', '現金', 'かーど', 'カード', 'どうぞ', 'はい', 'おねがい', 'くれじっと'];
