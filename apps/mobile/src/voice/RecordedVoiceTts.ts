// Japanese speech from pre-recorded files (public/voice, made by tools/voice/generate.mjs), so every device has a voice.
// A line with no file, or a file that fails, is spoken by the wrapped engine (WebSpeechTts): nothing gets worse.
import { TTS_SAMPLE_JA, deriveAudioIssues, type AudioReport, type SpeakOptions, type TtsError, type TtsPort, type TtsSampleResult, type TtsVoiceInfo } from '@lw/engine';
import { splitSentences, voiceEntryKey, voiceTextKey, type VoiceManifest } from './key';
import { NARRATOR } from './voices';

/** The bits of HTMLAudioElement the player uses (tests pass a fake). */
export interface AudioLike {
  src: string;
  playbackRate: number;
  preservesPitch?: boolean;
  /** seconds, once the file's metadata is known (NaN before) */
  duration?: number;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
}

export interface RecordedVoiceOptions {
  /** folder of manifest.json and the mp3 files, ending in '/' */
  base?: string;
  fetchManifest?: (url: string) => Promise<VoiceManifest | null>;
  createAudio?: () => AudioLike | null;
  /** no 'playing' within this: the file is treated as failed (ms) */
  startMs?: number;
  /** a line that never reports its end is ended after this (ms): speak() never hangs */
  maxMs?: number;
  /**
   * Speakers who have no recorded voice and always speak with the device's (Moscow's women: the open Russian voices are men's). Without
   * it, a line of theirs that the narrator recorded would play in the narrator's voice.
   */
  deviceSpeakers?: ReadonlySet<string>;
}

/** What the player found for each line (the e2e coverage report reads it). */
export interface VoiceStats {
  /** lines played from a file (to the end, or until cancelled) */
  recorded: number;
  /** lines handed to the wrapped engine: no file, or the file failed */
  fallback: number;
  /** '<voice>|<text>' of the lines with no file (the first 200) */
  missed: string[];
}

const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const RECORDED_VOICE: TtsVoiceInfo = { name: 'VOICEVOX (recorded)', lang: 'ja-JP', local: true };

const defaultFetch = async (url: string): Promise<VoiceManifest | null> => {
  try {
    const r = await fetch(url);
    return r.ok ? ((await r.json()) as VoiceManifest) : null;
  } catch {
    return null;
  }
};
const defaultAudio = (): AudioLike | null => (typeof Audio === 'function' ? new Audio() : null);

export class RecordedVoiceTts implements TtsPort {
  readonly stats: VoiceStats = { recorded: 0, fallback: 0, missed: [] };
  private manifest: VoiceManifest | null = null;
  /** text key -> a file in any voice (a replayed character line with no speaker given) */
  private anyVoice = new Map<string, string>();
  private loading: Promise<void> | null = null;
  private audio: AudioLike | null = null;
  private current: { stop: () => void } | null = null;
  /** the line being played sentence by sentence (cancel() and the next speak() end it) */
  private seq: object | null = null;
  /** the player's name: a sentence that says it is the one thing only the device voice can say */
  private playerName = '';
  private viaFile = false;
  private readonly base: string;
  private readonly fetchManifest: (url: string) => Promise<VoiceManifest | null>;
  private readonly createAudio: () => AudioLike | null;
  private readonly startMs: number;
  private readonly maxMs: number;
  private readonly deviceSpeakers: ReadonlySet<string>;

  constructor(private readonly inner: TtsPort, opts: RecordedVoiceOptions = {}) {
    this.base = opts.base ?? '/voice/';
    this.fetchManifest = opts.fetchManifest ?? defaultFetch;
    this.createAudio = opts.createAudio ?? defaultAudio;
    this.startMs = opts.startMs ?? 5000;
    this.maxMs = opts.maxMs ?? 30000;
    this.deviceSpeakers = opts.deviceSpeakers ?? new Set();
  }

  /** Fetch the manifest once; a missing or broken one just means every line uses the wrapped engine. */
  load(): Promise<void> {
    this.loading ??= this.fetchManifest(`${this.base}manifest.json`)
      .then((m) => {
        this.manifest = m && m.entries && typeof m.entries === 'object' ? m : null;
        for (const [k, hash] of Object.entries(this.manifest?.entries ?? {})) {
          const text = k.slice(k.indexOf('|') + 1);
          if (!this.anyVoice.has(text) || k.startsWith(`${NARRATOR}|`)) this.anyVoice.set(text, hash);
        }
      })
      .catch(() => undefined);
    return this.loading;
  }

