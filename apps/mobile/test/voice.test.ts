import { describe, expect, it } from 'vitest';
import { customerVoice, LEXICON, MADRID_CHARACTERS, MOSCOW_CHARACTERS, MOSCOW_PACK, resolveLine, SCENARIOS } from '@lw/content';
import { NullTts, collectAudioReport } from '@lw/engine';
import { splitSentences, voiceEntryKey, voiceTextKey, type VoiceManifest } from '../src/voice/key';
import { RecordedVoiceTts, withRecordedVoices, type AudioLike } from '../src/voice/RecordedVoiceTts';
import { CUSTOMER, NARRATOR, VOICE_CREDITS, VOICE_SPEAKERS } from '../src/voice/voices';
import { voiceLines } from '../../../tools/voice/lines';
import { readingDe, voiceLinesDe } from '../../../tools/voice/lines-de';
import { DE_VOICES } from '../src/voice/voices-de';
import { readingNl, voiceLinesNl } from '../../../tools/voice/lines-nl';
import { NL_VOICES } from '../src/voice/voices-nl';
import { readingEs, voiceLinesEs } from '../../../tools/voice/lines-es';
import { ES_VOICES } from '../src/voice/voices-es';
import { readingRu, voiceLinesRu } from '../../../tools/voice/lines-ru';
import { RU_DEVICE_SPEAKERS, RU_VOICES } from '../src/voice/voices-ru';

/** An audio element that plays (or fails) when the test says so. */
class FakeAudio implements AudioLike {
  src = '';
  playbackRate = 1;
  preservesPitch = false;
  played: string[] = [];
  paused = 0;
  private fns = new Map<string, Set<() => void>>();
  constructor(private mode: 'ok' | 'error' | 'reject' | 'manual' = 'ok') {}
  addEventListener(t: string, fn: () => void) {
    if (!this.fns.has(t)) this.fns.set(t, new Set());
    this.fns.get(t)!.add(fn);
  }
  removeEventListener(t: string, fn: () => void) {
    this.fns.get(t)?.delete(fn);
  }
  emit(t: string) {
    for (const fn of [...(this.fns.get(t) ?? [])]) fn();
  }
  play() {
    if (this.src.startsWith('data:')) return Promise.resolve();
    this.played.push(this.src);
    if (this.mode === 'reject') return Promise.reject(new Error('NotAllowedError'));
    if (this.mode === 'error') {
      // a missing or broken file: the element reports an error and play() rejects (NotSupportedError)
      setTimeout(() => this.emit('error'), 0);
      return new Promise<void>((_, reject) => setTimeout(() => reject(new Error('NotSupportedError')), 1));
    }
    if (this.mode === 'ok')
      setTimeout(() => {
        this.emit('playing');
        this.emit('ended');
      }, 0);
    // play() settles once playback starts
    return this.mode === 'manual' ? new Promise<void>((res) => this.addEventListener('playing', res)) : Promise.resolve();
  }
  pause() {
    this.paused++;
  }
}

const MANIFEST: VoiceManifest = {
  v: 1,
  voices: { kenji: 13, narrator: 29 },
  entries: { [voiceEntryKey('kenji', 'いらっしゃい！')]: 'aaa111', [voiceEntryKey(NARRATOR, 'お水|を|ください|。')]: 'bbb222' },
};
const make = (audio: FakeAudio, manifest: VoiceManifest | null = MANIFEST) => {
  const inner = new NullTts();
  const tts = new RecordedVoiceTts(inner, { base: 'voice/', fetchManifest: async () => manifest, createAudio: () => audio, startMs: 50 });
  return { inner, tts };
};

describe('recorded voice key', () => {
  it('ignores markup bars, spaces, width and the closing punctuation', () => {
    expect(voiceTextKey('お水|を|ください|。')).toBe('お水をください');
    expect(voiceTextKey(' お水 を ください！')).toBe('お水をください');
    expect(voiceTextKey('はい、どうぞ？')).toBe('はい、どうぞ');
    expect(voiceTextKey('ｺｰﾋｰ')).toBe('コーヒー'); // NFKC
    expect(voiceEntryKey('mio', 'ね！')).toBe('mio|ね');
  });
});

