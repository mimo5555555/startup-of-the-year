import { toKatakana, uid } from '@lw/core';
import {
  TOPICS,
  plainText,
  resolveLine,
  speakableText,
  tokenize,
  type Character,
  type Emotion,
  type IntentDef,
  type IntentEcon,
  type Known,
  type L1,
  type Line,
  type ResolvedLine,
  type Scenario,
  type SceneNode,
  type SlotOption,
  type Suggestion,
  type Vars,
} from '@lw/content';
import type { ConversationFacts } from '@lw/game';
import { classifyInput, type InputKind } from './input';
import { answersPrice, asksNext, asksPrice, matchGlobal, matchNodeIntent, namedIn, onlyAsksForHelp, says, takesIt, withoutNamed, withoutYes, plainYes, withoutWords, targetLanguage, type GlobalIntent, type IntentHit, type Reactions, type TargetLanguage } from './matching';
import {
  DEFAULT_SCORING_POLICY,
  addShown,
  buildConversationFacts,
  classifyTurn,
  contentTokenCount,
  createShownSet,
  idealSimilarity,
  matchesRecalled,
  normTurn,
  type FactsExtra,
  type RecalledLines,
  type ScoringPolicy,
  type ShownSet,
  type TurnClassification,
} from './scoring';
import { alternativesOf, pickBestAlternative, type SpeechAlternative } from './speechScore';
import type { TranslationResult } from './translator';

export type InputMode = 'typed_ja' | 'typed_romaji' | 'speech_ja' | 'suggestion' | 'assist';

export interface Turn {
  id: number;
  speaker: 'character' | 'learner';
  line: ResolvedLine;
  kind: 'say' | 'reaction' | 'fallback' | 'repeat';
  mode?: InputMode;
  /** the app wrote this line for the learner (a suggestion or a translation) */
  assisted: boolean;
  l1Text?: string;
  emotion?: Emotion;
  slow?: boolean;
  /** a second line spoken after a reaction, e.g. the repeated sentence after "I'll say it slowly" */
  followUp?: ResolvedLine;
  /** learner turns: the goal steps this exchange completed (the intent's own and those of the node it led to) */
  stepsDone: string[];
  intentId?: string;
  request?: boolean;
  ideal?: ResolvedLine;
  /** learner turns: did the character understand it? */
  matched: boolean;
  needsHelp?: boolean;
  t: number;
  /** learner turns: credit class, substantive and copy flags (docs/GAME_DESIGN.md §3.2) */
  score?: TurnClassification;
  /** learner turns: non-grammar tokens in what was said */
  contentTokens?: number;
  /** learner turns: Hint was open at this node when the turn was submitted */
  hintOpened?: boolean;
  /** learner turns: speech recognition confidence */
  confidence?: number;
  /** learner turns: matched a conversation-management phrase (もう一度, ありがとう), not an intent of the scenario */
  global?: boolean;
  /** character turns: this node charged the learner and the money was there (`SessionGameHooks.charge`) */
  charged?: boolean;
  /** learner turns: the node the line was said at (its `register` can name another listener than the character) */
  nodeId?: string;
}

export interface ResolvedSuggestion extends ResolvedLine {
  source: Suggestion;
}

/** A price that was told, and the thing it is for (none: everything chosen so far); `which`: 「Which one?」, nothing was named. */
interface Asked {
  line: ResolvedLine;
  thing?: Record<string, string>;
  which?: true;
}

/**
 * The game's economy seam (docs/GAME_DESIGN.md §6.2). All optional: without it a scenario runs exactly as before.
 * The functions receive copies; nothing they do changes the session except the returned `Vars`.
 */
export interface SessionGameHooks {
  /** called on start and after every learner turn; returns Vars such as price, total, change, deposit, fare */
  vars(slotIds: Record<string, string>, flags: Record<string, boolean>): Vars;
  /** called when entering a node with econ:'charge'. If ok === false the engine enters node.onShort instead */
  charge(slotIds: Record<string, string>): { ok: boolean; vars?: Vars };
  /** called after an intent with `econ` matched. ok:false routes to intent.nextIfNo (and earns no goal step) */
  intent?(kind: IntentEcon, ctx: { slotIds: Record<string, string>; assisted: boolean; number?: number; numbers?: number[] }): { ok: boolean; vars?: Vars };
  /**
   * What something costs that the learner asks about, nothing bought: a thing that is for sale here (`asked`: slot -> option), an amount of what was
   * chosen, or, when nothing is named, everything chosen so far (`chosen`). Null where that has no price. `per`: the amount the price is for
   */
  priceOf?(asked: Record<string, string>, chosen: Record<string, string>): { price: Vars[string]; per?: { slot: string; option: string } } | null;
  /**
   * Another thing of this kind is asked for. Where both can be had (a croissant after the baguette) the one in hand is put on the counter, to be paid
   * with it, and the slots that said something of it alone (how many) are given back; elsewhere (a jersey after the T-shirt) the new one replaces it
   */
  another?(slot: string, slotIds: Record<string, string>): string[];
}

export interface SessionOptions {
  scenario: Scenario;
  character: Character;
  l1: L1;
  profileName: string;
  topics: string[];
  now?: () => number;
  /** ConversationFacts.sessionId (the ledger key of the loop pay); a random one when absent */
  sessionId?: string;
  game?: SessionGameHooks;
  /** story and twist flags: `SayVariant.when {flag}` and the `vars` hook read them; the session keeps the object, so the app may set more mid-conversation */
  flags?: Record<string, boolean>;
  /** enter here instead of `scenario.start` (`ScenarioMeta.startNode`) */
  startNode?: string;
  /** pocket lines the learner has ready or knows (§3.2): typing one without help is class I even when a chip shows it */
  recalled?: RecalledLines;
  /** `BALANCE` numbers of §3.2; the pinned defaults when absent */
  policy?: ScoringPolicy;
  /** the language being learned: its dictionary, slots, reactions and matching (`targetLanguage()`, Japanese, when absent) */
  language?: TargetLanguage;
}

export interface SubmitInput {
  text: string;
  mode: InputMode;
  l1Text?: string;
  translation?: TranslationResult;
  /** for typed romaji: the kana that was understood */
  kana?: string;
  /** speech: the recogniser's other hypotheses, best first; every one is tried against the node's intents and the best hit wins (§12.4) */
  alternatives?: SpeechAlternative[];
  /** speech: the recogniser's confidence in `text` */
  confidence?: number;
}

export interface SubmitResult {
  learner: Turn;
  character: Turn;
  ended: boolean;
  stepsDone: string[];
}

