// AI video calls in the app: who can be called at which chapter (the city's friends, then the host), the request of a turn (a teen is
// told as one), the words of a line glossed from the call, XP, the words worth keeping; the client says on, off or offline and names each
// failure; the memory of each partner keeps eight notes on this device; every subject has its title in both languages; kids are not
// offered calls.
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saved, wipeSaved } from './_fakeStorage';
import { CALL_TOPICS, type CallReply } from '../../../api/_lib/callcore';

afterEach(() => {
  wipeSaved();
  vi.resetModules();
});

const reply = (over: Partial<CallReply> = {}): CallReply => ({
  reply: 'こんにちは！今日は何をしましたか？',
  translation: 'Hello! What did you do today?',
  reading: 'こんにちは！ きょうは なにを しましたか？',
  mood: 'happy',
  feedback: null,
  suggestions: [{ text: '買い物をしました。', meaning: 'I went shopping.' }],
  glossary: [{ word: 'しましたか', meaning: 'did (you) do?' }],
  ended: false,
  summary: null,
  ...over,
});

describe('who can be called', () => {
  it('the friends whose chapter has come, then the host; their persona from the characters', async () => {
    const { callPartners, HOST_ID } = await import('../src/calls/partners');
    const { PACK } = await import('../src/game/pack');
    const ch1 = callPartners(1);
    expect(ch1.at(-1)!.id).toBe(HOST_ID);
    expect(ch1.at(-1)!.role).toBe('host');
    expect(ch1.slice(0, -1).map((p) => p.id)).toEqual(PACK.friends.filter((f) => f.unlockChapter <= 1).map((f) => f.id));
    expect(callPartners(9).length).toBe(PACK.friends.length + 1);
    const yuki = ch1.find((p) => p.id === 'yuki')!;
    expect(yuki.persona).toMatchObject({ name: 'Yuki', role: 'friend', age: 24, job: 'Barista at Sakura Café', gender: 'f' });
    expect(yuki.persona.bio!.length).toBeLessThanOrEqual(320);
  });
});

describe('a turn of a call', () => {
  it('asks with the learner’s name, interests and age, the partner’s memory, and the goodbye when hanging up', async () => {
    const { turnRequest, callsAllowed } = await import('../src/calls/callLogic');
    const { callPartners } = await import('../src/calls/partners');
    const partner = callPartners(1)[0]!;
    const r = turnRequest({ ui: 'ar', level: 'A2', topic: 'food', partner, profile: { name: 'Sam', topics: ['food', 'music'], age: 'teens' }, memory: Array.from({ length: 12 }, (_, i) => `note ${i}`), history: [], end: true });
    expect(r).toMatchObject({ lang: 'ja', ui: 'ar', level: 'A2', topic: 'food', learner: { name: 'Sam', interests: ['food', 'music'], minor: true }, end: true });
    expect(r.memory).toEqual(['note 4', 'note 5', 'note 6', 'note 7', 'note 8', 'note 9', 'note 10', 'note 11']);
    expect(r.partner).toEqual(partner.persona);
    expect(turnRequest({ ui: 'en', level: 'A1', topic: 'intro', partner, profile: null, memory: [], history: [] }).learner.minor).toBe(false);
    expect(callsAllowed('kids')).toBe(false);
    expect(callsAllowed('teens')).toBe(true);
    expect(callsAllowed('adults')).toBe(true);
  });

  it('glosses a word the dictionary lacks from the call’s glossary; XP and the words worth keeping', async () => {
    const { callTokens, callXp, callWords } = await import('../src/calls/callLogic');
    const tokens = callTokens('今日は何をしましたか？', [{ word: 'しましたか', meaning: 'did (you) do?' }]);
    expect(tokens.map((t) => t.s).join('')).toBe('今日は何をしましたか？');
    for (const t of tokens.filter((x) => !x.punct)) expect(t.gloss, t.s).toBeDefined();
    expect(callXp(0)).toBe(0);
    expect(callXp(4)).toBe(12);
    expect(callXp(40)).toBe(30);
    const words = callWords([reply(), reply({ glossary: [{ word: 'しましたか', meaning: 'other' }, { word: '買い物', meaning: 'shopping' }] })]);
    expect(words).toEqual([
      { word: 'しましたか', meaning: 'did (you) do?' },
      { word: '買い物', meaning: 'shopping' },
    ]);
  });
});

