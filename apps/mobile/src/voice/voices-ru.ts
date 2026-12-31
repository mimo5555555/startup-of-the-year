// The recorded Russian voices of Moscow's cast and the narrator (chips, words, model lines): the two open Russian voices for Piper with a
// clear licence, denis and dmitri (OHF voice datasets, CC0), both men's — each character set apart by a little pitch and pace
// (tools/voice/generate-piper.mjs ru). The narrator, whose lines are the learner's models, is denis. Moscow's women (Dasha, Galina, Nina,
// Olga, Anya, Leila, Svetlana, Vika) and a woman customer speak with the device's Russian voice: the other two Russian voices for Piper are not free to
// use (Irina's licence is unknown, Ruslan's is non-commercial), and a man's voice pitched up is no woman's voice.
import { NARRATOR } from './voices';

export interface RuVoice {
  /** Piper model file: <model>.onnx */
  model: 'ru_RU-denis-medium' | 'ru_RU-dmitri-medium';
  /** pitch factor (1 = the voice as recorded; 0.94 is about a semitone lower) */
  pitch: number;
  /** pace factor (1.1 = 10 % faster) */
  speed: number;
}

export const RU_VOICES: Record<string, RuVoice> = {
  rustam: { model: 'ru_RU-dmitri-medium', pitch: 0.92, speed: 1.0 }, // 45, the florist: warm, a romantic
  misha: { model: 'ru_RU-denis-medium', pitch: 1.02, speed: 1.06 }, // 28, the neighbour on the fifth floor, talkative
  // Russian step 4
  boris: { model: 'ru_RU-dmitri-medium', pitch: 0.88, speed: 0.93 }, // 64, the pharmacist: calm, precise, a little old-fashioned
  kostya: { model: 'ru_RU-denis-medium', pitch: 1.07, speed: 1.0 }, // 29, the barman of «Огонёк»: easy-going, funny
  // Russian step 6
  timofey: { model: 'ru_RU-denis-medium', pitch: 0.9, speed: 0.95 }, // 59, the post office: unhurried, careful
  gosha: { model: 'ru_RU-dmitri-medium', pitch: 1.03, speed: 1.08 }, // 56, the ice-cream cart: jolly, loud
  // the story's Chapter 8
  arman: { model: 'ru_RU-denis-medium', pitch: 1.1, speed: 0.95 }, // 24, new in town: polite, unhurried
  // a man customer of a shift behind a counter (customerVoice in @lw/content picks one per customer)
  customer_m: { model: 'ru_RU-dmitri-medium', pitch: 0.98, speed: 1.0 },
  [NARRATOR]: { model: 'ru_RU-denis-medium', pitch: 0.97, speed: 0.95 },
};

/** the speakers who always use the device's Russian voice (no line of theirs plays a man's recording) */
export const RU_DEVICE_SPEAKERS: ReadonlySet<string> = new Set(['dasha', 'galina', 'nina', 'olga', 'anya', 'leila', 'svetlana', 'vika', 'customer']);

/** shown in Settings when Russian is learned and its lines are recorded */
export const RU_VOICE_CREDITS = 'Piper; denis and dmitri (OHF voice datasets, CC0)';
