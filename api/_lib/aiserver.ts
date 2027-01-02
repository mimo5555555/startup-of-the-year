// What the two AI functions share (api/call.ts: the video calls; api/guide.ts: Koko's answers): what a request that failed means for the
// app, the break the functions take while the account behind the key cannot pay, and one line per request in the server's log. The log
// holds numbers and reasons only: never a word of what was said, who said it or where from.
import Anthropic from '@anthropic-ai/sdk';

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

export type AiKind = 'call' | 'guide';
export type AiLog = (line: Record<string, unknown>) => void;

// ---------------------------------------------------------------------------------------------------------------
// The break: the credit is used up, or a spending limit is reached. Nothing the player does helps, so the app says the AI is taking a
// break, and nobody is asked for a while. (Per server instance, like the limit per address.)
// ---------------------------------------------------------------------------------------------------------------

export const BREAK_MS = 5 * 60_000;
/** the reasons the API has a name for when the account cannot pay, or is on hold */
const PAY_CODES = new Set(['enforced_spend_limit_reached', 'contract_spend_limit_reached', 'linked_organization_spend_limit_reached', 'linked_organization_billing_unavailable', 'organization_on_hold']);

let breakUntil = 0;
let refused = 0;
export const onBreak = (now: number): boolean => now < breakUntil;
export const resetBreak = (): void => {
  breakUntil = 0;
  refused = 0;
};
/** what GET answers: on, off (no key), or on a break */
export const availability = (on: boolean, now: number): Record<string, unknown> => (on && onBreak(now) ? { enabled: false, paused: true } : { enabled: on });
export const PAUSED: Reply = { status: 503, body: { error: 'paused' } };

// ---------------------------------------------------------------------------------------------------------------
// A request that failed
// ---------------------------------------------------------------------------------------------------------------

/** What the app is told when asking the model failed, and the line for the log. */
export function aiFailure(kind: AiKind, e: unknown, now: number, ms: number, log?: AiLog): Reply {
  const api = e instanceof Anthropic.APIError ? e : null;
  const reply = ((): Reply => {
    if (!api) return { status: 502, body: { error: 'network' } };
    // too slow: our own deadline, or no answer from the API in time
    if (api instanceof Anthropic.APIUserAbortError || api instanceof Anthropic.APIConnectionTimeoutError) return { status: 504, body: { error: 'timeout' } };
    if (api instanceof Anthropic.APIConnectionError) return { status: 502, body: { error: 'network' } };
    if (api.status === 402 || (api.errorCode && PAY_CODES.has(api.errorCode))) {
      breakUntil = now + BREAK_MS;
      return PAUSED;
    }
    // An account without credit, or over the limit its owner set, is also answered with a plain 400. The requests are all built here the
    // same way, so one that is refused is hardly ever about its contents: after two in a row the functions take the break too.
    if (api.status === 400) {
      if (++refused >= 2) breakUntil = now + BREAK_MS;
      return PAUSED;
    }
    // the key is wrong, expired or may not do this, or the model set for the server does not exist
    if (api.status === 401 || api.status === 403 || api.status === 404) return { status: 503, body: { error: 'off' } };
    if (api.status === 429) return { status: 429, body: { error: 'busy' } };
    return { status: 502, body: { error: 'model' } };
  })();
  log?.({
    ai: kind,
    ok: false,
    told: reply.body.error,
    ms,
    ...(api
      ? { status: api.status, type: api.type ?? api.constructor.name, code: api.errorCode, request: api.requestID, message: (api.apiMessage ?? '').slice(0, 200), cause: causeOf(api) }
      : { type: (e as { name?: string } | null)?.name ?? typeof e }),
  });
  return reply;
}
/** the system's name for what broke the connection (ECONNREFUSED, ENOTFOUND …) */
const causeOf = (e: Error): string | undefined => {
  const c = (e as { cause?: { code?: unknown; name?: unknown; cause?: { code?: unknown } } }).cause;
  const v = c?.code ?? c?.cause?.code ?? c?.name;
  return typeof v === 'string' ? v : undefined;
};

// ---------------------------------------------------------------------------------------------------------------
// An answer
// ---------------------------------------------------------------------------------------------------------------

/** The line for the log: which model answered, how long it took, what it cost in tokens, how it ended. An answer also ends the count of refusals. */
export function aiAnswered(kind: AiKind, msg: Anthropic.Beta.BetaMessage, ms: number, log?: AiLog): void {
  refused = 0;
  const u = msg.usage as Anthropic.Beta.BetaUsage | undefined;
  log?.({
    ai: kind,
    ok: true,
    model: msg.model,
    ms,
    stop: msg.stop_reason,
    in: u?.input_tokens ?? 0,
    written: u?.cache_creation_input_tokens ?? 0,
    cached: u?.cache_read_input_tokens ?? 0,
    out: u?.output_tokens ?? 0,
    thought: u?.output_tokens_details?.thinking_tokens ?? 0,
  });
}
