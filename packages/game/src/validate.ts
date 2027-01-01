// Pack and state validation (agent 1F, docs/GAME_DESIGN.md §14.5, §15.9).
import { BALANCE } from './balance';
import { goenGrantedItems, reconcileGoen } from './goen';
import { HOME_SLOTS } from './inventory';
import { reconcile } from './ledger';
import { walletLimits } from './money';
import { deriveCompleted, openChapter, prerequisiteIssues, storyObjectives } from './objectives';
import type { BeatEffect, ContentIndex, DreamDef, GamePack, GameState, GameView, Gloss, Pred, ValidationIssue, ValidationLevel } from './types';

const ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_:.\-]*$/;
const COUNTERS: readonly string[] = ['conv_distinct', 'indep_lines', 'new_intents', 'purchase', 'shift_good', 'friend_contact', 'places_distinct', 'review_checked', 'lesson', 'culture_new', 'ears'];
const SLOTS: readonly string[] = ['speak', 'do', 'review'];
const CULTURE_ON: readonly string[] = ['shop_start', 'talk_start', 'scenario_done', 'payment', 'served', 'machine', 'purchase', 'intent', 'gift_given', 'casual_switch', 'visit', 'ride', 'festival', 'perfect_shift'];
const AGES = ['kids', 'teens', 'adults', 'seniors'] as const;
const NONE_PAY_KINDS: readonly string[] = ['chat', 'hangout', 'home', 'heart'];
/** The beats the engine plays by name, not through a chapter or a dream (§14.9). */
const STANDING_BEATS = ['b_dream_step', 'b_phone_fund', 'b_welcome_back', 'b_rankup'] as const;
/** The flat path may need at most this many hearts with its landlady (§7.1 level-4 bot). */
const FLAT_PATH_MAX_HEART = 1;

type Out = ValidationIssue[];
const add = (out: Out, level: ValidationLevel, code: string, path: string, message: string, severity: 'error' | 'warn' = 'error'): void => {
  out.push({ level, severity, code, path, message });
};

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isGloss = (g: unknown): g is Gloss => !!g && typeof g === 'object' && typeof (g as Gloss).en === 'string' && (g as Gloss).en.trim() !== '' && typeof (g as Gloss).ar === 'string' && (g as Gloss).ar.trim() !== '';

/** Reports a duplicate or malformed id of one table. */
function checkIds(out: Out, level: ValidationLevel, table: string, ids: string[]): void {
  const seen = new Set<string>();
  ids.forEach((id, i) => {
    if (typeof id !== 'string' || !ID_RE.test(id)) add(out, level, 'id_format', `${table}[${i}].id`, `"${String(id)}" is not a valid id`);
    else if (seen.has(id)) add(out, level, 'id_duplicate', `${table}[${i}].id`, `id "${id}" appears twice in ${table}`);
    seen.add(id);
  });
}

function gloss(out: Out, level: ValidationLevel, path: string, g: unknown): void {
  if (!isGloss(g)) add(out, level, 'gloss_missing', path, 'needs a non-empty EN and AR text');
}

// ---------------------------------------------------------------------------------------------------------------
// Predicates
// ---------------------------------------------------------------------------------------------------------------

/** Structural check of a predicate: known kind, positive counts, sensible ranges. */
function predShape(out: Out, level: ValidationLevel, path: string, p: Pred): void {
  const pos = (n: unknown, what: string): void => {
    if (!isInt(n) || n < 1) add(out, level, 'pred_range', path, `${p.k}: ${what} must be a positive whole number`);
  };
  switch (p.k) {
    case 'lesson':
    case 'flag':
      if (!p.id) add(out, level, 'pred_field', path, `${p.k}: id is empty`);
      break;
    case 'goen':
      if (!p.item) add(out, level, 'pred_field', path, 'goen: item is empty');
      break;
    case 'party':
      break;
    case 'scenario':
      if (!p.id) add(out, level, 'pred_field', path, 'scenario: id is empty');
      if (p.minStars !== undefined && ![1, 2, 3].includes(p.minStars)) add(out, level, 'pred_range', path, 'scenario: minStars is 1, 2 or 3');
      if (p.minShare !== undefined && !(p.minShare > 0 && p.minShare <= 1)) add(out, level, 'pred_range', path, 'scenario: minShare is in (0, 1]');
      if (p.minIndependent !== undefined) pos(p.minIndependent, 'minIndependent');
      break;
    case 'stars':
      pos(p.n, 'n');
      if (![1, 2, 3].includes(p.atLeast)) add(out, level, 'pred_range', path, 'stars: atLeast is 1, 2 or 3');
      break;
    case 'own':
      if (!p.item && !p.category) add(out, level, 'pred_field', path, 'own: needs an item or a category');
      break;
    case 'purchases':
    case 'words_saved':
    case 'words_known':
    case 'say_new':
    case 'discover':
    case 'culture':
    case 'culture_said':
    case 'srs_reviews':
    case 'item_placed':
    case 'phone_chat':
    case 'shift':
    case 'gift':
      pos(p.n, 'n');
      break;
    case 'hearts':
      if (!p.friend) add(out, level, 'pred_field', path, 'hearts: friend is empty');
      if (!isInt(p.atLeast) || p.atLeast < 1 || p.atLeast > BALANCE.ap.thresholds.length) add(out, level, 'pred_range', path, `hearts: atLeast is 1-${BALANCE.ap.thresholds.length}`);
      break;
    case 'hearts_count':
      pos(p.n, 'n');
      if (!isInt(p.atLeast) || p.atLeast < 1 || p.atLeast > BALANCE.ap.thresholds.length) add(out, level, 'pred_range', path, `hearts_count: atLeast is 1-${BALANCE.ap.thresholds.length}`);
      break;
    case 'hangout':
      if (p.n !== undefined) pos(p.n, 'n');
      break;
    case 'visit':
      if (!p.place) add(out, level, 'pred_field', path, 'visit: place is empty');
      break;
    case 'earn_total':
      pos(p.yen, 'yen');
      break;
    case 'wallet':
      pos(p.atLeast, 'atLeast');
      break;
    case 'said':
      if (!p.scenario || !p.intent) add(out, level, 'pred_field', path, 'said: scenario and intent are needed');
      break;
    case 'all':
    case 'any':
      p.of.forEach((q, i) => predShape(out, level, `${path}.of[${i}]`, q));
      break;
    default: {
      const never: never = p;
      add(out, level, 'pred_unknown', path, `unknown predicate ${JSON.stringify(never)}`);
    }
  }
}

/** Calls `fn` on a predicate and every predicate inside it. */
function walkPred(p: Pred, fn: (q: Pred) => void): void {
  fn(p);
  if (p.k === 'all' || p.k === 'any') for (const q of p.of) walkPred(q, fn);
}

const hasParty = (p: Pred): boolean => {
  let found = false;
  walkPred(p, (q) => (found ||= q.k === 'party'));
  return found;
};

/** Every predicate of the pack with its path: objectives (and their easier alternative), start gates, dream steps, job unlocks, interaction and scenario gates. */
function allPreds(pack: GamePack): Array<{ path: string; pred: Pred; level: ValidationLevel }> {
  const list: Array<{ path: string; pred: Pred; level: ValidationLevel }> = [];
  pack.chapters.forEach((c, ci) => {
    c.objectives.forEach((o, oi) => {
      list.push({ path: `chapters[${ci}].objectives[${oi}].pred`, pred: o.pred, level: 2 });
      if (o.easier) list.push({ path: `chapters[${ci}].objectives[${oi}].easier.pred`, pred: o.easier.pred, level: 2 });
    });
    if (c.startGate) list.push({ path: `chapters[${ci}].startGate`, pred: c.startGate, level: 2 });
  });
  pack.dreams.forEach((d, di) => d.steps.forEach((s, si) => list.push({ path: `dreams[${di}].steps[${si}].pred`, pred: s.pred, level: 2 })));
  pack.jobs.forEach((j, ji) => list.push({ path: `jobs[${ji}].unlock`, pred: j.unlock, level: 3 }));
  Object.entries(pack.interactions).forEach(([who, l]) => l.forEach((i, ii) => i.gate && list.push({ path: `interactions.${who}[${ii}].gate`, pred: i.gate, level: 2 })));
  pack.scenarioMeta.forEach((m, mi) => m.gate && list.push({ path: `scenarioMeta[${mi}].gate`, pred: m.gate, level: 3 }));
  pack.goen?.journeys.forEach((j, ji) => j.objectives.forEach((o, oi) => list.push({ path: `goen.journeys[${ji}].objectives[${oi}].pred`, pred: o.pred, level: 2 })));
  return list;
}

// ---------------------------------------------------------------------------------------------------------------
// Level 1: structure and ids
// ---------------------------------------------------------------------------------------------------------------

