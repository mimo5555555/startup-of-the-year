// French text (core/french.ts): matching forms with and without accents and apostrophes, word-start keys (an elided word typed glued on
// included), numbers counted in twenties said and written, a price said every way Paris says it, a name or a country given in a sentence.
import { describe, expect, it } from 'vitest';
import { captureFrenchCountry, captureFrenchName, euroTextFr, frContains, frMatchForms, frenchNumber, parseFrenchNumberWord, parseFrenchNumbers } from '../src';

describe('French matching forms', () => {
  it('folds case, accents, ç and œ, punctuation and fillers; an apostrophe or a hyphen is a word break; a decimal comma stays', () => {
    expect(frMatchForms('Un café, s’il vous plaît !').loose).toBe('un cafe s il vous plait');
    expect(frMatchForms('Ça fait combien ?').loose).toBe('ca fait combien');
    expect(frMatchForms('Euh, un œuf').loose).toBe('un oeuf');
    expect(frMatchForms('Qu’est-ce que c’est ?').loose).toBe('qu est ce que c est');
    expect(frMatchForms('Ça fait 2,50 €.').loose).toBe('ca fait 2,50');
    // the apostrophe typed or not, a double consonant or not, ph or f: the folded forms meet
    expect(frMatchForms('sil vous plait').folded).toBe(frMatchForms('S’il vous plaît').folded);
    expect(frMatchForms("je m'apelle Sam").folded).toBe(frMatchForms('Je m’appelle Sam').folded);
    expect(frMatchForms('la farmacie').folded).toBe(frMatchForms('la pharmacie').folded);
  });

  it('a key matches from the start of a word, or after an elided word typed without its apostrophe', () => {
    expect(frContains('deux croissants', 'croissant')).toBe(true);
    expect(frContains('l addition s il vous plait', 'addition')).toBe(true);
    expect(frContains('laddition svp', 'addition')).toBe(true);
    expect(frContains('daccord', 'accord')).toBe(true);
    expect(frContains('un cafe creme', 'cafe creme')).toBe(true);
    // never inside a word; the glued elision only before a vowel or an h
    expect(frContains('un decafeine', 'cafe')).toBe(false);
    expect(frContains('lcafe', 'cafe')).toBe(false);
  });

  it('a key of one or two letters is a whole word (un is not in une, ou not in oui, en not in encore)', () => {
    expect(frContains('un cafe', 'un')).toBe(true);
    expect(frContains('une baguette', 'un')).toBe(false);
    expect(frContains('oui merci', 'ou')).toBe(false);
    expect(frContains('en especes', 'en')).toBe(true);
    expect(frContains('encore', 'en')).toBe(false);
  });
});

describe('French numbers and prices', () => {
  it('writes numbers as France does (vingt et un, soixante et onze, quatre-vingts, deux cents, quatre-vingt mille)', () => {
    expect([0, 1, 7, 16, 17, 21, 22, 31, 70, 71, 72, 77, 80, 81, 90, 91, 99, 100, 101, 200, 201, 280, 1000, 1001, 2000, 21000, 80000, 200000, 999999].map(frenchNumber)).toEqual([
      'zéro', 'un', 'sept', 'seize', 'dix-sept', 'vingt et un', 'vingt-deux', 'trente et un', 'soixante-dix', 'soixante et onze', 'soixante-douze',
      'soixante-dix-sept', 'quatre-vingts', 'quatre-vingt-un', 'quatre-vingt-dix', 'quatre-vingt-onze', 'quatre-vingt-dix-neuf', 'cent', 'cent un',
      'deux cents', 'deux cent un', 'deux cent quatre-vingts', 'mille', 'mille un', 'deux mille', 'vingt et un mille', 'quatre-vingt mille',
      'deux cent mille', 'neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf',
    ]);
  });

  it('reads every number back; un and une before a noun are articles; Belgium’s and Switzerland’s tens are understood', () => {
    for (let n = 0; n <= 3000; n++) expect(parseFrenchNumbers(frenchNumber(n)).numbers, String(n)).toEqual([n]);
    for (const n of [21000, 80000, 180000, 200000, 999999]) expect(parseFrenchNumbers(frenchNumber(n)).numbers, String(n)).toEqual([n]);
    expect(parseFrenchNumberWord('un')).toBeNull();
    expect(parseFrenchNumberWord('une')).toBeNull();
    expect(parseFrenchNumberWord('seize')).toBe(16);
    expect(parseFrenchNumberWord('Zéro')).toBe(0);
    expect(parseFrenchNumberWord('vingts')).toBe(20);
    expect(parseFrenchNumberWord('café')).toBeNull();
    expect(parseFrenchNumbers('septante-deux').numbers).toEqual([72]);
    expect(parseFrenchNumbers('nonante-neuf').numbers).toEqual([99]);
    expect(parseFrenchNumbers('huitante').numbers).toEqual([80]);
  });

  it('finds the numbers of an utterance, a price said any way as one', () => {
    for (const said of ['Ça fait deux euros cinquante.', 'deux euros et cinquante centimes', 'deux euros cinquante centimes', 'Deux cinquante.', '2,50 €', '2,50€', '2€50', '€2.50', '2,50', '2.50', '2 euros 50'])
      expect(parseFrenchNumbers(said).numbers, said).toEqual([2.5]);
    expect(parseFrenchNumbers('cinquante centimes').numbers).toEqual([0.5]);
    expect(parseFrenchNumbers('un euro vingt').numbers).toEqual([1.2]);
    expect(parseFrenchNumbers('Je vous rends un euro vingt.').numbers).toEqual([1.2]);
    expect(parseFrenchNumbers('vingt et un euros').numbers).toEqual([21]);
    expect(parseFrenchNumbers('quatre-vingts euros').numbers).toEqual([80]);
    expect(parseFrenchNumbers('soixante-dix euros').numbers).toEqual([70]);
    expect(parseFrenchNumbers('deux euros cinq centimes').numbers).toEqual([2.05]);
    expect(parseFrenchNumbers('Ça fait 12,40 €.').numbers).toEqual([12.4]);
    expect(parseFrenchNumbers('1 234,56 €').numbers).toEqual([1234.56]);
    // the thousands set off with a narrow no-break space, as French typography has it
    expect(parseFrenchNumbers('1 234,56 €').numbers).toEqual([1234.56]);
    expect(parseFrenchNumbers('Deux cafés et un croissant.').numbers).toEqual([2]);
    expect(parseFrenchNumbers('Un café, s’il vous plaît.').numbers).toEqual([]);
    expect(parseFrenchNumbers('J’en voudrais un.').numbers).toEqual([1]);
    expect(parseFrenchNumbers('deux euros et deux croissants').numbers).toEqual([2, 2]);
    expect(parseFrenchNumbers('deux trois').numbers).toEqual([2, 3]);
  });

  it('writes and says a price in euro, the French way', () => {
    expect(euroTextFr(250)).toEqual({ written: '2,50 €', words: 'deux euros cinquante', en: '€2.50', ar: '2.50 يورو' });
    expect(euroTextFr(300).words).toBe('trois euros');
    expect(euroTextFr(100).words).toBe('un euro');
    expect(euroTextFr(120).words).toBe('un euro vingt');
    expect(euroTextFr(205).words).toBe('deux euros cinq centimes');
    expect(euroTextFr(2100).words).toBe('vingt et un euros');
    expect(euroTextFr(8000).words).toBe('quatre-vingts euros');
    expect(euroTextFr(321).words).toBe('trois euros vingt et un');
    expect(euroTextFr(50).words).toBe('cinquante centimes');
    expect(euroTextFr(1).words).toBe('un centime');
    expect(euroTextFr(0).words).toBe('zéro euro');
    expect(euroTextFr(123456).written).toBe('1 234,56 €');
    // every price reads back, said and written
    for (let c = 0; c <= 5000; c += 7) expect(parseFrenchNumbers(euroTextFr(c).words).numbers, euroTextFr(c).words).toEqual([c / 100]);
    for (let c = 0; c <= 300_000; c += 997) expect(parseFrenchNumbers(euroTextFr(c).written).numbers, euroTextFr(c).written).toEqual([c / 100]);
  });
});