/** it names what the question asks for: a thing, a size, a name, a country */
const answers = (hit: IntentHit | null): boolean => !!(hit?.option || hit?.rawName || hit?.rawCountry);

export class ConversationSession {
  readonly id: string;
  readonly turns: Turn[] = [];
  readonly stepsDone = new Set<string>();
  nodeId: string;
  ended = false;
  /** 'end' = an end node was reached; 'unmatched' = the character gave up after six misunderstandings in a row */
  endedBy: 'end' | 'unmatched' | null = null;
  hintsUsed = 0;
  fallbacks = 0;
  fallbackStreak = 0;
  /** how often in a row the learner said yes and no more where a yes is no answer */
  private onlyYes = 0;
  /** 「A coffee, that's all」 was said, and no question has used it yet */
  private enough = false;
  /** the price just told, until the next thing is said */
  private asked: Asked | null = null;
  /** the last order that got a question of its own */
  private asking: Turn | undefined;
  /** what was asked about when the conversation itself told the price (the ticket office names them all) */
  private told: Record<string, string> | undefined;
  /** said before it was asked (「A blue T-shirt, please.」 「What size?」), by slot or by the intent's id: its question has its answer when its turn comes */
  private readonly ahead = new Map<string, SlotOption | true>();
  /** how often something was said like that */
  private notes = 0;
  flags: Record<string, boolean>;
  /** what the app has shown the learner so far (the copy rule's input, D37) */
  readonly shown: ShownSet = createShownSet();
  /** `IntentDef.remember` output: fact key -> value (slot option id, captured text, or literal) */
  readonly remembered: Record<string, string> = {};
  private baseVars: Vars;
  /** what `game.vars` / `charge` / `intent` returned last; wins over `baseVars` */
  private gameVars: Vars = {};
  private slotIds: Record<string, string> = {};
  /** normalised texts of matched learner turns (duplicates are not substantive) */
  private said: string[] = [];
  /** texts the learner produced with help (a chip, a translation) earlier: retyping one is not a recalled line */
  private assistedSaid: string[] = [];
  /** Hint was opened since the last submit */
  private hintArmed = false;
  private nextId = 1;
  private startedAt: number;
  private now: () => number;
  private policy: ScoringPolicy;

  constructor(readonly opts: SessionOptions) {
    this.now = opts.now ?? (() => Date.now());
    this.startedAt = this.now();
    this.id = opts.sessionId ?? uid('s_');
    this.policy = opts.policy ?? DEFAULT_SCORING_POLICY;
    this.nodeId = opts.startNode ?? opts.scenario.start;
    if (!opts.scenario.nodes[this.nodeId]) throw new Error(`Scenario ${opts.scenario.id} has no node ${this.nodeId}`);
    this.flags = opts.flags ?? {};
    this.lang = opts.language ?? targetLanguage();
    this.baseVars = { name: { ja: opts.profileName || 'あなた', raw: true } };
  }

  /** the language being learned in this conversation */
  readonly lang: TargetLanguage;

  get scenario() {
    return this.opts.scenario;
  }
  get character() {
    return this.opts.character;
  }
  get node(): SceneNode {
    return this.scenario.nodes[this.nodeId];
  }
  /** Variables for line templates: the learner's name and slots, with the game's (price, total...) on top. */
  get vars(): Vars {
    return { ...this.baseVars, ...this.gameVars };
  }

  private resolve(line: Line, more: Vars = {}): ResolvedLine {
    return resolveLine(line, this.lang.lexicon, { ...this.vars, ...more });
  }

  /** What the character says to a move of no conversation in particular: a friend in a friend's words. */
  private reaction(id: keyof Reactions, more?: Vars): ResolvedLine {
    const friend = !!this.lang.say && !this.lang.say.polite(this.scenario.id);
    return this.resolve((friend ? this.lang.friendly?.[id] : undefined) ?? this.lang.reactions[id] ?? this.lang.reactions.fallback, more);
  }

  private knows(what: Known): boolean {
    return 'flag' in what ? !!this.flags[what.flag] : what.in.includes(this.slotIds[what.slot] ?? '');
  }

  private pickSay(node: SceneNode): Line {
    for (const v of node.say) {
      if (!v.when) return v.line;
      if (this.knows(v.when)) return v.line;
    }
    return node.say[node.say.length - 1].line;
  }

  /** Asks the game for its variables from the slots and flags as they stand now. */
  private refreshVars() {
    const game = this.opts.game;
    if (game) this.gameVars = game.vars({ ...this.slotIds }, { ...this.flags });
  }

  /** Move to a node, mark its goal step, and build the character's line. A `charge` node whose money is not there leads to its `onShort` node instead. */
  private enter(nodeId: string, newSteps: string[], depth = 0): Turn {
    const target = this.scenario.nodes[nodeId];
    let charged = false;
    if (target.econ === 'charge' && this.opts.game) {
      const r = this.opts.game.charge({ ...this.slotIds });
      if (r.ok) {
        charged = true;
        if (r.vars) this.gameVars = { ...this.gameVars, ...r.vars };
      } else {
        if (!target.onShort || depth > 4) throw new Error(`Node ${this.scenario.id}/${nodeId} charges without a usable onShort`);
        return this.enter(target.onShort, newSteps, depth + 1);
      }
    }
    this.nodeId = nodeId;
    const node = this.node;
    if (node.step && !this.stepsDone.has(node.step)) {
      this.stepsDone.add(node.step);
      newSteps.push(node.step);
    }
    if (node.end) {
      this.ended = true;
      this.endedBy = 'end';
    }
    return this.characterTurn({
      line: this.resolve(this.pickSay(node)),
      kind: 'say',
      emotion: node.emotion,
      stepsDone: newSteps,
      ...(charged ? { charged } : {}),
    });
  }

  private characterTurn(p: Pick<Turn, 'line' | 'kind'> & Partial<Turn>): Turn {
    const turn: Turn = {
      id: this.nextId++,
      speaker: 'character',
      assisted: false,
      stepsDone: [],
      matched: true,
      t: this.now() - this.startedAt,
      ...p,
    };
    this.turns.push(turn);
    if (turn.kind !== 'fallback') addShown(this.shown, 'npc', turn.line.written, turn.line.tokens, this.policy, this.lang);
    return turn;
  }

  start(): Turn {
    this.refreshVars();
    return this.enter(this.nodeId, []);
  }

  private lastSay(): Turn | undefined {
    for (let i = this.turns.length - 1; i >= 0; i--) {
      const t = this.turns[i];
      if (t.speaker === 'character' && (t.kind === 'say' || t.kind === 'repeat')) return t;
    }
    return undefined;
  }

