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
