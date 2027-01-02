// AI video calls, the server (api/call.ts and api/_lib/callcore.ts) against a fake model: off without a key; every field of a request
// checked; the system prompt carries the character, the learner, the level, the subject and the memory; the messages open with the call
// connecting and close with the goodbye; the request asks for JSON at low effort, cached, with the refusal fallback on Opus; the answer is
// cleaned before the app sees it; refusals, broken JSON, API errors and too many turns each have their answer; a long call always comes to
// its goodbye; an account that cannot pay means a break, said calmly; the log holds numbers, never a word of the call.
import Anthropic from '@anthropic-ai/sdk';
import { beforeEach, describe, expect, it } from 'vitest';
import { BREAK_MS, resetBreak } from '../../../api/_lib/aiserver';
import { DEFAULT_MODEL, allowed, callParams, handle, resetLimits, type CallDeps } from '../../../api/call';
import { CALL_LIMITS, CALL_TOPICS, HANGUP_NOTE, OPENING_NOTE, buildMessages, buildSystemPrompt, cleanCallReply, parseCallRequest, type CallRequest } from '../../../api/_lib/callcore';

const ENV = { ANTHROPIC_API_KEY: 'sk-ant-test' };

const request = (over: Record<string, unknown> = {}) => ({
  lang: 'es',
  ui: 'en',
  level: 'A2',
  topic: 'food',
  partner: { name: 'Lucía García', role: 'friend', age: 25, job: 'Nursing student, your flatmate', bio: 'Cooks for the whole flat on Sundays.', personality: 'Open, funny', gender: 'f' },
  learner: { name: 'Sam', interests: ['food', 'music'], minor: false },
  memory: ['Sam is from Egypt.', 'Sam loves koshari.'],
  history: [
    { who: 'ai', text: '¡Hola, Sam! ¿Qué tal?' },
    { who: 'me', text: 'Bien, gracias. Hoy yo cocinar koshari.' },
  ],
  ...over,
});

const answer = (over: Record<string, unknown> = {}) => ({
  reply: '¡Qué rico! ¿Es un plato de Egipto?',
  translation: 'How tasty! Is it a dish from Egypt?',
  reading: '',
  mood: 'excited',
  feedback: { said: 'yo cocinar', better: 'yo cocino', note: 'Use the “yo” form: cocino.' },
  suggestions: [
    { text: 'Sí, es de Egipto.', meaning: 'Yes, it is from Egypt.' },
    { text: 'Sí.', meaning: 'Yes.' },
  ],
  glossary: [{ word: 'plato', meaning: 'dish' }],
  ended: false,
  summary: null,
  ...over,
});

function fake(content: unknown, stop: Anthropic.Beta.BetaMessage['stop_reason'] = 'end_turn') {
  const calls: Anthropic.Beta.MessageCreateParamsNonStreaming[] = [];
  const deps: CallDeps = {
    ip: '203.0.113.7',
    now: 1_000_000,
    create: async (p) => {
      calls.push(p);
      return { id: 'msg_1', type: 'message', role: 'assistant', model: p.model, content: [{ type: 'text', text: typeof content === 'string' ? content : JSON.stringify(content), citations: null }], stop_reason: stop } as unknown as Anthropic.Beta.BetaMessage;
    },
  };
  return { deps, calls };
}

beforeEach(() => {
  resetLimits();
  resetBreak();
});