  /** the question to answer now: the one of this moment, or the one put after an order that came first (「Coming right up. And to drink?」) */
  private onTable(): Turn | undefined {
    const say = this.lastSay();
    return this.asking && say && this.asking.id > say.id ? this.asking : say;
  }

  private setSlot(slot: string, opt?: SlotOption, raw?: string) {
    this.ahead.delete(slot);
    if (opt) {
      this.baseVars[slot] = { ja: opt.ja, gloss: opt.gloss };
      this.slotIds[slot] = opt.id;
    } else if (raw) {
      this.baseVars[slot] = { ja: raw, raw: true };
      delete this.slotIds[slot];
    }
  }

  private learnerTurn(input: SubmitInput, intentId?: string): Turn {
    let line: ResolvedLine;
    const assisted = input.mode === 'assist' || input.mode === 'suggestion';
    if (input.translation) {
      // what the line says, when that is not quite what the learner said
      const { ja, meaning, vars } = input.translation;
      line = resolveLine({ ja, en: meaning?.en ?? input.l1Text ?? '', ar: meaning?.ar ?? input.l1Text ?? '' }, this.lang.lexicon, { ...this.vars, ...vars });
    } else {
      const text = input.kana ?? input.text;
      const tokens = this.lang.segment(text);
      line = { tokens, plain: speakableText(tokens), written: plainText(tokens), en: '', ar: '' };
    }
    const turn: Turn = {
      id: this.nextId++,
      speaker: 'learner',
      line,
      kind: 'say',
      mode: input.mode,
      assisted,
      l1Text: input.l1Text,
      stepsDone: [],
      intentId,
      matched: true,
      t: this.now() - this.startedAt,
      nodeId: this.nodeId,
    };
    if (input.confidence !== undefined) turn.confidence = input.confidence;
    this.turns.push(turn);
    return turn;
  }

  private hasAlternatives(input: SubmitInput): boolean {
    return input.mode === 'speech_ja' && (input.alternatives?.length ?? 0) > 1;
  }

  /** The node as it can be answered now: an intent with a condition (`IntentDef.when`) only while it holds, a yes to an offer only until it is taken. */
  private get liveNode(): SceneNode {
    return this.live(this.node);
  }

  private live(node: SceneNode): SceneNode {
    if (!node.intents.some((i) => i.when || i.gives)) return node;
    const taken = (i: IntentDef) => !!i.gives && !i.when && Object.keys(i.gives).some((slot) => this.slotIds[slot]);
    return { ...node, intents: node.intents.filter((i) => (!i.when || this.knows(i.when)) && !taken(i)) };
  }

  /** The node's best intent for the utterance; a speech turn with alternatives tries every one and keeps the best hit (§12.4). */
  private matchNode(input: SubmitInput, text: string): IntentHit | null {
    const node = this.liveNode;
    if (!this.hasAlternatives(input)) return matchNodeIntent(node, text, this.lang);
    // (another guess at 「No entiendo」 is no answer either)
    if (onlyAsksForHelp(node, text, this.lang)) return null;
    const alts = alternativesOf({ text: input.text, confidence: input.confidence ?? 1, alternatives: input.alternatives });
    return pickBestAlternative(alts, (t) => matchNodeIntent(node, t, this.lang), (h) => h.score)?.hit ?? null;
  }

  private matchManagement(input: SubmitInput, text: string): GlobalIntent | null {
    const priced = /\d/.test(this.lastSay()?.line.written ?? '');
    if (!this.hasAlternatives(input)) return matchGlobal(text, this.lang, priced);
    for (const a of alternativesOf({ text: input.text, confidence: input.confidence ?? 1, alternatives: input.alternatives })) {
      const g = matchGlobal(a.text, this.lang, priced);
      if (g) return g;
    }
    return null;
  }

  /**
   * What a question about a price gets, and buys nothing: 「How much is the toast?」 its price, 「How much is it?」 that of everything chosen so far, or
   * 「Which one?」 when nothing was. Null when the text asks no price, when the conversation answers it itself (the flea market, the list of
   * tickets, the till), and when what it names has none. `before`: what was asked a moment ago, 「And the omelette?」 goes on from there.
   */
  private priceAsked(text: string, hit: IntentHit | null, before: Asked | null): Asked | null {
    const game = this.opts.game;
    const asks = asksPrice(text, this.lang);
    if (!game?.priceOf || !this.lang.reactions.price || hit?.intent.tellsPrice || !(asks || before?.which || (before && asksNext(text, this.lang)))) return null;
    const chosen = { ...this.slotIds };
    let named = this.named(text);
    const bare = !Object.keys(named).length;
    // (「And a kilo?」, after the price of the oranges)
    if (before?.thing && !bare && !this.sells(named)) named = { ...before.thing, ...named };
    let cost = bare ? null : game.priceOf(named, chosen);
    if (!asks && !cost) return null;
    // (「the coat and the scarf」, where one of them is sold at a time)
    const rest = this.named(withoutNamed(text, Object.entries(named).map(([slot, id]) => this.lang.slots[slot]!.find((o) => o.id === id)!), this.lang));
    if (cost && asks && Object.entries(rest).some(([slot, id]) => named[slot] && named[slot] !== id && this.sells({ [slot]: id }))) return { line: this.reaction('which'), which: true };
    if (hit && asks && answersPrice(hit.intent, text, this.lang)) {
      // (a till says the price of everything and 「I like it」 that of the piece in hand, and this was about another thing)
      const till = !!hit.intent.next && this.scenario.nodes[hit.intent.next]!.intents.some((i) => i.slot === 'payMethod');
      const other = Object.entries(named).some(([slot, id]) => chosen[slot] && chosen[slot] !== id);
      if (!cost || !(till || other)) return null;
    }
    const thing = cost ? named : undefined;
    if (!cost) {
      // (right after the till said its price, 「how much?」 gets that once more)
      if (hit || (bare && !before && /\d/.test(this.lastSay()?.line.written ?? ''))) return null;
      cost = game.priceOf({}, chosen);
      if (!cost) return bare ? { line: this.reaction('which'), which: true } : null;
    }
    const { price, per } = cost;
    const unit = per && this.lang.slots[per.slot]?.find((o) => o.id === per.option);
    return { line: unit ? this.reaction('price_per', { price, unit: { ja: unit.ja, gloss: unit.gloss } }) : this.reaction('price', { price }), thing };
  }

  /** the things, amounts, colours … of this talk that a text names: slot -> option */
  private named(text: string): Record<string, string> {
    return namedIn(text, new Set(Object.values(this.scenario.nodes).flatMap((n) => n.intents.flatMap((i) => i.slot ?? []))), this.lang);
  }
  /** one of them has a price of its own here */
  private sells(named: Record<string, string>): boolean {
    return Object.entries(named).some(([slot, id]) => !!this.opts.game?.priceOf?.({ [slot]: id }, {}));
  }

