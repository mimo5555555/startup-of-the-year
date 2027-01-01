// French through the real engine (French step 1): the Paris street. Every conversation (the boulangerie, the café, the market stall, the
// crêpe stand, the Métro and the three friends) understands every chip at every node, with and without the game's hooks, cash-only or
// not, EN and AR; each shop has typed routes that charge the menu price (「Bonjour」 first at the boulangerie, the bill asked for at the
// café, a kilo or a livre at the market, the card before the tickets at the Métro); the friends take a name, a country and a hobby as they
// are said; French is told from English; tu with staff gets a note with vous, vous with a friend a soft one.
import { describe, expect, it } from 'vitest';
import { PARIS_PRICES, PARIS_SCENARIOS, parisCharacterById, parisScenarioById, type L1, type Vars } from '@lw/content';
import { euroTextFr } from '@lw/core';
import { ConversationSession, FR, classifyInput, evaluateSession, isFrench, targetLanguage, type SessionGameHooks, type SessionOptions, type SubmitResult } from '../src';

const QTY: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };
/** the item slots, in the order the first one is counted (by `qty`, or the market's by `poids`: livres, half kilos) */
const ITEM_SLOTS = ['pain', 'boisson', 'marche', 'crepe', 'galette', 'titre', 'gateau', 'cafeManger', 'herbes', 'crepeBoisson', 'passe'];

function till(cents: number) {
  const log = { charges: [] as Array<{ cents: number; slots: Record<string, string> }> };
  const bill = (slots: Record<string, string>) => {
    let sum = 0;
    let first = true;
    for (const slot of ITEM_SLOTS) {
      const p = slots[slot] ? PARIS_PRICES[slots[slot]!] : undefined;
      if (p === undefined) continue;
      const n = first ? (QTY[slots.poids ?? slots.qty ?? 'one'] ?? 1) : 1;
      sum += p * n;
      first = false;
    }
    return sum;
  };
  const hooks: SessionGameHooks = {
    vars: (slots): Vars => (bill(slots ?? {}) > 0 ? { total: { ja: euroTextFr(bill(slots ?? {})).written, raw: true } } : {}),
    charge(slots) {
      const c = bill(slots);
      if (!c || cents < c) return { ok: false };
      log.charges.push({ cents: c, slots: { ...slots } });
      cents -= c;
      return { ok: true };
    },
  };
  return { hooks, log };
}

function open(id: string, l1: L1 = 'en', extra: Partial<SessionOptions> = {}): ConversationSession {
  const scenario = parisScenarioById(id)!;
  let t = 0;
  const s = new ConversationSession({ scenario, character: parisCharacterById(scenario.characterId)!, l1, profileName: 'Leila', topics: ['food'], now: () => (t += 4000), language: FR, ...extra });
  s.start();
  return s;
}

const say = (s: ConversationSession, text: string): SubmitResult => {
  const input = classifyInput(text, FR);
  if (input.kind !== 'ja') throw new Error(`Not French: ${text}`);
  return s.submit({ text: input.text, mode: 'typed_ja' });
};
const last = (s: ConversationSession) => s.turns.at(-1)!.line.written;

function walk(id: string, l1: L1, mk: () => Partial<SessionOptions>) {
  const problems: string[] = [];
  const visited = new Set<string>();
  const replay = (path: number[]) => {
    const s = open(id, l1, mk());
    for (const i of path) s.pickSuggestion(i);
    return s;
  };
  // breadth first: every state by its shortest way
  const queue: number[][] = [[]];
  const visit = (path: number[]) => {
    const s = replay(path);
    const key = `${s.nodeId}|${[...s.stepsDone].sort().join(',')}`;
    if (visited.has(key) || s.ended) return;
    visited.add(key);
    s.suggestions().forEach((sg, i) => {
      if (sg.tokens.some((t) => !t.punct && !t.raw && !t.gloss)) problems.push(`${s.nodeId}/#${i}: token without gloss`);
      const r = replay(path).pickSuggestion(i);
      if (!r.learner.matched) problems.push(`${s.nodeId}/#${i} "${sg.written}" was not understood`);
      else if (r.character.kind === 'fallback') problems.push(`${s.nodeId}/#${i} "${sg.written}" got a fallback`);
      if (r.character.line.tokens.some((tk) => tk.s === '…')) problems.push(`${s.nodeId}/#${i}: the answer has an unresolved variable ("${r.character.line.written}")`);
      if (r.character.line.tokens.some((tk) => !tk.punct && !tk.raw && !tk.gloss)) problems.push(`${s.nodeId}/#${i}: the answer has a token without gloss`);
      if (r.learner.matched && !r.ended) queue.push([...path, i]);
    });
  };
  for (let path = queue.shift(); path; path = queue.shift()) visit(path);
  return { problems, nodes: new Set([...visited].map((k) => k.split('|')[0])) };
}

