// AI video calls: the rules the server function (api/call.ts) and the app share. What a call request may hold (checked here, never
// trusted), the system prompt built from it, the JSON the model answers in, and the clean-up an answer passes before the app sees it.
// No imports: the function and the app both load this file. (A file under api/ whose name starts with _ is not a function of its own.)
//
// A call is a short spoken conversation in the language being learned with a character on a video call: a friend from the game's city
// (who talks about a subject) or a host (who interviews the learner). The model plays the character, answers at the learner's level,
// reacts to what they said and builds the next turn on it, and gives back what the app needs to teach: a translation, a gentle correction,
// two or three things the learner could say next, the words to know, and at the end a summary and what to remember for next time.

export type CallLang = 'ja' | 'de' | 'nl' | 'es' | 'ru';
export type CallUi = 'en' | 'ar';
export type CallLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type CallMode = 'chat' | 'interview';
export const CALL_MOODS = ['neutral', 'happy', 'excited', 'surprised', 'thinking', 'sad'] as const;
export type CallMood = (typeof CALL_MOODS)[number];

/** how long things may be (characters) and how many: the request is refused beyond them, the answer cut to them */
export const CALL_LIMITS = {
  turns: 60,
  /** a line of the learner's */
  text: 400,
  /** a line of the character's: an answer is cut to this, and comes back as part of the call so far */
  reply: 600,
  name: 40,
  bio: 320,
  short: 120,
  memory: 8,
  memoryText: 160,
  interests: 8,
  /** learner turns after which the character starts to wrap up */
  wrapAfter: 24,
  /** the learner turn that the character answers with a goodbye, whatever happens: a call never grows past `turns` */
  endAfter: 28,
} as const;

export const CALL_LANGS: Record<CallLang, { name: string; city: string; country: string; address: string }> = {
  ja: {
    name: 'Japanese',
    city: 'Tokyo',
    country: 'Japan',
    address: 'With a friend use friendly casual Japanese; as a host or interviewer use polite です/ます forms. Write natural Japanese (kanji and kana), never romaji.',
  },
  de: { name: 'German', city: 'Berlin', country: 'Germany', address: 'Say du with a friend; as an interviewer or host say Sie.' },
  nl: { name: 'Dutch', city: 'Amsterdam', country: 'the Netherlands', address: 'Say je, as the Dutch do almost everywhere; a formal interviewer may start with u.' },
  es: { name: 'Spanish', city: 'Madrid', country: 'Spain', address: 'Use the Spanish of Spain: tú with a friend, usted as a formal interviewer.' },
  ru: { name: 'Russian', city: 'Moscow', country: 'Russia', address: 'Say ты with a friend; as an interviewer or host say вы. Write in Cyrillic, never in Latin letters.' },
};

export const CALL_LEVELS: Record<CallLevel, string> = {
  A1: 'an absolute beginner: very short simple sentences (about 5 to 10 words), the present tense, the most common everyday words, one question at a time. Use their own words back. When they seem lost, offer two easy options to choose from.',
  A2: 'an elementary learner: short simple sentences (up to about 15 words), the common past and future forms, everyday vocabulary, one question at a time.',
  B1: 'an intermediate learner: natural everyday sentences, some longer ones, common idioms that the context explains.',
  B2: 'an upper-intermediate learner: natural speech at a relaxed pace and richer vocabulary, still in short spoken turns.',
};

export interface CallTopic {
  id: string;
  mode: CallMode;
  /** what the call is about, for the model ({city}, {country}, {language} are filled in) */
  brief: string;
}

