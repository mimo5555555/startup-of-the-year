// AI calls: the app's side of /api/call. Whether the calls are on (once per session: without the server, or without its key, the screen
// says they are not set up, or on a break, never a dead button), and one turn of a call. The call itself lives in the app; the server
// keeps nothing.
import type { CallLine, CallReply } from '../../../../api/_lib/callcore';

export const CALL_API = '/api/call';

export type CallStatus = 'loading' | 'on' | 'off' | 'paused' | 'offline';
/** why a turn did not come back; the screen says each in its own words */
export type CallError = 'off' | 'paused' | 'busy' | 'offline' | 'model' | 'refused' | 'timeout';

export interface CallTurnRequest {
  lang: string;
  ui: 'en' | 'ar';
  level: string;
  topic: string;
  partner: Record<string, unknown>;
  learner: { name: string; interests: string[]; minor: boolean };
  memory: string[];
  history: CallLine[];
  end?: boolean;
}

let status: Promise<CallStatus> | null = null;

/** Are the calls on? Asked once; an answer that is not the server's JSON (the dev build's page, a proxy) means off. */
export function callStatus(fetchFn: typeof fetch = fetch): Promise<CallStatus> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve('offline');
  status ??= (async (): Promise<CallStatus> => {
    try {
      const res = await fetchFn(CALL_API, { headers: { Accept: 'application/json' } });
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return 'off';
      const body = (await res.json()) as { enabled?: unknown; paused?: unknown };
      return body.enabled === true ? 'on' : body.paused === true ? 'paused' : 'off';
    } catch {
      return 'offline';
    }
  })();
  const p = status;
  // a failed check is tried again next time (the network may be back), and so is a break (it may be over)
  void p.then((s) => {
    if ((s === 'offline' || s === 'paused') && status === p) status = null;
  });
  return p;
}
export const resetCallStatus = () => {
  status = null;
};

/** One turn: the character's answer, or why there is none. */
export async function callTurn(req: CallTurnRequest, fetchFn: typeof fetch = fetch, timeoutMs = 60_000): Promise<{ reply: CallReply } | { error: CallError }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { error: 'offline' };
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  try {
    const res = await fetchFn(CALL_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req), ...(ctl ? { signal: ctl.signal } : {}) });
    const body = (await res.json().catch(() => ({}))) as { reply?: CallReply; refused?: boolean; error?: string };
    if (res.ok && body.refused) return { error: 'refused' };
    if (res.ok && body.reply && typeof body.reply.reply === 'string') return { reply: body.reply };
    if (res.status === 503) {
      // what the setup screen knows is out of date: it asks again
      status = null;
      return { error: body.error === 'paused' ? 'paused' : 'off' };
    }
    if (res.status === 429) return { error: 'busy' };
    if (res.status === 504) return { error: 'timeout' };
    return { error: 'model' };
  } catch (e) {
    return { error: (e as { name?: string })?.name === 'AbortError' ? 'timeout' : 'offline' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