const SHOPS = ['par_boulangerie', 'par_cafe', 'par_marche', 'par_creperie', 'par_metro'];
const MEETS = ['par_camille', 'par_lucas', 'par_theo'];
const priced = (cents = 100_000, extra: Record<string, boolean> = {}) => {
  const c = till(cents);
  return { c, opts: { game: c.hooks, flags: { priced: true, ...extra } } };
};

describe('the Paris street: every chip is understood', () => {
  it('has the five shops and the three friends, and Japanese stays the default language', () => {
    expect(PARIS_SCENARIOS.map((s) => s.id)).toEqual([...SHOPS, ...MEETS]);
    expect(targetLanguage().id).toBe('ja');
  });
  for (const sc of PARIS_SCENARIOS) {
    const shop = SHOPS.includes(sc.id);
    const modes: Array<[string, () => Partial<SessionOptions>]> = shop
      ? [
          ['without hooks', () => ({})],
          ['with hooks, plenty of money', () => ({ game: till(100_000).hooks, flags: { priced: true } })],
          ['with hooks, cash only, almost no money', () => ({ game: till(100).hooks, flags: { priced: true, cashOnly: true } })],
        ]
      : [['a friend', () => ({})]];
    for (const [label, mk] of modes) {
      for (const l1 of ['en', 'ar'] as const) {
        it(`${sc.id}: ${label}, ${l1}`, () => {
          const { problems, nodes } = walk(sc.id, l1, mk);
          expect(problems).toEqual([]);
          for (const n of Object.values(sc.nodes)) if (!n.end) expect(nodes.has(n.id), `${sc.id}: ${n.id}`).toBe(true);
        });
      }
    }
  }
});