  /**
   * 「2,50 €.」 「Good, I'll take it.」: that very thing is asked for, as if by its name, and with 「A kilo, please.」 that much of it. A mere yes is that
   * only where nothing else was asked: it answers the question on the table first, and a till has one.
   */
  private take(input: SubmitInput, text: string, thing: Record<string, string>, ofIt: boolean): IntentHit | null {
    const name = [...Object.entries(thing).map(([slot, id]) => this.lang.slots[slot]!.find((o) => o.id === id)!.ja.replace(/[|+]/g, '')), ...(ofIt ? [text] : [])].join(' ');
    const order = matchNodeIntent(this.liveNode, name, this.lang);
    if (order) return order;
    const own = this.matchNode(input, text);
    if (plainYes(text, this.lang) && (own || this.node.intents.some((i) => i.slot === 'payMethod'))) return own;
    const other = this.another(name, null);
    return other && other !== 'same' ? other : own;
  }

  /**
   * Something else, named when the talk has gone on to what comes after it: 「Anything else?」 「A croissant, please.」, 「What size?」 「Rather the jersey.」
   * The question that asks for that kind of thing knows what comes next, so its answer is taken. A croissant comes on top of the baguette, a jersey in
   * place of the T-shirt (`SessionGameHooks.another` tells), and a 「rather」 always in place of it. 'same': it is what is in hand already, said once
   * more. `hit`: what this question makes of the text.
   */
  private another(text: string, hit: IntentHit | null): IntentHit | 'same' | null {
    const { counter, yes } = this.lang;
    const first = this.scenario.nodes[this.scenario.start]!;
    if (!counter || this.node === first || hit?.option) return null;
    const instead = this.instead(text);
    const rather = !!instead || says(text, counter.rather, this.lang);
    // (「A headache, please」 says no yes to 「These are good for the throat. Would you like them?」, and a 「Yes, please」 names nothing)
    const thing = instead ?? (yes.some((k) => says(text, [k], this.lang)) ? withoutYes(text, this.lang) : text);
    if (!rather && (says(text, counter.not, this.lang) || (hit && (!yes.length || matchNodeIntent(this.liveNode, thing, this.lang))))) return null;
    let change: IntentHit | null = null;
    let of: SceneNode | null = null;
    for (const node of [first, ...Object.values(this.scenario.nodes).filter((n) => n !== first)]) {
      const order = matchNodeIntent(this.live(node), thing, this.lang);
      // (a question about the thing, asked at the counter)
      if (order && !order.option && node === first) return null;
      if (!order?.option || !order.intent.slot || !order.intent.next || order.intent.stay) continue;
      const named = [[order.intent.slot, order.option.id], ...(order.also ?? []).map((x) => [x.slot, x.option.id])] as [string, string][];
      const known = named.filter(([s]) => this.slotIds[s]).map(([s]) => s);
      const sold = named.some(([s, id]) => this.opts.game?.priceOf?.({ [s]: id }, {}));
      if (!(sold || (rather && known.length))) continue;
      if (named.every(([s, id]) => this.slotIds[s] === id) && !says(text, counter.again, this.lang)) return 'same';
      if (sold) {
        if (!rather) for (const s of known) this.putAside(s);
        return order;
      }
      // the colour, the day: the question that is about it knows best what comes next (the first one of all takes it only for want of that one), and it
      // is the one that hears most in it (「Rather at eight」 is no table for eight)
      if (change && of !== first && this.heard(thing, change) >= this.heard(thing, order)) continue;
      change = { ...order, intent: { ...order.intent, next: this.onward(order.intent.next, named) } };
      of = node;
    }
    return change;
  }

  /**
   * 「There are six of us.」 to 「At what time?」, 「At eight.」 to 「For how many?」: of the other questions that may be answered out of turn
   * (`IntentDef.early`), the one that hears most in it.
   */
  private outOfTurn(text: string): IntentHit | null {
    let best: IntentHit | null = null;
    for (const node of Object.values(this.scenario.nodes)) {
      const slots = node.intents.filter((i) => i.early === true && !this.node.intents.some((n) => n.slot === i.slot)).map((i) => i.slot);
      const hit = slots.length ? matchNodeIntent(this.live(node), text, this.lang) : null;
      if (hit?.option && slots.includes(hit.intent.slot) && this.heard(text, hit) > this.heard(text, best)) best = hit;
    }
    return best;
  }
  /** how many letters of a text the option of an answer is named with */
  private heard(text: string, hit: IntentHit | null): number {
    return hit?.option ? withoutNamed(text, [], this.lang).length - withoutNamed(text, [hit.option], this.lang).length : 0;
  }

  /** 「How much is a beer?」 at the baker's: it has no price here, and the bill is no answer either */
  private soldElsewhere(text: string): boolean {
    if (!this.opts.game?.priceOf || !asksPrice(text, this.lang) || Object.keys(this.named(text)).length) return false;
    return Object.keys(namedIn(text, Object.keys(this.lang.say?.speech.costs ?? {}), this.lang)).length > 0;
  }

  /** the words that ask for the bill; the first one is the word for it */
  private get billWords(): readonly string[] {
    return this.lang.globalIntents.find((g) => g.bill)?.any ?? [];
  }

  /** what 「The bill, please」 makes of a question */
  private bills(node: SceneNode): IntentHit | null {
    const bill = this.billWords[0]?.replace(/\$$/, '');
    const hit = bill ? matchNodeIntent(node, bill, this.lang) : null;
    return hit?.intent.next && hit.intent.next !== node.id ? hit : null;
  }

  /** 「In cash, please.」 to 「Anything else?」: nothing else, so the bill, and the till says the price before it takes the money */
  private paysAlready(text: string): IntentHit | null {
    const hit = this.bills(this.liveNode);
    return hit && matchNodeIntent(this.live(this.scenario.nodes[hit.intent.next!]!), text, this.lang)?.intent.slot === 'payMethod' ? hit : null;
  }

  /**
   * What 「That's all」 makes of an 「Anything else?」: the answer that it has for it, or a plain no to another thing. `here`: it is said to this very
   * question, so 「With whipped cream?」 and 「Would you like to try it on?」 get their no as well. It never ends a visit, and is no order by itself.
   */
  private noMore(node: SceneNode, here = false): IntentHit | null {
    if (!this.sells(this.slotIds) && ![...this.ahead].some(([slot, said]) => said !== true && this.sells({ [slot]: said.id }))) return null;
    const { done, no } = this.lang.counter!;
    const live = this.live(node);
    const offers = live.intents.some((i) => i.slot && i.next && this.lang.slots[i.slot]?.some((o) => this.sells({ [i.slot!]: o.id })));
    for (const text of here || offers ? [done[0]!, no] : this.bills(live) ? [done[0]!] : []) {
      const hit = matchNodeIntent(live, text, this.lang);
      const it = hit?.intent;
      if (it?.next && !answers(hit) && !it.stay && !it.econ && !this.scenario.nodes[it.next]!.end) return hit;
    }
    return null;
  }