describe('RecordedVoiceTts', () => {
  it('plays the speaker’s file, else the narrator’s, at the asked rate', async () => {
    const a = new FakeAudio();
    const { inner, tts } = make(a);
    const ends: string[] = [];
    await tts.speak('いらっしゃい', { who: 'kenji', rate: 0.58, onStart: () => ends.push('start'), onEnd: () => ends.push('end') });
    expect(a.played).toEqual(['voice/aaa111.mp3']);
    expect(a.playbackRate).toBe(0.58);
    expect(ends).toEqual(['start', 'end']);
    await tts.speak('お水をください。', { who: 'mio' }); // no Mio recording: the narrator's
    expect(a.played[1]).toBe('voice/bbb222.mp3');
    await tts.speak('いらっしゃい'); // a replayed line, no speaker given: Kenji's recording
    expect(a.played[2]).toBe('voice/aaa111.mp3');
    expect(inner.spoken).toEqual([]);
    expect(tts.stats).toMatchObject({ recorded: 3, fallback: 0 });
    expect(tts.hasJapaneseVoice()).toBe(true);
    expect(tts.lastError()).toBeNull();
  });

  it('falls back to the device voice with no file, a failed file, a refused play or no manifest', async () => {
    const one = make(new FakeAudio());
    await one.tts.speak('こんばんは', { who: 'kenji' });
    expect(one.inner.spoken).toEqual(['こんばんは']);
    expect(one.tts.stats.missed).toEqual(['kenji|こんばんは']);
    for (const mode of ['error', 'reject', 'manual'] as const) {
      const m = make(new FakeAudio(mode)); // manual: never starts, the start guard gives up
      await m.tts.speak('いらっしゃい', { who: 'kenji' });
      expect(m.inner.spoken).toEqual(['いらっしゃい']);
      expect(m.tts.stats.fallback).toBe(1);
    }
    const none = make(new FakeAudio(), null);
    await none.tts.speak('いらっしゃい', { who: 'kenji' });
    expect(none.inner.spoken).toEqual(['いらっしゃい']);
    expect(none.tts.recorded()).toBe(false);
    expect(none.tts.hasJapaneseVoice()).toBe(false); // NullTts has none either
  });

  it('cancel() and the next speak() end the playing line without falling back', async () => {
    const a = new FakeAudio('manual');
    const { inner, tts } = make(a);
    await tts.load();
    let ended = 0;
    const p = tts.speak('いらっしゃい', { who: 'kenji', onEnd: () => ended++ });
    await new Promise((r) => setTimeout(r, 0));
    a.emit('playing');
    expect(tts.speaking()).toBe(true);
    tts.cancel();
    await p;
    expect(ended).toBe(1);
    expect(a.paused).toBeGreaterThan(0);
    expect(tts.speaking()).toBe(false);
    const q = tts.speak('いらっしゃい', { who: 'kenji' });
    await new Promise((r) => setTimeout(r, 0));
    a.emit('playing');
    const r2 = tts.speak('お水をください'); // replaces the first
    await q;
    await new Promise((r) => setTimeout(r, 0));
    a.emit('playing');
    a.emit('ended');
    await r2;
    expect(inner.spoken).toEqual([]);
  });

  it('never hangs on a file that starts but never ends', async () => {
    const a = new FakeAudio('manual');
    const tts = new RecordedVoiceTts(new NullTts(), { base: 'voice/', fetchManifest: async () => MANIFEST, createAudio: () => a, maxMs: 30 });
    const p = tts.speak('いらっしゃい', { who: 'kenji' });
    await new Promise((r) => setTimeout(r, 0));
    a.emit('playing');
    await p;
    expect(tts.stats.recorded).toBe(1);
  });

  it('makes the audio report ready when there are recordings', async () => {
    const r = await collectAudioReport({ navigator: { userAgent: 'x' }, isSecureContext: true });
    expect(r.issues.map((i) => i.id)).toContain('no-tts');
    const w = withRecordedVoices(r, true);
    expect(w.tts.available).toBe(true);
    expect(w.issues.map((i) => i.id)).not.toContain('no-tts');
    expect(w.issues.map((i) => i.id)).not.toContain('no-ja-voice');
    expect(withRecordedVoices(r, false)).toBe(r);
  });
});

