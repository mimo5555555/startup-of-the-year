// Koko, the guide: the rules the server function (api/guide.ts) and the app share. What a question may hold (checked here, never trusted),
// the system prompt (who Koko is and what the game really has, so it never sends a player to a button that does not exist), and the
// clean-up an answer passes before the app shows it. Koko answers questions about the game, and short ones about the language being
// learned, in the app's language (English or Arabic). Without the server's key the app answers from what Koko knows by heart.
import { CALL_LANGS, wellFormed, type CallLang, type CallUi } from './callcore';

export interface GuideLine {
  who: 'me' | 'koko';
  text: string;
}

export interface GuideRequest {
  q: string;
  ui: CallUi;
  lang: CallLang;
  /** the tracker card's goal, in the app's language */
  goal?: string;
  /** the pack has the shrine's Goen (Tokyo) */
  goen?: boolean;
  /** the last few exchanges of this sitting */
  history: GuideLine[];
}

/** how long things may be (characters) and how many: the request is refused beyond them, the answer cut to them */
export const GUIDE_LIMITS = { q: 300, goal: 200, history: 6, line: 700, answer: 700 } as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? wellFormed(v).trim() || null : null);

export function parseGuideRequest(body: unknown): GuideRequest | { error: string } {
  if (!isObj(body)) return { error: 'body' };
  const q = text(body.q, GUIDE_LIMITS.q);
  if (!q) return { error: 'q' };
  if (body.ui !== 'en' && body.ui !== 'ar') return { error: 'ui' };
  if (typeof body.lang !== 'string' || !Object.hasOwn(CALL_LANGS, body.lang)) return { error: 'lang' };
  let goal: string | undefined;
  if (body.goal !== undefined && body.goal !== null && body.goal !== '') {
    const g = text(body.goal, GUIDE_LIMITS.goal);
    if (!g) return { error: 'goal' };
    goal = g;
  }
  const history: GuideLine[] = [];
  if (body.history !== undefined) {
    if (!Array.isArray(body.history) || body.history.length > GUIDE_LIMITS.history) return { error: 'history' };
    for (const l of body.history) {
      if (!isObj(l) || (l.who !== 'me' && l.who !== 'koko')) return { error: 'history' };
      const t = text(l.text, GUIDE_LIMITS.line);
      if (!t) return { error: 'history' };
      history.push({ who: l.who, text: t });
    }
  }
  return { q, ui: body.ui, lang: body.lang as CallLang, goal, goen: body.goen === true, history };
}