  /** it says how much, in what size or colour …, and names nothing that is sold */
  private saysOfIt(text: string): boolean {
    const named = this.named(text);
    return Object.keys(named).length > 0 && !this.sells(named);
  }

  /** 「Not a cortado, a black coffee」: without what is not wanted, when another thing is named beside it */
  private instead(text: string): string | null {
    const clauses = text.split(/[,;.!?]+/).map((c) => c.trim()).filter(Boolean);
    const names = (c: string): boolean => this.sells(this.named(c));
    const kept = clauses.filter((c) => !(says(c, this.lang.counter?.not ?? [], this.lang) && names(c)));
    return kept.length < clauses.length && kept.some(names) ? kept.join(', ') : null;
  }

  /** 「Rather for six people」, when the day and the hour are agreed: a question that has its answer is not put again. `named`: what is said just now. */
  private onward(next: string, named: [string, string][]): string {
    const said = { ...this.slotIds, ...Object.fromEntries(named) };
    const seen = new Set<string>();
    for (let id = next; ; ) {
      seen.add(id);
      const node = this.live(this.scenario.nodes[id]!);
      const slot = node.intents.find((i) => i.slot && i.next && said[i.slot] && !named.some(([s]) => s === i.slot))?.slot;
      const answer = slot && this.lang.slots[slot]?.find((o) => o.id === said[slot]);
      const then = answer ? matchNodeIntent(node, answer.ja, this.lang) : null;
      if (!then?.option || then.option.id !== said[slot!] || !then.intent.next || then.intent.stay || seen.has(then.intent.next)) return id;
      id = then.intent.next;
    }
  }

  /**
   * 「A blue coat in M, please.」, 「For four, on Friday at eight.」: what the next questions would ask has been said in the same breath, so they are not
   * put at all. What answers a question further on (「A blue T-shirt.」: the size comes first) waits for its turn. The till always asks. (Each of them
   * names something else: 「two scoops」 is no answer to 「how many cones?」 as well.) `hit`: what this question makes of the text, if anything. Where it
   * names nothing (「Are the strawberries good?」), only what is marked as `early` may be said like that.
   */
  private saidAtOnce(text: string, hit: IntentHit | null): IntentHit[] {
    const found: IntentHit[] = [];
    if (!this.lang.counter || hit?.intent.econ || this.liveNode.end) return found;
    const used = new Set([hit?.option && hit.intent.slot, ...(hit?.also ?? []).map((a) => a.slot)]);
    const named = [...(hit?.option ? [hit.option] : []), ...(hit?.also ?? []).map((a) => a.option)];
    // (an order taken before its turn, 「Sure. And to eat?」, leaves the question on the table, and so does what answers only a later one)
    let open = !hit?.intent.next || !hit.option;
    const shop = !!this.opts.game?.priceOf && (!hit || !!hit.option);
    const rest = withoutYes(text, this.lang);
    const seen = new Set<string>([this.node.id]);
    for (let id = hit?.intent.next ?? this.wayOn(this.liveNode); id && !seen.has(id); ) {
      seen.add(id);
      const node = this.live(this.scenario.nodes[id]!);
      if (node.end || node.econ) break;
      const early = node.intents.find((i) => i.early && i.early !== true && says(text, i.early, this.lang));
      const more: IntentHit | null = early ? { intent: early, score: 0 } : matchNodeIntent(node, withoutNamed(rest, named, this.lang), this.lang);
      const it = more?.intent;
      const key = early ? early.id : more?.option && it?.slot;
      const may = !!it?.early || shop || (!!hit?.option && !open);
      if (!more || !may || !it?.next || !key || key === 'payMethod' || used.has(key) || it.stay || it.econ || it.capture || it.remember || more.also?.length) {
        open = true;
        id = this.wayOn(node);
        continue;
      }
      used.add(key);
      if (more.option) named.push(more.option);
      if (open) {
        this.ahead.set(key, more.option ?? true);
        this.notes++;
      } else found.push(more);
      id = it.next;
    }
    return found;
  }

  /** where a question leads once it has its answer, if all its answers lead there (when it asks for a thing, those that name it and nothing more) */
  private wayOn(node: SceneNode): string | undefined {
    const on = node.intents.filter((i) => i.next && !i.stay && !i.econ && !i.when && i.slot !== 'payMethod');
    const ways = new Set((on.find((i) => i.slot && !i.all) ? on.filter((i) => i.slot && !i.all) : on).map((i) => i.next));
    return ways.size === 1 ? [...ways][0] : undefined;
  }

  /** The questions from here on that had their answer before they were put, each with what it makes of it. */
  private answered(next: string): IntentHit[] {
    const found: IntentHit[] = [];
    for (let id: string | undefined = next; id && this.ahead.size; ) {
      const node = this.live(this.scenario.nodes[id]!);
      const key = node.intents.flatMap((i) => (i.next && !i.stay ? [i.early && i.early !== true ? i.id : (i.slot ?? '')] : [])).find((k) => this.ahead.has(k));
      const said = key === undefined ? undefined : this.ahead.get(key);
      if (!said || !key) break;
      this.ahead.delete(key);
      const hit: IntentHit | null = said === true ? { intent: node.intents.find((i) => i.id === key)!, score: 0 } : matchNodeIntent(node, said.ja, this.lang);
      if (!hit?.intent.next || hit.intent.stay || (said !== true && hit.option?.id !== said.id)) break;
      found.push(hit);
      id = hit.intent.next;
    }
    return found;
  }

  /** What is in hand stays asked for while another thing of its kind takes its place in the talk; what was said of it alone (how many) goes with it. */
  private putAside(slot: string) {
    for (const s of this.opts.game?.another?.(slot, { ...this.slotIds }) ?? []) {
      delete this.slotIds[s];
      delete this.baseVars[s];
    }
  }