describe('a line that greets the player by name', () => {
  /** a device that has a Japanese voice (NullTts has none) */
  class JaTts extends NullTts {
    override hasJapaneseVoice() {
      return true;
    }
  }
  const NAMED: VoiceManifest = {
    v: 1,
    voices: { kenji: 13, narrator: 29 },
    entries: {
      [voiceEntryKey('kenji', 'いらっしゃい！')]: 'aaa111',
      [voiceEntryKey('kenji', 'いつもありがとうございます。')]: 'ccc333',
      [voiceEntryKey(NARRATOR, 'お水をください。')]: 'bbb222',
    },
  };
  const LINE = 'サムさん！いらっしゃい！いつもありがとうございます。';
  const build = (inner: NullTts, audio = new FakeAudio(), name: string | null = 'サム') => {
    const tts = new RecordedVoiceTts(inner, { base: 'voice/', fetchManifest: async () => NAMED, createAudio: () => audio, startMs: 50 });
    tts.setPlayerName(name);
    return { tts, audio, inner };
  };

  it('splits a line into its sentences, each with its closing punctuation', () => {
    expect(splitSentences(LINE)).toEqual(['サムさん！', 'いらっしゃい！', 'いつもありがとうございます。']);
    expect(splitSentences('あっ、落ちました…。もう一回！')).toEqual(['あっ、落ちました…。', 'もう一回！']);
    expect(splitSentences('{name}|さん！|いつも|ありがとう|ございます。').map((x) => voiceTextKey(x))).toEqual(['{name}さん', 'いつもありがとうございます']);
    expect(splitSentences('こんにちは')).toEqual(['こんにちは']);
  });

  it('plays the recorded sentences in the speaker’s voice and hands only the name to the device voice, with one start and one end', async () => {
    const { tts, audio, inner } = build(new JaTts());
    let starts = 0;
    let ends = 0;
    await tts.speak(LINE, { who: 'kenji', onStart: () => starts++, onEnd: () => ends++ });
    expect(inner.spoken).toEqual(['サムさん！']);
    expect(audio.played).toEqual(['voice/aaa111.mp3', 'voice/ccc333.mp3']);
    expect([starts, ends]).toEqual([1, 1]);
    expect(tts.stats).toMatchObject({ recorded: 1, fallback: 0 });
  });

  it('leaves the name out on a device with no Japanese voice: the recorded sentences still play', async () => {
    const { tts, audio, inner } = build(new NullTts());
    let ends = 0;
    await tts.speak(LINE, { who: 'kenji', onEnd: () => ends++ });
    expect(inner.spoken).toEqual([]);
    expect(audio.played).toEqual(['voice/aaa111.mp3', 'voice/ccc333.mp3']);
    expect(ends).toBe(1);
  });

  it('splits nothing else: a price line, a line with no name set, and another voice’s recording stay whole in the device voice', async () => {
    const price = build(new JaTts());
    await price.tts.speak('いらっしゃい！三百円です。', { who: 'kenji' });
    expect(price.inner.spoken).toEqual(['いらっしゃい！三百円です。']);
    expect(price.audio.played).toEqual([]);
    const noName = build(new JaTts(), new FakeAudio(), null);
    await noName.tts.speak(LINE, { who: 'kenji' });
    expect(noName.inner.spoken).toEqual([LINE]);
    // the narrator has 「お水をください。」, Kenji has not: the line must not change to the narrator's voice half-way
    const other = build(new JaTts());
    await other.tts.speak('サムさん！お水をください。', { who: 'kenji' });
    expect(other.inner.spoken).toEqual(['サムさん！お水をください。']);
    expect(other.audio.played).toEqual([]);
  });

  it('cancel() ends the sequence: the next sentence is not played and the line ends once', async () => {
    const a = new FakeAudio('manual');
    const { tts, inner } = build(new JaTts(), a);
    await tts.load();
    let ends = 0;
    const p = tts.speak(LINE, { who: 'kenji', onEnd: () => ends++ });
    await new Promise((r) => setTimeout(r, 0));
    expect(inner.spoken).toEqual(['サムさん！']);
    await new Promise((r) => setTimeout(r, 0));
    a.emit('playing'); // 「いらっしゃい！」 is playing
    tts.cancel();
    await p;
    expect(a.played).toEqual(['voice/aaa111.mp3']);
    expect(ends).toBe(1);
    expect(tts.speaking()).toBe(false);
  });
});

describe('the recorded lines', () => {
  const lines = voiceLines();
  const keys = new Set(lines.flatMap((l) => [l.text, ...l.alias].map((t) => voiceEntryKey(l.voice, t))));

  it('cover each scenario’s opening line as the conversation says it, in the character’s voice', () => {
    for (const s of SCENARIOS) {
      const line = s.nodes[s.start].say.find((v) => !/[{}]/.test(v.line.ja))?.line;
      if (!line || !VOICE_SPEAKERS[s.characterId]) continue;
      expect(keys.has(voiceEntryKey(s.characterId, resolveLine(line, LEXICON).plain)), `${s.id}: ${line.ja}`).toBe(true);
    }
  });

  it('cover slot lines once per choice (Yuki’s “コーヒーですね”), not lines with the player’s name', () => {
    expect(keys.has(voiceEntryKey('yuki', 'コーヒーですね。ホットですか、アイスですか？'))).toBe(true);
    const named = SCENARIOS.flatMap((s) => Object.values(s.nodes).flatMap((n) => n.say.map((v) => ({ who: s.characterId, line: v.line })))).find((x) => x.line.ja.includes('{name}'))!;
    expect(keys.has(voiceEntryKey(named.who, resolveLine(named.line, LEXICON, { name: { ja: 'サム', raw: true } }).plain))).toBe(false);
  });

  it('cover the name-free sentences of a line that greets the player by name, in the speaker’s voice (the name itself is the device’s)', () => {
    // Tanaka: 「{name}さん！いらっしゃいませ！あ、いつもありがとうございます。」 and 「{name}さんですね。これからもよろしくお願いします！ごゆっくりどうぞ。」
    for (const text of ['いらっしゃいませ！', 'あ、いつもありがとうございます。', 'これからもよろしくお願いします！', 'ごゆっくりどうぞ。']) expect(keys.has(voiceEntryKey('tanaka', text)), text).toBe(true);
    // Kenji speaks plainly
    expect(keys.has(voiceEntryKey('kenji', 'これからもよろしく！'))).toBe(true);
    // the question itself has no name in it: recorded whole
    expect(keys.has(voiceEntryKey('tanaka', 'いらっしゃいませ。いつもありがとうございます。あのう、お名前は？'))).toBe(true);
    expect([...keys].some((k) => k.includes('{name}'))).toBe(false);
  });

  it('cover lexicon words by surface, shift customers, and every voice has a speaker and a credit', () => {
    expect(keys.has(voiceEntryKey(NARRATOR, '桜町'))).toBe(true);
    expect(lines.some((l) => l.voice === CUSTOMER)).toBe(true);
    for (const l of lines) expect(VOICE_SPEAKERS[l.voice], l.voice).toBeTruthy();
    for (const v of Object.values(VOICE_SPEAKERS)) expect(VOICE_CREDITS).toContain(`VOICEVOX:${v.name}`);
    expect(lines.every((l) => !/[{}]/.test(l.text))).toBe(true);
  });
});

