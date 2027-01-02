// Koko, the guide: the server function. The app sends a question about the game (api/_lib/guidecore.ts checks every field); this asks
// Claude for Koko's short answer and sends back the cleaned text. Nothing is stored here.
//
//   GET  /api/guide             -> { enabled } | { enabled: false, paused: true }   (without it, the app answers from what Koko knows by heart)
//   POST /api/guide  {request}  -> { answer } | { refused } | { error }   (400 a bad request, 429 too many, 503 off or paused, 502 the
//                                  model failed, 504 too slow)
//
// Env: ANTHROPIC_API_KEY (off without it). AI_GUIDE_MODEL overrides the model (DEFAULT_GUIDE_MODEL below). AI_GUIDE_HOURLY overrides how
// many questions one address may ask in an hour (default 60).
import Anthropic from '@anthropic-ai/sdk';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { aiAnswered, aiFailure, availability, onBreak, PAUSED, type AiLog, type Reply } from './_lib/aiserver';
import { cleanGuideAnswer, GUIDE_SYSTEM, guideContext, guideMessages, parseGuideRequest } from './_lib/guidecore';

export const DEFAULT_GUIDE_MODEL = 'claude-opus-5-5';

/** what the handler needs from the outside: a way to ask the model (the SDK in production, a fake in the tests), the caller, the clock, the log */
export interface GuideDeps {
  create(params: Anthropic.Beta.MessageCreateParamsNonStreaming): Promise<Anthropic.Beta.BetaMessage>;
  ip: string;
  now: number;
  log?: AiLog;
}

// A rough limit per address (per server instance: enough to stop one page from looping, not a quota)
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

export function guideParams(body: unknown, model: string): Anthropic.Beta.MessageCreateParamsNonStreaming | { error: string } {
  const req = parseGuideRequest(body);
  if ('error' in req) return req;
  return {
    model,
    // a few short sentences: the cap keeps a public endpoint's answers (and its bill) small; the thinking counts toward it
    max_tokens: 2000,
    // who Koko is stays the same from one question to the next (cached); the city, the app's language and the goal follow it
    system: [
      { type: 'text', text: GUIDE_SYSTEM, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: guideContext(req) },
    ],
    messages: guideMessages(req),
    // a quick answer: low effort
    output_config: { effort: 'low' },
    ...(hasFallback(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  };
}

export async function handle(method: string, body: unknown, env: Record<string, string | undefined>, deps: GuideDeps): Promise<Reply> {
  const on = !!env.ANTHROPIC_API_KEY;
  if (method === 'GET') return { status: 200, body: availability(on, deps.now) };
  if (method !== 'POST') return { status: 405, body: { error: 'method' } };
  if (!on) return { status: 503, body: { error: 'off' } };
  const model = env.AI_GUIDE_MODEL || DEFAULT_GUIDE_MODEL;
  const params = guideParams(body, model);
  if ('error' in params) return { status: 400, body: { error: params.error } };
  if (onBreak(deps.now)) return PAUSED;
  const perHour = Number(env.AI_GUIDE_HOURLY) > 0 ? Number(env.AI_GUIDE_HOURLY) : 60;
  if (!allowed(deps.ip, deps.now, perHour)) return { status: 429, body: { error: 'busy' } };

  const asked = Date.now();
  let msg: Anthropic.Beta.BetaMessage;
  try {
    msg = await deps.create(params);
  } catch (e) {
    return aiFailure('guide', e, deps.now, Date.now() - asked, deps.log);
  }
  aiAnswered('guide', msg, Date.now() - asked, deps.log);
  // a refusal (the whole fallback chain declined): the app answers from what Koko knows by heart
  if (msg.stop_reason === 'refusal') return { status: 200, body: { refused: true } };
  if (msg.stop_reason === 'max_tokens') return { status: 502, body: { error: 'model' } };
  const raw = msg.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')?.text ?? '';
  const answer = cleanGuideAnswer(raw);
  if (!answer) return { status: 502, body: { error: 'model' } };
  return { status: 200, body: { answer } };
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
      // a question is small: anything bigger is not one
      if (raw.length > 16_000) req.destroy();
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
        client ??= new Anthropic({ timeout: 20_000, maxRetries: 1 });
        // the app waits 25 s (guideClient.ts), then Koko answers by heart: nothing is asked for longer than that
        return client.beta.messages.create(params, { signal: AbortSignal.timeout(24_000) });
      },
      ip,
      now: Date.now(),
      log: (line) => console.log(JSON.stringify(line)),
    });
  } catch {
    reply = { status: 500, body: { error: 'server' } };
  }
  res.statusCode = reply.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(reply.body));
}
