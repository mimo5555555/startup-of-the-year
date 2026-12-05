// Koko's state on screen (not saved: a new sitting starts quiet): the sheet, the speech bubble by the HUD button, the nudges given so far,
// and the questions asked in this sitting. What is saved (the tour seen, the tips on, the notes seen) lives in the settings (store.ts).
import { create } from 'zustand';
import type { StringKey } from '../i18n';

export interface GuideLine {
  who: 'me' | 'koko';
  text: string;
}

interface GuideState {
  /** the sheet a tap on Koko opens */
  sheet: boolean;
  /** what Koko says in the bubble next to its button (a nudge) */
  bubble: { key: StringKey; vars?: Record<string, string> } | null;
  /** nudges given in this sitting, and when the last one was */
  nudges: number;
  lastNudgeAt: number | null;
  /** how many times the sheet opened: its opening line changes each time */
  opens: number;
  /** the questions asked in this sitting and Koko's answers */
  log: GuideLine[];
  /** an answer is on its way from the server */
  thinking: boolean;
  openSheet(): void;
  closeSheet(): void;
  say(key: StringKey, vars?: Record<string, string>): void;
  hush(): void;
  nudged(at: number): void;
  addLine(line: GuideLine): void;
  setThinking(v: boolean): void;
  reset(): void;
}

const QUIET = { sheet: false, bubble: null, nudges: 0, lastNudgeAt: null, opens: 0, log: [], thinking: false };

export const useGuide = create<GuideState>((set) => ({
  ...QUIET,
  openSheet: () => set((s) => ({ sheet: true, bubble: null, opens: s.opens + 1 })),
  closeSheet: () => set({ sheet: false }),
  say: (key, vars) => set({ bubble: { key, vars } }),
  hush: () => set({ bubble: null }),
  nudged: (at) => set((s) => ({ nudges: s.nudges + 1, lastNudgeAt: at })),
  // the log keeps the last few exchanges: the sheet is small and the server only needs a little context
  addLine: (line) => set((s) => ({ log: [...s.log, line].slice(-12) })),
  setThinking: (thinking) => set({ thinking }),
  reset: () => set({ ...QUIET }),
}));