describe('German voice lines (Berlin)', () => {
  const lines = voiceLinesDe();
  it('collects every Berlin line for a voice that exists, never a line with a runtime variable', () => {
    expect(lines.length).toBeGreaterThan(600);
    for (const l of lines) {
      expect(DE_VOICES[l.voice], l.voice).toBeDefined();
      expect(l.text, l.text).not.toMatch(/[{}…]/);
    }
    const has = (voice: string, text: string) => lines.some((l) => l.voice === voice && l.text === text);
    expect(has('jana', 'Guten Morgen! Was darf es sein?')).toBe(true);
    expect(has('narrator', 'Zwei Brötchen, bitte.')).toBe(true);
    // a priced line: its sentence without the price is recorded, the price is not
    expect(has('jana', 'Bar oder mit Karte?')).toBe(true);
    expect(lines.some((l) => /€/.test(l.text) && /\{total\}/.test(l.text))).toBe(false);
    // a slot line, once per option
    expect(has('greta', 'Ah, das Fahrrad! Ein schönes Stück!')).toBe(true);
    // the small talk, in the shopkeeper's voice
    expect(has('murat', 'Hallo! Brr, kalt heute! Mögen Sie den Winter?')).toBe(true);
    // the beats, the friends' facts, the dictionary
    expect(has('lena', 'Was ist dein Traum hier in Berlin?')).toBe(true);
    expect(has('kofi', 'Ich repariere Fahrräder.')).toBe(true);
    expect(has('narrator', 'Brötchen')).toBe(true);
    // German step 5: the places of Chapters 4-6 in their people's voices, the friends' chats, a present handed to any of the three
    expect(has('anke', 'Guten Tag! Was kann ich für Sie tun?')).toBe(true);
    expect(has('uwe', 'Bitte schön! Prost!')).toBe(true);
    expect(has('krause', 'Guten Tag. Haben Sie einen Termin?')).toBe(true);
    expect(has('jonas', 'Wie läuft es mit dem Deutsch?')).toBe(true);
    for (const f of ['lena', 'kofi', 'jonas']) expect(has(f, 'Echt? Wie toll! Vielen Dank!'), f).toBe(true);
    expect(has('lena', 'Es ist Sonntag! Ich backe einen Apfelkuchen. Hilfst du mir?')).toBe(true);
    // the Späti's shift: Murat's offer, each customer in their voice, the staff's sentences in the narrator's
    expect(has('murat', 'Hallo! Ich brauche abends Hilfe an der Kasse. Möchten Sie hier arbeiten?')).toBe(true);
    expect(has(customerVoice('de', 'sp_mate'), 'Eine Club-Mate, bitte.')).toBe(true);
    expect(has(customerVoice('de', 'sp_note'), 'Eine Club-Mate und eine Cola, bitte. Hier sind fünf Euro.')).toBe(true);
    expect(has('narrator', 'Das macht 2,05 €.')).toBe(true);
    expect(has('narrator', 'Sie bekommen 1,20 € zurück.')).toBe(true);
    expect(has('narrator', 'Danke schön! Schönen Abend noch!')).toBe(true);
    expect(has('narrator', 'Hallo!')).toBe(true);
  });

  it('reads prices and letters the way a German says them', () => {
    expect(readingDe('Eine Kurzstrecke kostet 2,60 €.')).toBe('Eine Kurzstrecke kostet zwei Euro sechzig.');
    expect(readingDe('Einen Fahrschein für Berlin AB, bitte.')).toBe('Einen Fahrschein für Berlin A B, bitte.');
    expect(readingDe('Die WG ist da drüben.')).toBe('Die W G ist da drüben.');
  });

  it('gives every Berlin character a voice of their own (no two the same model, pitch and pace)', () => {
    const sig = Object.values(DE_VOICES).map((v) => `${v.model}:${v.pitch}:${v.speed}`);
    expect(new Set(sig).size).toBe(sig.length);
  });
});


