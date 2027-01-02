// Koko's answers: the app's side of /api/guide. A question typed in goes to the server when its AI is on (asked once per session); without
// it, offline, or when the answer does not come, Koko answers from what it knows by heart (guideLogic's questions), and says so kindly when
// it knows nothing about that. A question picked from the chips is always answered by heart: instant, and the same every time.
import { GUIDE_LIMITS, type GuideLine, type GuideRequest } from '../../../../api/_lib/guidecore';
import { ASK_CHIPS, faqAnswer, matchFaq, type FaqTopic } from './guideLogic';
import type { StringKey } from '../i18n';

export const GUIDE_API = '/api/guide';

export type GuideStatus = 'on' | 'off' | 'offline';

let status: Promise<GuideStatus> | null = null;

/** Is Koko's AI on? Asked once; an answer that is not the server's JSON (the dev build's page, a proxy) means off. */
export function guideStatus(fetchFn: typeof fetch = fetch): Promise<GuideStatus> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve('offline');
  let again = false;
  status ??= (async (): Promise<GuideStatus> => {
    try {
      const res = await fetchFn(GUIDE_API, { headers: { Accept: 'application/json' } });
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return 'off';
      const body = (await res.json()) as { enabled?: unknown; paused?: unknown };
      // on a break: off for this question, asked again with the next one
      if (body.paused === true) again = true;
      return body.enabled === true ? 'on' : 'off';
    } catch {
      again = true;
      return 'offline';
    }
  })();
  const p = status;
  // a failed check is tried again next time (the network may be back)
  void p.then(() => {
    if (again && status === p) status = null;
  });
  return p;
}
export const resetGuideStatus = () => {
  status = null;
};

/** One question to the server: Koko's answer, or null (off, busy, refused, offline, too slow). */
export async function askServer(req: GuideRequest, fetchFn: typeof fetch = fetch, timeoutMs = 25_000): Promise<string | null> {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  try {
    const res = await fetchFn(GUIDE_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req), ...(ctl ? { signal: ctl.signal } : {}) });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => ({}))) as { answer?: unknown };
    return typeof body.answer === 'string' && body.answer.trim() ? body.answer.trim() : null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface AskContext {
  ui: GuideRequest['ui'];
  lang: GuideRequest['lang'];
  goal?: string;
  goen: boolean;
  history: GuideLine[];
}

/** The questions Koko answers by heart here (Goen only where the pack has the shrine). */
export const topicsFor = (goen: boolean): FaqTopic[] => (Object.keys(TOPIC_ORDER) as FaqTopic[]).filter((t) => goen || t !== 'goen');
const TOPIC_ORDER: Record<FaqTopic, true> = { stuck: true, money: true, talk: true, friends: true, move: true, level: true, words: true, calls: true, goen: true, quests: true, settings: true, mic: true };

/** The chips offered under the sheet. */
export const chipsFor = (goen: boolean): FaqTopic[] => ASK_CHIPS.filter((t) => goen || t !== 'goen');

/** A typed question's answer: the server's when its AI is on and answers, else Koko's own by heart, else its kind "no idea". */
export async function answerQuestion(
  q: string,
  ctx: AskContext,
  t: (key: StringKey) => string,
  fetchFn: typeof fetch = fetch,
): Promise<{ text: string; source: 'ai' | 'faq' | 'none' }> {
  const question = q.trim().slice(0, GUIDE_LIMITS.q);
  if ((await guideStatus(fetchFn)) === 'on') {
    const history = ctx.history.slice(-GUIDE_LIMITS.history).map((l) => ({ who: l.who, text: l.text.slice(0, GUIDE_LIMITS.line) }));
    const answer = await askServer({ q: question, ui: ctx.ui, lang: ctx.lang, goal: ctx.goal?.slice(0, GUIDE_LIMITS.goal) || undefined, goen: ctx.goen, history }, fetchFn);
    if (answer) return { text: answer, source: 'ai' };
  }
  const topic = matchFaq(question, topicsFor(ctx.goen));
  return topic ? { text: t(faqAnswer(topic)), source: 'faq' } : { text: t('guide.a.unknown'), source: 'none' };
}