describe('the call request', () => {
  it('is off without a key, and says so on GET', async () => {
    expect(await handle('GET', null, {}, fake(answer()).deps)).toEqual({ status: 200, body: { enabled: false } });
    expect(await handle('GET', null, ENV, fake(answer()).deps)).toEqual({ status: 200, body: { enabled: true } });
    expect((await handle('POST', request(), {}, fake(answer()).deps)).status).toBe(503);
    expect((await handle('PUT', request(), ENV, fake(answer()).deps)).status).toBe(405);
  });

  it('refuses what is not a call: an unknown language or subject, a partner without a name, a learner who speaks first, too much', () => {
    expect(parseCallRequest(null)).toEqual({ error: 'body' });
    expect(parseCallRequest(request({ lang: 'fr' }))).toEqual({ error: 'lang' });
    expect(parseCallRequest(request({ topic: 'write_me_code' }))).toEqual({ error: 'topic' });
    expect(parseCallRequest(request({ partner: { name: '', role: 'friend' } }))).toEqual({ error: 'partner' });
    expect(parseCallRequest(request({ partner: { name: 'X', role: 'boss' } }))).toEqual({ error: 'partner' });
    expect(parseCallRequest(request({ history: [{ who: 'me', text: 'hola' }] }))).toEqual({ error: 'history' });
    // after the character speaks it is the learner's turn, unless they hang up
    expect(parseCallRequest(request({ history: [{ who: 'ai', text: 'hola' }] }))).toEqual({ error: 'history' });
    expect('error' in parseCallRequest(request({ history: [{ who: 'ai', text: 'hola' }], end: true }))).toBe(false);
    expect(parseCallRequest(request({ history: [{ who: 'ai', text: 'x'.repeat(CALL_LIMITS.text + 1) }] }))).toEqual({ error: 'history' });
    const long = Array.from({ length: CALL_LIMITS.turns + 2 }, (_, i) => ({ who: i % 2 ? 'me' : 'ai', text: 'hola' }));
    expect(parseCallRequest(request({ history: long }))).toEqual({ error: 'history' });
  });

  it('keeps only what it knows, cut to size; defaults for the UI language and the level', () => {
    const r = parseCallRequest(
      request({ ui: 'xx', level: 'C2', partner: { name: 'Lucía', role: 'friend', age: 7, bio: 'b'.repeat(999), job: 'nurse', extra: 'ignored' }, learner: { name: 'Sam', interests: Array(20).fill('food'), minor: 'yes' }, memory: Array(20).fill('note') }),
    ) as CallRequest;
    expect(r.ui).toBe('en');
    expect(r.level).toBe('A1');
    expect(r.partner).toEqual({ name: 'Lucía', role: 'friend', job: 'nurse' });
    expect(r.learner.interests).toHaveLength(CALL_LIMITS.interests);
    expect(r.learner.minor).toBe(false);
    expect(r.memory).toHaveLength(CALL_LIMITS.memory);
  });
});

describe('a call that goes on', () => {
  const long = (learnerTurns: number) => Array.from({ length: learnerTurns * 2 }, (_, i) => ({ who: i % 2 ? 'me' : 'ai', text: 'hola' }));

  it('takes back a long line of the character’s (an answer may be longer than what the learner can say), and half an emoji left by a cut', () => {
    const c = cleanCallReply(answer({ reply: `${'a'.repeat(CALL_LIMITS.reply - 1)}😀` }), false)!;
    expect(c.reply).toBe('a'.repeat(CALL_LIMITS.reply - 1));
    const line = 'b'.repeat(CALL_LIMITS.reply);
    const r = parseCallRequest(request({ history: [{ who: 'ai', text: line }, { who: 'me', text: 'sí 😀'.slice(0, -1) }], learner: { name: 'Sam 😀'.slice(0, -1) } })) as CallRequest;
    expect(r.history).toEqual([{ who: 'ai', text: line }, { who: 'me', text: 'sí' }]);
    expect(r.learner.name).toBe('Sam');
    expect(parseCallRequest(request({ history: [{ who: 'ai', text: `${line}b` }, { who: 'me', text: 'sí' }] }))).toEqual({ error: 'history' });
    expect(parseCallRequest(request({ history: [{ who: 'ai', text: 'hola' }, { who: 'me', text: 'c'.repeat(CALL_LIMITS.text + 1) }] }))).toEqual({ error: 'history' });
    // a whole emoji stays
    expect((parseCallRequest(request({ history: [{ who: 'ai', text: 'hola' }, { who: 'me', text: 'sí 😀' }] })) as CallRequest).history[1]!.text).toBe('sí 😀');
  });

  it('comes to its goodbye before it is too long to be sent, whatever the model says', async () => {
    expect(CALL_LIMITS.endAfter).toBeGreaterThan(CALL_LIMITS.wrapAfter);
    expect(CALL_LIMITS.endAfter * 2).toBeLessThan(CALL_LIMITS.turns);
    expect((parseCallRequest(request({ history: long(CALL_LIMITS.endAfter - 1) })) as CallRequest).end).toBe(false);
    const { deps, calls } = fake(answer({ ended: false, summary: null }));
    const r = await handle('POST', request({ history: long(CALL_LIMITS.endAfter) }), ENV, deps);
    expect(r.body.reply).toMatchObject({ ended: true });
    expect(calls[0]!.messages.at(-1)).toMatchObject({ role: 'system' });
    expect(calls[0]!.messages.at(-1)!.content).toContain('The call ends now');
  });
});