function level1(pack: GamePack, out: Out): void {
  if (pack.schema !== 1) add(out, 1, 'schema', 'schema', `schema must be 1, found ${String(pack.schema)}`);
  for (const k of ['id', 'language', 'district'] as const) if (typeof pack[k] !== 'string' || !pack[k]) add(out, 1, 'field_empty', k, `${k} must be a non-empty string`);
  gloss(out, 1, 'name', pack.name);

  const cur = pack.currency;
  if (![1, 100].includes(cur.minorPerMajor)) add(out, 1, 'currency', 'currency.minorPerMajor', 'minorPerMajor is 1 or 100');
  if (!isInt(cur.roundTo) || cur.roundTo < 1) add(out, 1, 'currency', 'currency.roundTo', 'roundTo is a whole number of at least 1');
  if (!cur.code || !cur.symbol) add(out, 1, 'currency', 'currency', 'code and symbol are needed');

  const e = pack.economy;
  if (!(e.refWage > 0)) add(out, 1, 'economy', 'economy.refWage', 'refWage must be positive');
  if (!(e.incomeScale > 0)) add(out, 1, 'economy', 'economy.incomeScale', 'incomeScale must be positive');
  else if (e.refWage > 0 && Math.abs(e.incomeScale - e.refWage / BALANCE.refWage) > 0.01 * e.incomeScale) {
    add(out, 1, 'economy_scale', 'economy.incomeScale', `incomeScale ${e.incomeScale} is not refWage / ${BALANCE.refWage}`, 'warn');
  }
  if (!isInt(e.startCash) || e.startCash < 0) add(out, 1, 'economy', 'economy.startCash', 'startCash is a whole number, 0 or more');
  if (!isInt(e.walletCap) || e.walletCap < e.startCash) add(out, 1, 'economy', 'economy.walletCap', 'walletCap is a whole number at least startCash');
  if (!isInt(e.bigTicket) || e.bigTicket < 0) add(out, 1, 'economy', 'economy.bigTicket', 'bigTicket is a whole number, 0 or more');
  if (e.icCap && !(isInt(e.icCap.early) && isInt(e.icCap.late) && e.icCap.early >= 0 && e.icCap.early <= e.icCap.late && e.icCap.late <= e.walletCap)) {
    add(out, 1, 'economy', 'economy.icCap', 'icCap needs whole numbers with 0 <= early <= late <= walletCap');
  }
  for (const [k, rate] of Object.entries(pack.tax.rates)) if (!(rate >= 0 && rate < 1)) add(out, 1, 'tax', `tax.rates.${k}`, 'a tax rate is in [0, 1)');
  if (!isInt(pack.rules.deliveryFee) || pack.rules.deliveryFee < 0) add(out, 1, 'rules', 'rules.deliveryFee', 'deliveryFee is a whole number, 0 or more');
  if (pack.rules.registrationFee !== undefined && (!isInt(pack.rules.registrationFee) || pack.rules.registrationFee < 0)) add(out, 1, 'rules', 'rules.registrationFee', 'registrationFee is a whole number, 0 or more');
  for (const [shop, n] of Object.entries(pack.rules.negotiation)) {
    if (!(n.maxPct > 0 && n.maxPct < 1) || !(n.maxAmount > 0) || !(n.assistedShare >= 0 && n.assistedShare <= 1)) add(out, 1, 'rules', `rules.negotiation.${shop}`, 'maxPct in (0,1), maxAmount > 0, assistedShare in [0,1]');
    // the catalog is filled by later slices; once it has entries, a negotiable id must be one of this shop's items
    if (n.items && (!Array.isArray(n.items) || (pack.items.length > 0 && n.items.some((id) => pack.items.find((i) => i.id === id)?.shop !== shop)))) {
      add(out, 1, 'rules', `rules.negotiation.${shop}.items`, 'items lists item ids sold by that shop');
    }
  }
  for (const age of AGES) {
    const a = pack.ageProfiles[age];
    if (!a) add(out, 1, 'age_profile', `ageProfiles.${age}`, 'every age group needs a profile');
    else if (!isInt(a.ageFloor) || a.ageFloor < 0 || !isInt(a.dailyGoals) || a.dailyGoals < 1) add(out, 1, 'age_profile', `ageProfiles.${age}`, 'ageFloor and dailyGoals are whole numbers');
  }

  checkIds(out, 1, 'menu', pack.menu.map((m) => m.id));
  checkIds(out, 1, 'items', pack.items.map((i) => i.id));
  checkIds(out, 1, 'shops', pack.shops.map((s) => s.id));
  checkIds(out, 1, 'jobs', pack.jobs.map((j) => j.id));
  checkIds(out, 1, 'chapters', pack.chapters.map((c) => `c${c.n}`));
  checkIds(out, 1, 'dreams', pack.dreams.map((d) => d.id));
  checkIds(out, 1, 'daily', pack.daily.map((d) => d.id));
  checkIds(out, 1, 'friends', pack.friends.map((f) => f.id));
  checkIds(out, 1, 'culture', pack.culture.map((c) => c.id));
  checkIds(out, 1, 'titles', pack.titles.map((t) => t.id));
  checkIds(out, 1, 'scenarioMeta', pack.scenarioMeta.map((m) => m.id));
  checkIds(out, 1, 'interactions', Object.values(pack.interactions).flat().map((i) => i.id));
  const menuIds = new Set(pack.menu.map((m) => m.id));
  pack.items.forEach((i, ix) => menuIds.has(i.id) && add(out, 1, 'id_duplicate', `items[${ix}].id`, `item id "${i.id}" is also a menu id`));
  for (const [id, b] of Object.entries(pack.beats)) if (b.id !== id) add(out, 1, 'id_mismatch', `beats.${id}.id`, `beat key "${id}" and its id "${b.id}" differ`);
  for (const [id, p] of Object.entries(pack.pockets)) if (p.id !== id) add(out, 1, 'id_mismatch', `pockets.${id}.id`, `pocket key "${id}" and its id "${p.id}" differ`);
  pack.menu.forEach((m, i) => m.id !== `${m.shop}:${m.option}` && add(out, 1, 'id_mismatch', `menu[${i}].id`, `menu id "${m.id}" must be "${m.shop}:${m.option}"`));

  // a Goen item (a shrine look, a season reward) has no yen price: it is 0 and never sold for yen
  const goenOnly = goenGrantedItems(pack);
  pack.items.forEach((i, ix) => {
    if (goenOnly.has(i.id) ? i.price !== 0 : !isInt(i.price) || i.price < 1) add(out, 1, 'price', `items[${ix}].price`, goenOnly.has(i.id) ? `${i.id} is granted by Goen: its yen price is 0` : `price of ${i.id} must be a whole number of at least 1`);
    if (i.body !== undefined && (!isInt(i.body) || i.body < 1 || i.body > i.price)) add(out, 1, 'price', `items[${ix}].body`, `body price of ${i.id} must be a whole number between 1 and the price`);
    if (!isInt(i.gate.ch) || i.gate.ch < 1 || i.gate.ch > BALANCE.freeWalkChapter) add(out, 1, 'gate_range', `items[${ix}].gate.ch`, `gate chapter of ${i.id} is 1-${BALANCE.freeWalkChapter}`);
    if (i.gate.ageMin !== undefined && (!isInt(i.gate.ageMin) || i.gate.ageMin < 0)) add(out, 1, 'gate_range', `items[${ix}].gate.ageMin`, `ageMin of ${i.id} is a whole number`);
  });
  pack.menu.forEach((m, i) => (!isInt(m.price) || m.price < 1) && add(out, 1, 'price', `menu[${i}].price`, `price of ${m.id} must be a whole number of at least 1`));
  Object.entries(pack.fares).forEach(([place, fare]) => (!isInt(fare) || fare < 1) && add(out, 1, 'price', `fares.${place}`, `fare to ${place} must be a whole number of at least 1`));
  pack.jobs.forEach((j, i) => {
    if (!isInt(j.wage) || j.wage < 1) add(out, 1, 'price', `jobs[${i}].wage`, `wage of ${j.id} must be a whole number of at least 1`);
    if (!(j.hours > 0)) add(out, 1, 'job', `jobs[${i}].hours`, `hours of ${j.id} must be positive`);
  });
  pack.chapters.forEach((c, i) => {
    if (!isInt(c.reward) || c.reward < 0) add(out, 1, 'price', `chapters[${i}].reward`, `reward of chapter ${c.n} must be a whole number, 0 or more`);
    if (!isInt(c.minDays) || c.minDays < 0) add(out, 1, 'chapter', `chapters[${i}].minDays`, `minDays of chapter ${c.n} must be a whole number, 0 or more`);
  });
  pack.friends.forEach((f, i) => {
    if (!isInt(f.unlockChapter) || f.unlockChapter < 1 || f.unlockChapter > BALANCE.freeWalkChapter) add(out, 1, 'gate_range', `friends[${i}].unlockChapter`, `unlock chapter of ${f.id} is 1-${BALANCE.freeWalkChapter}`);
    if (![0, 1, 2, 3, 99].includes(f.casualAt)) add(out, 1, 'friend', `friends[${i}].casualAt`, `casualAt of ${f.id} is 0, 1, 2, 3 or 99`);
    if (!Array.isArray(f.facts) || f.facts.length !== 3) add(out, 1, 'friend', `friends[${i}].facts`, `${f.id} needs exactly three profile facts`);
  });

  // renames: no cycle, no id renamed twice in a chain longer than the migration follows
  for (const [from, to] of Object.entries(pack.idAliases ?? {})) {
    let cur = to;
    const seen = new Set([from]);
    while (pack.idAliases?.[cur] !== undefined && !seen.has(cur)) {
      seen.add(cur);
      cur = pack.idAliases[cur]!;
    }
    if (cur === from || seen.has(cur)) add(out, 1, 'alias_cycle', `idAliases.${from}`, `the rename of "${from}" leads back to itself`);
    if (seen.size > 6) add(out, 1, 'alias_chain', `idAliases.${from}`, `the rename of "${from}" is a chain longer than 6`, 'warn');
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Level 2: slice-2 content (chapters, dreams, daily, interactions) and texts
// ---------------------------------------------------------------------------------------------------------------

function level2(pack: GamePack, out: Out): void {
  if (pack.chapters.length === 0) add(out, 2, 'chapters_empty', 'chapters', 'the pack has no chapters');
  const ns = pack.chapters.map((c) => c.n).sort((a, b) => a - b);
  ns.forEach((n, i) => n !== i + 1 && add(out, 2, 'chapter_numbers', 'chapters', `chapter numbers must run 1..${ns.length} without a gap (found ${n} at position ${i + 1})`));
  if (ns.length > BALANCE.chapters) add(out, 2, 'chapter_numbers', 'chapters', `at most ${BALANCE.chapters} chapters (Free Walk is ${BALANCE.freeWalkChapter})`);

  const objectiveIds = new Set<string>();
  const sorted = [...pack.chapters].sort((a, b) => a.n - b.n);
  sorted.forEach((c, i) => {
    const base = `chapters[${pack.chapters.indexOf(c)}]`;
    gloss(out, 2, `${base}.title`, c.title);
    if (!c.beats?.open || !c.beats?.close) add(out, 2, 'chapter_beats', `${base}.beats`, `chapter ${c.n} needs an open and a close beat id`);
    if (storyObjectives(c).length === 0) add(out, 2, 'chapter_objectives', `${base}.objectives`, `chapter ${c.n} has no story objective`);
    if (i > 0 && c.minDays < sorted[i - 1]!.minDays) add(out, 2, 'chapter_days', `${base}.minDays`, `minDays of chapter ${c.n} is below chapter ${sorted[i - 1]!.n}'s`, 'warn');
    c.objectives.forEach((o, oi) => {
      const path = `${base}.objectives[${oi}]`;
      if (!ID_RE.test(o.id ?? '')) add(out, 2, 'id_format', `${path}.id`, `"${String(o.id)}" is not a valid id`);
      else if (objectiveIds.has(o.id)) add(out, 2, 'id_duplicate', `${path}.id`, `objective id "${o.id}" appears twice in the pack`);
      objectiveIds.add(o.id);
      if (!o.dream) gloss(out, 2, `${path}.text`, o.text);
      if (o.hint) gloss(out, 2, `${path}.hint`, o.hint);
      if (o.bonus !== undefined && (!isInt(o.bonus) || o.bonus < 1 || o.dream)) add(out, 2, 'bonus', `${path}.bonus`, `the bonus of ${o.id} is a whole number of at least 1, and never on the dream slot`);
      if (o.easier && (!isInt(o.easier.afterTries) || o.easier.afterTries < 1)) add(out, 2, 'easier', `${path}.easier.afterTries`, 'afterTries is a whole number of at least 1');
    });
    c.opens.forEach((o, oi) => !['place', 'job', 'feature', 'shop', 'interaction'].includes(o.kind) && add(out, 2, 'opens_kind', `${base}.opens[${oi}]`, `unknown kind "${o.kind}"`));
  });

  if (pack.dreams.length === 0) add(out, 2, 'dreams_empty', 'dreams', 'the pack has no dreams');
  const stepIds = new Set<string>();
  pack.dreams.forEach((d, di) => {
    gloss(out, 2, `dreams[${di}].name`, d.name);
    if (d.steps.length === 0) add(out, 2, 'dream_steps', `dreams[${di}].steps`, `dream ${d.id} has no steps`);
    if (!d.title || !d.beat || !d.sticker) add(out, 2, 'dream_rewards', `dreams[${di}]`, `dream ${d.id} needs a title, a beat and a sticker`);
    d.steps.forEach((s, si) => {
      const path = `dreams[${di}].steps[${si}]`;
      // `dream.steps` is keyed by step id alone, so an id must be unique across every dream
      if (stepIds.has(s.id)) add(out, 2, 'id_duplicate', `${path}.id`, `dream step id "${s.id}" appears twice in the pack`);
      stepIds.add(s.id);
      gloss(out, 2, `${path}.text`, s.text);
      if (!isInt(s.gate) || s.gate < 1 || s.gate > BALANCE.freeWalkChapter) add(out, 2, 'gate_range', `${path}.gate`, `gate of step ${s.id} is 1-${BALANCE.freeWalkChapter}`);
    });
  });

  if (pack.daily.length === 0) add(out, 2, 'daily_empty', 'daily', 'the pack has no daily goal templates');
  pack.daily.forEach((t, i) => {
    gloss(out, 2, `daily[${i}].text`, t.text);
    if (!SLOTS.includes(t.slot)) add(out, 2, 'daily_slot', `daily[${i}].slot`, `slot "${t.slot}" is speak, do or review`);
    if (!COUNTERS.includes(t.counter)) add(out, 2, 'daily_counter', `daily[${i}].counter`, `counter "${t.counter}" is not one of the day counters`);
    if (!isInt(t.target) || t.target < 1) add(out, 2, 'daily_target', `daily[${i}].target`, 'target is a whole number of at least 1');
  });
  for (const slot of SLOTS) if (pack.daily.length > 0 && !pack.daily.some((t) => t.slot === slot)) add(out, 2, 'daily_slot', 'daily', `no template for the "${slot}" slot`);

  const interactions = Object.entries(pack.interactions);
  if (interactions.length === 0) add(out, 2, 'interactions_empty', 'interactions', 'the pack has no interactions');
  interactions.forEach(([who, list]) =>
    list.forEach((i, ii) => {
      const path = `interactions.${who}[${ii}]`;
      gloss(out, 2, `${path}.label`, i.label);
      if (i.kind === 'scenario' && !i.scenarioId) add(out, 2, 'interaction_field', path, `${i.id}: a scenario interaction needs a scenarioId`);
      if (i.kind === 'shift' && !i.jobId) add(out, 2, 'interaction_field', path, `${i.id}: a shift interaction needs a jobId`);
      if (i.kind === 'window' && !i.shopId) add(out, 2, 'interaction_field', path, `${i.id}: a window interaction needs a shopId`);
    }),
  );

  for (const p of allPreds(pack)) walkPred(p.pred, (q) => predShape(out, 2, p.path, q));

  // texts: every name, line and card has EN + AR
  pack.shops.forEach((s, i) => gloss(out, 2, `shops[${i}].name`, s.name));
  pack.items.forEach((x, i) => gloss(out, 2, `items[${i}].name`, x.name));
  pack.menu.forEach((x, i) => gloss(out, 2, `menu[${i}].name`, x.name));
  pack.jobs.forEach((j, i) => gloss(out, 2, `jobs[${i}].name`, j.name));
  pack.culture.forEach((c, i) => {
    gloss(out, 2, `culture[${i}].text`, c.text);
    if (!c.phrase?.ja || !c.phrase.en || !c.phrase.ar) add(out, 2, 'gloss_missing', `culture[${i}].phrase`, 'a key phrase needs JA, EN and AR');
  });
  pack.titles.forEach((t, i) => gloss(out, 2, `titles[${i}].name`, t.name));
  for (const [id, b] of Object.entries(pack.beats)) {
    if (b.lines.length === 0) add(out, 2, 'beat_lines', `beats.${id}.lines`, `beat ${id} has no lines`);
    b.lines.forEach((l, i) => (!l.line?.ja || !l.line.en || !l.line.ar) && add(out, 2, 'gloss_missing', `beats.${id}.lines[${i}]`, 'a beat line needs JA, EN and AR'));
  }
  for (const [id, p] of Object.entries(pack.pockets)) if (!p.line?.ja || !p.line.en || !p.line.ar) add(out, 2, 'gloss_missing', `pockets.${id}.line`, 'a pocket line needs JA, EN and AR');
  pack.friends.forEach((f, i) => f.perks.forEach((p, pi) => gloss(out, 2, `friends[${i}].perks[${pi}].text`, p.text)));
  Object.entries(pack.wordTags).forEach(([tag, surfaces]) => surfaces.length === 0 && add(out, 2, 'word_tag', `wordTags.${tag}`, `tag ${tag} lists no word`));
}

// ---------------------------------------------------------------------------------------------------------------
// Level 3: catalog, sale routes, gates
// ---------------------------------------------------------------------------------------------------------------

/** Item and menu ids a scenario sells (the item map of its main slot, extra slots and the fixed item). */
function sold(pack: GamePack): Map<string, string[]> {
  const bySale = new Map<string, string[]>();
  for (const m of pack.scenarioMeta) {
    if (!m.shop) continue;
    // a cover charge (an izakaya's お通し) is sold with every order of its conversation
    const ids = [...Object.values(m.shop.itemMap), ...(m.shop.fixedItem ? [m.shop.fixedItem] : []), ...(m.shop.cover ? [m.shop.cover.itemId] : [])];
    for (const id of ids) bySale.set(id, [...(bySale.get(id) ?? []), m.id]);
  }
  return bySale;
}

/** Item ids granted for free (heart and chapter rewards, scenario effects, shift bonuses): they need no sale route. */
function granted(pack: GamePack): Set<string> {
  const ids = new Set<string>();
  const fromEffects = (fx: BeatEffect[] | undefined): void => fx?.forEach((e) => e.t === 'item' && ids.add(e.id));
  Object.values(pack.beats).forEach((b) => fromEffects(b.effects));
  pack.scenarioMeta.forEach((m) => fromEffects(m.effects));
  pack.jobs.forEach((j) => ids.add(j.bonus.itemId));
  // Goen's looks and season rewards (docs/GOEN.md): granted by the shrine, never sold for yen
  goenGrantedItems(pack).forEach((id) => ids.add(id));
  for (const f of pack.friends) {
    for (const p of f.perks) {
      if (p.fx.t === 'once_item') ids.add(p.fx.itemId);
      if (p.fx.t === 'once_discount' && p.fx.elseItem) ids.add(p.fx.elseItem);
    }
  }
  return ids;
}

function level3(pack: GamePack, out: Out): void {
  const itemIds = new Set(pack.items.map((i) => i.id));
  const menuIds = new Set(pack.menu.map((m) => m.id));
  const menuOptions = new Set(pack.menu.map((m) => m.option));
  const shops = new Map(pack.shops.map((s) => [s.id, s]));
  const known = (id: string): boolean => itemIds.has(id) || menuIds.has(id);
  const knownOrOption = (id: string): boolean => known(id) || menuOptions.has(id);
  const goenItems = goenGrantedItems(pack);

  if (pack.items.length === 0) add(out, 3, 'items_empty', 'items', 'the pack has no items');
  if (pack.shops.length === 0) add(out, 3, 'shops_empty', 'shops', 'the pack has no shops');

  // shops and the things they sell
  pack.shops.forEach((s, i) => {
    if (!s.placeId) add(out, 3, 'shop', `shops[${i}].placeId`, `shop ${s.id} has no place`);
    if (!isInt(s.openChapter) || s.openChapter < 1 || s.openChapter > BALANCE.freeWalkChapter) add(out, 3, 'gate_range', `shops[${i}].openChapter`, `open chapter of ${s.id} is 1-${BALANCE.freeWalkChapter}`);
    s.sells.forEach((id, k) => !knownOrOption(id) && add(out, 3, 'sells_unknown', `shops[${i}].sells[${k}]`, `shop ${s.id} sells "${id}", which is neither an item nor a menu id`));
    if (s.points && !pack.rules.pointsCard) add(out, 3, 'points', `shops[${i}].points`, `shop ${s.id} issues points but the pack has no points card`, 'warn');
  });
  const stocked = (shopId: string, id: string, option?: string): boolean => {
    const sells = shops.get(shopId)?.sells ?? [];
    return sells.includes(id) || (option !== undefined && sells.includes(option));
  };
  pack.items.forEach((it, i) => {
    const shop = shops.get(it.shop);
    if (!shop) return void add(out, 3, 'item_shop', `items[${i}].shop`, `item ${it.id} is sold by unknown shop "${it.shop}"`);
    // a Goen item is granted by the shrine, never stocked for yen (its shop sells nothing, so no yen purchase can reach it)
    if (!stocked(it.shop, it.id) && !goenItems.has(it.id)) add(out, 3, 'not_sold', `items[${i}]`, `shop ${it.shop} does not list item ${it.id} in \`sells\``);
    if (goenItems.has(it.id) && stocked(it.shop, it.id)) add(out, 3, 'goen_for_yen', `items[${i}]`, `item ${it.id} is a Goen item and must not be sold for yen`);
    // "every item has a shop that opens by its gate chapter" (§15.9)
    if (shop.openChapter > it.gate.ch) add(out, 3, 'shop_after_item', `items[${i}].gate.ch`, `item ${it.id} opens in chapter ${it.gate.ch}, but shop ${it.shop} opens in chapter ${shop.openChapter}`);
    // D28: kids never see the flat or a car as purchasable
    if ((it.tags.includes('flat') || it.tags.includes('car')) && (it.gate.ageMin ?? 0) < 18) add(out, 3, 'age_rule', `items[${i}].gate.ageMin`, `item ${it.id} (flat or car) needs ageMin 18 (D28)`);
    (it.gate.needs ?? []).forEach((n, k) => !itemIds.has(n) && add(out, 3, 'needs_unknown', `items[${i}].gate.needs[${k}]`, `item ${it.id} needs unknown item "${n}"`));
    it.fx.forEach((fx, k) => {
      const path = `items[${i}].fx[${k}]`;
      if (fx.t === 'ride' && !(fx.mul > 0)) add(out, 3, 'item_fx', path, 'a ride multiplier must be positive');
      if (fx.t === 'home' && !(HOME_SLOTS.ono as readonly string[]).includes(fx.slot)) add(out, 3, 'item_fx', path, `home slot "${fx.slot}" is not one of ${HOME_SLOTS.ono.join(', ')}`);
      if (fx.t === 'home' && !(fx.comfort >= 0)) add(out, 3, 'item_fx', path, 'comfort must be 0 or more');
    });
  });
  pack.menu.forEach((m, i) => {
    if (!shops.has(m.shop)) add(out, 3, 'item_shop', `menu[${i}].shop`, `menu item ${m.id} belongs to unknown shop "${m.shop}"`);
    else if (!stocked(m.shop, m.id, m.option)) add(out, 3, 'not_sold', `menu[${i}]`, `shop ${m.shop} does not list ${m.id} in \`sells\``);
    if (!(m.taxClass in pack.tax.rates)) add(out, 3, 'tax_class', `menu[${i}].taxClass`, `tax class "${m.taxClass}" is not in the pack's tax rates`);
  });
  // needs graph: acyclic
  const needs = new Map(pack.items.map((i) => [i.id, i.gate.needs ?? []]));
  for (const id of needs.keys()) {
    const stack = [id];
    const seen = new Set<string>();
    while (stack.length) {
      const cur = stack.pop()!;
      for (const n of needs.get(cur) ?? []) {
        if (n === id) add(out, 3, 'needs_cycle', `items.${id}`, `item ${id} needs itself through ${cur}`);
        if (!seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
  }

  // sale routes (§5.6): every item and menu id is sold in a conversation, sold at a panel, or granted
  const routes = sold(pack);
  const free = granted(pack);
  const panel = (shopId: string): boolean => shops.get(shopId)?.surface === 'panel';
  pack.items.forEach((it, i) => {
    if (!panel(it.shop) && !routes.has(it.id) && !free.has(it.id)) add(out, 3, 'no_sale_route', `items[${i}]`, `item ${it.id} is sold by no scenario's item map and is not granted`);
  });
  pack.menu.forEach((m, i) => {
    if (!panel(m.shop) && !routes.has(m.id) && !free.has(m.id)) add(out, 3, 'no_sale_route', `menu[${i}]`, `menu item ${m.id} is sold by no scenario's item map and is not granted`);
  });
  pack.scenarioMeta.forEach((m, i) => {
    if (!m.shop) return;
    const path = `scenarioMeta[${i}].shop`;
    if (!shops.has(m.shop.shopId)) add(out, 3, 'meta_shop', `${path}.shopId`, `${m.id} sells at unknown shop "${m.shop.shopId}"`);
    if (!m.shop.payStep) add(out, 3, 'meta_shop', `${path}.payStep`, `${m.id} has no pay step`);
    if (!m.shop.itemSlot && !m.shop.fixedItem) add(out, 3, 'meta_shop', path, `${m.id} needs an item slot or a fixed item`);
    for (const [option, id] of [...Object.entries(m.shop.itemMap), ...(m.shop.fixedItem ? [['fixed', m.shop.fixedItem] as [string, string]] : [])]) {
      if (!known(id)) {
        add(out, 3, 'itemmap_unknown', `${path}.itemMap.${option}`, `${m.id} maps "${option}" to unknown item "${id}"`);
        continue;
      }
      const owner = pack.items.find((x) => x.id === id)?.shop ?? pack.menu.find((x) => x.id === id)?.shop;
      if (owner && owner !== m.shop.shopId) add(out, 3, 'itemmap_wrong_shop', `${path}.itemMap.${option}`, `${m.id} sells at ${m.shop.shopId} but "${id}" belongs to ${owner}`);
    }
  });

  // friends: tastes and perks
  const perkIds = new Set<string>();
  pack.friends.forEach((f, i) => {
    for (const id of f.loves) if (f.dislikes.includes(id)) add(out, 3, 'taste', `friends[${i}]`, `${f.id} both loves and dislikes "${id}"`);
    for (const k of ['loves', 'dislikes'] as const) f[k].forEach((id, ki) => !knownOrOption(id) && add(out, 3, 'taste_unknown', `friends[${i}].${k}[${ki}]`, `${f.id} ${k} unknown item "${id}"`, 'warn'));
    f.perks.forEach((p, pi) => {
      const path = `friends[${i}].perks[${pi}]`;
      if (perkIds.has(p.id)) add(out, 3, 'id_duplicate', `${path}.id`, `perk id "${p.id}" appears twice`);
      perkIds.add(p.id);
      if (!isInt(p.heart) || p.heart < 1 || p.heart > BALANCE.ap.thresholds.length) add(out, 3, 'perk', `${path}.heart`, 'a perk needs 1-5 hearts');
      switch (p.fx.t) {
        case 'shop_pct':
          if (!shops.has(p.fx.shopId)) add(out, 3, 'perk', path, `perk ${p.id} names unknown shop "${p.fx.shopId}"`);
          if (!(p.fx.pct > 0 && p.fx.pct <= BALANCE.routineDiscountMax)) add(out, 3, 'perk', path, `perk ${p.id}: a routine discount is at most ${BALANCE.routineDiscountMax * 100}% (§4.4)`);
          break;
        case 'once_discount': {
          const fx = p.fx;
          fx.itemIds.forEach((id) => !itemIds.has(id) && add(out, 3, 'perk', path, `perk ${p.id} discounts unknown item "${id}"`));
          if (fx.elseItem && !known(fx.elseItem)) add(out, 3, 'perk', path, `perk ${p.id} grants unknown item "${fx.elseItem}"`);
          if (!(fx.amount > 0)) add(out, 3, 'perk', path, `perk ${p.id}: a discount must be positive`);
          break;
        }
        case 'once_cash':
          if (!(p.fx.amount > 0)) add(out, 3, 'perk', path, `perk ${p.id}: the cash must be positive`);
          break;
        case 'once_item':
          if (!known(p.fx.itemId)) add(out, 3, 'perk', path, `perk ${p.id} grants unknown item "${p.fx.itemId}"`);
          break;
        case 'daily_free':
          if (!shops.has(p.fx.shopId) || !knownOrOption(p.fx.itemId)) add(out, 3, 'perk', path, `perk ${p.id} names an unknown shop or item`);
          break;
        default:
          break;
      }
    });
  });

  // jobs
  pack.jobs.forEach((j, i) => {
    // the boss is someone the player meets: a friend (Tokyo's bosses are) or a shopkeeper the pack lists things to do with (Murat, Femke)
    if (!pack.friends.some((f) => f.id === j.boss) && !pack.interactions[j.boss]?.length)
      add(out, 3, 'job', `jobs[${i}].boss`, `job ${j.id} has boss "${j.boss}", who is neither a friend nor anyone the player can talk to`, 'warn');
    if (!known(j.bonus.itemId)) add(out, 3, 'job', `jobs[${i}].bonus.itemId`, `job ${j.id} grants unknown item "${j.bonus.itemId}"`);
    j.archetypes.forEach((a, ai) => {
      if (a.task.kind === 'order') a.task.items.forEach((it, k) => !(menuIds.has(it.menu) || menuOptions.has(it.menu)) && add(out, 3, 'job', `jobs[${i}].archetypes[${ai}].task.items[${k}]`, `customer ${a.id} orders unknown menu item "${it.menu}"`));
      if (a.thanks.length === 0) add(out, 3, 'job', `jobs[${i}].archetypes[${ai}].thanks`, `customer ${a.id} accepts no staff phrase`);
    });
  });

  // scenarios
  const pocketUse = new Map<string, number>();
  pack.scenarioMeta.forEach((m, i) => {
    const path = `scenarioMeta[${i}]`;
    if (m.friendId && !pack.friends.some((f) => f.id === m.friendId)) add(out, 3, 'meta_friend', `${path}.friendId`, `${m.id} names unknown friend "${m.friendId}"`);
    if (NONE_PAY_KINDS.includes(m.kind) && m.pay !== 'none') add(out, 3, 'meta_pay', `${path}.pay`, `${m.id} (${m.kind}) pays hearts, not yen: pay should be 'none'`, 'warn');
    for (const id of m.culture ?? []) if (pack.culture.length > 0 && !pack.culture.some((c) => c.id === id)) add(out, 3, 'meta_culture', `${path}.culture`, `${m.id} names unknown culture card "${id}"`);
    for (const id of m.pocket ?? []) {
      if (Object.keys(pack.pockets).length > 0 && !pack.pockets[id]) add(out, 3, 'meta_pocket', `${path}.pocket`, `${m.id} names unknown pocket line "${id}"`);
      pocketUse.set(id, (pocketUse.get(id) ?? 0) + 1);
    }
    const keys = (m.pocket ?? []).filter((id) => pack.pockets[id]?.key).length;
    if (keys > 2) add(out, 3, 'pocket_keys', `${path}.pocket`, `${m.id}'s pocket has ${keys} key lines (at most 2)`);
    for (const fx of m.effects ?? []) if (fx.t === 'item' && !known(fx.id)) add(out, 3, 'meta_effect', `${path}.effects`, `${m.id} grants unknown item "${fx.id}"`);
    (m.requiredIntents ?? []).forEach((r) => !/^[^:]+:[^:]+$/.test(r) && add(out, 3, 'required_intent', `${path}.requiredIntents`, `"${r}" must be scenarioId:intentId`));
  });

  pack.culture.forEach((c, i) => {
    for (const [k, t] of [['trigger', c.trigger], ...(c.also ?? []).map((a, ai) => [`also[${ai}]`, a] as const)] as const) {
      if (!CULTURE_ON.includes(t.on)) add(out, 3, 'culture_trigger', `culture[${i}].${k}.on`, `unknown trigger "${t.on}"`);
    }
  });
  pack.titles.forEach((t, i) => {
    if (t.source.kind === 'heart' && !pack.friends.some((f) => f.id === (t.source as { friend: string }).friend)) add(out, 3, 'title', `titles[${i}].source`, `title ${t.id} names unknown friend`);
    if (t.source.kind === 'dream' && !pack.dreams.some((d) => d.id === (t.source as { id: string }).id)) add(out, 3, 'title', `titles[${i}].source`, `title ${t.id} names unknown dream`);
  });
  pack.dreams.forEach((d, i) => d.items.forEach((id, k) => !itemIds.has(id) && add(out, 3, 'dream_item', `dreams[${i}].items[${k}]`, `dream ${d.id} counts unknown item "${id}"`)));
  pack.chapters.forEach((c, i) => {
    if (c.catchUp && !itemIds.has(c.catchUp.item)) add(out, 3, 'catch_up', `chapters[${i}].catchUp.item`, `the catch-up of chapter ${c.n} names unknown item "${c.catchUp.item}"`);
    // `ChapterDef.opens` shop entries and `ShopDef.openChapter` are two statements of one fact
    for (const o of c.opens) if (o.kind === 'shop' && shops.has(o.id) && shops.get(o.id)!.openChapter !== c.n) add(out, 3, 'shop_open_mismatch', `chapters[${i}].opens`, `chapter ${c.n} opens shop ${o.id}, which opens in chapter ${shops.get(o.id)!.openChapter}`);
  });
  for (const [who, list] of Object.entries(pack.interactions)) {
    list.forEach((it, ii) => {
      const path = `interactions.${who}[${ii}]`;
      if (it.jobId && !pack.jobs.some((j) => j.id === it.jobId)) add(out, 3, 'interaction_ref', path, `${it.id} names unknown job "${it.jobId}"`);
      if (it.shopId && !shops.has(it.shopId)) add(out, 3, 'interaction_ref', path, `${it.id} names unknown shop "${it.shopId}"`);
    });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Level 4: the chapter graph, prerequisites, the bot
// ---------------------------------------------------------------------------------------------------------------

/** Scenario ids a predicate names. */
function scenariosIn(p: Pred): string[] {
  const ids: string[] = [];
  walkPred(p, (q) => {
    if (q.k === 'scenario') ids.push(q.id);
    if (q.k === 'said') ids.push(q.scenario);
  });
  return ids;
}

/** The most hearts a predicate asks for, per friend. */
function heartsIn(p: Pred): Record<string, number> {
  const out: Record<string, number> = {};
  walkPred(p, (q) => {
    if (q.k === 'hearts') out[q.friend] = Math.max(out[q.friend] ?? 0, q.atLeast);
  });
  return out;
}

function level4(pack: GamePack, out: Out): void {
  out.push(...prerequisiteIssues(pack));

  // scenario gates are acyclic: a scenario cannot (indirectly) wait for itself
  const gateOf = new Map(pack.scenarioMeta.map((m) => [m.id, m.gate ? scenariosIn(m.gate) : []]));
  for (const id of gateOf.keys()) {
    const stack = [...(gateOf.get(id) ?? [])];
    const seen = new Set<string>();
    while (stack.length) {
      const cur = stack.pop()!;
      if (cur === id) {
        add(out, 4, 'gate_cycle', `scenarioMeta.${id}.gate`, `scenario ${id} waits for itself through its gate`);
        break;
      }
      if (seen.has(cur)) continue;
      seen.add(cur);
      stack.push(...(gateOf.get(cur) ?? []));
    }
  }

  // the flat path: everything between the landlady's first hello and the contract needs at most heart 1 with her
  const routes = sold(pack);
  for (const it of pack.items.filter((i) => i.tags.includes('flat'))) {
    const need: Record<string, number> = {};
    const stack = [...(routes.get(it.id) ?? [])];
    const seen = new Set<string>();
    while (stack.length) {
      const sid = stack.pop()!;
      if (seen.has(sid)) continue;
      seen.add(sid);
      const gate = pack.scenarioMeta.find((m) => m.id === sid)?.gate;
      if (!gate) continue;
      for (const [f, h] of Object.entries(heartsIn(gate))) need[f] = Math.max(need[f] ?? 0, h);
      stack.push(...scenariosIn(gate));
    }
    for (const [f, h] of Object.entries(need)) if (h > FLAT_PATH_MAX_HEART) add(out, 4, 'flat_path_heart', `items.${it.id}`, `the way to ${it.id} needs ${h} hearts with ${f} (at most ${FLAT_PATH_MAX_HEART})`);
  }

  // the bot: chapters in order, only what is open at each chapter's start
  const sortedChapters = [...pack.chapters].sort((a, b) => a.n - b.n);
  for (const c of sortedChapters) {
    const problems: string[] = [];
    c.objectives.forEach((o) => {
      if (o.dream) return;
      for (const why of unreachable(pack, o.pred, c.n)) problems.push(`${o.id}: ${why}`);
    });
    if (c.startGate) for (const why of unreachable(pack, c.startGate, c.n - 1)) problems.push(`start gate: ${why}`);
    if (problems.length > 0) {
      problems.forEach((p) => add(out, 4, 'bot_unreachable', `chapters[${pack.chapters.indexOf(c)}]`, `chapter ${c.n}: ${p}`));
      add(out, 4, 'bot_blocked', `chapters[${pack.chapters.indexOf(c)}]`, `the bot cannot finish chapter ${c.n}, so chapters ${c.n + 1}-${sortedChapters.length} are unreachable`);
      break;
    }
  }
}

/** Reasons a predicate cannot be met by a player with what is open at chapter `ch` (empty = reachable). Money is the simulator's job, not the bot's. */
function unreachable(pack: GamePack, p: Pred, ch: number): string[] {
  const why: string[] = [];
  const friendsOpen = pack.friends.filter((f) => f.unlockChapter <= ch);
  const phoneAt = pack.items.filter((i) => i.fx.some((f) => f.t === 'feature' && f.id === 'phone')).reduce((m, i) => Math.min(m, i.gate.ch), Number.POSITIVE_INFINITY);
  switch (p.k) {
    case 'scenario': {
      const meta = pack.scenarioMeta.find((m) => m.id === p.id);
      if (!meta) why.push(`scenario ${p.id} is not in the pack`);
      break;
    }
    case 'said':
      if (!pack.scenarioMeta.some((m) => m.id === p.scenario)) why.push(`scenario ${p.scenario} is not in the pack`);
      break;
    case 'stars': {
      const n = pack.scenarioMeta.filter((m) => m.pay === 'full' && openChapter(pack, 'scenario', m.id) <= ch).length;
      if (n < p.n) why.push(`${p.n} scenarios at ${p.atLeast} stars, but only ${n} pay scenarios are open`);
      break;
    }
    case 'hearts': {
      const f = pack.friends.find((x) => x.id === p.friend);
      if (!f) why.push(`friend ${p.friend} is not in the pack`);
      else if (f.unlockChapter > ch) why.push(`friend ${p.friend} appears in chapter ${f.unlockChapter}`);
      break;
    }
    case 'hearts_count':
      if (friendsOpen.length < p.n) why.push(`${p.n} friends at ${p.atLeast} hearts, but only ${friendsOpen.length} friends are open`);
      break;
    case 'gift': {
      const giftable = pack.items.some((i) => i.cat === 'gift' && i.gate.ch <= ch) || pack.menu.some((m) => m.giftable || pack.shops.find((s) => s.id === m.shop)?.surface === 'world');
      if (!giftable) why.push('no giftable item is open');
      break;
    }
    case 'phone_chat':
      if (phoneAt > ch) why.push(`the phone opens in chapter ${Number.isFinite(phoneAt) ? phoneAt : 'never'}`);
      if (p.friends !== undefined && friendsOpen.length < p.friends) why.push(`chats with ${p.friends} friends, but only ${friendsOpen.length} are open`);
      break;
    case 'hangout': {
      const hang = pack.scenarioMeta.filter((m) => m.kind === 'hangout' && (!p.friend || m.friendId === p.friend));
      if (hang.length === 0) why.push('no hang-out scenario');
      break;
    }
    case 'shift': {
      const job = p.job ? pack.jobs.find((j) => j.id === p.job) : pack.jobs[0];
      if (!job) why.push(p.job ? `job ${p.job} is not in the pack` : 'the pack has no job');
      break;
    }
    case 'wallet':
      if (p.atLeast > pack.economy.walletCap) why.push(`a wallet of ${p.atLeast} is above the cap ${pack.economy.walletCap}`);
      break;
    case 'words_known': {
      if (p.tag) {
        const have = pack.wordTags[p.tag]?.length ?? 0;
        if (have < p.n) why.push(`${p.n} words tagged "${p.tag}", but the tag lists ${have}`);
      }
      break;
    }
    case 'culture_said': {
      const say = pack.culture.filter((c) => c.say).length;
      if (say < p.n) why.push(`${p.n} said culture phrases, but only ${say} cards have a key phrase to say`);
      break;
    }
    case 'culture':
      if (pack.culture.length < (p.id ? 1 : p.n)) why.push('not enough culture cards');
      break;
    case 'flag':
      // a story flag nothing raises can never be met (the Letter's `letter_written` is the game's own, Chapter 8's `dream_epilogue` its `dreamFlag`)
      if (!raisedFlags(pack).has(p.id)) why.push(`nothing raises the flag "${p.id}"`);
      break;
    case 'item_placed': {
      const slots = HOME_SLOTS.ono.length;
      if (p.n > slots) why.push(`${p.n} placed items, but a flat has ${slots} slots`);
      break;
    }
    case 'all':
      p.of.forEach((q) => why.push(...unreachable(pack, q, ch)));
      break;
    case 'any': {
      const each = p.of.map((q) => unreachable(pack, q, ch));
      if (each.length > 0 && each.every((w) => w.length > 0)) why.push(`no alternative is reachable (${each.map((w) => w[0]).join('; ')})`);
      break;
    }
    default:
      break;
  }
  return why;
}

// ---------------------------------------------------------------------------------------------------------------
// The release cap (docs/RELEASE_1.md): chapters 1..lastChapter, then Free Walk; every offered dream is finishable
// ---------------------------------------------------------------------------------------------------------------

/** Flags the released app or the game raise themselves (the paper ticket of the ticket machine, `ticket_bought`; a letter that meets c8_1, `letter_written`); every other flag needs a beat or scenario effect or a chapter's `dreamFlag`. */
const APP_FLAGS: readonly string[] = ['ticket_bought', 'letter_written'];

/** Every story flag something in the pack (or the app) can raise. */
function raisedFlags(pack: GamePack): Set<string> {
  const raised = new Set<string>(APP_FLAGS);
  const fromEffects = (fx: BeatEffect[] | undefined): void => fx?.forEach((e) => e.t === 'flag' && raised.add(e.id));
  Object.values(pack.beats).forEach((b) => fromEffects(b.effects));
  pack.scenarioMeta.forEach((m) => fromEffects(m.effects));
  pack.chapters.forEach((c) => c.dreamFlag && raised.add(c.dreamFlag));
  return raised;
}

/**
 * Why a dream cannot be finished with the content of the pack (empty = completable): every step's predicate must be reachable once
 * everything is open (Free Walk), with the extra proof a released pack needs, that the content to meet it is really there: a
 * registered conversation that raises hearts with the friend, a registered trip or visit scenario, a way to buy each item, a
 * flat to furnish, a beat or scenario that raises the flag. Hidden dreams are exactly the ones this returns something for.
 */
export function dreamBlockers(pack: GamePack, dream: DreamDef): string[] {
  const routes = sold(pack);
  const free = granted(pack);
  const panels = new Set(pack.shops.filter((s) => s.surface === 'panel').map((s) => s.id));
  const obtainable = (id: string): boolean => routes.has(id) || free.has(id) || panels.has(pack.items.find((i) => i.id === id)?.shop ?? '');
  const talkers = new Set(pack.scenarioMeta.filter((m) => m.kind === 'talk' && m.friendId).map((m) => m.friendId as string));
  const registered = new Set(pack.scenarioMeta.map((m) => m.id));
  const interactions = Object.values(pack.interactions).flat();
  const fw = BALANCE.freeWalkChapter;

  const leaf = (p: Pred, seen: Set<string>): string[] => {
    const why = unreachable(pack, p, fw);
    switch (p.k) {
      case 'scenario':
      case 'said': {
        const id = p.k === 'scenario' ? p.id : p.scenario;
        const gate = pack.scenarioMeta.find((m) => m.id === id)?.gate;
        if (gate && !seen.has(id)) why.push(...blockers(gate, new Set([...seen, id])));
        break;
      }
      case 'hearts':
        if (!talkers.has(p.friend)) why.push(`no registered conversation raises hearts with ${p.friend}`);
        break;
      case 'hearts_count': {
        const n = pack.friends.filter((f) => talkers.has(f.id)).length;
        if (n < p.n) why.push(`${p.n} friends at ${p.atLeast} hearts, but only ${n} friends have a registered conversation`);
        break;
      }
      case 'item_placed':
        if (!pack.items.some((i) => i.fx.some((f) => f.t === 'homeTier') && obtainable(i.id))) why.push('there is no flat to furnish');
        break;
      case 'own': {
        if (p.item && !obtainable(p.item)) why.push(`item ${p.item} is sold nowhere`);
        const cat = p.category;
        if (cat && !pack.items.some((i) => i.tags.includes(cat) && obtainable(i.id))) why.push(`no item tagged "${cat}" is sold`);
        break;
      }
      case 'visit': {
        const kind = p.place.startsWith('trip:') ? 'trip' : p.place.startsWith('home:') ? 'visit' : null;
        if (kind) {
          const rest = p.place.slice(5);
          const hits = interactions.filter((i) => i.kind === kind && (kind === 'visit' || i.id === p.place || i.id === rest || i.id.endsWith(rest) || i.scenarioId === rest));
          if (!hits.some((i) => i.scenarioId && registered.has(i.scenarioId))) why.push(`no registered ${kind} scenario for ${p.place}`);
        }
        break;
      }
      default:
        break;
    }
    return why;
  };
  const blockers = (p: Pred, seen: Set<string>): string[] => {
    if (p.k === 'all') return p.of.flatMap((q) => blockers(q, seen));
    if (p.k === 'any') {
      const each = p.of.map((q) => blockers(q, seen));
      return each.length > 0 && each.every((w) => w.length > 0) ? [`no alternative can be met (${each.map((w) => w[0]).join('; ')})`] : [];
    }
    return leaf(p, seen);
  };

  const why: string[] = [];
  for (const id of dream.items) if (!obtainable(id)) why.push(`dream item ${id} is sold nowhere`);
  for (const st of dream.steps) for (const w of blockers(st.pred, new Set())) why.push(`step ${st.id}: ${w}`);
  return why;
}

function releaseChecks(pack: GamePack, out: Out): void {
  const rel = pack.release;
  if (!rel) return;
  const fw = BALANCE.freeWalkChapter;
  const last = rel.lastChapter;
  const maxN = pack.chapters.reduce((m, c) => Math.max(m, c.n), 0);
  // lastChapter = 8 plays the whole story: its closing beat is the real ending, and Free Walk follows as designed
  if (!isInt(last) || last < 1 || last > fw - 1) add(out, 2, 'release_cap', 'release.lastChapter', `lastChapter is a chapter from 1 to ${fw - 1}`);
  else if (maxN !== last) add(out, 2, 'release_cap', 'release.lastChapter', `the pack plays chapters up to ${last}, but holds chapters up to ${maxN} (a capped pack holds exactly 1..lastChapter)`);
  const closing = pack.chapters.find((c) => c.n === last)?.beats.close;
  if (!rel.epilogue || closing !== rel.epilogue) add(out, 2, 'release_epilogue', 'release.epilogue', `the closing beat of chapter ${last} must be the epilogue "${rel.epilogue}" (it is "${String(closing)}")`);
  if (rel.epilogue && pack.beats[rel.epilogue] && pack.beats[rel.epilogue]!.lines.length === 0) add(out, 2, 'release_epilogue', 'release.epilogue', 'the epilogue beat has no lines');

  // a gate on a chapter that is never played would read "Opens in Chapter 6" for a chapter that does not exist: it is Free Walk
  const never = (ch: number | undefined): boolean => ch !== undefined && ch > last && ch < fw;
  pack.items.forEach((it, i) => never(it.gate.ch) && add(out, 3, 'release_gate', `items[${i}].gate.ch`, `item ${it.id} opens in chapter ${it.gate.ch}, which this release never plays: gate it on Free Walk (${fw})`));
  pack.shops.forEach((s, i) => never(s.openChapter) && add(out, 3, 'release_gate', `shops[${i}].openChapter`, `shop ${s.id} opens in chapter ${s.openChapter}, which this release never plays: open it at Free Walk (${fw})`));
  pack.dreams.forEach((d, di) => {
    if (never(d.openChapter)) add(out, 3, 'release_gate', `dreams[${di}].openChapter`, `dream ${d.id} opens in chapter ${d.openChapter}, which this release never plays`);
    d.steps.forEach((st, si) => never(st.gate) && add(out, 3, 'release_gate', `dreams[${di}].steps[${si}].gate`, `step ${st.id} shows in chapter ${st.gate}, which this release never plays: gate it on Free Walk (${fw})`));
  });

  // the Dream picker offers every dream of the pack, so each one has to be finishable with what is released
  pack.dreams.forEach((d, di) => dreamBlockers(pack, d).forEach((why) => add(out, 4, 'dream_blocked', `dreams[${di}]`, `dream ${d.id} cannot be finished in this release: ${why}`)));
}

// ---------------------------------------------------------------------------------------------------------------
// Level 5: everything, with the injected content index
// ---------------------------------------------------------------------------------------------------------------

function level5(pack: GamePack, out: Out, index?: ContentIndex): void {
  // beats named by chapters, dreams and items exist (chapters 3-8 are authored in a later slice, hence level 5)
  const beat = (id: string, path: string, what: string): void => {
    if (id && !pack.beats[id]) add(out, 5, 'beat_missing', path, `${what} names beat "${id}", which the pack does not define`);
  };
  pack.chapters.forEach((c, i) => {
    beat(c.beats.open, `chapters[${i}].beats.open`, `chapter ${c.n}`);
    beat(c.beats.close, `chapters[${i}].beats.close`, `chapter ${c.n}`);
    if (c.beats.closeIf) beat(c.beats.closeIf.id, `chapters[${i}].beats.closeIf.id`, `chapter ${c.n}`);
  });
  pack.dreams.forEach((d, i) => beat(d.beat, `dreams[${i}].beat`, `dream ${d.id}`));
  pack.items.forEach((it, i) => it.beat && beat(it.beat, `items[${i}].beat`, `item ${it.id}`));
  STANDING_BEATS.forEach((id) => pack.chapters.length > 0 && beat(id, `beats.${id}`, 'the engine'));
  // titles and keepsakes the story hands out are defined
  const titleIds = new Set(pack.titles.map((t) => t.id));
  pack.chapters.forEach((c, i) => c.rewardTitle && !titleIds.has(c.rewardTitle) && add(out, 5, 'title_missing', `chapters[${i}].rewardTitle`, `chapter ${c.n} awards unknown title "${c.rewardTitle}"`));
  pack.dreams.forEach((d, i) => !titleIds.has(d.title) && add(out, 5, 'title_missing', `dreams[${i}].title`, `dream ${d.id} awards unknown title "${d.title}"`));
  const cardIds = new Set(pack.culture.map((c) => c.id));
  pack.chapters.forEach((c, i) => c.rewardCulture?.forEach((id) => !cardIds.has(id) && add(out, 5, 'culture_missing', `chapters[${i}].rewardCulture`, `chapter ${c.n} awards unknown card "${id}"`)));

  if (!index) return;
  const scen = (id: string, path: string, what: string): void => {
    if (!index.scenarios[id]) add(out, 5, 'index_scenario', path, `${what} names scenario "${id}", which content does not register`);
  };
  pack.scenarioMeta.forEach((m, i) => {
    const path = `scenarioMeta[${i}]`;
    scen(m.id, `${path}.id`, 'ScenarioMeta');
    const sc = index.scenarios[m.id];
    if (!sc) return;
    if (m.shop) {
      const slots: string[] = [m.shop.itemSlot, m.shop.qtySlot, ...(m.shop.extraSlots ?? [])].filter((x): x is string => !!x);
      for (const slot of slots) if (!index.slots[slot]) add(out, 5, 'index_slot', `${path}.shop`, `${m.id} uses slot "${slot}", which content does not define`);
      if (m.shop.itemSlot && index.slots[m.shop.itemSlot]) {
        for (const option of Object.keys(m.shop.itemMap)) if (!index.slots[m.shop.itemSlot]!.includes(option) && !(m.shop.extraSlots ?? []).some((s) => index.slots[s]?.includes(option))) {
          add(out, 5, 'index_option', `${path}.shop.itemMap.${option}`, `${m.id} maps option "${option}", which slot ${m.shop.itemSlot} does not offer`);
        }
      }
      if (sc.steps.length > 0 && !sc.steps.includes(m.shop.payStep)) add(out, 5, 'index_step', `${path}.shop.payStep`, `${m.id} pay step "${m.shop.payStep}" is not a goal step`);
    }
    for (const r of m.requiredIntents ?? []) {
      const [sid, intent] = r.split(':');
      const target = sid ? index.scenarios[sid] : undefined;
      if (!target) add(out, 5, 'index_scenario', `${path}.requiredIntents`, `${m.id} requires an intent of unknown scenario "${sid}"`);
      else if (intent && !target.intents.includes(intent)) add(out, 5, 'index_intent', `${path}.requiredIntents`, `${m.id} requires intent "${intent}", which ${sid} does not define`);
    }
  });
  Object.entries(pack.interactions).forEach(([who, list]) =>
    list.forEach((it, ii) => it.scenarioId && scen(it.scenarioId, `interactions.${who}[${ii}].scenarioId`, `interaction ${it.id}`)),
  );
  for (const { path, pred } of allPreds(pack)) {
    walkPred(pred, (q) => {
      if (q.k === 'scenario') {
        scen(q.id, path, 'a predicate');
        const sc = index.scenarios[q.id];
        for (const st of q.steps ?? []) if (sc && !sc.steps.includes(st)) add(out, 5, 'index_step', path, `step "${st}" is not a goal step of ${q.id}`);
      }
      if (q.k === 'said') {
        scen(q.scenario, path, 'a predicate');
        const sc = index.scenarios[q.scenario];
        if (sc && !sc.intents.includes(q.intent)) add(out, 5, 'index_intent', path, `intent "${q.intent}" is not defined by ${q.scenario}`);
      }
      if (q.k === 'lesson' && index.lessons && !index.lessons.includes(q.id)) add(out, 5, 'index_lesson', path, `lesson "${q.id}" is not registered`);
    });
  }
  pack.culture.forEach((c, i) => {
    for (const t of [c.trigger, ...(c.also ?? [])]) {
      if (t.on === 'scenario_done' || t.on === 'served') for (const id of t.ids ?? []) scen(id, `culture[${i}].trigger`, `card ${c.id}`);
      if (t.on === 'intent') {
        for (const r of t.ids ?? []) {
          const [sid, intent] = r.split(':');
          const target = sid ? index.scenarios[sid] : undefined;
          if (!target || (intent && !target.intents.includes(intent))) add(out, 5, 'index_intent', `culture[${i}].trigger`, `card ${c.id} waits for "${r}", which content does not define`);
        }
      }
    }
  });
  if (index.characters) {
    const chars = new Set(index.characters);
    pack.friends.forEach((f, i) => !chars.has(f.id) && add(out, 5, 'index_character', `friends[${i}].id`, `friend ${f.id} is not a registered character`));
    Object.keys(pack.interactions).forEach((c) => !chars.has(c) && add(out, 5, 'index_character', `interactions.${c}`, `interactions of "${c}", who is not a registered character`));
    Object.values(pack.beats).forEach((b) => b.lines.forEach((l, i) => !chars.has(l.who) && add(out, 5, 'index_character', `beats.${b.id}.lines[${i}]`, `beat ${b.id} is spoken by unregistered "${l.who}"`)));
  }
  // every pocket line and culture phrase is made of words the lexicon knows
  const tokensOf = (ja: string): string[] => ja.split('|').filter((t) => t && !/^\{\w+\}$/.test(t) && !/^[。、！？!?,.「」『』…・（）()]+$/.test(t));
  const lexicon = (line: { ja: string }, path: string, what: string): void => {
    const unknown = index.unknownWords ? index.unknownWords(line.ja) : tokensOf(line.ja).filter((t) => !index.lexiconSurfaces.has(t));
    for (const t of unknown) add(out, 5, 'index_lexicon', path, `${what} uses "${t}", which the lexicon does not know`);
  };
  Object.values(pack.pockets).forEach((p) => lexicon(p.line, `pockets.${p.id}.line`, `pocket line ${p.id}`));
  pack.culture.forEach((c, i) => lexicon(c.phrase, `culture[${i}].phrase`, `card ${c.id}`));
  Object.values(pack.beats).forEach((b) => b.lines.forEach((l, i) => lexicon(l.line, `beats.${b.id}.lines[${i}]`, `beat ${b.id}`)));
}

// ---------------------------------------------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------------------------------------------

/**
 * Pack-internal integrity (§14.5): level 1 structure and ids, 2 slice-2 content, 3 catalog / sale routes / gates, 4 chapter graph with
 * prerequisites (§7.1), 5 everything. Issues whose level is above `level` are not reported. `index` (injected by the content tests)
 * enables the cross-checks against scenarios, lexicon and slots.
 * Sale routes: an item or menu id needs a `ScenarioMeta.shop.itemMap` entry (main, `extraSlots` or `fixedItem`) unless its shop has
 * `surface: 'panel'` (vending, ticket machines); heart / chapter rewards (`BeatEffect`, `PerkDef once_item`) are granted, not sold.
 * Level 4 includes the prerequisite check (every objective satisfiable with what is open at its chapter's start), acyclic scenario
 * gates and the bot, which plays the chapters in order and must reach the end, the flat path with at most one heart for its landlady.
 */
// ---------------------------------------------------------------------------------------------------------------
// Goen (docs/GOEN.md): the catalog, the seasons, the Journeys; the bot can finish a Journey and a season once owned
// ---------------------------------------------------------------------------------------------------------------

const GOEN_KINDS: readonly string[] = ['journey', 'season', 'cosmetic', 'charm', 'manner'];
const SEASON_COUNTERS: readonly string[] = ['conv_stars', 'season_words', 'buy', 'omikuji', 'gift', 'shift', 'real', 'own_lines', 'scenario'];
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** The crane game (docs/ROADMAP.md): one play is a menu item, every prize is an item of the catalog. */
function arcadeChecks(pack: GamePack, out: Out): void {
  const a = pack.arcade;
  if (!a) return;
  if (!pack.menu.some((m) => m.id === a.playItem)) add(out, 1, 'arcade', 'arcade.playItem', `${a.playItem} is not a menu id`);
  if (!a.prizes.length) add(out, 1, 'arcade', 'arcade.prizes', 'the crane game has no prizes');
  for (const id of a.prizes) if (!pack.items.some((i) => i.id === id)) add(out, 1, 'arcade', 'arcade.prizes', `${id} is not an item`);
}

/** The street party of a chapter (party.ts): its chapter asks for it, its people exist, its row waits for it, and its beat closes the chapter. */
function partyChecks(pack: GamePack, out: Out): void {
  const p = pack.party;
  const gated = Object.entries(pack.interactions).flatMap(([who, list]) => list.filter((it) => it.gate?.k === 'party').map((it) => ({ who, it })));
  const goals = pack.chapters.flatMap((c) => c.objectives).filter((o) => [o.pred, o.easier?.pred].some((q) => q && hasParty(q)));
  for (const o of goals) add(out, 4, 'party_goal', `objectives.${o.id}`, `${o.id}: the party itself is no goal; ask for its conversation`);
  if (!p) {
    for (const g of gated) add(out, 4, 'party_row', `interactions.${g.who}`, `${g.it.id} waits for a party, but the pack has none`);
    return;
  }
  gloss(out, 1, 'party.starts', p.starts);
  gloss(out, 1, 'party.back', p.back);
  const def = pack.chapters.find((c) => c.n === p.chapter);
  if (!def) return add(out, 4, 'party_chapter', 'party.chapter', `the pack has no chapter ${p.chapter}`);
  const friends = new Set(pack.friends.map((f) => f.id));
  for (const id of [p.host, ...p.guests]) if (!friends.has(id)) add(out, 4, 'party_guest', 'party.guests', `${id} is not a friend of the pack`);
  if (p.guests.includes(p.host)) add(out, 4, 'party_guest', 'party.guests', `${p.host} is the host already`);
  if (def.beats.close !== p.beat) add(out, 4, 'party_beat', 'party.beat', `the party ends with the closing beat of chapter ${p.chapter} ("${def.beats.close}"), not "${p.beat}"`);
  if (!def.objectives.some((o) => o.pred.k === 'scenario' && o.pred.id === p.scenario && !o.bonus)) add(out, 4, 'party_goal', 'party.scenario', `chapter ${p.chapter} does not ask for ${p.scenario}`);
  if (gated.length !== 1 || gated[0]!.who !== p.host || gated[0]!.it.scenarioId !== p.scenario || gated[0]!.it.ch !== p.chapter)
    add(out, 4, 'party_row', `interactions.${p.host}`, `one row of ${p.host} opens ${p.scenario} from chapter ${p.chapter} on, gated by the party`);
}

/** The favours (favours.ts): each is a friend's, for something on the menu of a shop one can talk to; the friend has a conversation and a goal for it. */
function favourChecks(pack: GamePack, out: Out): void {
  const f = pack.favours;
  if (!f) return;
  checkIds(out, 1, 'favours.list', f.list.map((x) => x.id));
  if (!isInt(f.tip) || f.tip < 1) add(out, 1, 'favour_tip', 'favours.tip', 'the tip is a whole number of minor units, at least 1');
  const friends = new Set(pack.friends.map((x) => x.id));
  f.list.forEach((x, i) => {
    const path = `favours.list[${i}]`;
    gloss(out, 1, `${path}.buy`, x.buy);
    gloss(out, 1, `${path}.bring`, x.bring);
    if (!friends.has(x.friend)) add(out, 3, 'favour_friend', `${path}.friend`, `${x.id}: ${x.friend} is not a friend of the pack`);
    for (const id of [x.asks, x.takes]) {
      const talk = pack.scenarioMeta.find((m) => m.id === id);
      if (!talk || talk.friendId !== x.friend || talk.pay !== 'none') add(out, 3, 'favour_talk', `${path}.asks`, `${x.id}: "${id}" is not a conversation with ${x.friend} that pays hearts only`);
    }
    const menu = pack.menu.find((m) => m.id === x.item);
    const meta = menu && pack.scenarioMeta.find((m) => m.shop?.shopId === menu.shop && Object.values(m.shop.itemMap).includes(menu.id));
    if (!meta || !Object.values(pack.interactions).some((list) => list.some((it) => it.scenarioId === meta.id))) add(out, 3, 'favour_item', `${path}.item`, `${x.id}: nobody sells ${x.item} by talking`);
  });
  for (const who of new Set(f.list.map((x) => x.friend))) {
    if (f.ask[who]) gloss(out, 1, `favours.ask.${who}`, f.ask[who]!);
    else add(out, 3, 'favour_ask', `favours.ask.${who}`, `${who} has no goal text for the favours`);
  }
}

function goenChecks(pack: GamePack, out: Out, index?: ContentIndex): void {
  const g = pack.goen;
  if (!g) return;
  // level 1: ids and shapes
  checkIds(out, 1, 'goen.catalog', g.catalog.map((c) => c.id));
  checkIds(out, 1, 'goen.seasons', g.seasons.map((x) => x.id));
  checkIds(out, 1, 'goen.journeys', g.journeys.map((x) => x.id));
  g.catalog.forEach((c, i) => {
    const path = `goen.catalog[${i}]`;
    if (!GOEN_KINDS.includes(c.kind)) add(out, 1, 'goen_kind', `${path}.kind`, `unknown kind "${c.kind}"`);
    if (c.kind === 'manner' && !(c.manner?.pairs.length && c.manner.phrase?.ja)) add(out, 1, 'goen_manner', `${path}.manner`, `${c.id}: a manner names its gesture, the phrases it goes with and its model line`);
    if (!isInt(c.price) || c.price < 1) add(out, 1, 'goen_price', `${path}.price`, `${c.id}: a price is a whole number of Goen, at least 1`);
    gloss(out, 1, `${path}.name`, c.name);
    gloss(out, 1, `${path}.gives`, c.gives);
    if (!c.wish?.ja?.replace(/\|/g, '').includes('ますように')) add(out, 1, 'goen_wish', `${path}.wish`, `${c.id}: the wish is 「…ますように。」`);
  });
  if (g.catalog.filter((c) => c.kind === 'charm').length > 1) add(out, 1, 'goen_charm', 'goen.catalog', 'one streak charm row at most');
  if (g.omikuji.length > 0 && !g.omikuji.some((f) => f.weight > 0)) add(out, 1, 'omikuji', 'goen.omikuji', 'at least one fortune needs a weight above 0');
  g.omikuji.forEach((f, i) => !f.line.ja.includes('{word}') && add(out, 1, 'omikuji', `goen.omikuji[${i}].line`, `${f.id}: the line names the word ({word})`));

  // level 3: what the rows point at
  const items = new Set(pack.items.map((x) => x.id));
  const sellable = new Set([...pack.items.map((x) => x.id), ...pack.menu.map((m) => m.id)]);
  const scenarios = new Set(pack.scenarioMeta.map((m) => m.id));
  g.catalog.forEach((c, i) => {
    const path = `goen.catalog[${i}]`;
    if (c.kind === 'cosmetic' && !items.has(c.itemId ?? c.id)) add(out, 3, 'goen_item', path, `${c.id} grants item "${c.itemId ?? c.id}", which the pack does not define`);
    if (c.kind === 'journey' && !g.journeys.some((j) => j.id === c.ref && j.itemId === c.id)) add(out, 3, 'goen_ref', `${path}.ref`, `${c.id}: no Journey "${c.ref}" owned by this row`);
    if (c.kind === 'season' && !g.seasons.some((x) => x.premiumItem === c.id)) add(out, 3, 'goen_ref', `${path}.ref`, `${c.id}: no season's premium track is this row`);
  });
  const keepsake = (id: string, path: string): void => {
    if (pack.keepsakes && !pack.keepsakes[id]) add(out, 3, 'goen_keepsake', path, `keepsake "${id}" has no name in the pack's keepsakes`);
  };
  g.seasons.forEach((x, si) => {
    const path = `goen.seasons[${si}]`;
    gloss(out, 3, `${path}.name`, x.name);
    const { from, to } = x.window;
    if (!MMDD.test(from) || !MMDD.test(to)) add(out, 3, 'season_window', `${path}.window`, `${x.id}: the window is MM-DD .. MM-DD`);
    if (!g.catalog.some((c) => c.id === x.premiumItem && c.kind === 'season')) add(out, 3, 'season_premium', `${path}.premiumItem`, `${x.id}: premium item "${x.premiumItem}" is not a season row of the catalog`);
    checkIds(out, 3, `${path}.tasks`, x.tasks.map((t) => t.id));
    x.tasks.forEach((t, ti) => {
      const tp = `${path}.tasks[${ti}]`;
      gloss(out, 3, `${tp}.text`, t.text);
      if (!SEASON_COUNTERS.includes(t.counter)) add(out, 3, 'season_task', `${tp}.counter`, `unknown counter "${t.counter}"`);
      if (!isInt(t.target) || t.target < 1 || !isInt(t.sp) || t.sp < 1) add(out, 3, 'season_task', tp, `${t.id}: target and sp are whole numbers, at least 1`);
      if ((t.counter === 'buy' || t.counter === 'scenario') && !(t.ids?.length)) add(out, 3, 'season_task', `${tp}.ids`, `${t.id}: a ${t.counter} task names its ids`);
      if (t.counter === 'buy') t.ids?.forEach((id) => !sellable.has(id) && add(out, 3, 'season_task', `${tp}.ids`, `${t.id}: "${id}" is neither an item nor a menu id`));
      if (t.counter === 'scenario') t.ids?.forEach((id) => !scenarios.has(id) && add(out, 3, 'season_task', `${tp}.ids`, `${t.id}: scenario "${id}" is not in the pack`));
    });
    const tiers = [...x.tiers].sort((a, b) => a.n - b.n);
    tiers.forEach((t, ti) => {
      const tp = `${path}.tiers[${ti}]`;
      if (t.n !== ti + 1) add(out, 3, 'season_tier', tp, `${x.id}: tiers are numbered 1..${tiers.length}`);
      if (ti > 0 && !(t.sp > tiers[ti - 1]!.sp)) add(out, 3, 'season_tier', `${tp}.sp`, `${x.id}: tier ${t.n} needs more season points than tier ${t.n - 1}`);
      [...t.free, ...t.premium].forEach((r) => {
        if (r.t === 'item' && !items.has(r.id)) add(out, 3, 'season_reward', tp, `${x.id} tier ${t.n}: item "${r.id}" is not in the pack`);
        if (r.t === 'keepsake') keepsake(r.id, tp);
        if (r.t === 'goen' && (!isInt(r.n) || r.n < 1)) add(out, 3, 'season_reward', tp, `${x.id} tier ${t.n}: Goen is a whole number, at least 1`);
      });
    });
  });
  g.journeys.forEach((j, ji) => {
    const path = `goen.journeys[${ji}]`;
    gloss(out, 3, `${path}.name`, j.name);
    if (!g.catalog.some((c) => c.id === j.itemId && c.kind === 'journey')) add(out, 3, 'journey_item', `${path}.itemId`, `${j.id}: "${j.itemId}" is not a journey row of the catalog`);
    if (pack.fares[j.trip] === undefined) add(out, 3, 'journey_fare', `${path}.trip`, `${j.id}: the trip "${j.trip}" has no fare`);
    j.scenarios.forEach((id) => !scenarios.has(id) && add(out, 3, 'journey_scenario', `${path}.scenarios`, `${j.id}: scenario "${id}" is not in the pack`));
    checkIds(out, 3, `${path}.objectives`, j.objectives.map((o) => o.id));
    if (j.reward.keepsake) keepsake(j.reward.keepsake, `${path}.reward.keepsake`);
  });

  // level 4, the bot: a player who owns a Journey or a season's premium track can finish it with what Free Walk has open (money aside)
  const fw = BALANCE.freeWalkChapter;
  g.journeys.forEach((j, ji) => {
    j.objectives.forEach((o) => unreachable(pack, o.pred, fw).forEach((why) => add(out, 4, 'bot_journey', `goen.journeys[${ji}]`, `${j.id} ${o.id}: ${why}`)));
    if (j.objectives.length === 0) add(out, 4, 'bot_journey', `goen.journeys[${ji}]`, `${j.id} has no objectives, so it never completes`);
  });
  const giftable = pack.items.some((i) => i.cat === 'gift') || pack.menu.some((m) => m.giftable);
  g.seasons.forEach((x, si) => {
    const path = `goen.seasons[${si}]`;
    const total = x.tasks.reduce((n, t) => n + t.sp, 0);
    const top = x.tiers.reduce((m, t) => Math.max(m, t.sp), 0);
    if (total < top) add(out, 4, 'bot_season', path, `${x.id}: the tasks give ${total} season points, the last tier needs ${top}`);
    x.tasks.forEach((t) => {
      const why =
        (t.counter === 'season_words' && x.words.length < t.target && `${t.target} season words, but the season lists ${x.words.length}`) ||
        (t.counter === 'gift' && !giftable && 'no giftable item') ||
        (t.counter === 'shift' && pack.jobs.length === 0 && 'the pack has no job') ||
        (t.counter === 'omikuji' && g.omikuji.length === 0 && 'the pack has no omikuji') ||
        (t.counter === 'buy' && !(t.ids ?? []).some((id) => sold(pack).has(id) || pack.shops.find((sh) => sh.sells.includes(id))?.surface === 'panel') && 'nothing it names is sold') ||
        null;
      if (why) add(out, 4, 'bot_season', path, `${x.id} ${t.id}: ${why}`);
    });
  });

  // level 5: the season words are words the lexicon knows (a conversation's `words` are lexicon surfaces)
  if (index) g.seasons.forEach((x, si) => x.words.forEach((w) => !index.lexiconSurfaces.has(w) && add(out, 5, 'season_word', `goen.seasons[${si}].words`, `${x.id}: "${w}" is not a lexicon surface`)));
}

export function validatePack(pack: GamePack, opts: { level: ValidationLevel; index?: ContentIndex }): ValidationIssue[] {
  const out: Out = [];
  level1(pack, out);
  level2(pack, out);
  level3(pack, out);
  level4(pack, out);
  level5(pack, out, opts.index);
  goenChecks(pack, out, opts.index);
  arcadeChecks(pack, out);
  partyChecks(pack, out);
  favourChecks(pack, out);
  releaseChecks(pack, out);
  // unresolved ids and predicate requirements are only reported once their level is asked for
  return out.filter((i) => i.level <= opts.level);
}

// ---------------------------------------------------------------------------------------------------------------
// validateState
// ---------------------------------------------------------------------------------------------------------------

const NO_VIEW: GameView = {
  vocab: { total: 0, known: new Set(), dueCount: 0, reviewedKeys: new Set(), reviewedSurfaces: new Set() },
  discovered: [],
  lessonsDone: [],
  streakDays: 0,
  profile: { age: 'adults', goal: '', level: 'A1', createdAt: '' },
};

/** Invariants of a saved state: wallet >= 0 and within caps, reconcile against totals, ids known to the pack or kept in `_extra`, chapter cache consistent. */
export function validateState(state: GameState, pack: GamePack): ValidationIssue[] {
  const out: Out = [];
  const bad = (code: string, path: string, message: string): void => add(out, 1, code, path, message);
  if (state.v !== 1) bad('version', 'v', `state version must be 1, found ${String(state.v)}`);
  if (state.packId !== pack.id) bad('pack', 'packId', `the state belongs to pack "${state.packId}", not "${pack.id}"`);

  // clock
  const c = state.clock;
  if (!isInt(c.dayIndex) || c.dayIndex < 0) bad('clock', 'clock.dayIndex', 'dayIndex is a whole number, 0 or more');
  if (!isInt(c.activeDays) || c.activeDays < 0 || c.activeDays > c.dayIndex + 1) bad('clock', 'clock.activeDays', 'activeDays is between 0 and dayIndex + 1');
  if (!isInt(c.lastActiveDay) || c.lastActiveDay < -1 || c.lastActiveDay > c.dayIndex) bad('clock', 'clock.lastActiveDay', 'lastActiveDay is between -1 and dayIndex');
  if (c.lastLocalDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(c.lastLocalDate)) bad('clock', 'clock.lastLocalDate', 'lastLocalDate is YYYY-MM-DD');

  // wallet and totals
  const lim = walletLimits(state, pack);
  for (const p of ['cash', 'ic', 'points'] as const) {
    const v = state.wallet[p];
    if (!isInt(v) || v < 0) bad('wallet', `wallet.${p}`, `${p} must be a whole number, 0 or more`);
    const cap = p === 'ic' ? lim.ic : lim.cash;
    if (v > cap) bad('wallet_cap', `wallet.${p}`, `${p} ${v} is above its cap ${cap}`);
  }
  const rec = reconcile(state, pack.economy.startCash);
  if (!rec.ok) bad('reconcile', 'totals', `cash + ic is ${rec.actual}, totals say ${rec.expected}${rec.mismatches.length ? `; checksum differs for ${rec.mismatches.join(', ')}` : ''}`);
  if (state.totals.earned < 0 || state.totals.spent < 0) bad('totals', 'totals', 'earned and spent are 0 or more');
  if (state.ledger.length > BALANCE.ledger.entries) bad('ring', 'ledger', `the ledger ring holds at most ${BALANCE.ledger.entries} entries`);
  if (state.seen.length > BALANCE.ledger.seen) bad('ring', 'seen', `the seen ring holds at most ${BALANCE.ledger.seen} ids`);
  const ids = new Set<string>();
  state.ledger.forEach((e, i) => {
    if (ids.has(e.id)) bad('ledger_duplicate', `ledger[${i}]`, `entry id "${e.id}" appears twice`);
    ids.add(e.id);
    if (!isInt(e.delta)) bad('ledger', `ledger[${i}].delta`, 'a delta is a whole number');
  });

  // ids the pack knows (or `_extra` keeps)
  const known = (label: string, keys: string[], registry: Set<string>, path: string): void => {
    if (registry.size === 0) return;
    for (const k of keys) if (!registry.has(k)) bad('unknown_id', path, `${label} "${k}" is not in the pack (it belongs under _extra)`);
  };
  const itemIds = new Set([...pack.items.map((i) => i.id), ...pack.menu.map((m) => m.id)]);
  known('item', Object.keys(state.owned), itemIds, 'owned');
  for (const [id, e] of Object.entries(state.owned)) {
    if (!isInt(e.qty) || e.qty < 1) bad('owned_qty', `owned.${id}`, 'a quantity is a whole number of at least 1');
    if (pack.items.find((i) => i.id === id)?.once && e.qty > 1) bad('owned_once', `owned.${id}`, `${id} is single-ownership`);
  }
  known('scenario', Object.keys(state.runs), new Set(pack.scenarioMeta.map((m) => m.id)), 'runs');
  for (const [id, r] of Object.entries(state.runs)) if (![0, 1, 2, 3].includes(r.stars)) bad('stars', `runs.${id}.stars`, 'stars are 0-3');
  known('friend', Object.keys(state.friends), new Set(pack.friends.map((f) => f.id)), 'friends');
  for (const [id, f] of Object.entries(state.friends)) {
    if (!isInt(f.ap) || f.ap < 0) bad('friend', `friends.${id}.ap`, 'AP is a whole number, 0 or more');
    if (f.unread !== f.threads.length || f.threads.length > BALANCE.ap.chat.unreadMax) bad('friend', `friends.${id}.unread`, `unread must equal the ${f.threads.length} waiting threads and be at most ${BALANCE.ap.chat.unreadMax}`);
  }
  known('job', Object.keys(state.jobs), new Set(pack.jobs.map((j) => j.id)), 'jobs');
  known('culture card', Object.keys(state.culture), new Set(pack.culture.map((x) => x.id)), 'culture');
  known('title', state.titles, new Set(pack.titles.map((t) => t.id)), 'titles');
  known('pocket line', Object.keys(state.prep), new Set(Object.keys(pack.pockets)), 'prep');

  // Goen: balance = earned - spent, charms in range, owned rows known to the catalog
  if (state.goen) {
    const gr = reconcileGoen(state);
    if (!gr.ok) bad('goen_reconcile', 'goen', `the Goen balance is ${gr.actual}, its totals say ${gr.expected} (charms ${state.goen.charms})`);
    if (state.goen.ledger.length > BALANCE.goen.ledger) bad('ring', 'goen.ledger', `the Goen ledger ring holds at most ${BALANCE.goen.ledger} entries`);
    if (pack.goen) known('Goen item', Object.keys(state.goen.owned), new Set(pack.goen.catalog.map((c) => c.id)), 'goen.owned');
  }
  if (state.activeTitle !== null && !state.titles.includes(state.activeTitle)) bad('title', 'activeTitle', 'the shown title must be one the player has');
  if (state.dream.id !== null && pack.dreams.length > 0 && !pack.dreams.some((d) => d.id === state.dream.id)) bad('unknown_id', 'dream.id', `dream "${state.dream.id}" is not in the pack`);
  known('dream step', Object.keys(state.dream.steps), new Set(pack.dreams.flatMap((d) => d.steps.map((s) => s.id))), 'dream.steps');

  // chapter
  const lastChapter = pack.chapters.reduce((m, x) => Math.max(m, x.n), 0);
  if (!isInt(state.chapter.n) || state.chapter.n < 1 || state.chapter.n > BALANCE.freeWalkChapter || (lastChapter > 0 && state.chapter.n > lastChapter && state.chapter.n !== BALANCE.freeWalkChapter)) {
    bad('chapter', 'chapter.n', `the current chapter is 1-${lastChapter || BALANCE.chapters} or Free Walk (${BALANCE.freeWalkChapter})`);
  }
  const objectiveIds = new Set(pack.chapters.flatMap((x) => x.objectives.map((o) => o.id)));
  known('objective', Object.keys(state.chapter.done), objectiveIds, 'chapter.done');
  known('objective', state.chapter.easier, objectiveIds, 'chapter.easier');
  if (pack.chapters.length > 0) {
    const want = deriveCompleted(pack, state, NO_VIEW);
    const have = [...state.chapter.completed].sort((a, b) => a - b);
    if (want.length !== have.length || want.some((n, i) => n !== have[i])) bad('completed_cache', 'chapter.completed', `the completed cache is [${have}], re-derived [${want}]`);
  }

  // home, outfit
  for (const [slot, id] of Object.entries(state.home.placed)) if ((state.owned[id]?.qty ?? 0) < 1) bad('home', `home.placed.${slot}`, `"${id}" is placed but not owned`);
  for (const id of state.outfit.equipped) if ((state.owned[id]?.qty ?? 0) < 1) bad('outfit', 'outfit.equipped', `"${id}" is worn but not owned`);
  if (state.home.tier === 'ono' && !pack.items.some((i) => i.fx.some((f) => f.t === 'homeTier') && (state.owned[i.id]?.qty ?? 0) > 0)) bad('home', 'home.tier', 'the flat tier needs the flat to be owned');

  // counters
  const s = state.stats;
  for (const [k, v] of Object.entries({ purchases: s.purchases, spentOnPurchases: s.spentOnPurchases, tickets: s.tickets, sayNew: s.sayNew, srsReviews: s.srsReviews })) if (!isInt(v) || v < 0) bad('stats', `stats.${k}`, `${k} is a whole number, 0 or more`);
  if (state.income.length > BALANCE.dream.etaWindowDays) bad('ring', 'income', `income keeps at most ${BALANCE.dream.etaWindowDays} days`);
  if (state.coach.recent.length > BALANCE.coach.recent) bad('ring', 'coach.recent', `the coach keeps at most ${BALANCE.coach.recent} conversations`);
  for (const [id, j] of Object.entries(state.jobs)) if (j.rank < 0 || j.rank >= BALANCE.shift.rankMult.length) bad('job', `jobs.${id}.rank`, 'rank is 0-4');
  return out;
}

