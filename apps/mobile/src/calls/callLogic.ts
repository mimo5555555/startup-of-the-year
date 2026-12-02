// AI calls, the parts without React: the request of a turn, the words of a line with the meanings the character gave (a word the app's
// dictionary does not know gets the call's own gloss), and what a finished call is worth.
import type { Token } from '@lw/content';
import { CALL_TOPICS, type CallLevel, type CallLine, type CallMode, type CallReply } from '../../../../api/_lib/callcore';
import type { Profile } from '../store';
import { segmentFree, TARGET, type Target } from '../target';
import type { CallTurnRequest } from './callClient';
import type { PartnerView } from './partners';

export const CALL_LEVEL_IDS: readonly CallLevel[] = ['A1', 'A2', 'B1', 'B2'];
export const topicsFor = (mode: CallMode): string[] => CALL_TOPICS.filter((t) => t.mode === mode).map((t) => t.id);

/** kids are not offered AI calls; teens are, and the character is told to keep it suitable for a young person */
export const callsAllowed = (age: Profile['age'] | undefined): boolean => age !== 'kids';

export function turnRequest(o: {
  target?: Target;
  ui: 'en' | 'ar';
  level: CallLevel;
  topic: string;
  partner: PartnerView;
  profile: Pick<Profile, 'name' | 'topics' | 'age'> | null;
  memory: string[];
  history: CallLine[];
  end?: boolean;
}): CallTurnRequest {
  return {
    lang: o.target ?? TARGET,
    ui: o.ui,
    level: o.level,
    topic: o.topic,
    partner: { ...o.partner.persona },
    learner: { name: (o.profile?.name ?? '').slice(0, 40), interests: (o.profile?.topics ?? []).slice(0, 8), minor: o.profile?.age === 'teens' || o.profile?.age === 'kids' },
    memory: o.memory.slice(-8),
    history: o.history,
    ...(o.end ? { end: true } : {}),
  };
}

const fold = (s: string) => s.normalize('NFKC').toLocaleLowerCase().replace(/[.,!?¡¿;:«»"“”„()…]/g, '').trim();

/** The tokens of a line the character said, each word the dictionary lacks glossed from the call's glossary when it is there. */
export function callTokens(text: string, glossary: CallReply['glossary']): Token[] {
  const meanings = new Map(glossary.map((g) => [fold(g.word), g.meaning]));
  return segmentFree(text).map((t) => {
    if (t.punct || t.gloss) return t;
    const m = meanings.get(fold(t.s));
    return m ? { ...t, raw: false, gloss: { en: m, ar: m } } : t;
  });
}

/** XP for a call: three for each thing the learner said, up to thirty */
export const callXp = (learnerTurns: number): number => Math.min(30, Math.max(0, learnerTurns) * 3);

/** The words of the whole call worth keeping: every glossary entry once, the first meaning wins. */
export function callWords(replies: CallReply[]): Array<{ word: string; meaning: string }> {
  const seen = new Set<string>();
  const out: Array<{ word: string; meaning: string }> = [];
  for (const r of replies)
    for (const g of r.glossary) {
      const k = fold(g.word);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(g);
    }
  return out.slice(0, 20);
}