describe('the shops, typed', () => {
  it('the boulangerie: an order without 「Bonjour」 is sent back for one; two croissants and an éclair, by card: 6,30 €', () => {
    const { c, opts } = priced();
    const s = open('par_boulangerie', 'en', opts);
    expect(last(s)).toBe('Bonjour ! Je vous écoute.');
    expect(say(s, 'Une baguette, s’il vous plaît.').character.line.written).toBe('Bonjour d’abord, s’il vous plaît ! En France, on dit toujours bonjour.');
    expect(s.nodeId).toBe('start');
    expect(say(s, 'Salut !').character.line.written).toBe('« Salut » ? Ça, c’est pour les copains ! Ici, on dit « bonjour ».');
    expect(say(s, 'Bonjour ! Deux croissants, s’il vous plaît.').learner.intentId).toBe('greet_order');
    expect(last(s)).toBe('Et avec ceci ?');
    say(s, 'Un éclair au chocolat, s’il vous plaît.');
    expect(last(s)).toBe('Ça fait 6,30 €. Par carte ou en espèces ?');
    say(s, 'Par carte.');
    expect(last(s)).toBe('Merci ! Bonne journée !');
    expect(s.ended).toBe(true);
    expect([...s.stepsDone].sort()).toEqual(['bread', 'greet', 'more', 'pay']);
    expect(c.log.charges).toEqual([{ cents: 2 * 140 + 350, slots: expect.objectContaining({ pain: 'croissant', qty: 'two', gateau: 'eclair' }) }]);
  });

  it('the boulangerie: 「C’est quoi, une tradition ?」 explained, a tradition, cash; a plain 「pain」 is a baguette, 「pain au chocolat」 is not', () => {
    const { c, opts } = priced();
    const s = open('par_boulangerie', 'ar', opts);
    expect(say(s, 'Bonjour ! C’est quoi, une tradition ?').learner.intentId).toBe('greet_ask');
    expect(last(s)).toContain('à l’ancienne');
    say(s, 'Alors une tradition, s’il vous plaît.');
    say(s, 'Ce sera tout, merci.');
    say(s, 'En espèces.');
    expect(c.log.charges.map((x) => x.cents)).toEqual([140]);
    const bought = (order: string) => {
      const t = priced();
      const b = open('par_boulangerie', 'en', t.opts);
      for (const line of [order, 'Non merci.', 'Par carte.']) say(b, line);
      return t.c.log.charges[0]!;
    };
    expect(bought('Bonjour, du pain, s’il vous plaît.')).toMatchObject({ cents: 120, slots: { pain: 'baguette' } });
    expect(bought('Bonjour ! Deux pains au chocolat.')).toMatchObject({ cents: 2 * 160, slots: { pain: 'painchoc' } });
  });

  it('the café: the waiter never brings the bill before it is asked for; a café crème and a tartine, by card: 7,30 €', () => {
    const { c, opts } = priced();
    const s = open('par_cafe', 'en', opts);
    expect(last(s)).toBe('Bonjour ! Qu’est-ce que je vous sers ?');
    say(s, 'Bonjour ! Un café crème, s’il vous plaît.');
    expect(last(s)).toBe('Très bien. Et avec ça, une tartine ? Une omelette ?');
    say(s, 'Une tartine, s’il vous plaît.');
    expect(last(s)).toBe('Et voilà ! Bonne dégustation.');
    expect(say(s, 'Merci ! C’est très bon.').character.line.written).toBe('Merci ! Prenez votre temps.');
    expect(s.nodeId).toBe('served');
    expect(s.stepsDone.has('bill')).toBe(false);
    expect(say(s, 'L’addition, s’il vous plaît !').learner.intentId).toBe('bill');
    expect(last(s)).toBe('Ça fait 7,30 €. Par carte ou en espèces ?');
    say(s, 'Par carte, s’il vous plaît.');
    expect(last(s)).toBe('Merci beaucoup, bonne journée !');
    expect(c.log.charges.map((x) => x.cents)).toEqual([380 + 350]);
  });

  it('the café: all in one breath typed without accents or apostrophes; a plain 「café」 is not a café crème', () => {
    const { c, opts } = priced();
    const s = open('par_cafe', 'ar', opts);
    say(s, 'deux cafes et une omelette sil vous plait');
    expect(last(s)).toBe('Très bien. Autre chose ?');
    say(s, 'Non merci, c’est tout.');
    say(s, 'laddition svp');
    expect(last(s)).toBe('Ça fait 13,50 €. Par carte ou en espèces ?');
    say(s, 'en especes');
    expect(c.log.charges).toEqual([{ cents: 2 * 250 + 850, slots: expect.objectContaining({ boisson: 'cafe', qty: 'two', cafeManger: 'omelette' }) }]);
  });

  it('the market: a kilo of tomatoes in one breath is two livres; a cash-only stall refuses the card kindly; fruit first, then the weight', () => {
    const { c, opts } = priced(10_000, { cashOnly: true });
    const s = open('par_marche', 'en', opts);
    expect(say(s, 'Bonjour ! Un kilo de tomates, s’il vous plaît.').learner.intentId).toBe('pick_weighed');
    expect(last(s)).toBe('Et avec ça ? J’ai de la menthe fraîche, pour le thé !');
    say(s, 'Oui, une botte de menthe, s’il vous plaît.');
    expect(last(s)).toBe('Ça fait 4,50 €. Par carte ou en espèces ?');
    expect(say(s, 'Par carte.').character.line.written).toBe('Ah non, ici, c’est seulement en espèces.');
    say(s, 'D’accord, en espèces.');
    expect(last(s)).toBe('Merci, et à la prochaine !');
    expect(c.log.charges).toEqual([{ cents: 2 * 175 + 100, slots: expect.objectContaining({ marche: 'tomates', poids: 'two', herbes: 'menthe' }) }]);
    const p = priced();
    const t = open('par_marche', 'en', p.opts);
    expect(say(t, 'Elles sont à combien, les pommes ?').learner.intentId).toBe('price');
    say(t, 'Des pommes, s’il vous plaît.');
    expect(last(t)).toBe('Très bien. Je vous en mets combien ?');
    say(t, 'Une livre.');
    say(t, 'Non merci, c’est tout.');
    say(t, 'Voilà.');
    expect(p.c.log.charges).toEqual([{ cents: 140, slots: expect.objectContaining({ marche: 'pommes', poids: 'one' }) }]);
    const k = priced();
    const u = open('par_marche', 'en', k.opts);
    for (const line of ['Bonjour ! Deux kilos de clémentines.', 'Non merci.', 'En espèces.']) say(u, line);
    expect(k.c.log.charges.map((x) => x.cents)).toEqual([4 * 160]);
  });

  it('the crêpe stand: a chocolate crêpe and a lemonade in one breath; 「C’est quoi, la différence ?」, then a galette and a hot chocolate', () => {
    const { c, opts } = priced();
    const s = open('par_creperie', 'en', opts);
    say(s, 'Bonjour ! Une crêpe au chocolat et une limonade, s’il vous plaît.');
    expect(last(s)).toBe('C’est parti ! Autre chose ?');
    say(s, 'Non merci, ça ira.');
    expect(last(s)).toBe('Ça fait 8,00 €. Par carte ou en espèces ?');
    say(s, 'Par carte.');
    expect(last(s)).toBe('Merci ! Attention, c’est chaud. Bon appétit !');
    expect(c.log.charges).toEqual([{ cents: 500 + 300, slots: expect.objectContaining({ crepe: 'choco', crepeBoisson: 'limonade' }) }]);
    const p = priced();
    const t = open('par_creperie', 'ar', p.opts);
    expect(say(t, 'C’est quoi, la différence ?').character.line.written).toContain('farine de sarrasin');
    say(t, 'Alors une galette aux champignons, s’il vous plaît.');
    expect(last(t)).toBe('C’est parti ! Et avec ça, une boisson ?');
    say(t, 'Un chocolat chaud, s’il vous plaît.');
    say(t, 'En espèces.');
    expect(p.c.log.charges).toEqual([{ cents: 800 + 450, slots: expect.objectContaining({ galette: 'champignons', crepeBoisson: 'chocolat' }) }]);
    // a crêpe 「au chocolat」 is no hot chocolate, and a plain 「crêpe」 is the sugar one
    const k = priced();
    const u = open('par_creperie', 'en', k.opts);
    for (const line of ['Une crêpe, s’il vous plaît.', 'Non merci.', 'Par carte.']) say(u, line);
    expect(k.c.log.charges).toEqual([{ cents: 400, slots: expect.not.objectContaining({ crepeBoisson: expect.anything() }) }]);
  });

  it('the Métro: the card first, then the tickets on it; tickets asked for first are sent back for the card', () => {
    const { c, opts } = priced();
    const s = open('par_metro', 'en', opts);
    expect(last(s)).toBe('Bonjour ! Je peux vous aider ?');
    say(s, 'Bonjour ! Je voudrais une carte Navigo Easy, s’il vous plaît.');
    expect(last(s)).toBe('Voilà votre carte. Je vous mets combien de tickets dessus ?');
    say(s, 'Dix tickets, s’il vous plaît.');
    expect(last(s)).toBe('Ça fait 27,50 €. Par carte ou en espèces ?');
    say(s, 'Par carte.');
    expect(last(s)).toContain('sur le tourniquet');
    expect(c.log.charges).toEqual([{ cents: 2550 + 200, slots: expect.objectContaining({ passe: 'navigo', titre: 'dix' }) }]);
    const p = priced();
    const t = open('par_metro', 'en', p.opts);
    expect(say(t, 'Deux tickets, s’il vous plaît.').character.line.written).toBe('D’abord, il vous faut une carte Navigo Easy : les tickets vont dessus.');
    expect(say(t, 'Une carte et deux tickets, s’il vous plaît.').learner.intentId).toBe('card_tickets');
    say(t, 'En espèces.');
    expect([...t.stepsDone].sort()).toEqual(['card', 'pay', 'tickets']);
    expect(p.c.log.charges.map((x) => x.cents)).toEqual([2 * 255 + 200]);
    const k = priced();
    const u = open('par_metro', 'en', k.opts);
    expect(say(u, 'Comment ça marche, le métro ?').learner.intentId).toBe('how');
    say(u, 'D’accord. Une carte Navigo Easy, s’il vous plaît.');
    say(u, 'Un forfait Navigo Jour, s’il vous plaît.');
    say(u, 'Par carte.');
    expect(k.c.log.charges.map((x) => x.cents)).toEqual([1230 + 200]);
  });

  it('short of money: the sale ends kindly, with nothing charged', () => {
    const { c, opts } = priced(100);
    const s = open('par_boulangerie', 'en', opts);
    for (const line of ['Bonjour ! Une baguette, s’il vous plaît.', 'C’est tout.', 'Par carte.']) say(s, line);
    expect(s.nodeId).toBe('short');
    expect(last(s)).toBe('Oh, il manque un peu. Ce n’est pas grave, une autre fois !');
    expect(c.log.charges).toEqual([]);
  });
});