  /** true once the manifest lists recorded lines */
  recorded(): boolean {
    return !!this.manifest && Object.keys(this.manifest.entries).length > 0;
  }

  /** URL of the recorded line: the speaker's own, else the narrator's, else any voice's; null when there is none */
  fileFor(text: string, who?: string): string | null {
    const e = this.manifest?.entries;
    if (!e || (who && this.deviceSpeakers.has(who))) return null;
    const hash = (who && e[voiceEntryKey(who, text)]) || e[voiceEntryKey(NARRATOR, text)] || this.anyVoice.get(voiceTextKey(text));
    return hash ? `${this.base}${hash}.mp3` : null;
  }

  /** The player's name (from the profile): lets a line that greets them by name keep the character's voice for its other sentences. */
  setPlayerName(name: string | null | undefined) {
    this.playerName = (name ?? '').trim();
  }

  /**
   * A line with no recording of its own, sentence by sentence: null unless every sentence is either recorded in the speaker's OWN voice
   * or says the player's name, with at least one of each. (Nothing else is split: a price line stays whole in the device voice.)
   */
  private sentenceParts(text: string, who?: string): Array<{ text: string; url: string | null }> | null {
    const e = this.manifest?.entries;
    const name = this.playerName;
    if (!e || !name || (who && this.deviceSpeakers.has(who))) return null;
    const sentences = splitSentences(text);
    if (sentences.length < 2) return null;
    const parts = sentences.map((s) => {
      const hash = e[voiceEntryKey(who ?? NARRATOR, s)];
      return { text: s, url: hash ? `${this.base}${hash}.mp3` : null };
    });
    const named = parts.filter((p) => !p.url);
    if (!named.length || named.length === parts.length || !named.every((p) => p.text.includes(name))) return null;
    return parts;
  }

  available() {
    void this.load();
    return this.recorded() || this.inner.available();
  }
  hasJapaneseVoice() {
    void this.load();
    return this.recorded() || this.inner.hasJapaneseVoice();
  }
  voicesReady() {
    return this.recorded() || this.inner.voicesReady();
  }
  speaking() {
    return this.current !== null || this.inner.speaking();
  }
  voiceName() {
    return this.inner.voiceName() ?? (this.recorded() ? RECORDED_VOICE.name : null);
  }
  japaneseVoices(): TtsVoiceInfo[] {
    return this.recorded() ? [RECORDED_VOICE, ...this.inner.japaneseVoices()] : this.inner.japaneseVoices();
  }
  voiceCount() {
    return this.inner.voiceCount() + (this.recorded() ? 1 : 0);
  }
  lastError(): TtsError | null {
    return this.viaFile ? null : this.inner.lastError();
  }
  simulated() {
    return this.viaFile ? false : this.inner.simulated();
  }