  /** Classifies a learner turn against what the app has shown so far; the turn itself is not in the shown set yet. */
  private classify(learner: Turn, text: string, matched: boolean, stepCompleted: boolean): TurnClassification {
    const recalledLine = !!this.opts.recalled?.length && matchesRecalled(text, this.opts.recalled, this.assistedSaid, this.policy);
    return classifyTurn(
      {
        mode: learner.mode ?? 'typed_ja',
        text,
        matched,
        contentTokens: learner.contentTokens ?? contentTokenCount(text, this.lang),
        hintOpened: !!learner.hintOpened,
        idealScore: learner.ideal ? idealSimilarity(text, learner.ideal.written) : 0,
        recalledLine,
        shown: this.shown,
        said: this.said,
        stepCompleted,
      },
      this.policy,
    );
  }

  /** Learner says something in Japanese (typed, spoken, picked from a suggestion, or translated for them). */
  submit(input: SubmitInput): SubmitResult {
    if (this.ended) throw new Error('The conversation has ended');
    // translation variables (a name, an item) become part of the conversation state first
    if (input.translation) {
      for (const [k, v] of Object.entries(input.translation.vars)) {
        this.baseVars[k] = v;
        const opt = this.lang.slots[k]?.find((o) => o.ja === v.ja);
        if (opt) this.slotIds[k] = opt.id;
      }
    }
    const whole = input.translation ? plainText(tokenize(input.translation.ja, this.lang.lexicon, { ...this.vars, ...input.translation.vars }).tokens) : (input.kana ?? input.text);
    const learner = this.learnerTurn(input);
    learner.contentTokens = contentTokenCount(whole, this.lang);
    // 「A juice, that's all.」 and 「A juice and the bill.」 are orders like any other, and the last one; on its own it is an answer
    const done = this.opts.game?.priceOf ? this.lang.counter?.done : undefined;
    const order = done ? withoutWords(whole, [...done, ...this.billWords], this.lang) : null;
    const over = order !== null;
    const more = over && (answers(matchNodeIntent(this.liveNode, order, this.lang)) || this.sells(this.named(order)));
    const close = over && (says(whole, this.billWords, this.lang) ? this.billWords[0]!.replace(/\$$/, '') : done![0]!);
    const text = !over ? whole : more ? order : [order, close].filter(Boolean).join(', ');
    learner.hintOpened = this.hintArmed;
    this.hintArmed = false; // a Hint belongs to the submit that follows it
    const newSteps: string[] = [];

    const asked = this.asked;
    const elsewhere = this.soldElsewhere(text);
    let here = elsewhere ? null : over ? matchNodeIntent(this.liveNode, text, this.lang) : this.matchNode(input, text);
    // (「That's all.」 with a T-shirt in hand is no goodbye)
    if (over && !more && (!here || answers(here) || (here.intent.next && this.scenario.nodes[here.intent.next]!.end && this.sells(this.slotIds)))) here = this.noMore(this.node, true);
    let aside = here && !here.option ? null : this.outOfTurn(text);
    if (aside && here) {
      // 「Four, at eight.」 answers both questions; 「At eight.」 is no answer to 「For how many?」, nor 「At five.」 a table for five
      const left = matchNodeIntent(this.liveNode, withoutNamed(text, [aside.option!], this.lang), this.lang);
      if (left?.option) here = left;
      else if (this.heard(text, aside) > this.heard(text, here)) here = null;
      else aside = null;
    }
    // (「0,95 € the half kilo.」 「A kilo, please.」, unless the question on the table was how much of something else)
    const ofIt = !!asked?.thing && !here && !asksPrice(text, this.lang) && !asksNext(text, this.lang) && this.saysOfIt(text);
    const told = asked?.thing ?? (here ? undefined : this.told);
    const takes = ofIt || (!!told && takesIt(text, this.lang));
    const own = takes ? this.take(input, text, told!, ofIt) : here;
    this.asked = elsewhere ? null : this.priceAsked(text, own, asked);
    this.told = own && !this.asked && asksPrice(text, this.lang) ? this.named(text) : undefined;
    if (this.asked) {
      this.fallbackStreak = 0;
      this.onlyYes = 0;
      learner.intentId = 'ask_price';
      learner.global = true;
      const character = this.characterTurn({ line: this.asked.line, kind: 'reaction', emotion: 'happy' });
      this.finishLearnerTurn(learner, whole, true, false, true);
      return { learner, character, ended: false, stepsDone: [] };
    }
    const other = takes ? null : this.another(text, own);
    const hit = other && other !== 'same' ? other : (own ?? this.paysAlready(text));
    if (hit) {
      const it = hit.intent;
      this.fallbackStreak = 0;
      this.onlyYes = 0;
      learner.intentId = it.id;
      learner.request = it.request;
      if (it.slot) {
        const fromKana = input.mode === 'typed_romaji' || !!input.kana;
        if (!it.forget) this.setSlot(it.slot, hit.option, hit.rawCountry ? (fromKana ? toKatakana(hit.rawCountry) : hit.rawCountry) : undefined);
      }
      for (const a of hit.also ?? []) this.setSlot(a.slot, a.option);
      // 「On Friday, and there are six of us.」
      const mends = aside && aside.intent.slot !== it.slot && this.slotIds[aside.intent.slot!] ? aside : null;
      if (mends) this.setSlot(mends.intent.slot!, mends.option);
      const said = this.saidAtOnce(mends ? withoutNamed(text, [mends.option!], this.lang) : text, hit);
      for (const more of said) if (more.intent.slot) this.setSlot(more.intent.slot, more.option);
      if (it.next && !it.stay && !it.econ) {
        const before = this.answered(said.at(-1)?.intent.next ?? it.next);
        for (const more of before) if (more.intent.slot) this.setSlot(more.intent.slot, more.option);
        said.push(...before);
      }
      for (const [slot, id] of Object.entries(it.gives ?? {})) this.setSlot(slot, this.lang.slots[slot]?.find((o) => o.id === id));
      if (hit.rawName) this.baseVars.name = { ja: input.kana ? toKatakana(hit.rawName) : hit.rawName, raw: true };
      if (it.remember) this.remember(it.remember, hit);
      if (it.flag) this.flags[it.flag] = true;
      if (it.unflag) this.flags[it.unflag] = false;
      if (it.ideal) learner.ideal = this.resolve(it.ideal);
      if (over) this.enough = true;
      else if (this.sells(this.named(text))) this.enough = false;
      if (this.enough && !it.econ && (over || (it.next && !it.stay))) {
        // from here on nobody asks whether there is anything else
        const bill = says(whole, this.billWords, this.lang);
        const seen = new Set<string>();
        const onward = (): string => said.at(-1)?.intent.next ?? (it.stay ? this.node.id : it.next!);
        for (let id = onward(); !seen.has(id) && !this.scenario.nodes[id]!.end; id = onward()) {
          seen.add(id);
          const before = this.answered(id);
          for (const more of before) if (more.intent.slot) this.setSlot(more.intent.slot, more.option);
          const no = before.length ? null : this.noMore(this.scenario.nodes[id]!);
          if (no) this.enough = bill;
          said.push(...before, ...(no ? [no] : []));
        }
        // (「That's all」 is the answer to one question; who wants the bill is not asked again after the toast)
        if (over && !hit.option) this.enough = bill;
      }
      this.refreshVars();

      let ok = true;
      if (it.econ && this.opts.game?.intent) {
        // a chip, a hint or a translation made this turn assisted whatever the mode says (the haggle share depends on it)
        const assisted = this.classify(learner, whole, true, false).cls !== 'I';
        const r = this.opts.game.intent(it.econ, { slotIds: { ...this.slotIds }, assisted, number: hit.number, numbers: hit.numbers });
        ok = r.ok;
        if (r.vars) this.gameVars = { ...this.gameVars, ...r.vars };
      }
      for (const step of [it, ...said.map((m) => m.intent)].map((i) => i.step)) {
        if (!ok || !step || this.stepsDone.has(step)) continue;
        this.stepsDone.add(step);
        newSteps.push(step);
      }
      const refused = !ok && it.nextIfNo;
      let character: Turn;
      if (!refused && it.stay && it.reply && !said.length) {
        character = this.characterTurn({ line: this.resolve(it.reply), kind: 'reaction', emotion: 'happy', stepsDone: newSteps });
        if (hit.option && this.sells({ [it.slot!]: hit.option.id }) && /\?\s*$/.test(character.line.written)) this.asking = character;
      } else {
        character = this.enter((refused ? it.nextIfNo : (said.at(-1)?.intent.next ?? it.next))!, newSteps);
      }
      learner.stepsDone = [...newSteps];
      this.finishLearnerTurn(learner, whole, true, newSteps.length > 0, false);
      return { learner, character, ended: this.ended, stepsDone: newSteps };
    }

    // what is in hand already, said once more: 「Rather at seven.」 when it is seven
    const last = this.onTable();
    if (over) this.enough = true;
    if ((other === 'same' || over) && last) return this.askAgain(learner, whole, last);

    // 「Yes」, where what or which was asked: that much is understood (before the thank-yous: 「Sí, gracias」 wants more)
    if (takes || other === 'same' || plainYes(text, this.lang)) {
      this.fallbackStreak = 0;
      this.onlyYes++;
      learner.intentId = 'yes';
      learner.global = true;
      this.refreshVars();
      const character = this.characterTurn({ line: this.reaction('go_ahead'), kind: 'reaction', emotion: 'happy', needsHelp: this.onlyYes >= 2 });
      this.finishLearnerTurn(learner, whole, true, false, true);
      return { learner, character, ended: false, stepsDone: [] };
    }
    this.onlyYes = 0;

    const global = this.matchManagement(input, text);
    if (global) {
      this.fallbackStreak = 0;
      learner.intentId = global.id;
      learner.global = true;
      this.refreshVars();
      // (a price that was not caught is said again, and can still be taken)
      if (asked && (global.id === 'repeat' || global.id === 'slow' || global.id === 'dont_understand')) this.asked = asked;
      const character = this.globalReaction(global);
      this.finishLearnerTurn(learner, whole, true, false, true);
      return { learner, character, ended: false, stepsDone: [] };
    }

    if (this.opts.game?.priceOf && this.lang.reactions.dear && says(text, this.lang.counter?.dear ?? [], this.lang)) {
      this.fallbackStreak = 0;
      learner.intentId = 'dear';
      learner.global = true;
      this.refreshVars();
      this.asked = asked;
      const character = this.characterTurn({ line: this.reaction('dear'), kind: 'reaction', emotion: 'happy' });
      this.finishLearnerTurn(learner, whole, true, false, true);
      return { learner, character, ended: false, stepsDone: [] };
    }

    // 「What size?」 「In blue, please.」, 「Anything else?」 「To take away.」: noted, and the question is put once more
    const notes = this.notes;
    if (aside && this.slotIds[aside.intent.slot!]) {
      this.setSlot(aside.intent.slot!, aside.option);
      this.notes++;
    } else this.saidAtOnce(text, null);
    if (last && (this.notes > notes || (this.opts.game?.priceOf && says(text, this.lang.counter?.here ?? [], this.lang)))) return this.askAgain(learner, whole, last);

    this.fallbacks++;
    this.fallbackStreak++;
    learner.matched = false;
    this.refreshVars();
    this.finishLearnerTurn(learner, whole, false, false, false);
    if (this.fallbackStreak >= this.policy.unmatchedEnd) {
      // the gentle end after `unmatchedEnd` misunderstandings in a row: no payout, no penalty (§3.2)
      this.ended = true;
      this.endedBy = 'unmatched';
      const character = this.characterTurn({ line: this.reaction('give_up'), kind: 'reaction', emotion: 'neutral' });
      return { learner, character, ended: true, stepsDone: [] };
    }
    const character = this.characterTurn({
      line: this.reaction('fallback'),
      kind: 'fallback',
      emotion: 'confused',
      needsHelp: this.fallbackStreak >= 2,
    });
    return { learner, character, ended: false, stepsDone: [] };
  }