describe('the friends', () => {
  it('Camille: a name, a country listed or not (said back with its preposition), a hobby', () => {
    const s = open('par_camille', 'ar');
    expect(last(s)).toBe('Salut ! Tu es là ! Moi, c’est Camille, j’habite dans la chambre d’à côté. Tu t’appelles comment ?');
    say(s, 'Salut Camille ! Je m’appelle Samira.');
    expect(last(s)).toBe('Bienvenue, Samira ! Tu viens d’où ?');
    say(s, 'Je viens d’Égypte.');
    expect(last(s)).toBe('Ah, tu viens d’Égypte ! Trop bien. Et tu aimes faire quoi, pendant ton temps libre ?');
    say(s, 'J’aime cuisiner.');
    expect(last(s)).toBe('Génial ! Alors on cuisine ensemble un de ces jours. Fais comme chez toi, Samira !');
    expect([...s.stepsDone].sort()).toEqual(['country', 'hobby', 'name']);
    const t = open('par_camille');
    for (const line of ['Mon prénom, c’est Tom.', 'Je viens du Maroc.']) say(t, line);
    expect(last(t)).toContain('Ah, tu viens du Maroc !');
    const u = open('par_camille');
    for (const line of ['Moi, c’est Tom.', 'Je viens d’Islande.']) say(u, line);
    expect(last(u)).toContain('Ah, tu viens d’Islande !');
    say(u, 'J’aime dessiner.');
    expect(last(u)).toBe('Moi aussi, je dessine ! On fera un dessin ensemble. Fais comme chez toi, Tom !');
  });

  it('Lucas: the match against Marseille, football or not; Théo: the next meeting, or Friday', () => {
    const l = open('par_lucas');
    for (const line of ['Oui, je viens d’arriver.', 'Moi, c’est Leila.']) say(l, line);
    expect(last(l)).toBe('Enchanté, Leila ! Dis, tu aimes le foot ? Ce soir, il y a un match du PSG.');
    say(l, 'Contre qui ?');
    expect(last(l)).toContain('Contre Marseille !');
    say(l, 'Oui, avec plaisir !');
    expect(last(l)).toBe('Super ! Ce soir, vingt et une heures, au café du coin. À plus, Leila !');
    const m = open('par_lucas');
    for (const line of ['Oui.', 'Je m’appelle Leila.', 'Pas trop, en fait.']) say(m, line);
    expect(m.nodeId).toBe('bye_no');
    const n = open('par_lucas');
    for (const line of ['Oui.', 'Je m’appelle Leila.', 'Oui, j’adore le foot !', 'Je suis fan d’Al-Ahly !']) say(n, line);
    expect(n.nodeId).toBe('bye_yes');
    const t = open('par_theo');
    for (const line of ['Oui ! Je m’appelle Leila.', 'Depuis trois mois.', 'Oui, bonne idée !']) say(t, line);
    expect(last(t)).toBe('Génial ! À jeudi, Leila. Salut !');
    const u = open('par_theo');
    for (const line of ['Moi, c’est Leila.', 'Je commence !', 'Jeudi, je ne peux pas. Vendredi ?']) say(u, line);
    expect(u.nodeId).toBe('bye_friday');
  });
});