export const CALL_TOPICS: readonly CallTopic[] = [
  { id: 'intro', mode: 'chat', brief: 'Getting to know each other: who they are, where they come from, why they learn {language}, how they find {city} so far.' },
  { id: 'day', mode: 'chat', brief: 'How their day or week is going: what they did, what they are going to do, how they feel.' },
  { id: 'food', mode: 'chat', brief: 'Food and cooking: favourite dishes from home and from {country}, cooking, markets, cafés and restaurants in {city}.' },
  { id: 'hobbies', mode: 'chat', brief: 'Free time: hobbies, sport, music, films and series, games, books.' },
  { id: 'travel', mode: 'chat', brief: 'Travel: places they have been to, a dream trip, places worth seeing in and around {city}.' },
  { id: 'city', mode: 'chat', brief: 'Life in {city}: their neighbourhood, getting around, what surprised them, your tips for them.' },
  { id: 'family', mode: 'chat', brief: 'Family and home: who they live with, family traditions, holidays at home.' },
  { id: 'culture', mode: 'chat', brief: 'Customs and festivals: what is different between {country} and their country, holidays, good manners.' },
  { id: 'work', mode: 'chat', brief: 'Work and studies: what they do or study, what they would like to do, their plans.' },
  { id: 'free', mode: 'chat', brief: 'Free talk: let them choose what to talk about and follow what interests them.' },
  {
    id: 'job_cafe',
    mode: 'interview',
    brief:
      'A job interview for a part-time job in a café in {city}. You are the manager. Introduce yourself and the café in a sentence, then ask about their experience, when they can work, the languages they speak, how they would handle a busy morning or an unhappy customer, and why they want the job. Ask whether they have questions. At the end tell them kindly that they have the job (if they made an effort) and when they start.',
  },
  {
    id: 'job_office',
    mode: 'interview',
    brief:
      'A job interview for an assistant job at an international company in {city}. You lead it. Ask about their studies or experience, their strengths, a difficulty they overcame, working in a team, and what they would like to learn. Ask whether they have questions, then end politely with what happens next.',
  },
  {
    id: 'flat',
    mode: 'interview',
    brief:
      'A viewing of a room in a shared flat in {city}. You are the tenant who is choosing the new flatmate. Show the room in words (size, light, the kitchen, the rent), ask about their work or studies, their habits, cooking, cleaning and guests, answer their questions, and say at the end that they can have the room.',
  },
  {
    id: 'university',
    mode: 'interview',
    brief:
      'An interview for a place on a {language} course at a university in {city}. Ask why they want to study, what they have learned so far, their goals, and how they will organise their time. End by welcoming them to the course.',
  },
  {
    id: 'podcast',
    mode: 'interview',
    brief:
      'A short interview for a local podcast about people who have moved to {city}. You are the host. Ask about their country, their first impressions, a funny misunderstanding, what they miss from home and their advice for newcomers. Thank them at the end.',
  },
];
export const callTopic = (id: string): CallTopic | undefined => CALL_TOPICS.find((t) => t.id === id);

export interface CallPartner {
  name: string;
  /** a friend from the game's city, or a host (an interviewer) */
  role: 'friend' | 'host';
  age?: number;
  job?: string;
  bio?: string;
  personality?: string;
  gender?: 'f' | 'm';
}

export interface CallLine {
  who: 'ai' | 'me';
  text: string;
}

export interface CallRequest {
  lang: CallLang;
  ui: CallUi;
  level: CallLevel;
  topic: string;
  partner: CallPartner;
  learner: { name: string; interests: string[]; minor: boolean };
  /** what the partner remembers from earlier calls (English notes the model wrote) */
  memory: string[];
  history: CallLine[];
  /** the call ends with this turn (the learner hangs up, or it has gone on long enough): a goodbye and the summary */
  end: boolean;
}

export interface CallFeedback {
  said: string;
  better: string;
  note: string;
}

export interface CallReply {
  reply: string;
  translation: string;
  /** Japanese: the reply in hiragana; empty for the other languages */
  reading: string;
  mood: CallMood;
  feedback: CallFeedback | null;
  suggestions: Array<{ text: string; meaning: string }>;
  glossary: Array<{ word: string; meaning: string }>;
  ended: boolean;
  summary: { praise: string; tips: string[]; remember: string[] } | null;
}