  /** what was said is understood, and the question still stands: it is put once more */
  private askAgain(learner: Turn, text: string, last: Turn): SubmitResult {
    this.fallbackStreak = 0;
    learner.intentId = 'noted';
    learner.global = true;
    this.refreshVars();
    const character = this.characterTurn({ line: last.line, kind: 'repeat', emotion: last.emotion });
    this.finishLearnerTurn(learner, text, true, false, true);
    return { learner, character, ended: false, stepsDone: [] };
  }

  /** Stores the credit class on the turn and updates what later turns are compared against. */
  private finishLearnerTurn(learner: Turn, text: string, matched: boolean, stepCompleted: boolean, management: boolean) {
    const c = this.classify(learner, text, matched, stepCompleted);
    // conversation management (もう一度, ありがとう) never counts as a turn of the scenario
    learner.score = management ? { ...c, substantive: false } : c;
    if (matched) {
      // only a turn that counted can make a later repeat a duplicate: management (ありがとう) and a thin keyword that completed nothing
      // are not turns of the scenario, so saying the same words again where they complete a goal step must still count
      if (c.substantive && !management) this.said.push(normTurn(text));
      if (c.cls !== 'I') this.assistedSaid.push(text);
    }
    // a translation the learner asked for was on screen: copying it later is class T (this turn was judged first)
    if (learner.mode === 'assist') addShown(this.shown, 'translations', learner.line.written);
  }