describe('Dutch voice lines (Amsterdam)', () => {
  const lines = voiceLinesNl();
  it('collects every Amsterdam line for a voice that exists, never a line with a runtime variable', () => {
    expect(lines.length).toBeGreaterThan(500);
    for (const l of lines) {
      expect(NL_VOICES[l.voice], l.voice).toBeDefined();
      expect(l.text, l.text).not.toMatch(/[{}…]/);
    }
    const has = (voice: string, text: string) => lines.some((l) => l.voice === voice && l.text === text);
    expect(has('femke', 'Goedemorgen! Wat mag het zijn?')).toBe(true);
    expect(has('narrator', 'Een koffie verkeerd, graag.')).toBe(true);
    // a priced line: its sentence without the price is recorded, the price is not
    expect(has('femke', 'Pinnen of contant?')).toBe(true);
    // a price is recorded only in a fixed sentence of the shift (the conversations' prices are the device's)
    for (const l of lines.filter((x) => /€/.test(x.text))) expect(l.text, l.text).toMatch(/^(Dat is dan|U krijgt) € [\d.,]+( terug)?\.$/);
    // a slot line, once per option
    expect(has('sanne', 'Wat leuk! Egypte wil ik ook eens zien. Wat doe je graag in je vrije tijd?')).toBe(true);
    // the regulars and the small talk, in the shopkeeper's voice
    expect(has('kees', 'Ah, u weer! Goedemiddag! Kan ik u helpen?')).toBe(true);
    expect(has('mo', 'Hallo! Brr, koud vandaag! Houdt u van de winter?')).toBe(true);
    expect(has('narrator', 'Nee, ik heb het koud.')).toBe(true);
    // the beats, the friends' facts, the dictionary
    expect(has('femke', 'Hallo! Bent u nieuw hier? Welkom in Amsterdam!')).toBe(true);
    expect(has('daan', 'Ik ben fietskoerier.')).toBe(true);
    expect(has('narrator', 'stroopwafel')).toBe(true);
    // Chapters 4–6: the drogist, the brown café, the gemeente, the friends' chats, presents and hang-outs
    expect(has('mirjam', 'Goedemiddag! Kan ik u ergens mee helpen?')).toBe(true);
    expect(has('mirjam', 'Wat vervelend. Ik raad keelpastilles aan. Wilt u die?')).toBe(true);
    expect(has('joop', 'Alstublieft! Proost!')).toBe(true);
    expect(has('joop', 'Hier kunt u alleen pinnen.')).toBe(true);
    expect(has('ilse', 'Goedemorgen. Heeft u een afspraak?')).toBe(true);
    expect(has('noor', 'Hoe gaat het met je Nederlands?')).toBe(true);
    for (const f of ['sanne', 'daan', 'noor']) expect(has(f, 'Echt? Wat leuk! Heel erg bedankt!'), f).toBe(true);
    expect(has('sanne', 'Top! Kun je de melk en de eieren pakken?')).toBe(true);
    // the café's shift: Femke's offer, each guest in their voice, the staff's sentences in the narrator's
    expect(has('femke', 'Hallo! Het is zo druk vandaag. Wilt u mij helpen in het café?')).toBe(true);
    expect(has(customerVoice('nl', 'cf_koffie'), 'Een koffie, graag.')).toBe(true);
    expect(has(customerVoice('nl', 'cf_split'), 'Een koffie en een thee, graag. We betalen apart.')).toBe(true);
    expect(has('narrator', 'Dat is dan € 3,00.')).toBe(true);
    expect(has('narrator', 'Dat is dan € 2,80.')).toBe(true);
    expect(has('narrator', 'U krijgt € 2,70 terug.')).toBe(true);
    expect(has('narrator', 'Dank u wel! Fijne dag nog!')).toBe(true);
    expect(has('narrator', 'Hallo, welkom!')).toBe(true);
  });

  it('reads prices and letters the way a Dutch speaker says them', () => {
    expect(readingNl('Dat is dan € 2,50.')).toBe('Dat is dan twee euro vijftig.');
    expect(readingNl('Een dagkaart kost € 9,50.')).toBe('Een dagkaart kost negen euro vijftig.');
    expect(readingNl('De GVB is hier.')).toBe('De G V B is hier.');
    expect(readingNl('Dat is dan € 10,40.')).toBe('Dat is dan tien euro veertig.');
  });

  it('gives every Amsterdam character a voice of their own, men and women apart, the narrator in Netherlands Dutch', () => {
    const sig = Object.values(NL_VOICES).map((v) => `${v.model}:${v.pitch}:${v.speed}`);
    expect(new Set(sig).size).toBe(sig.length);
    for (const w of ['femke', 'ingrid', 'sanne', 'noor', 'mirjam', 'ilse', 'customer']) expect(NL_VOICES[w]!.model, w).toBe('nl_BE-nathalie-medium');
    for (const m of ['kees', 'daan', 'jesse', 'mo', 'joop', 'customer_m']) expect(NL_VOICES[m]!.model, m).toMatch(/^nl_NL-/);
    expect(NL_VOICES[NARRATOR]!.model).toMatch(/^nl_NL-/);
  });
});