describe('the prompt and the messages', () => {
  it('builds the character, the learner, the level, the subject and the memory into the system prompt', () => {
    const r = parseCallRequest(request()) as CallRequest;
    const sys = buildSystemPrompt(r);
    expect(sys).toContain('You are Lucía García, 25, Nursing student, your flatmate, in Madrid.');
    expect(sys).toContain('Cooks for the whole flat on Sundays.');
    expect(sys).toContain('The learner is called Sam.');
    expect(sys).toContain('an elementary learner');
    expect(sys).toContain('Food and cooking: favourite dishes from home and from Spain');
    expect(sys).toContain('- Sam loves koshari.');
    expect(sys).toContain('Speak only Spanish');
    expect(sys).toContain('tú with a friend');
    expect(sys).toContain('"translation": your reply in English.');
    expect(sys).not.toMatch(/\{(city|country|language)\}/);
    const ar = buildSystemPrompt({ ...r, ui: 'ar', lang: 'ja', learner: { ...r.learner, minor: true }, memory: [] });
    expect(ar).toContain('your reply in Arabic (Modern Standard)');
    expect(ar).toContain('written fully in hiragana');
    expect(ar).toContain('may be a teenager');
    expect(ar).not.toContain('From your earlier calls');
    // every subject's brief is filled in for every language
    for (const t of CALL_TOPICS) for (const lang of ['ja', 'de', 'nl', 'es', 'ru'] as const) expect(buildSystemPrompt({ ...r, lang, topic: t.id })).not.toMatch(/\{\w+\}/);
    const iv = buildSystemPrompt({ ...r, topic: 'job_cafe', partner: { name: 'Sra. Ortega', role: 'host' } });
    expect(iv).toContain('This call is a role-play. A job interview for a part-time job in a café in Madrid.');
  });

  it('opens with the call connecting, alternates the turns, and closes with the goodbye note', () => {
    const r = parseCallRequest(request()) as CallRequest;
    expect(buildMessages({ ...r, history: [] })).toEqual([{ role: 'user', content: OPENING_NOTE }]);
    expect(buildMessages(r).map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    const end = buildMessages({ ...r, history: [{ who: 'ai', text: 'hola' }], end: true });
    expect(end.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'system']);
    expect(end[2]!.content).toBe(HANGUP_NOTE);
    const longCall = Array.from({ length: CALL_LIMITS.wrapAfter * 2 }, (_, i) => ({ who: (i % 2 ? 'me' : 'ai') as 'ai' | 'me', text: 'hola' }));
    expect(buildMessages({ ...r, history: longCall }).at(-1)!.role).toBe('system');
  });

  it('asks for JSON at low effort, cached, with the refusal fallback on Opus (not on a Haiku)', () => {
    const r = parseCallRequest(request()) as CallRequest;
    const p = callParams(r, DEFAULT_MODEL);
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.output_config?.effort).toBe('low');
    expect(p.output_config?.format?.type).toBe('json_schema');
    expect(p.cache_control).toEqual({ type: 'ephemeral' });
    expect(p.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(p.fallbacks).toBe('default');
    expect('thinking' in p).toBe(false);
    const h = callParams(r, 'claude-haiku-5-5');
    expect(h.fallbacks).toBeUndefined();
    expect(h.betas).toBeUndefined();
  });
});