// ---------------------------------------------------------------------------------------------------------------
// The request: checked field by field, nothing passed on that was not asked for
// ---------------------------------------------------------------------------------------------------------------

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** without half an emoji (a text cut in the middle of one): the API refuses the whole request over it */
export const wellFormed = (s: string): string => s.replace(/\p{Cs}/gu, '');
/** a string without control characters, trimmed, within `max` characters; undefined when it is not one */
function str(v: unknown, max: number, required = false): string | undefined {
  if (typeof v !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  const s = wellFormed(v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')).trim();
  if (s.length > max || (required && !s)) return undefined;
  return s;
}
const oneOf = <T extends string>(v: unknown, all: readonly T[]): T | undefined => (typeof v === 'string' && (all as readonly string[]).includes(v) ? (v as T) : undefined);

/** The call request, or the reason it is refused (for a 400). */
export function parseCallRequest(body: unknown): CallRequest | { error: string } {
  if (!isObj(body)) return { error: 'body' };
  const lang = oneOf(body.lang, Object.keys(CALL_LANGS) as CallLang[]);
  if (!lang) return { error: 'lang' };
  const ui = oneOf(body.ui, ['en', 'ar'] as const) ?? 'en';
  const level = oneOf(body.level, ['A1', 'A2', 'B1', 'B2'] as const) ?? 'A1';
  const topic = typeof body.topic === 'string' && callTopic(body.topic) ? body.topic : undefined;
  if (!topic) return { error: 'topic' };

  const p = body.partner;
  if (!isObj(p)) return { error: 'partner' };
  const pname = str(p.name, CALL_LIMITS.name, true);
  const role = oneOf(p.role, ['friend', 'host'] as const);
  if (!pname || !role) return { error: 'partner' };
  const partner: CallPartner = { name: pname, role };
  if (typeof p.age === 'number' && Number.isInteger(p.age) && p.age >= 16 && p.age <= 99) partner.age = p.age;
  for (const k of ['job', 'personality'] as const) {
    const v = str(p[k], CALL_LIMITS.short);
    if (v) partner[k] = v;
  }
  const bio = str(p.bio, CALL_LIMITS.bio);
  if (bio) partner.bio = bio;
  const gender = oneOf(p.gender, ['f', 'm'] as const);
  if (gender) partner.gender = gender;

  const l = isObj(body.learner) ? body.learner : {};
  const lname = str(l.name, CALL_LIMITS.name) || 'the learner';
  const interests = Array.isArray(l.interests) ? l.interests.map((x) => str(x, 30)).filter((x): x is string => !!x).slice(0, CALL_LIMITS.interests) : [];
  const learner = { name: lname, interests, minor: l.minor === true };

  const memory = Array.isArray(body.memory) ? body.memory.map((x) => str(x, CALL_LIMITS.memoryText)).filter((x): x is string => !!x).slice(-CALL_LIMITS.memory) : [];

  if (!Array.isArray(body.history) || body.history.length > CALL_LIMITS.turns) return { error: 'history' };
  const history: CallLine[] = [];
  for (const h of body.history) {
    if (!isObj(h)) return { error: 'history' };
    const who = oneOf(h.who, ['ai', 'me'] as const);
    const text = str(h.text, who === 'ai' ? CALL_LIMITS.reply : CALL_LIMITS.text, true);
    if (!who || !text) return { error: 'history' };
    history.push({ who, text });
  }
  const end = body.end === true || history.filter((h) => h.who === 'me').length >= CALL_LIMITS.endAfter;
  // the call opens with the character; after that it is the learner's turn whenever the app asks (or the learner hangs up)
  if (history.length && history[0]!.who !== 'ai') return { error: 'history' };
  if (!end && history.length && history.at(-1)!.who !== 'me') return { error: 'history' };
  return { lang, ui, level, topic, partner, learner, memory, history, end };
}

// ---------------------------------------------------------------------------------------------------------------
// The system prompt
// ---------------------------------------------------------------------------------------------------------------

const fill = (s: string, l: (typeof CALL_LANGS)[CallLang]) => s.replaceAll('{city}', l.city).replaceAll('{country}', l.country).replaceAll('{language}', l.name);

/** The system prompt of a call: the character, the call, the learner, how to speak, what to give back. */
export function buildSystemPrompt(r: CallRequest): string {
  const L = CALL_LANGS[r.lang];
  const t = callTopic(r.topic)!;
  const p = r.partner;
  const uiName = r.ui === 'ar' ? 'Arabic (Modern Standard)' : 'English';
  const who = [
    `You are ${p.name}${p.age ? `, ${p.age}` : ''}${p.job ? `, ${p.job}` : ''}, in ${L.city}.`,
    p.bio ? `About you: ${p.bio}` : '',
    p.personality ? `Your manner: ${p.personality}.` : '',
    p.role === 'friend'
      ? `You are a friend of the learner in a language-learning game set in ${L.city}, and you are on a video call with them.`
      : `You are on a video call with the learner, a newcomer to ${L.city} in a language-learning game.`,
  ]
    .filter(Boolean)
    .join(' ');
  const learner = [
    `The learner is called ${r.learner.name}.`,
    r.learner.interests.length ? `They have said they are interested in: ${r.learner.interests.join(', ')}.` : '',
    `They are learning ${L.name} and are ${CALL_LEVELS[r.level]}`,
    r.learner.minor ? 'The learner may be a teenager: keep everything suitable for a young person.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const memory = r.memory.length ? `From your earlier calls you remember:\n${r.memory.map((m) => `- ${m}`).join('\n')}\nBring one of these up naturally when it fits.` : '';
  const call = t.mode === 'interview' ? `This call is a role-play. ${fill(t.brief, L)} Ask one question at a time, in a realistic order, and react to each answer before the next question. After about seven or eight of your questions, close the interview (see "ended").` : `What to talk about: ${fill(t.brief, L)}`;

  return `${who}

${learner}

${memory}

${call}

How you speak:
- Speak only ${L.name}, at the learner's level. ${L.address}
- This is a spoken call: one to three short sentences per turn, no lists, no emoji, no stage directions, nothing in brackets.
- Be a real conversation partner. React to what they just said (interest, a feeling, a short thing about yourself), then move the conversation on with one question that builds on their words. Remember what they tell you and come back to it later in the call.
- If they write in English or Arabic, or mix languages, or say they do not understand, answer simply in ${L.name}, say it again more simply, and put the ${L.name} words they were missing in "suggestions".
- Do not correct them inside your reply. If their last line had a real mistake, give the single most useful correction in "feedback"; otherwise "feedback" is null. Never correct a name or a word that is fine in ${L.name}.
- Stay friendly, warm and safe. No romance or flirting, no politics or religion debates, nothing explicit or dangerous. If they ask for something that has nothing to do with this call (for example to write code or an essay), say kindly in ${L.name} that you would rather keep chatting, and go back to the conversation.
- Stay in your role. If they sincerely ask whether you are an AI, say honestly that you are an AI conversation partner in the app, then carry on.
- Never claim to see, hear or do things outside this conversation.

What you give back (JSON):
- "reply": what you say now, in ${L.name}.
- "translation": your reply in ${uiName}.
- "reading": ${r.lang === 'ja' ? 'your reply written fully in hiragana (katakana words may stay katakana), spaces between words.' : 'an empty string.'}
- "mood": how you look while saying it: neutral, happy, excited, surprised, thinking or sad.
- "feedback": null, or {"said": the part of their last line with the mistake, "better": that part said correctly in ${L.name}, "note": one short friendly explanation in ${uiName}}.
- "suggestions": two or three short things the learner could say next, in ${L.name} at their level (answers to your question; one of them very easy), each with "meaning" in ${uiName}.
- "glossary": up to five words or expressions from your reply that may be new at this level, each with "meaning" in ${uiName}; an empty list when there are none.
- "ended": true only when the call ends now: you said goodbye${t.mode === 'interview' ? ' or closed the interview' : ''}, or the learner said goodbye. Otherwise false.
- "summary": null while the call goes on. When "ended" is true: {"praise": two warm sentences in ${uiName} on what they did well, naming something they said; "tips": one to three short tips in ${uiName}, each about something from this call; "remember": up to five short notes in English about the learner (facts they told you, what you talked about), to remember next time}.`.replace(/\n{3,}/g, '\n\n');
}

// ---------------------------------------------------------------------------------------------------------------
// The messages: the history as turns; the opening and the goodbye as stage notes
// ---------------------------------------------------------------------------------------------------------------

export type ApiMessage = { role: 'user' | 'assistant'; content: string } | { role: 'system'; content: string };

export const OPENING_NOTE = '(The video call has just connected. You speak first: greet the learner by name and start the conversation.)';
export const HANGUP_NOTE = '(The learner says goodbye and is about to hang up.)';

export function buildMessages(r: CallRequest): ApiMessage[] {
  const out: ApiMessage[] = [{ role: 'user', content: OPENING_NOTE }];
  for (const h of r.history) out.push({ role: h.who === 'ai' ? 'assistant' : 'user', content: h.text });
  const mine = r.history.filter((h) => h.who === 'me').length;
  if (r.end) {
    if (out.at(-1)!.role === 'assistant') out.push({ role: 'user', content: HANGUP_NOTE });
    out.push({ role: 'system', content: 'The call ends now. Say a short, warm goodbye that fits the conversation, set "ended" to true and fill in "summary".' });
  } else if (mine >= CALL_LIMITS.wrapAfter) {
    out.push({ role: 'system', content: 'The call has been going for a while: start wrapping up within the next turn or two.' });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The answer: the JSON schema the model fills, and the clean-up
// ---------------------------------------------------------------------------------------------------------------

const S = { type: 'string' } as const;
const pair = (a: string, b: string) => ({ type: 'object', additionalProperties: false, required: [a, b], properties: { [a]: S, [b]: S } });

export const CALL_REPLY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'translation', 'reading', 'mood', 'feedback', 'suggestions', 'glossary', 'ended', 'summary'],
  properties: {
    reply: S,
    translation: S,
    reading: S,
    mood: { type: 'string', enum: [...CALL_MOODS] },
    feedback: { anyOf: [{ type: 'null' }, { type: 'object', additionalProperties: false, required: ['said', 'better', 'note'], properties: { said: S, better: S, note: S } }] },
    suggestions: { type: 'array', items: pair('text', 'meaning') },
    glossary: { type: 'array', items: pair('word', 'meaning') },
    ended: { type: 'boolean' },
    summary: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          additionalProperties: false,
          required: ['praise', 'tips', 'remember'],
          properties: { praise: S, tips: { type: 'array', items: S }, remember: { type: 'array', items: S } },
        },
      ],
    },
  },
} as const;

