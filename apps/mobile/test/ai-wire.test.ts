// The two AI functions as Vercel runs them, with the real SDK, against a stand-in for the API on this machine: what goes over the wire
// (the version, the betas, the key, the body), what comes back to the app, one retry when the API stumbles, and the log line.
// Nothing leaves the machine and no model is asked.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetBreak } from '../../../api/_lib/aiserver';
import { OPENING_NOTE } from '../../../api/_lib/callcore';
import call, { DEFAULT_MODEL } from '../../../api/call';
import guide, { DEFAULT_GUIDE_MODEL } from '../../../api/guide';

interface Seen {
  url: string;
  headers: IncomingMessage['headers'];
  body: Record<string, unknown>;
}
const seen: Seen[] = [];
/** what the stand-in answers, one after the other */
let answers: Array<{ status: number; body: unknown }> = [];
let api: Server;
let site: Server;
let base = '';

const listen = (s: Server) => new Promise<number>((r) => s.listen(0, '127.0.0.1', () => r((s.address() as AddressInfo).port)));
const message = (text: string) => ({
  status: 200,
  body: {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'the-model',
    content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text, citations: null }],
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 9, cache_creation_input_tokens: 1200, cache_read_input_tokens: 0, output_tokens: 300 },
  },
});
const fail = (status: number, type: string, details?: unknown) => ({ status, body: { type: 'error', error: { type, message: 'no', ...(details ? { details } : {}) }, request_id: 'req_1' } });

beforeAll(async () => {
  api = createServer((req, res) => {
    let raw = '';
    req.on('data', (c: Buffer) => (raw += c.toString('utf8')));
    req.on('end', () => {
      seen.push({ url: req.url ?? '', headers: req.headers, body: JSON.parse(raw) as Record<string, unknown> });
      const a = answers.shift() ?? fail(500, 'api_error');
      res.writeHead(a.status, { 'content-type': 'application/json', 'request-id': 'req_1' });
      res.end(JSON.stringify(a.body));
    });
  });
  site = createServer((req: IncomingMessage, res: ServerResponse) => void (req.url === '/api/call' ? call(req, res) : guide(req, res)));
  vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-of-the-test');
  vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${await listen(api)}`);
  base = `http://127.0.0.1:${await listen(site)}`;
});
afterAll(() => {
  vi.unstubAllEnvs();
  api.close();
  site.close();
});

const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
beforeEach(() => {
  seen.length = 0;
  answers = [];
  log.mockClear();
  resetBreak();
});
const post = async (path: string, body: unknown) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: (await r.json()) as Record<string, unknown> };
};
const start = { lang: 'de', ui: 'ar', level: 'A1', topic: 'intro', partner: { name: 'Lena', role: 'friend' }, learner: { name: 'Sam', interests: [], minor: false }, memory: [], history: [] };
const turn = { reply: 'Hallo Sam!', translation: 'مرحبًا سام!', reading: '', mood: 'happy', feedback: null, suggestions: [{ text: 'Hallo!', meaning: 'مرحبًا!' }], glossary: [], ended: false, summary: null };

describe('a call over the wire', () => {
  it('sends one request the API knows, and gives the app the character’s turn', async () => {
    answers = [message(JSON.stringify(turn))];
    expect(await (await fetch(`${base}/api/call`)).json()).toEqual({ enabled: true });
    const r = await post('/api/call', start);
    expect(r).toMatchObject({ status: 200, body: { reply: { reply: 'Hallo Sam!', translation: 'مرحبًا سام!', ended: false } } });
    expect(seen).toHaveLength(1);
    const { url, headers, body } = seen[0]!;
    expect(url).toMatch(/^\/v1\/messages(\?beta=true)?$/);
    expect(headers['anthropic-version']).toBe('2026-10-21');
    expect(headers['anthropic-beta']).toBe('server-side-fallback-2026-07-01');
    expect(headers.authorization ?? headers['x-api-key']).toContain('sk-ant-of-the-test');
    expect(Object.keys(body).sort()).toEqual(['cache_control', 'fallbacks', 'max_tokens', 'messages', 'model', 'output_config', 'system']);
    expect(body).toMatchObject({ model: DEFAULT_MODEL, fallbacks: 'default', messages: [{ role: 'user', content: OPENING_NOTE }], output_config: { effort: 'low', format: { type: 'json_schema' } } });
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(log.mock.calls[0]![0]))).toMatchObject({ ai: 'call', ok: true, model: 'the-model', written: 1200, out: 300 });
  });

  it('asks once more when the API stumbles; an account that cannot pay is a break', async () => {
    answers = [fail(500, 'api_error'), message(JSON.stringify(turn))];
    expect((await post('/api/call', start)).status).toBe(200);
    expect(seen).toHaveLength(2);
    answers = [fail(402, 'billing_error')];
    expect(await post('/api/call', start)).toEqual({ status: 503, body: { error: 'paused' } });
    expect(seen).toHaveLength(3);
    expect(await (await fetch(`${base}/api/call`)).json()).toEqual({ enabled: false, paused: true });
    expect(JSON.parse(String(log.mock.calls.at(-1)![0]))).toMatchObject({ ok: false, told: 'paused', status: 402, type: 'billing_error', request: 'req_1' });
  });

  it('a spending limit the API names is a break too; a wrong key means off', async () => {
    // (the SDK may ask a 429 once more)
    const limit = fail(429, 'rate_limit_error', { error_code: 'enforced_spend_limit_reached' });
    answers = [limit, limit];
    expect(await post('/api/call', start)).toEqual({ status: 503, body: { error: 'paused' } });
    resetBreak();
    answers = [fail(401, 'authentication_error')];
    expect(await post('/api/call', start)).toEqual({ status: 503, body: { error: 'off' } });
  });
});

describe('a question to Koko over the wire', () => {
  it('sends the persona cached and the question last, and gives the app plain text', async () => {
    answers = [message('**Tap** the goal card. Coo!')];
    const r = await post('/api/guide', { q: 'Where do I go?', ui: 'en', lang: 'es', goen: false, history: [] });
    expect(r).toEqual({ status: 200, body: { answer: 'Tap the goal card. Coo!' } });
    const { body, headers } = seen[0]!;
    expect(headers['anthropic-beta']).toBe('server-side-fallback-2026-07-01');
    expect(body).toMatchObject({ model: DEFAULT_GUIDE_MODEL, messages: [{ role: 'user', content: 'Where do I go?' }], output_config: { effort: 'low' } });
    expect((body.system as Array<{ cache_control?: unknown }>)[0]!.cache_control).toEqual({ type: 'ephemeral' });
    expect(JSON.parse(String(log.mock.calls[0]![0]))).toMatchObject({ ai: 'guide', ok: true });
  });
});
