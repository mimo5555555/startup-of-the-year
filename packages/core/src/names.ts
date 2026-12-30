// A name or a country pulled out of a sentence (the languages' capture functions).

/**
 * The name a capture took, ending at its first word unless the second is capitalised: 「Ali Hassan」, 「Arabia Saudí」 and 「Côte
 * d’Ivoire」 keep both, 「Sam y …」 and 「Ägypten und …」 end at the name. A case-insensitive regex cannot tell this itself: under the
 * `i` flag, `\p{Lu}` matches lower case too.
 */
export function properNoun(words: string): string {
  const [first = '', second] = words.trim().split(/\s+/);
  return second && /^(?:d['’])?\p{Lu}/u.test(second) ? `${first} ${second}` : first;
}

/** the small words around a country something is sent to, in one language, all in lower case */
export interface DestinationWords {
  /** what stands before it: a, para; naar; nach, in; в, на */
  lead: ReadonlySet<string>;
  /** the articles in between: a **los** Estados Unidos, in **die** Türkei */
  article: ReadonlySet<string>;
  /** courtesies, not read at all */
  polite: ReadonlySet<string>;
  /** words that can follow and are no country: a **casa**, naar **mijn** moeder, nach **Hause** */
  not: ReadonlySet<string>;
}

/**
 * The country something goes to, as said: 「A Francia」, 「Het gaat naar Italië」, 「In die Schweiz, bitte」, a bare 「Islandia」. In the middle of a
 * sentence it has to have its capital (「para un amigo」 is no country); an answer that is nothing else may be typed without one.
 */
export function destinationIn(text: string, w: DestinationWords): string | null {
  const t = text.normalize('NFKC');
  const words = t
    .replace(/[^\p{L}\p{M}\s'’-]+/gu, ' ')
    .split(/\s+/)
    .filter((x) => x && !w.polite.has(x.toLowerCase()));
  const low = words.map((x) => x.toLowerCase());
  const capital = (s = ''): boolean => /^\p{Lu}/u.test(s);
  const written = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
  /** the place that starts at word `i`, after its article: one word, or two when the second has a capital */
  const placeAt = (i: number): { name: string; end: number } | null => {
    while (w.article.has(low[i] ?? '')) i++;
    const first = words[i];
    if (!first || first.length < 3 || w.not.has(low[i]!)) return null;
    return capital(words[i + 1]) ? { name: `${first} ${words[i + 1]}`, end: i + 2 } : { name: first, end: i + 1 };
  };
  for (let i = 0; i < words.length; i++) {
    if (!w.lead.has(low[i]!)) continue;
    const p = placeAt(i + 1);
    if (p && (capital(p.name) || (i === 0 && p.end === words.length))) return written(p.name);
  }
  // an answer that is nothing but the place; 「Nach Hause」 starts with a way, not with a name
  const whole = t.includes('?') || w.lead.has(low[0] ?? '') ? null : placeAt(0);
  return whole && whole.end === words.length ? written(whole.name) : null;
}