describe('French or not, vous and tu', () => {
  it('tells French from English and Arabic, typed with accents and apostrophes or without', () => {
    for (const t of ['Un café, s’il vous plaît', 'un cafe sil vous plait', "l'addition s'il vous plait", 'laddition svp', 'deux croissants', 'Merci beaucoup !', '2,50 €', 'Bonjour', 'je m’appelle sam', 'Mon prénom, c’est Tom.']) {
      expect(isFrench(t), t).toBe(true);
    }
    for (const t of ['a coffee please', 'I would like two croissants', 'hello', 'قهوة من فضلك', '']) expect(isFrench(t), t).toBe(false);
  });

  it('tu with staff gets a note with vous, the verb made whole; 「Salut」 to open, 「Bonjour」; never with a friend', () => {
    const s = open('par_boulangerie');
    say(s, 'Bonjour ! Tu as des croissants ?');
    const c = evaluateSession(s, { register: 'polite' }).corrections[0];
    expect(c).toMatchObject({ kind: 'register', better: 'Bonjour ! Vous avez des croissants ?' });
    expect(c?.soft).toBeUndefined();
    const g = open('par_boulangerie');
    say(g, 'Salut ! Une baguette, s’il te plaît.');
    expect(evaluateSession(g, { register: 'polite' }).corrections[0]).toMatchObject({ better: 'Bonjour ! Une baguette, s’il vous plaît.' });
    const r = open('par_cafe');
    say(r, 'Qu’est-ce que tu me conseilles ?');
    expect(evaluateSession(r, { register: 'polite' }).corrections[0]).toMatchObject({ better: 'Qu’est-ce que vous me conseillez ?' });
    const m = open('par_metro');
    say(m, 'Peux-tu m’aider ? Je voudrais une carte Navigo Easy.');
    expect(evaluateSession(m, { register: 'polite' }).corrections[0]).toMatchObject({ better: 'Pouvez-vous m’aider ? Je voudrais une carte Navigo Easy.' });
    // a goodbye 「salut」 is not an opening, and the elided t’ of 「aujourd’hui」 is no tu
    const b = open('par_boulangerie');
    say(b, 'Bonjour ! Une baguette d’aujourd’hui, s’il vous plaît. Merci, salut !');
    expect(evaluateSession(b, { register: 'polite' }).corrections.filter((x) => x.kind === 'register')).toEqual([]);
    const f = open('par_camille');
    say(f, 'Salut ! Tu as un chat ? Je m’appelle Leila.');
    expect(evaluateSession(f, { register: 'casual', friend: true }).corrections.filter((x) => x.kind === 'register')).toEqual([]);
  });

  it('vous with a friend gets a soft note with tu; the global intents speak French', () => {
    const f = open('par_theo');
    say(f, 'Pouvez-vous parler plus lentement ?');
    expect(evaluateSession(f, { register: 'casual', friend: true }).corrections[0]).toMatchObject({ soft: true, better: 'Peux-tu parler plus lentement ?' });
    const h = open('par_camille');
    say(h, 'Je m’appelle Leila. Et vous ?');
    expect(evaluateSession(h, { register: 'casual', friend: true }).corrections[0]).toMatchObject({ soft: true, better: 'Je m’appelle Leila. Et toi ?' });
    const k = open('par_lucas');
    say(k, 'Oui. Vous aimez le foot ?');
    expect(evaluateSession(k, { register: 'casual', friend: true }).corrections[0]).toMatchObject({ soft: true, better: 'Oui. Tu aimes le foot ?' });
    const g = open('par_creperie');
    expect(say(g, 'Merci beaucoup !').character.line.written).toBe('De rien !');
    expect(say(g, 'Plus lentement, s’il vous plaît.').character.line.written).toBe('Bien sûr. Je parle plus lentement.');
    expect(say(g, 'Au revoir !').character.line.written).toBe('Au revoir !');
  });
});