describe('a name, a country', () => {
  it('takes the ways of giving a name, never a job, a nationality or where from', () => {
    expect(captureFrenchName('Je m’appelle Sam.')).toBe('Sam');
    expect(captureFrenchName("je m'appelle léa")).toBe('Léa');
    expect(captureFrenchName('Je mappelle Sam')).toBe('Sam');
    expect(captureFrenchName('Moi, c’est Ali Hassan.')).toBe('Ali Hassan');
    expect(captureFrenchName('Bonjour ! Je suis Lea.')).toBe('Lea');
    expect(captureFrenchName('Mon prénom est Jean-Marc.')).toBe('Jean-Marc');
    expect(captureFrenchName('Sam.')).toBe('Sam');
    expect(captureFrenchName('Je m’appelle Sam et je viens d’Égypte.')).toBe('Sam');
    expect(captureFrenchName('Je suis étudiante.')).toBeNull();
    expect(captureFrenchName('Je suis égyptien.')).toBeNull();
    expect(captureFrenchName('Je suis d’Égypte.')).toBeNull();
    expect(captureFrenchName('Je suis de Paris.')).toBeNull();
    expect(captureFrenchName('Merci.')).toBeNull();
  });

  it('takes a country with its preposition, as a friend says it back', () => {
    expect(captureFrenchCountry('Je viens d’Égypte.')).toBe('d’Égypte');
    expect(captureFrenchCountry("je viens d'egypte")).toBe('d’Egypte');
    expect(captureFrenchCountry('Je viens du Maroc, et toi ?')).toBe('du Maroc');
    expect(captureFrenchCountry('Je suis de Syrie.')).toBe('de Syrie');
    expect(captureFrenchCountry('Des États-Unis.')).toBe('des États-Unis');
    expect(captureFrenchCountry('Je viens de Côte d’Ivoire.')).toBe('de Côte d’Ivoire');
    // a learner's article is said back the usual way
    expect(captureFrenchCountry('Je viens de l’Égypte.')).toBe('d’Égypte');
    expect(captureFrenchCountry('je viens de la Tunisie')).toBe('de Tunisie');
    expect(captureFrenchCountry('Je viens de le Japon.')).toBe('du Japon');
    expect(captureFrenchCountry('Je viens d’Islande et j’habite ici.')).toBe('d’Islande');
    expect(captureFrenchCountry('Je suis de Paris, mais je viens du Liban.')).toBe('du Liban');
    expect(captureFrenchCountry('Je viens d’ici.')).toBeNull();
    expect(captureFrenchCountry('Je voudrais un café.')).toBeNull();
    expect(captureFrenchCountry('De rien !')).toBeNull();
  });
});
