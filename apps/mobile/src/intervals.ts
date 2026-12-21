import { intervalParts } from '@lw/core';
import type { UiLang } from './i18n';

/**
 * How long until a review card comes back, in the reader's language: "10 min", "3 days" / «10 دقائق», «3 أيام» (manual test: the
 * Arabic review showed the English "1m", "10m", "3d"). Arabic takes its own number agreement (1, 2, 3 to 10, 11 and up) and the
 * Western digits the rest of the app uses.
 */
export function intervalLabel(ms: number, lang: UiLang): string {
  const { n, unit } = intervalParts(ms);
  if (lang === 'ar') {
    const [one, two, few, many] = AR[unit];
    if (n === 1) return one;
    if (n === 2) return two;
    return `${n} ${n <= 10 ? few : many}`;
  }
  const [one, other] = EN[unit];
  return `${n} ${n === 1 ? one : other}`;
}

const EN: Record<ReturnType<typeof intervalParts>['unit'], [string, string]> = {
  min: ['min', 'min'],
  h: ['hr', 'hr'],
  d: ['day', 'days'],
  mo: ['month', 'months'],
  y: ['year', 'years'],
};

/** one, two (the dual), 3 to 10 (plural), 11 and up (singular, accusative) */
const AR: Record<ReturnType<typeof intervalParts>['unit'], [string, string, string, string]> = {
  min: ['دقيقة', 'دقيقتان', 'دقائق', 'دقيقة'],
  h: ['ساعة', 'ساعتان', 'ساعات', 'ساعة'],
  d: ['يوم', 'يومان', 'أيام', 'يومًا'],
  mo: ['شهر', 'شهران', 'أشهر', 'شهرًا'],
  y: ['سنة', 'سنتان', 'سنوات', 'سنة'],
};