describe('Spanish voice lines (Madrid)', () => {
  const lines = voiceLinesEs();
  it('collects every Madrid line for a voice that exists, never a line with a runtime variable', () => {
    expect(lines.length).toBeGreaterThan(400);
    for (const l of lines) {
      expect(ES_VOICES[l.voice], l.voice).toBeDefined();
      expect(l.text, l.text).not.toMatch(/[{}…]/);
    }
    const has = (voice: string, text: string) => lines.some((l) => l.voice === voice && l.text === text);
    expect(has('lola', '¡Buenos días! ¿Qué te pongo?')).toBe(true);
    expect(has('narrator', 'Un café con leche, por favor.')).toBe(true);
    // a priced line: its sentence without the price is recorded, the price is not
    expect(has('lola', '¿Con tarjeta o en efectivo?')).toBe(true);
    expect(lines.some((l) => /€/.test(l.text) && l.voice !== 'narrator')).toBe(false);
    expect(has('carmen', 'Buenos días. ¿Qué desea?')).toBe(true);
    expect(has('andres', 'Aquí tiene. ¿Algo más? Tengo un aceite de oliva buenísimo.')).toBe(true);
    expect(has('rafa', '¡Que aproveche!')).toBe(true);
    expect(has('marisa', 'Aquí tiene su tarjeta. Recuerde validarla en los tornos. ¡Buen viaje!')).toBe(true);
    // the friends, the beats, the facts, the culture phrases, the dictionary
    expect(has('lucia', '¿Cuál es tu sueño aquí en Madrid?')).toBe(true);
    expect(has('javi', 'Toco la guitarra en el balcón.')).toBe(true);
    expect(has('nadia', 'Mi familia es de Tánger.')).toBe(true);
    expect(has('narrator', '¿Quién es el último?')).toBe(true);
    expect(has('narrator', 'churros')).toBe(true);
    expect(has('narrator', '¡Hasta luego!')).toBe(true);
    // Spanish step 3: the regulars' greetings and small talk in each shopkeeper's voice (tú at the bar, usted at the panadería)
    expect(has('lola', '¡Hola! ¡Otra vez por aquí! ¿Qué te pongo hoy?')).toBe(true);
    expect(has('lola', '¡Buenos días! ¡Qué calor hace hoy! ¿Te gusta el verano?')).toBe(true);
    expect(has('carmen', 'Buenos días. ¡Qué calor hace hoy! ¿Le gusta el verano?')).toBe(true);
    expect(has('andres', '¡Qué bien! ¡Que lo pase bien! Bueno, ¿qué le pongo?')).toBe(true);
    // the friends' chats, and the hand-over of a present in each friend's own voice
    expect(has('javi', '¿Tocas algún instrumento?')).toBe(true);
    expect(has('nadia', '¡Qué rico! A mí me encanta el cuscús de mi madre.')).toBe(true);
    for (const f of ['lucia', 'javi', 'nadia']) expect(has(f, '¿En serio? ¡Qué ilusión! ¡Muchísimas gracias!'), f).toBe(true);
    expect(has('narrator', 'Me encanta la paella.')).toBe(true);
  });

  it('reads prices the way Madrid says them', () => {
    expect(readingEs('Son 2,50 €.')).toBe('Son dos euros con cincuenta.');
    expect(readingEs('Son 12,20 €.')).toBe('Son doce euros con veinte.');
  });

  it('gives every Madrid character a voice of their own: the women Sharvard’s woman, the men davefx or Sharvard’s man', () => {
    const sig = Object.values(ES_VOICES).map((v) => `${v.model}#${v.speaker ?? ''}:${v.pitch}:${v.speed}`);
    expect(new Set(sig).size).toBe(sig.length);
    for (const w of ['lola', 'carmen', 'marisa', 'lucia', 'nadia', 'customer', 'pilar', 'concha']) expect(ES_VOICES[w], w).toMatchObject({ model: 'es_ES-sharvard-medium', speaker: 1 });
    for (const m of ['andres', 'rafa', 'narrator']) expect(ES_VOICES[m]!.model, m).toBe('es_ES-davefx-medium');
    for (const m of ['javi', 'customer_m', 'manolo']) expect(ES_VOICES[m], m).toMatchObject({ model: 'es_ES-sharvard-medium', speaker: 0 });
    // every character of the street speaks in a recorded voice of their own
    for (const c of MADRID_CHARACTERS) expect(ES_VOICES[c.id], c.id).toBeDefined();
  });

  it('records the churrería job: each customer in their voice, the staff’s sentences (usted) and Rafa’s offer', () => {
    const has = (voice: string, text: string) => lines.some((l) => l.voice === voice && l.text === text);
    expect(has(customerVoice('es', 'cu_churros'), 'Una ración de churros, por favor.')).toBe(true);
    expect(has(customerVoice('es', 'cu_split'), 'Un chocolate y un café con leche. Pagamos por separado.')).toBe(true);
    expect(has('narrator', 'Son 4,70 €.')).toBe(true);
    expect(has('narrator', 'Le devuelvo 15,00 €.')).toBe(true);
    expect(has('narrator', '¡Aquí tiene! ¡Que aproveche!')).toBe(true);
    expect(has('narrator', '¡Hola, buenos días!')).toBe(true);
    expect(has('rafa', '¡Hola! Hoy hay muchísima gente. ¿Me echas una mano en la churrería?')).toBe(true);
    // a price is only ever the staff's, as Madrid's cashier says it
    for (const l of lines.filter((x) => /€/.test(x.text))) expect(l.text, l.text).toMatch(/^(Son|Le devuelvo) [\d.,]+ €\.$/);
  });

  it('records Chapters 4-6: the hang-outs in the friends’ voices, the new places in their staff’s', () => {
    const has = (voice: string, text: string) => lines.some((l) => l.voice === voice && l.text === text);
    expect(has('lucia', 'Pregunta importante: ¿tortilla con cebolla o sin cebolla?')).toBe(true);
    expect(has('javi', '¡Corre, corre! ¡Gol! ¡Gol del Atleti!')).toBe(true);
    expect(has('nadia', 'Mira, el estanque y las barcas. ¡Qué bonito!')).toBe(true);
    expect(has('pilar', 'Buenos días. ¿Qué le pasa?')).toBe(true);
    expect(has('manolo', 'Aquí tienes, con su tapa: unas aceitunas. ¿Quieres una ración?')).toBe(true);
    expect(has('concha', 'Buenos días. ¿Tiene cita previa?')).toBe(true);
    expect(has('concha', 'Con cita previa, su pasaporte y su contrato de alquiler, es muy rápido.')).toBe(true);
    expect(has('narrator', 'Quiero empadronarme.')).toBe(true);
  });
});