describe('the answer', () => {
  it('sends the cleaned reply: the model and the request as asked', async () => {
    const { deps, calls } = fake(answer());
    const r = await handle('POST', request(), { ...ENV, AI_CALL_MODEL: 'claude-sonnet-5-5' }, deps);
    expect(r.status).toBe(200);
    expect(r.body.reply).toMatchObject({ reply: '¡Qué rico! ¿Es un plato de Egipto?', mood: 'excited', ended: false, summary: null });
    expect(calls[0]!.model).toBe('claude-sonnet-5-5');
  });

  it('cuts what is too long or too many, mends an unknown mood, drops a correction that changes nothing, adds a summary only at the end', () => {
    const c = cleanCallReply(answer({ reply: 'x'.repeat(5000), mood: 'angry', feedback: { said: 'hola', better: 'hola', note: 'n' }, suggestions: Array(9).fill({ text: 'Sí.', meaning: 'Yes.' }), summary: { praise: 'p', tips: [], remember: [] } }), false)!;
    expect(c.reply).toHaveLength(600);
    expect(c.mood).toBe('neutral');
    expect(c.feedback).toBeNull();
    expect(c.suggestions).toHaveLength(3);
    expect(c.summary).toBeNull();
    const end = cleanCallReply(answer({ ended: true, summary: { praise: 'Great job!', tips: ['a', 'b', 'c', 'd'], remember: Array(9).fill('Sam is from Egypt.') } }), false)!;
    expect(end.summary).toEqual({ praise: 'Great job!', tips: ['a', 'b', 'c'], remember: Array(5).fill('Sam is from Egypt.') });
    // a hang-up always ends the call, whatever the model said
    expect(cleanCallReply(answer(), true)!.ended).toBe(true);
    expect(cleanCallReply({ reply: '' }, false)).toBeNull();
  });

  it('a refusal, broken JSON, an overlong answer and API errors each have their answer', async () => {
    expect((await handle('POST', request(), ENV, fake(answer(), 'refusal').deps)).body).toEqual({ refused: true });
    expect((await handle('POST', request(), ENV, fake('not json').deps)).status).toBe(502);
    expect((await handle('POST', request(), ENV, fake(answer(), 'max_tokens').deps)).status).toBe(502);
    const failing = (e: unknown): CallDeps => ({ ip: '198.51.100.1', now: 1, create: async () => Promise.reject(e) });
    expect((await handle('POST', request(), ENV, failing(new Anthropic.RateLimitError(429, {}, 'slow down', new Headers())))).status).toBe(429);
    expect((await handle('POST', request(), ENV, failing(new Anthropic.AuthenticationError(401, {}, 'bad key', new Headers())))).body).toEqual({ error: 'off' });
    expect((await handle('POST', request(), ENV, failing(new Anthropic.InternalServerError(500, {}, 'oops', new Headers())))).status).toBe(502);
    expect((await handle('POST', request(), ENV, failing(new Error('socket hang up')))).body).toEqual({ error: 'network' });
    expect((await handle('POST', request(), ENV, failing(new Anthropic.APIConnectionError({ cause: new Error('no route') })))).body).toEqual({ error: 'network' });
    expect(await handle('POST', request(), ENV, failing(new Anthropic.APIConnectionTimeoutError()))).toEqual({ status: 504, body: { error: 'timeout' } });
    expect(await handle('POST', request(), ENV, failing(new Anthropic.APIUserAbortError()))).toEqual({ status: 504, body: { error: 'timeout' } });
    expect((await handle('POST', request(), ENV, failing(new Anthropic.NotFoundError(404, {}, 'model: no such', new Headers())))).body).toEqual({ error: 'off' });
    expect((await handle('POST', request({ lang: 'xx' }), ENV, fake(answer()).deps)).status).toBe(400);
  });

  it('takes a break when the account cannot pay: said calmly, nobody asked, and on again by itself', async () => {
    const T = 5_000_000;
    const at = (now: number, e?: unknown) => {
      const f = fake(answer());
      const asked: number[] = [];
      const deps: CallDeps = { ...f.deps, now, create: async (p) => (asked.push(now), e ? Promise.reject(e) : f.deps.create(p)) };
      return { deps, asked };
    };
    const paused = { status: 503, body: { error: 'paused' } };
    const bill = (status: number, details?: unknown) => Anthropic.APIError.generate(status, { type: 'error', error: { type: 'x', message: 'no', ...(details ? { details } : {}) } }, undefined, new Headers());

    // the API says so by its status (402) or by name (a 429 that is a spending limit, not a busy line)
    for (const e of [bill(402), bill(429, { error_code: 'enforced_spend_limit_reached' })]) {
      resetBreak();
      expect(await handle('POST', request(), ENV, at(T, e).deps)).toEqual(paused);
      expect(await handle('GET', null, ENV, at(T + 1).deps)).toEqual({ status: 200, body: { enabled: false, paused: true } });
      const during = at(T + 1000);
      expect(await handle('POST', request(), ENV, during.deps)).toEqual(paused);
      expect(during.asked).toEqual([]);
      const after = at(T + BREAK_MS);
      expect(await handle('GET', null, ENV, after.deps)).toEqual({ status: 200, body: { enabled: true } });
      expect((await handle('POST', request(), ENV, after.deps)).status).toBe(200);
    }
    // a 429 without that name is a busy line, no break
    resetBreak();
    expect((await handle('POST', request(), ENV, at(T, bill(429)).deps)).body).toEqual({ error: 'busy' });
    expect((await handle('GET', null, ENV, at(T).deps)).body).toEqual({ enabled: true });

    // or with a plain 400: the break is said at once, and taken after the second in a row; an answer in between starts the count again
    resetBreak();
    expect(await handle('POST', request(), ENV, at(T, bill(400)).deps)).toEqual(paused);
    expect((await handle('GET', null, ENV, at(T).deps)).body).toEqual({ enabled: true });
    expect((await handle('POST', request(), ENV, at(T).deps)).status).toBe(200);
    expect(await handle('POST', request(), ENV, at(T, bill(400)).deps)).toEqual(paused);
    expect((await handle('GET', null, ENV, at(T).deps)).body).toEqual({ enabled: true });
    expect(await handle('POST', request(), ENV, at(T, bill(400)).deps)).toEqual(paused);
    expect((await handle('GET', null, ENV, at(T).deps)).body).toEqual({ enabled: false, paused: true });
    // without a key it is simply off
    expect((await handle('GET', null, {}, at(T).deps)).body).toEqual({ enabled: false });
  });

  it('logs one line per request: the model, the time, the tokens or the reason, never a word of the call', async () => {
    const lines: Record<string, unknown>[] = [];
    const log = (l: Record<string, unknown>) => void lines.push(l);
    const { deps } = fake(answer());
    const usage = { input_tokens: 12, cache_creation_input_tokens: 80, cache_read_input_tokens: 1500, output_tokens: 420, output_tokens_details: { thinking_tokens: 60 } };
    await handle('POST', request(), ENV, { ...deps, log, create: async (p) => ({ ...(await deps.create(p)), usage }) as unknown as Anthropic.Beta.BetaMessage });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ ai: 'call', ok: true, model: DEFAULT_MODEL, stop: 'end_turn', in: 12, written: 80, cached: 1500, out: 420, thought: 60 });
    expect(typeof lines[0]!.ms).toBe('number');

    const e = Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'max_tokens: too big' } }, undefined, new Headers({ 'request-id': 'req_9' }));
    await handle('POST', request(), ENV, { ...deps, log, create: async () => Promise.reject(e) });
    expect(lines[1]).toMatchObject({ ai: 'call', ok: false, told: 'paused', status: 400, type: 'invalid_request_error', request: 'req_9', message: 'max_tokens: too big' });
    await handle('POST', request(), ENV, { ...deps, log, create: async () => Promise.reject(new Error('koshari')) });
    expect(lines[2]).toMatchObject({ ok: false, told: 'network', type: 'Error' });

    const all = JSON.stringify(lines);
    for (const secret of ['koshari', 'Sam', 'Egipto', 'Lucía', 'hola', '203.0.113.7', 'sk-ant']) expect(all).not.toContain(secret);
    // nothing is logged for a request that never reached the model
    await handle('POST', request({ lang: 'xx' }), ENV, { ...deps, log });
    await handle('GET', null, ENV, { ...deps, log });
    expect(lines).toHaveLength(3);
  });

  it('turns away one address that asks too often', async () => {
    expect(allowed('a', 0, 2)).toBe(true);
    expect(allowed('a', 1, 2)).toBe(true);
    expect(allowed('a', 2, 2)).toBe(false);
    expect(allowed('b', 2, 2)).toBe(true);
    expect(allowed('a', 3_600_001, 2)).toBe(true);
    const { deps } = fake(answer());
    for (let i = 0; i < 3; i++) await handle('POST', request(), { ...ENV, AI_CALL_HOURLY: '3' }, deps);
    expect((await handle('POST', request(), { ...ENV, AI_CALL_HOURLY: '3' }, deps)).status).toBe(429);
  });
});
