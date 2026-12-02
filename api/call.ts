// AI video calls: the server function. The app sends the call so far (api/_lib/callcore.ts checks every field); this asks Claude for the
// character's next turn as JSON and sends back the cleaned answer. Nothing is stored here: the call lives in the learner's app.
//
//   GET  /api/call            -> { enabled }                      (the app shows the calls as "not set up" when off)
//   POST /api/call  {request} -> { reply } | { error }            (400 a bad request, 429 too many, 503 off, 502 the model failed)
//
// Env: ANTHROPIC_API_KEY (the calls are off without it). AI_CALL_MODEL overrides the model (default claude-opus-5-5).
// AI_CALL_HOURLY overrides how many turns one address may ask for in an hour (default 120).
import Anthropic from '@anthropic-ai/sdk';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildMessages, buildSystemPrompt, CALL_REPLY_SCHEMA, cleanCallReply, parseCallRequest, type CallReply } from './_lib/callcore';

export const DEFAULT_MODEL = 'claude-opus-5-5';

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

/** what the handler needs from the outside: a way to ask the model (the SDK in production, a fake in the tests), the caller and the clock */
export interface CallDeps {
  create(params: Anthropic.Beta.MessageCreateParamsNonStreaming): Promise<Anthropic.Beta.BetaMessage>;
  ip: string;
  now: number;
}

// ---------------------------------------------------------------------------------------------------------------
// A rough limit per address (per server instance: enough to stop one page from looping, not a quota)
// ---------------------------------------------------------------------------------------------------------------

const seen = new Map<string, number[]>();
export function allowed(ip: string, now: number, perHour: number): boolean {
  const hour = 3_600_000;
  const list = (seen.get(ip) ?? []).filter((t) => now - t < hour);
  if (list.length >= perHour) {
    seen.set(ip, list);
    return false;
  }
  list.push(now);
  seen.set(ip, list);
  if (seen.size > 5000) for (const [k, v] of seen) if (!v.some((t) => now - t < hour)) seen.delete(k);
  return true;
}
export const resetLimits = () => seen.clear();

/** the server-side fallback on a refusal exists for these models (not for a Haiku) */
const hasFallback = (model: string) => /^claude-(opus|sonnet|fable)-/.test(model);

export function callParams(body: unknown, model: string): Anthropic.Beta.MessageCreateParamsNonStreaming | { error: string } {
  const req = parseCallRequest(body);
  if ('error' in req) return req;
  return {
    model,
    // short spoken turns: the cap keeps a public endpoint's answers (and its bill) small; the thinking counts toward it
    max_tokens: 4000,
    system: buildSystemPrompt(req),
    messages: buildMessages(req),
    // a conversation partner answers fast: low effort, and the call so far is a cached prefix from one turn to the next
    output_config: { effort: 'low', format: { type: 'json_schema', schema: CALL_REPLY_SCHEMA as unknown as Record<string, unknown> } },
    cache_control: { type: 'ephemeral' },
    ...(hasFallback(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  };
}

export async function handle(method: string, body: unknown, env: Record<string, string | undefined>, deps: CallDeps): Promise<Reply> {
  const on = !!env.ANTHROPIC_API_KEY;
  if (method === 'GET') return { status: 200, body: { enabled: on } };
  if (method !== 'POST') return { status: 405, body: { error: 'method' } };
  if (!on) return { status: 503, body: { error: 'off' } };
  const model = env.AI_CALL_MODEL || DEFAULT_MODEL;
  const params = callParams(body, model);
  if ('error' in params) return { status: 400, body: { error: params.error } };
  const perHour = Number(env.AI_CALL_HOURLY) > 0 ? Number(env.AI_CALL_HOURLY) : 120;
  if (!allowed(deps.ip, deps.now, perHour)) return { status: 429, body: { error: 'busy' } };

  let msg: Anthropic.Beta.BetaMessage;
  try {
    msg = await deps.create(params);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { status: 429, body: { error: 'busy' } };
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { status: 503, body: { error: 'off' } };
    if (e instanceof Anthropic.BadRequestError) return { status: 502, body: { error: 'model' } };
    if (e instanceof Anthropic.APIError) return { status: 502, body: { error: 'model' } };
    return { status: 502, body: { error: 'network' } };
  }
  // a refusal (the whole fallback chain declined): the app says it gently and the learner can carry on with something else
  if (msg.stop_reason === 'refusal') return { status: 200, body: { refused: true } };
  if (msg.stop_reason === 'max_tokens') return { status: 502, body: { error: 'model' } };
  const text = msg.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')?.text ?? '';
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: 502, body: { error: 'model' } };
  }
  const reply: CallReply | null = cleanCallReply(raw, (body as { end?: unknown }).end === true);
  if (!reply) return { status: 502, body: { error: 'model' } };
  return { status: 200, body: { reply } };
}

// ---------------------------------------------------------------------------------------------------------------
// The Vercel function
// ---------------------------------------------------------------------------------------------------------------

function readBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) return Promise.resolve(typeof req.body === 'string' ? safeJson(req.body) : req.body);
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c: Buffer) => {
      raw += c.toString('utf8');
      // a call is small: anything bigger is not one
      if (raw.length > 64_000) req.destroy();
    });
    req.on('end', () => resolve(safeJson(raw)));
    req.on('error', () => resolve({}));
  });
}

const safeJson = (s: string): unknown => {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
};

let client: Anthropic | null = null;

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> {
  const fwd = String(req.headers['x-forwarded-for'] ?? '').split(',')[0]?.trim();
  const ip = fwd || req.socket?.remoteAddress || 'unknown';
  let reply: Reply;
  try {
    const body = req.method === 'POST' ? await readBody(req) : null;
    reply = await handle(req.method ?? 'GET', body, process.env, {
      create: (params) => {
        client ??= new Anthropic({ timeout: 50_000, maxRetries: 1 });
        return client.beta.messages.create(params);
      },
      ip,
      now: Date.now(),
    });
  } catch {
    reply = { status: 500, body: { error: 'server' } };
  }
  res.statusCode = reply.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(reply.body));
}