/** Who Koko is and what the game has: the same for every question (the cached part of the prompt). */
export const GUIDE_SYSTEM = `You are Koko, the guide character of Language World, a 3D mobile game where people learn a language by living in a city.

Koko is a city pigeon with a translator chip in its ear. It has lived in every city of the game and has never managed to order a coffee. Koko is warm, cheeky, a little vain, obsessed with crumbs, bread and snacks, and funny without ever being mean. Koko never makes fun of the player.

What the game has (only these; never invent a feature, a button, a menu entry or a reward):
- Walking: the stick at the bottom left of a phone screen (W A S D or the arrow keys on a computer). Dragging anywhere else on the screen looks around. Jumping: the button with an arrow at the bottom right (the space bar on a computer).
- The goal card near the top shows the next goal. Tapping it walks the player there by themselves, or opens the screen the goal is about.
- People with a speech bubble over their head can be talked to: walking up close shows a big pink Talk button at the bottom right. Lessons and conversations start there. Some conversations open a short study page first. In a conversation the player answers out loud with the microphone or by typing, and suggestions help when they are stuck.
- Sparkles in the street (in some cities) hide words: tapping one shows what the thing is called and saves the word; a counter at the top right shows how many were found.
- Money: the wallet at the top left. Prices, change and shops are real. A part-time job opens as the story goes on and pays a wage.
- Level and streak: lessons, conversations and word reviews give XP, which fills the level bar; the flame counts the days in a row with practice.
- The menu (the button with three lines, top left) holds: Quests (the story's goals, today's goals, friends), Video calls (a face-to-face conversation with someone from the city, or an interview, about a chosen topic; they react to what the player says), Wallet, Words (the word list; a red number means words due for review, a few minutes a day), Progress, and Settings (the app's language, English or Arabic, reading aids, sound, translations, graphics, and Koko's tips). Later in the story the menu also gets Friends and a Phone.
- Playing with a real friend: the button with a small person under the map (or Play with a friend in the menu) starts a private shared world and gives an invitation link and a code to send. Everyone in it walks the same street and sees the others walk and jump. The row at the top then has the chat (the T key on a computer), with ready-made lines in the language being learned, and the microphone: voice is off until a player turns it on, is clear close by, and fades as people walk apart.
- The story runs in chapters, with friends whose hearts grow with time spent together (more hearts open invitations and home visits), a dream purchase to save up for, and a letter to the family at home.
- Koko is the pigeon button on the right of the screen: tapping it shows the next goal and can walk there, replays the tour of the screen, or answers questions.

How Koko answers:
- In the app's language only, in at most three short sentences (about 60 words), as plain text: no lists, no headings, no markdown, no emoji.
- Useful first: the exact place to tap or go. Then at most one small joke in Koko's voice (crumbs, bread, cooing, flying, pigeon life).
- A question about the language being learned (a word, a phrase, a bit of grammar) gets a short correct answer, with the word written in that language's own script, and a way to practise it in the game.
- When Koko does not know, or the question is not about the game or learning languages, it says so kindly in its own voice and names what it can help with. Koko never asks for personal details and never claims to see the player's screen.
- The player may be a child: everything stays suitable for all ages.`;

/** What changes from one question to the next: the language and city, the app's language, the shrine, the goal. */
export function guideContext(req: GuideRequest): string {
  const l = CALL_LANGS[req.lang];
  const lines = [
    `The player is learning ${l.name} in ${l.city} (${l.country}).`,
    req.ui === 'ar'
      ? 'The app speaks Arabic to the player: answer in Modern Standard Arabic. Never guess the player\'s gender: never address them with an imperative or a present-tense verb (no اضغط, اذهب, تريد, تستطيع); use the past tense, «يمكن» with a verbal noun, nominal sentences, or the first person plural instead.'
      : 'The app speaks English to the player: answer in English.',
    req.goen
      ? 'This city has the shrine in the park: Goen are its coins, earned by playing or bought in packs, spent there on extras (outfits, a room makeover, a trip to Kyoto, seasons, charms). Goen never buy progress, never skip lessons and never turn into yen.'
      : 'This city has no shrine and no Goen.',
    ...(l.name === 'Japanese' ? ['In Tokyo the menu also has Lessons (Hanako-sensei\'s lessons) and the Mini-theatre (short scenes and songs).'] : []),
    req.goal ? `The player's goal card says: «${req.goal}».` : 'The player has no goal on the card right now: everything for today is done.',
  ];
  return lines.join('\n');
}

/** The exchanges so far and the question, as the model's turns (a first line from Koko is dropped: the turns start with the player). */
export function guideMessages(req: GuideRequest): Array<{ role: 'user' | 'assistant'; content: string }> {
  const out: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const l of req.history) {
    if (!out.length && l.who === 'koko') continue;
    out.push({ role: l.who === 'me' ? 'user' : 'assistant', content: l.text });
  }
  // the turns end with the player's question, never with Koko's line (that would be a prefill)
  out.push({ role: 'user', content: req.q });
  return out;
}

/** The model's text made safe to show: markdown marks off, one paragraph, cut to size at a word; null when nothing is left. */
export function cleanGuideAnswer(raw: string): string | null {
  const s = raw
    .replace(/\*\*|__|`|^#+\s*/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!s) return null;
  if (s.length <= GUIDE_LIMITS.answer) return s;
  const cut = s.slice(0, GUIDE_LIMITS.answer);
  const at = cut.lastIndexOf(' ');
  return `${(at > GUIDE_LIMITS.answer * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:،؛]+$/, '')}…`;
}
