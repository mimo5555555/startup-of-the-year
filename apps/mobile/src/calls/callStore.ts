// AI calls: what the app keeps between calls, on this device only (each learning language has its own, under its store prefix): what each
// partner remembers about the learner (the notes the character wrote at the end of a call, sent with the next call to that partner), the
// last few calls, and the partner the Friends screen asked to call.
import { create } from 'zustand';
import { STORE_PREFIX } from '../target';

export interface CallRecord {
  partner: string;
  topic: string;
  at: string;
  seconds: number;
  turns: number;
}

interface CallsState {
  memory: Record<string, string[]>;
  log: CallRecord[];
  /** the partner to start with when the screen opens (a friend's "Video call") */
  pending: string | null;
  setPending(id: string | null): void;
  /** the notes of a call that ended: the newest kept, eight at most per partner */
  remember(partner: string, notes: string[]): void;
  record(r: CallRecord): void;
  forget(partner: string): void;
}

const KEY = `${STORE_PREFIX}calls`;

function load(): Pick<CallsState, 'memory' | 'log'> {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as { memory?: unknown; log?: unknown } | null;
    const memory: Record<string, string[]> = {};
    if (raw && raw.memory && typeof raw.memory === 'object')
      for (const [k, v] of Object.entries(raw.memory as Record<string, unknown>)) if (Array.isArray(v)) memory[k] = v.filter((x): x is string => typeof x === 'string').slice(-8);
    const log = Array.isArray(raw?.log) ? (raw!.log as CallRecord[]).filter((r) => r && typeof r.partner === 'string').slice(-30) : [];
    return { memory, log };
  } catch {
    return { memory: {}, log: [] };
  }
}

function save(s: Pick<CallsState, 'memory' | 'log'>) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ memory: s.memory, log: s.log }));
  } catch {
    /* private mode: the memory lasts for this run */
  }
}

export const useCalls = create<CallsState>()((set, get) => ({
  ...load(),
  pending: null,
  setPending: (id) => set({ pending: id }),
  remember(partner, notes) {
    const clean = notes.map((n) => n.trim()).filter(Boolean);
    if (!clean.length) return;
    const prev = (get().memory[partner] ?? []).filter((n) => !clean.includes(n));
    const memory = { ...get().memory, [partner]: [...prev, ...clean].slice(-8) };
    set({ memory });
    save({ memory, log: get().log });
  },
  record(r) {
    const log = [...get().log, r].slice(-30);
    set({ log });
    save({ memory: get().memory, log });
  },
  forget(partner) {
    const memory = { ...get().memory };
    delete memory[partner];
    set({ memory });
    save({ memory, log: get().log });
  },
}));
