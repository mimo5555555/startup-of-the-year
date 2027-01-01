// Every static Russian line the app can speak in Moscow in a recorded voice, with the voice that speaks it (tools/voice/generate-piper.mjs
// ru records them). Built from the content's own data, the way lines-es.ts builds Madrid's: the street's conversations (with the hand-over
// of a present in each friend's voice), the reactions, the story beats, the friends' facts, the culture phrases, the shift at «Зерно»
// (the guests' orders, the totals, the change and the thanks), the notebook's starters and every dictionary word. Only the narrator,
// Misha, Rustam, Boris, Kostya, Timofey, Gosha and the men among the guests have recorded voices (voices-ru.ts): the women's lines are left to the
// device's Russian voice, never given to a man's. A line with slot variables is recorded once per option; a sentence with any other
// runtime variable ({name}, a price) is left to the device voice, its other sentences recorded.
import { MOSCOW_PACK, MOSCOW_SCENARIOS, RU_FRIENDLY, RU_GIVE_GIFT, RU_LEXICON, RU_REACTIONS, RU_SHIFT_TALK, RU_SLOTS, RU_SPEECH, customerVoice, resolveLine, speechLines, type Line, type Scenario, type ShiftTalk, type Vars } from '@lw/content';
import type { GamePack } from '@lw/game';
import { rubleText } from '@lw/core';
import { NARRATOR } from '../../apps/mobile/src/voice/voices';
import { RU_VOICES } from '../../apps/mobile/src/voice/voices-ru';
import { splitSentences } from '../../apps/mobile/src/voice/key';

export interface VoiceLineRu {
  voice: string;
  /** the text as the app speaks it (the manifest key) */
  text: string;
  /** what Piper reads: prices in words (「250 ₽」 is 「двести пятьдесят рублей」) */
  say: string;
}

const out: VoiceLineRu[] = [];
const seen = new Set<string>();

/** the letters of the sizes, as Moscow says them */
const SIZES: Record<string, string> = { S: 'эс', M: 'эм', L: 'эль' };
/** Piper's reading of a line: prices and sizes said as Moscow says them */
export function readingRu(text: string): string {
  return text.replace(/(?<![\p{L}\d])[SML](?![\p{L}\d])/gu, (c) => SIZES[c]!).replace(/(\d{1,3}(?:[  ]\d{3})*)(?:,(\d\d))?\s*₽/g, (_, r: string, k: string | undefined) => rubleText(Number(r.replace(/\D/g, '')) * 100 + Number(k ?? 0)).words);
}

function add(voice: string, text: string) {
  const t = text.trim();
  if (!RU_VOICES[voice] || !t || /[{}…]/.test(t) || !/\p{L}/u.test(t)) return;
  const k = `${voice}|${t}`;
  if (seen.has(k)) return;
  seen.add(k);
  out.push({ voice, text: t, say: readingRu(t) });
}

/** the written form of a line, as the dialogue resolves it */
const written = (l: Line, vars: Vars = {}) => resolveLine(l, RU_LEXICON, vars).written;

function addLine(voice: string, l: Line) {
  if (!RU_VOICES[voice]) return;
  const vars = [...new Set([...l.ja.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))];
  if (!vars.length) return add(voice, written(l));
  if (vars.every((k) => RU_SLOTS[k]?.length)) {
    const combos = vars.reduce<Vars[]>((acc, k) => acc.flatMap((v) => RU_SLOTS[k]!.map((o) => ({ ...v, [k]: { ja: o.ja, gloss: o.gloss } }))), [{}]);
    if (combos.length <= 40) for (const v of combos) add(voice, written(l, v));
    return;
  }
  for (const s of splitSentences(l.ja)) if (!/[{}]/.test(s)) add(voice, written({ ...l, ja: s }));
}

function addScenario(s: Scenario) {
  const who = s.characterId;
  for (const node of Object.values(s.nodes)) {
    for (const v of node.say) addLine(who, v.line);
    for (const sg of node.suggestions ?? []) addLine(NARRATOR, sg);
    for (const it of node.intents) {
      if (it.reply) addLine(who, it.reply);
      if (it.ideal) addLine(NARRATOR, it.ideal);
    }
  }
  // (a friend says some of them in a friend's words)
  const friend = MOSCOW_PACK.scenarioMeta.find((m) => m.id === s.id)?.register === 'casual';
  for (const r of Object.values({ ...RU_REACTIONS, ...(friend && RU_FRIENDLY) }) as Line[]) addLine(who, r);
}

/** the notebook's first five (apps/mobile/src/store.ts RU_STARTERS) */
export const RU_STARTER_LINES = ['Здравствуйте!', 'Привет!', 'Пожалуйста.', 'Спасибо!', 'До свидания!'];

/** The shift behind Dasha's counter: each guest in their voice (the men's recorded), the staff's sentences in the narrator's. */
function addShifts(pack: GamePack, talk: ShiftTalk) {
  for (const job of pack.jobs) {
    const shops = new Set(pack.shops.filter((s) => s.placeId === job.place || s.id === job.place).map((s) => s.id));
    const price = (id: string): number => pack.menu.find((m) => m.id === id && shops.has(m.shop))?.price ?? 0;
    for (const a of job.archetypes) {
      addLine(customerVoice(talk.id, a.id), a.line);
      if (a.task.kind !== 'order') continue;
      const lines = a.task.items.map((i) => price(i.menu) * i.qty);
      const total = lines.reduce((s, x) => s + x, 0);
      // separate bills are said as two totals: the first item line, then the rest (shiftLogic.ts splitTotals)
      const split = (a.task.toggles ?? []).includes('split') && lines.length > 1;
      for (const n of split ? [lines[0]!, total - lines[0]!] : [total]) add(NARRATOR, talk.total(n));
      if (a.change) add(NARRATOR, talk.change(a.change.paid - total));
      add(NARRATOR, a.thanks[0]!);
    }
  }
  if (pack.jobs.length) add(NARRATOR, talk.welcome);
}

export function voiceLinesRu(): VoiceLineRu[] {
  out.length = 0;
  seen.clear();
  for (const s of MOSCOW_SCENARIOS) addScenario(s);
  // the hand-over of a present is one conversation each friend speaks in their own voice (Misha's recorded, the others' the device's)
  for (const f of MOSCOW_PACK.friends) addScenario({ ...RU_GIVE_GIFT, characterId: f.id });
  for (const b of Object.values(MOSCOW_PACK.beats)) for (const l of b.lines) addLine(l.who, l.line);
  for (const f of MOSCOW_PACK.friends) for (const l of Object.values(f.factLines ?? {})) addLine(f.id, l);
  for (const c of MOSCOW_PACK.culture) addLine(NARRATOR, c.phrase);
  addShifts(MOSCOW_PACK, RU_SHIFT_TALK);
  for (const s of RU_STARTER_LINES) add(NARRATOR, s);
  // what the learner says in English or Arabic, put into the town's language (packages/content/src/townspeech)
  for (const ja of speechLines(RU_SPEECH)) addLine(NARRATOR, { ja, en: '', ar: '' });
  for (const e of RU_LEXICON.all()) add(NARRATOR, e.s);
  return out;
}