describe('the client', () => {
  const res = (status: number, body: unknown, type = 'application/json') => ({ ok: status < 400, status, headers: new Headers({ 'content-type': type }), json: async () => body }) as unknown as Response;

  it('is on only when the server says so in JSON (the dev build’s page is off; no network is offline)', async () => {
    const c = await import('../src/calls/callClient');
    expect(await c.callStatus((async () => res(200, { enabled: true })) as typeof fetch)).toBe('on');
    c.resetCallStatus();
    expect(await c.callStatus((async () => res(200, '<html>', 'text/html')) as typeof fetch)).toBe('off');
    c.resetCallStatus();
    expect(await c.callStatus((async () => res(200, { enabled: false })) as typeof fetch)).toBe('off');
    c.resetCallStatus();
    expect(await c.callStatus((async () => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch)).toBe('offline');
  });

  it('a break is asked about again (it may be over), and so is the line after a call was told it is off', async () => {
    const c = await import('../src/calls/callClient');
    const req = { lang: 'ja', ui: 'en' as const, level: 'A1', topic: 'intro', partner: {}, learner: { name: 'Sam', interests: [], minor: false }, memory: [], history: [] };
    c.resetCallStatus();
    expect(await c.callStatus((async () => res(200, { enabled: false, paused: true })) as typeof fetch)).toBe('paused');
    await Promise.resolve();
    expect(await c.callStatus((async () => res(200, { enabled: true })) as typeof fetch)).toBe('on');
    // remembered for the session …
    expect(await c.callStatus((async () => res(200, { enabled: false })) as typeof fetch)).toBe('on');
    // … until a turn says otherwise
    expect(await c.callTurn(req, (async () => res(503, { error: 'paused' })) as typeof fetch)).toEqual({ error: 'paused' });
    expect(await c.callStatus((async () => res(200, { enabled: false })) as typeof fetch)).toBe('off');
    c.resetCallStatus();
  });

  it('names each failure of a turn', async () => {
    const { callTurn } = await import('../src/calls/callClient');
    const req = { lang: 'ja', ui: 'en' as const, level: 'A1', topic: 'intro', partner: {}, learner: { name: 'Sam', interests: [], minor: false }, memory: [], history: [] };
    expect(await callTurn(req, (async () => res(200, { reply: reply() })) as typeof fetch)).toEqual({ reply: reply() });
    expect(await callTurn(req, (async () => res(200, { refused: true })) as typeof fetch)).toEqual({ error: 'refused' });
    expect(await callTurn(req, (async () => res(503, { error: 'off' })) as typeof fetch)).toEqual({ error: 'off' });
    expect(await callTurn(req, (async () => res(429, { error: 'busy' })) as typeof fetch)).toEqual({ error: 'busy' });
    expect(await callTurn(req, (async () => res(502, { error: 'model' })) as typeof fetch)).toEqual({ error: 'model' });
    expect(await callTurn(req, (async () => res(504, { error: 'timeout' })) as typeof fetch)).toEqual({ error: 'timeout' });
    expect(await callTurn(req, (async () => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch)).toEqual({ error: 'offline' });
    const slow = ((_: unknown, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))))) as unknown as typeof fetch;
    expect(await callTurn(req, slow, 20)).toEqual({ error: 'timeout' });
  });
});

describe('what a partner remembers', () => {
  it('keeps the newest eight notes per partner on this device, once each, and forgets on request', async () => {
    const { useCalls } = await import('../src/calls/callStore');
    const s = useCalls.getState();
    s.remember('yuki', ['Sam is from Egypt.', 'Sam loves koshari.']);
    s.remember('yuki', ['Sam loves koshari.', ...Array.from({ length: 8 }, (_, i) => `note ${i}`)]);
    expect(useCalls.getState().memory.yuki).toHaveLength(8);
    expect(useCalls.getState().memory.yuki!.at(-1)).toBe('note 7');
    expect(JSON.parse(saved('lw.v1.calls')!).memory.yuki).toHaveLength(8);
    s.record({ partner: 'yuki', topic: 'food', at: '2030-01-01T00:00:00.000Z', seconds: 120, turns: 6 });
    expect(useCalls.getState().log).toHaveLength(1);
    useCalls.getState().forget('yuki');
    expect(useCalls.getState().memory.yuki).toBeUndefined();
  });
});

describe('the words of the calls', () => {
  it('every subject has its title, every level its name, in English and Arabic', async () => {
    const { STRINGS } = await import('../src/i18n');
    for (const t of CALL_TOPICS) for (const l of ['en', 'ar'] as const) expect((STRINGS[l] as Record<string, string>)[`call.t.${t.id}`], `${l} ${t.id}`).toBeTruthy();
    for (const lv of ['A1', 'A2', 'B1', 'B2']) for (const l of ['en', 'ar'] as const) expect((STRINGS[l] as Record<string, string>)[`call.lvl.${lv}`]).toBeTruthy();
  });
});