describe('Russian voice lines (Moscow)', () => {
  const lines = voiceLinesRu();
  const has = (voice: string, text: string) => lines.some((l) => l.voice === voice && l.text === text);
  it('collects every Moscow line for a recorded voice, never a line with a runtime variable, never a woman’s line in a man’s voice', () => {
    expect(lines.length).toBeGreaterThan(400);
    for (const l of lines) {
      expect(RU_VOICES[l.voice], l.voice).toBeDefined();
      expect(l.text, l.text).not.toMatch(/[{}…]/);
    }
    expect(has('narrator', 'Капучино, пожалуйста.')).toBe(true);
    expect(has('narrator', 'Здравствуйте!')).toBe(true);
    expect(has('narrator', 'Хлеб — всему голова.')).toBe(true);
    expect(has('narrator', 'пряник')).toBe(true);
    expect(has('narrator', 'И тульский пряник, пожалуйста.')).toBe(true);
    expect(has('rustam', 'Здравствуйте! Какие цветы вам?')).toBe(true);
    expect(has('rustam', 'Ой, нет! Чётное число цветов дарят только на похоронах. Давайте три или пять?')).toBe(true);
    expect(has('misha', 'Отлично! В субботу играет наша команда. Пойдём вместе на матч?')).toBe(true);
    expect(has('misha', 'Я программист в банке.')).toBe(true);
    expect(has('misha', 'Правда? Как здорово! Огромное спасибо!')).toBe(true);
    // Russian step 3: Rustam's small talk as a regular's florist, Misha's chat of the day, the learner's chips in the narrator's voice
    expect(has('rustam', 'Здравствуйте! Рад вас снова видеть! Какие цветы вам сегодня?')).toBe(true);
    expect(has('rustam', 'Здравствуйте! Какой сегодня мороз! Вам нравится зима?')).toBe(true);
    expect(has('rustam', 'Мне тоже! Итак, какие цветы вам?')).toBe(true);
    expect(has('misha', 'А какой спорт у вас в стране самый популярный?')).toBe(true);
    expect(has('misha', 'Вкусно! А я больше всего люблю шашлык.')).toBe(true);
    expect(has('narrator', 'Да, я люблю зиму.')).toBe(true);
    expect(has('narrator', '«Шукран» значит «спасибо».')).toBe(true);
    // Russian step 4: Boris at the apteka, Kostya at «Огонёк», the hang-outs and the toast in the narrator's voice; Svetlana is a woman's
    expect(has('boris', 'Здравствуйте. Что вас беспокоит?')).toBe(true);
    expect(has('boris', 'Понятно. Советую вот эти леденцы от горла. Будете брать?')).toBe(true);
    expect(has('kostya', 'Добрый вечер! Что будете пить?')).toBe(true);
    expect(has('kostya', 'Добрый вечер! Рад вас снова видеть! Что будете пить?')).toBe(true);
    expect(has('misha', 'Гол! Гол! Мы забили!')).toBe(true);
    expect(has('narrator', 'За дружбу!')).toBe(true);
    expect(has('narrator', 'Здравствуйте! Хотите посмотреть?')).toBe(true);
    expect(lines.some((l) => l.text === 'Здравствуйте. У вас есть талон?')).toBe(false);
    // the women's chats and small talk stay the device's
    expect(lines.some((l) => l.text === 'Вкусно! А я обожаю бабушкины блины.')).toBe(false);
    expect(lines.some((l) => l.text === 'Здравствуйте! Рада вас снова видеть! Что будете заказывать?')).toBe(false);
    // the women speak with the device's voice: none of their lines is recorded, in any voice
    for (const w of ['dasha', 'galina', 'nina', 'olga', 'anya', 'leila', 'svetlana']) expect(lines.some((l) => l.voice === w), w).toBe(false);
    expect(lines.some((l) => l.text === 'Здравствуйте! Что будете заказывать?')).toBe(false);
    expect(lines.some((l) => /₽/.test(l.text) && l.voice !== 'narrator')).toBe(false);
  });

  it('reads prices the way Moscow says them', () => {
    expect(readingRu('С вас 250 ₽.')).toBe('С вас двести пятьдесят рублей.');
    expect(readingRu('С вас 1 200 ₽.')).toBe('С вас тысяча двести рублей.');
    expect(readingRu('21,50 ₽')).toBe('двадцать один рубль пятьдесят копеек');
    expect(readingRu('Ваша сдача — 1 400 ₽.')).toBe('Ваша сдача — тысяча четыреста рублей.');
  });

  it('records the coffee-shop job: the men among the guests in their voice, the staff’s sentences (вы), Dasha’s offer left to the device', () => {
    const job = MOSCOW_PACK.jobs.find((j) => j.id === 'job_mos_kofeinya')!;
    // each man's order in the recorded man's voice; a woman's is the device's, never recorded in any voice
    const men = job.archetypes.filter((a) => customerVoice('ru', a.id) === 'customer_m');
    expect(men.length).toBeGreaterThan(0);
    expect(men.length).toBeLessThan(job.archetypes.length);
    for (const a of men) expect(has('customer_m', a.line.ja), a.id).toBe(true);
    expect(lines.some((l) => l.voice === 'customer')).toBe(false);
    expect(has('customer_m', 'Сырники и чай. Мы платим отдельно.')).toBe(true);
    // the totals and the change as the staff says them, with вы
    expect(has('narrator', 'С вас 250 ₽.')).toBe(true);
    expect(has('narrator', 'С вас 1 020 ₽.')).toBe(true);
    expect(has('narrator', 'Ваша сдача — 640 ₽.')).toBe(true);
    expect(has('narrator', 'Ваша сдача — 1 400 ₽.')).toBe(true);
    // separate bills are said as two totals (a cappuccino 250 ₽ + a latte 280 ₽), never as their sum
    expect(has('narrator', 'С вас 280 ₽.')).toBe(true);
    expect(has('narrator', 'С вас 150 ₽.')).toBe(true);
    expect(has('narrator', 'С вас 530 ₽.')).toBe(false);
    expect(has('narrator', 'Спасибо! Приходите ещё!')).toBe(true);
    expect(has('narrator', 'Приятного аппетита!')).toBe(true);
    // the offer: the learner's chips and the culture phrase in the narrator's voice, Dasha's own lines the device's
    expect(has('narrator', 'А что надо делать?')).toBe(true);
    expect(has('narrator', 'Мы тут все на «ты».')).toBe(true);
    expect(lines.some((l) => l.text === 'Здравствуйте! Сегодня у нас очень много гостей. Хотите у нас поработать?')).toBe(false);
    // a price is only ever the staff's
    for (const l of lines.filter((x) => /₽/.test(x.text))) expect(l.text, l.text).toMatch(/^(С вас|Ваша сдача —) \d{1,3}(?: \d{3})* ₽\.$/);
  });

  it('gives the men voices of their own, and every woman of the street the device’s voice', () => {
    const sig = Object.values(RU_VOICES).map((v) => `${v.model}:${v.pitch}:${v.speed}`);
    expect(new Set(sig).size).toBe(sig.length);
    for (const c of MOSCOW_CHARACTERS) expect(!!RU_VOICES[c.id] !== RU_DEVICE_SPEAKERS.has(c.id), c.id).toBe(true);
    expect(RU_VOICES.narrator!.model).toBe('ru_RU-denis-medium');
    // a shift's customers: a man in a recorded voice, a woman in the device's
    expect(RU_VOICES.customer_m).toBeDefined();
    expect(RU_DEVICE_SPEAKERS.has('customer')).toBe(true);
  });

  it('a woman’s line never plays a man’s recording, even one the narrator made of the same words', async () => {
    const manifest: VoiceManifest = { v: 1, voices: {}, entries: { [voiceEntryKey('narrator', 'Спасибо.')]: 'aaaa', [voiceEntryKey('misha', 'Спасибо.')]: 'bbbb' } };
    const inner = new NullTts();
    const tts = new RecordedVoiceTts(inner, { base: '/voice-ru/', fetchManifest: async () => manifest, createAudio: () => new FakeAudio(), deviceSpeakers: RU_DEVICE_SPEAKERS });
    await tts.load();
    expect(tts.fileFor('Спасибо.', 'misha')).toBe('/voice-ru/bbbb.mp3');
    expect(tts.fileFor('Спасибо.', 'dasha')).toBeNull();
    expect(tts.fileFor('Спасибо.')).toBe('/voice-ru/aaaa.mp3');
  });
});
