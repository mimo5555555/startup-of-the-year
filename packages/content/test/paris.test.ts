// Paris's French content (French step 1): every word of every line, chip, reaction and slot option is in the French dictionary; an elided
// word is split off the next (l’addition is l’ and addition; s’il is s’ and il) and the line is written back exactly as it was, the space
// before ? ! : ; and inside « » kept; a straight apostrophe as typed finds the curly one; a word the dictionary has whole stays whole
// (aujourd’hui); accents tell words apart (où and ou, là and la), letter case does not; the slots carry their glosses.
import { describe, expect, it } from 'vitest';
import { FR_LEXICON, FR_REACTIONS, FR_SLOTS, PARIS_CHARACTERS, PARIS_SCENARIOS, plainText, resolveLine, segmentWords, tokenize } from '../src';

function allLines(): string[] {
  const out: string[] = Object.values(FR_REACTIONS).map((l) => l.ja);
  for (const sc of PARIS_SCENARIOS) {
    for (const n of Object.values(sc.nodes)) {
      for (const v of n.say) out.push(v.line.ja);
      for (const s of n.suggestions ?? []) out.push(s.ja);
      for (const it of n.intents) {
        if (it.reply) out.push(it.reply.ja);
        if (it.ideal) out.push(it.ideal.ja);
      }
    }
  }
  for (const opts of Object.values(FR_SLOTS)) for (const o of opts) out.push(o.ja);
  return out;
}

describe('Paris content', () => {
  it('every word is in the French dictionary, with the variables raw or as French', () => {
    const missing = new Set<string>();
    const raw = { total: { ja: '2,50 €', raw: true }, name: { ja: 'Sam', raw: true }, country: { ja: 'd’Islande', raw: true } };
    const said = { ...raw, country: { ja: 'des États-Unis' } };
    for (const line of allLines()) {
      for (const m of tokenize(line, FR_LEXICON, raw).missing) missing.add(`${m} (${line})`);
      for (const m of tokenize(line, FR_LEXICON, said).missing) missing.add(`${m} (${line})`);
    }
    expect([...missing]).toEqual([]);
  });

  it('an elided word is a word of its own, and the line is written back as it was', () => {
    const r = tokenize('L’addition, s’il vous plaît !', FR_LEXICON);
    expect(r.missing).toEqual([]);
    expect(r.tokens.map((t) => t.s)).toEqual(['L’', 'addition', ',', 's’', 'il', 'vous', 'plaît', '!']);
    expect(r.tokens.find((t) => t.s === 'L’')?.gloss?.en).toMatch(/^the/);
    expect(plainText(r.tokens)).toBe('L’addition, s’il vous plaît !');
    const q = tokenize('Qu’est-ce que je vous sers ?', FR_LEXICON);
    expect(q.tokens.map((t) => t.s)).toEqual(['Qu’', 'est-ce', 'que', 'je', 'vous', 'sers', '?']);
    expect(plainText(q.tokens)).toBe('Qu’est-ce que je vous sers ?');
    // a word the dictionary has whole is not split; two elisions in a row are both split off (d’à côté is d’ and à)
    expect(tokenize('aujourd’hui', FR_LEXICON).tokens.map((t) => t.s)).toEqual(['aujourd’hui']);
    expect(tokenize('la chambre d’à côté', FR_LEXICON).tokens.map((t) => t.s)).toEqual(['la', 'chambre', 'd’', 'à', 'côté']);
    // a country said with its preposition, as a slot gives it, is split the same way
    expect(tokenize('Tu viens {country} !', FR_LEXICON, { country: { ja: 'd’Égypte' } }).tokens.map((t) => t.s)).toEqual(['Tu', 'viens', 'd’', 'Égypte', '!']);
  });

  it('French spacing is kept: a space before ? ! : ; and inside « »', () => {
    const boulangerie = PARIS_SCENARIOS.find((s) => s.id === 'par_boulangerie')!;
    expect(resolveLine(boulangerie.nodes.start!.say[0]!.line, FR_LEXICON).written).toBe('Bonjour ! Je vous écoute.');
    const salut = boulangerie.nodes.start!.intents.find((i) => i.id === 'salut')!.reply!;
    expect(resolveLine(salut, FR_LEXICON).written).toBe('« Salut » ? Ça, c’est pour les copains ! Ici, on dit « bonjour ».');
    const metro = PARIS_SCENARIOS.find((s) => s.id === 'par_metro')!;
    expect(resolveLine(metro.nodes.explain!.say[0]!.line, FR_LEXICON).written).toBe(
      'C’est simple : vous achetez une carte Navigo Easy, deux euros, et vous mettez des tickets dessus. Un ticket, c’est un trajet.',
    );
  });

  it('what a learner types: a straight apostrophe finds the curly one, and an elided word is split off', () => {
    expect(FR_LEXICON.get("l'")?.s).toBe('l’');
    expect(FR_LEXICON.get("aujourd'hui")?.s).toBe('aujourd’hui');
    const typed = segmentWords("l'addition s'il vous plait", FR_LEXICON);
    expect(typed.map((t) => t.s)).toEqual(["l'", 'addition', "s'", 'il', 'vous', 'plait']);
    expect(typed.slice(0, 4).every((t) => t.gloss)).toBe(true);
  });

  it('accents tell words apart; letter case does not', () => {
    expect(FR_LEXICON.get('où')?.en).toBe('where');
    expect(FR_LEXICON.get('ou')?.en).toBe('or');
    expect(FR_LEXICON.get('là')?.g).toBeUndefined();
    expect(FR_LEXICON.get('la')?.g).toBe(true);
    expect(FR_LEXICON.get('Bonjour')?.s).toBe('bonjour');
    expect(FR_LEXICON.get('ÇA')?.s).toBe('ça');
    expect(FR_LEXICON.get('Égypte')?.en).toBe('Egypt');
  });

  it('every slot option has a gloss and is its own key; the characters and scenarios are unique', () => {
    for (const [slot, opts] of Object.entries(FR_SLOTS)) {
      expect(new Set(opts.map((o) => o.id)).size, slot).toBe(opts.length);
      for (const o of opts) {
        expect(o.gloss.en && o.gloss.ar, `${slot}.${o.id}`).toBeTruthy();
        expect(o.keys.ja[0], `${slot}.${o.id}`).toBe(o.ja);
      }
    }
    expect(FR_SLOTS.country!.find((o) => o.id === 'usa')!.ja).toBe('des États-Unis');
    expect(new Set(PARIS_SCENARIOS.map((s) => s.id)).size).toBe(PARIS_SCENARIOS.length);
    expect(new Set(PARIS_CHARACTERS.map((c) => c.id)).size).toBe(PARIS_CHARACTERS.length);
    for (const sc of PARIS_SCENARIOS) {
      expect(PARIS_CHARACTERS.some((c) => c.id === sc.characterId), sc.id).toBe(true);
      expect(sc.id.startsWith('par_'), sc.id).toBe(true);
    }
  });
});
