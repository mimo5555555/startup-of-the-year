import { WebSpeechStt, WebSpeechTts, collectAudioReport, requestMicrophone, speechNormalize, type SpeakOptions } from '@lw/engine';
import { parseNumbers, setSpeechNormalizer } from '@lw/content';
import { RecordedVoiceTts, withRecordedVoices } from './voice/RecordedVoiceTts';
import { RU_DEVICE_SPEAKERS } from './voice/voices-ru';
import { TARGET, TARGET_LOCALE, VOICE_BASE } from './target';

// One speech stack for the whole app. Native builds replace these with on-device engines.
// A line plays from its recorded file when there is one (Japanese: public/voice, VOICEVOX; German: public/voice-de, Dutch:
// public/voice-nl, Spanish: public/voice-es and Russian: public/voice-ru, Piper), else the device voice of the language says it.
// Moscow's women always speak with the device's voice (voices-ru.ts).
const deviceVoice = new WebSpeechTts({ locale: TARGET_LOCALE });
export const tts = new RecordedVoiceTts(deviceVoice, { base: VOICE_BASE, ...(TARGET === 'ru' ? { deviceSpeakers: RU_DEVICE_SPEAKERS } : {}) });
/** the device's own voice of the language, for lines no one recorded: what an AI character says on a video call */
export const deviceTts = deviceVoice;
export const stt = new WebSpeechStt();
// the e2e scripts read how many lines found a recording
if (typeof window !== 'undefined') Object.assign(window, { __lwVoice: tts.stats });

/** Single facade for the audio self-check and test buttons; the UI maps issue ids and error codes to strings. */
export const audio = {
  report: async () => {
    const [r] = await Promise.all([collectAudioReport(), tts.load()]);
    return withRecordedVoices(r, tts.recorded());
  },
  requestMic: () => requestMicrophone(),
  speakSample: () => tts.speakSample(),
  tts,
  stt,
};

export function speakJa(text: string, o: SpeakOptions = {}) {
  return tts.speak(text, o);
}

let uiCtx: AudioContext | null = null;

/** Tiny UI sounds made with the Web Audio API, so no audio files ship. */
export function blip(kind: 'tap' | 'good' | 'bad' | 'level' = 'tap', enabled = true) {
  if (!enabled) return;
  try {
    const Ctx = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!Ctx) return;
    uiCtx ??= new Ctx();
    const ctx = uiCtx!;
    if (ctx.state === 'suspended') void ctx.resume();
    const notes: Record<string, number[]> = { tap: [660], good: [660, 880], bad: [220], level: [523, 659, 784, 1046] };
    const now = ctx.currentTime;
    notes[kind].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'bad' ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.12, now + i * 0.09 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(now + i * 0.09);
      o.stop(now + i * 0.09 + 0.2);
    });
  } catch {
    /* audio is optional */
  }
}

export function haptic(ms = 10) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}

/** Browsers only start speech and audio after a gesture; do the unlocking on the first one (tts.unlock also resumes speechSynthesis). */
export function unlockOnFirstGesture() {
  // only events that count as user activation: a touch pointerdown does not, so unlocking there would be wasted (iOS)
  const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
  let done = false;
  const unlock = () => {
    if (done) return;
    done = true;
    events.forEach((ev) => window.removeEventListener(ev, unlock));
    tts.unlock();
    try {
      const Ctx = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
      if (Ctx) uiCtx ??= new Ctx();
      void uiCtx?.resume();
    } catch {
      /* optional */
    }
  };
  events.forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
}

/** Once at app start: the pack's language plugin falls back to a basic normaliser until the engine's richer one (1G) is registered. */
export function initGameServices() {
  setSpeechNormalizer((text) => speechNormalize(text, { parseNumbers }));
}