  /** From a user gesture: iOS only lets an audio element play later if it played once inside a gesture. */
  unlock() {
    this.inner.unlock();
    void this.load();
    const a = this.element();
    if (!a) return;
    try {
      a.src = SILENT_WAV;
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch {
      /* optional */
    }
  }

  cancel() {
    this.seq = null;
    const c = this.current;
    this.current = null;
    c?.stop();
    this.inner.cancel();
  }

  async speakSample(): Promise<TtsSampleResult> {
    await this.load();
    if (!this.fileFor(TTS_SAMPLE_JA)) return this.inner.speakSample();
    await this.speak(TTS_SAMPLE_JA, { rate: 0.9 });
    return this.viaFile ? { audible: true, voice: RECORDED_VOICE.name, error: null } : { audible: !this.inner.simulated() && !this.inner.lastError(), voice: this.inner.voiceName(), error: this.inner.lastError() };
  }

  async speak(text: string, o: SpeakOptions = {}): Promise<void> {
    this.cancel();
    const pending = { stop: () => undefined };
    this.current = pending;
    await this.load();
    if (this.current !== pending) return; // cancelled (or replaced) while the manifest loaded
    this.current = null;
    const url = this.fileFor(text, o.who);
    const a = url ? this.element() : null;
    if (!url || !a) {
      // a line that greets the player by name: the character's recorded voice for every sentence but the one with the name
      const parts = this.sentenceParts(text, o.who);
      const el = parts ? this.element() : null;
      if (parts && el) return this.speakParts(el, parts, o);
      this.stats.fallback++;
      if (this.stats.missed.length < 200) this.stats.missed.push(`${o.who ?? NARRATOR}|${text}`);
      this.viaFile = false;
      return this.inner.speak(text, o);
    }
    const ok = await this.play(a, url, o);
    this.viaFile = ok !== 'failed';
    if (ok !== 'failed') {
      this.stats.recorded++;
      return;
    }
    this.stats.fallback++;
    return this.inner.speak(text, o);
  }

  /**
   * Plays a line sentence by sentence: the recorded ones from their files, the one with the player's name through the device voice (left
   * out when the device has no Japanese voice: the name is on the screen). One onStart at the first sound, one onEnd at the end.
   */
  private async speakParts(a: AudioLike, parts: Array<{ text: string; url: string | null }>, o: SpeakOptions): Promise<void> {
    const token = {};
    this.seq = token;
    let started = false;
    const each: SpeakOptions = {
      rate: o.rate,
      who: o.who,
      onStart: () => {
        if (started) return;
        started = true;
        o.onStart?.();
      },
    };
    const deviceSpeaks = this.inner.hasJapaneseVoice();
    let files = 0;
    for (const p of parts) {
      if (this.seq !== token) break;
      if (p.url) {
        const how = await this.play(a, p.url, each);
        if (how === 'played') {
          files++;
          continue;
        }
        if (how === 'cancelled' || this.seq !== token) break;
      }
      // the sentence with the name, or a file that failed
      if (deviceSpeaks || p.url) await this.inner.speak(p.text, each);
    }
    if (this.seq === token) this.seq = null;
    this.viaFile = files > 0;
    if (files > 0) this.stats.recorded++;
    else this.stats.fallback++;
    if (!started) o.onStart?.();
    o.onEnd?.();
  }

  private element(): AudioLike | null {
    if (!this.audio) {
      try {
        this.audio = this.createAudio();
      } catch {
        this.audio = null;
      }
    }
    return this.audio;
  }

  /** Play one file: 'played' when it ended, 'failed' when it could not start (fall back), 'cancelled' by cancel() / the next speak(). */
  private play(a: AudioLike, url: string, o: SpeakOptions): Promise<'played' | 'failed' | 'cancelled'> {
    return new Promise((resolve) => {
      let started = false;
      let settled = false;
      const timer = setTimeout(() => !started && finish('failed'), this.startMs);
      const guard = setTimeout(() => finish('played'), this.maxMs);
      const onPlaying = () => {
        if (started) return;
        started = true;
        o.onStart?.();
        const d = a.duration;
        if (o.onDuration && typeof d === 'number' && Number.isFinite(d) && d > 0) o.onDuration(d / Math.max(0.5, a.playbackRate || 1));
      };
      const onEnded = () => finish('played');
      const onError = () => finish(started ? 'played' : 'failed');
      const finish = (how: 'played' | 'failed' | 'cancelled') => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(guard);
        a.removeEventListener('playing', onPlaying);
        a.removeEventListener('ended', onEnded);
        a.removeEventListener('error', onError);
        if (this.current === handle) this.current = null;
        if (how !== 'played') {
          try {
            a.pause();
          } catch {
            /* ignore */
          }
        }
        // a cancelled or finished line ends here; a failed one is handed to the fallback, which calls the callbacks itself
        if (how !== 'failed') {
          if (!started) o.onStart?.();
          o.onEnd?.();
        }
        resolve(how);
      };
      const handle = { stop: () => finish('cancelled') };
      this.current = handle;
      a.addEventListener('playing', onPlaying);
      a.addEventListener('ended', onEnded);
      a.addEventListener('error', onError);
      try {
        a.src = url;
        a.playbackRate = Math.min(2, Math.max(0.5, o.rate ?? 1));
        a.preservesPitch = true;
        const p = a.play();
        if (p && typeof p.then === 'function') p.then(onPlaying, () => finish('failed'));
      } catch {
        finish('failed');
      }
    });
  }
}

/** The audio report as the player sees it: recorded voices make the speaker ready even with no device voice. */
export function withRecordedVoices(r: AudioReport, recorded: boolean): AudioReport {
  if (!recorded) return r;
  const { issues: _old, ...base } = r;
  const tts = { ...base.tts, available: true, voicesReady: true, jaVoices: [RECORDED_VOICE, ...base.tts.jaVoices] };
  const next = { ...base, tts };
  return { ...next, issues: deriveAudioIssues(next) };
}
