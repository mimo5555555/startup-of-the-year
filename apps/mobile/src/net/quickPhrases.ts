// Ready-made lines for the chat with friends (docs/SHARED_WORLD.md), in the language being learned: one tap says something real in it.
// Whoever gets one sees what it means, whichever language they are learning themselves. The Japanese is in kana, as friends often text.
import type { UiLang } from '../i18n';
import type { Target } from '../target';

export type QuickId = 'hello' | 'how' | 'where' | 'go' | 'wait' | 'thanks' | 'bye';

export const MEANING: Record<QuickId, Record<UiLang, string>> = {
  hello: { en: 'Hello!', ar: 'مرحبًا!' },
  how: { en: 'How are you?', ar: 'كيف الحال؟' },
  where: { en: 'Where are you?', ar: 'أين أنت؟' },
  go: { en: "Let's go!", ar: 'هيا بنا!' },
  wait: { en: 'One moment!', ar: 'لحظة!' },
  thanks: { en: 'Thanks!', ar: 'شكرًا!' },
  bye: { en: 'See you later!', ar: 'إلى اللقاء!' },
};

export const SAID: Record<Target, Record<QuickId, string>> = {
  ja: { hello: 'こんにちは！', how: 'げんき？', where: 'いまどこ？', go: 'いこう！', wait: 'ちょっとまって！', thanks: 'ありがとう！', bye: 'またね！' },
  de: { hello: 'Hallo!', how: "Wie geht's?", where: 'Wo bist du?', go: "Los geht's!", wait: 'Moment mal!', thanks: 'Danke!', bye: 'Bis später!' },
  nl: { hello: 'Hoi!', how: 'Hoe gaat het?', where: 'Waar ben je?', go: 'Kom, we gaan!', wait: 'Momentje!', thanks: 'Dank je!', bye: 'Tot later!' },
  es: { hello: '¡Hola!', how: '¿Qué tal?', where: '¿Dónde estás?', go: '¡Vamos!', wait: '¡Un momento!', thanks: '¡Gracias!', bye: '¡Hasta luego!' },
  ru: { hello: 'Привет!', how: 'Как дела?', where: 'Ты где?', go: 'Пошли!', wait: 'Минутку!', thanks: 'Спасибо!', bye: 'Пока!' },
};

const known = new Map<string, QuickId>();
for (const lines of Object.values(SAID)) for (const [id, text] of Object.entries(lines)) known.set(text, id as QuickId);

/** The quick phrases of a language, in the order they are offered. */
export const quickPhrases = (target: Target, lang: UiLang): { id: QuickId; text: string; meaning: string }[] =>
  (Object.keys(MEANING) as QuickId[]).map((id) => ({ id, text: SAID[target][id], meaning: MEANING[id][lang] }));

/** What a line of the chat means, when it is one of the quick phrases (of any language); null for everything people type themselves. */
export function meaningOf(text: string, lang: UiLang): string | null {
  const id = known.get(text.trim());
  return id ? MEANING[id][lang] : null;
}
