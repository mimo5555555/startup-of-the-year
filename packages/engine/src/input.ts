import { hasArabic, romajiAsKana } from '@lw/core';
import type { L1 } from '@lw/content';
import { targetLanguage, type TargetLanguage } from './matching';
import { isEnglish, sayIt, type SayAt } from './sayit';
import { translatePhrase, type TranslationResult } from './translator';

export type InputKind =
  | { kind: 'ja'; text: string }
  | { kind: 'romaji'; text: string; kana: string }
  | { kind: 'l1'; lang: L1; text: string; translation: TranslationResult | null };

/**
 * Decide what the learner typed or said. Japanese script goes straight to the conversation;
 * a bare number (60000, 450円) is Japanese too, so it reaches `say_total` instead of the translator;
 * Arabic and English are treated as "say it your way" and translated; clean romaji is converted to kana.
 * `at` is the moment of the conversation it is said at: in the European towns the line that says it depends on that (sayit.ts).
 */
export function classifyInput(text: string, lang: TargetLanguage = targetLanguage(), at: SayAt = {}): InputKind {
  const t = text.trim();
  // kind 'ja' is "the target language" (the name is older than the second language)
  if (lang.isTarget(t) && !isEnglish(t, lang)) return { kind: 'ja', text: t };
  if (lang.id !== 'ja') {
    const l1 = hasArabic(t) ? 'ar' : 'en';
    return { kind: 'l1', lang: l1, text: t, translation: sayIt(t, l1, lang, at) };
  }
  if (hasArabic(t)) return { kind: 'l1', lang: 'ar', text: t, translation: translatePhrase(t, 'ar') };
  const en = translatePhrase(t, 'en');
  if (en && en.confidence >= 0.6) return { kind: 'l1', lang: 'en', text: t, translation: en };
  const kana = romajiAsKana(t);
  if (kana) return { kind: 'romaji', text: t, kana };
  return { kind: 'l1', lang: 'en', text: t, translation: en };
}