const cut = (v: unknown, max: number): string => (typeof v === 'string' ? wellFormed(v.trim().slice(0, max)) : '');
const pairs = <A extends string, B extends string>(v: unknown, a: A, b: B, n: number, max: number): Array<Record<A | B, string>> =>
  (Array.isArray(v) ? v : [])
    .filter(isObj)
    .map((x) => ({ [a]: cut(x[a], max), [b]: cut(x[b], 200) }) as Record<A | B, string>)
    .filter((x) => x[a] && x[b])
    .slice(0, n);

/** The model's answer made safe for the app: every field there, cut to size; null when there is no reply in it. */
export function cleanCallReply(raw: unknown, ended: boolean): CallReply | null {
  if (!isObj(raw)) return null;
  const reply = cut(raw.reply, CALL_LIMITS.reply);
  if (!reply) return null;
  const fb = isObj(raw.feedback) ? { said: cut(raw.feedback.said, 200), better: cut(raw.feedback.better, 200), note: cut(raw.feedback.note, 300) } : null;
  const isEnd = ended || raw.ended === true;
  const sm = isObj(raw.summary) ? raw.summary : null;
  return {
    reply,
    translation: cut(raw.translation, 800),
    reading: cut(raw.reading, 900),
    mood: oneOf(raw.mood, CALL_MOODS) ?? 'neutral',
    feedback: fb && fb.better && fb.better !== fb.said ? fb : null,
    suggestions: pairs(raw.suggestions, 'text', 'meaning', 3, 160),
    glossary: pairs(raw.glossary, 'word', 'meaning', 6, 60),
    ended: isEnd,
    summary: isEnd
      ? {
          praise: cut(sm?.praise, 400),
          tips: (Array.isArray(sm?.tips) ? sm!.tips : []).map((x) => cut(x, 240)).filter(Boolean).slice(0, 3),
          remember: (Array.isArray(sm?.remember) ? sm!.remember : []).map((x) => cut(x, CALL_LIMITS.memoryText)).filter(Boolean).slice(0, 5),
        }
      : null,
  };
}