  private remember(rule: NonNullable<IntentDef['remember']>, hit: IntentHit) {
    let value: string | undefined;
    if (rule.from === 'literal') value = rule.value;
    else if (rule.from === 'slot') value = hit.option?.id;
    else value = hit.rawName ?? hit.rawCountry ?? hit.option?.ja.replace(/\|/g, '');
    if (value) this.remembered[rule.fact] = value;
  }

  private globalReaction(g: GlobalIntent): Turn {
    const last = this.asked ? { line: this.asked.line, emotion: 'happy' as const } : this.onTable();
    switch (g.id) {
      case 'repeat':
      case 'understood':
        return this.characterTurn({ line: last ? last.line : this.reaction('fallback'), kind: 'repeat', emotion: last?.emotion });
      case 'slow':
      case 'dont_understand':
        return this.characterTurn({ line: this.reaction('slow'), kind: 'reaction', followUp: last?.line, slow: true, emotion: 'happy' });
      case 'thanks':
        return this.characterTurn({ line: this.reaction('thanks'), kind: 'reaction', emotion: 'happy' });
      case 'excuse':
        return this.characterTurn({ line: this.reaction('excuse'), kind: 'reaction' });
      case 'how_are_you':
        return this.characterTurn({ line: this.reaction('how_are_you'), kind: 'reaction', emotion: 'happy' });
      case 'goodbye':
        return this.characterTurn({ line: this.reaction('goodbye'), kind: 'reaction' });
      case 'greet':
      default:
        return this.characterTurn({ line: this.reaction('greet'), kind: 'reaction', emotion: 'happy' });
    }
  }

  /** Learner repeats the character's last line slowly (from the UI button, not by speaking). */
  lastCharacterLine(): ResolvedLine | undefined {
    return this.onTable()?.line;
  }

  /** The chips for this node without showing them: nothing enters the shown set (Real mode, tests, logging). */
  peekSuggestions(): ResolvedSuggestion[] {
    const node = this.node;
    if (node.end) return [];
    // a chip gated on a flag (`Suggestion.when`) shows only while the flag is on
    const base = (node.suggestionsByL1?.[this.opts.l1] ?? node.suggestions ?? []).filter((s) => !s.when || !!this.flags[s.when.flag]);
    let list = base;
    // the learner's topics as chips: Japanese sentences built here (「〜が好きです」), so for Japanese only
    if (node.topicSuggestions && this.lang.id === 'ja') {
      const topical: Suggestion[] = [];
      for (const id of this.opts.topics) {
        const hobby = TOPICS.find((t) => t.id === id)?.hobby;
        const opt = (this.lang.slots.hobby ?? []).find((o) => o.id === hobby);
        if (opt) {
          topical.push({
            ja: `${opt.ja}|が|好き|です。`,
            en: `I like ${opt.gloss.en}.`,
            ar: `أحب ${opt.gloss.ar}.`,
          });
        }
        if (topical.length === 3) break;
      }
      const used = new Set(topical.map((s) => s.ja));
      list = [...topical, ...base.filter((s) => !used.has(s.ja))].slice(0, 3);
    }
    return list.map((s) => ({ ...this.resolve(s), source: s }));
  }

  /**
   * The chips for this node. Asking for them is showing them: the lines enter the shown set, so typing one back is a copy (§3.2).
   * A UI that hides chips (Real mode) simply does not call this, and the Hint button reveals one chip only.
   */
  suggestions(): ResolvedSuggestion[] {
    const list = this.peekSuggestions();
    for (const s of list) addShown(this.shown, 'chips', s.written);
    return list;
  }

  /** The most direct suggestion; counts toward the "hints used" tally and caps the next turn at class S. */
  hint(): ResolvedSuggestion | null {
    const s = this.peekSuggestions();
    if (!s.length) return null;
    // a Hint that is already open is the same hint: tapping the button again must not cost a second use
    if (!this.hintArmed) this.hintsUsed++;
    this.hintArmed = true;
    addShown(this.shown, 'hints', s[0].written);
    return s[0];
  }

  /** The UI displayed a Japanese string that is not a chip or an NPC line (the preview of a "say it your way" translation). */
  noteShown(source: 'translations' | 'hints' | 'chips', text: string) {
    addShown(this.shown, source, text);
  }

  /**
   * The question on the table asks for a name and this is one and no more (「Sam」, 「Omar.」): an answer, though it is no word of the language
   * (`classifyInput` would take it for the learner's own). A word that asks for help is not a name.
   */
  takesName(text: string): boolean {
    const t = text.trim();
    if (!this.node.intents.some((it) => it.capture === 'name' && it.captureRequired)) return false;
    return !/^(?:yes|no|yeah|help|what|hello|hi|hey|ok|okay|thanks|sorry|name|who|how|why|skip|please|sure|great|nice|good|fine|cool|welcome|bye|goodbye|morning|maybe|again|repeat)[.!]?$/i.test(t) && /^\p{Lu}[\p{L}'-]*[.!]?$/u.test(t) && this.lang.captureName(t) !== null;
  }

  /**
   * What the learner typed or said: the language being learned, to be answered, or their own, with the line that says it here and now (`classifyInput`).
   * `polite`: the character is spoken to like a stranger; a node that is said to somebody else (`register`) knows better.
   */
  read(text: string, polite?: boolean): InputKind {
    if (this.takesName(text)) return { kind: 'ja', text: text.trim() };
    const { register } = this.node;
    return classifyInput(text, this.lang, { scenario: this.scenario, nodeId: this.nodeId, flags: this.flags, vars: this.vars, polite: register ? register === 'polite' : polite, priced: !!this.asked });
  }

  /** Submit one of the offered suggestions by index. */
  pickSuggestion(index: number): SubmitResult {
    const s = this.suggestions()[index];
    if (!s) throw new Error('No such suggestion');
    return this.submit({ text: s.written, mode: 'suggestion', l1Text: this.opts.l1 === 'ar' ? s.ar : s.en });
  }

  progress() {
    return { done: this.stepsDone.size, total: this.scenario.steps.length };
  }

  summary() {
    const learner = this.turns.filter((t) => t.speaker === 'learner');
    return {
      independentTurns: learner.filter((t) => !t.assisted).length,
      assistedTurns: learner.filter((t) => t.assisted).length,
      fallbacks: this.fallbacks,
      hintsUsed: this.hintsUsed,
      durationSec: Math.max(1, Math.round((this.now() - this.startedAt) / 1000)),
      goalDone: this.stepsDone.size,
      goalTotal: this.scenario.steps.length,
    };
  }

  /** What @lw/game settles: the credit class of every turn, the shown-set rules applied, the goal and the remembered facts (§3.2, §14.5). */
  facts(extra: FactsExtra): ConversationFacts {
    return buildConversationFacts(this, extra);
  }
}
