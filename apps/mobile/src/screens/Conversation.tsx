import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { resolveLine, speakableText, type Token } from '@lw/content';
import { uid } from '@lw/core';
import {
  ConversationSession,
  alternativesOf,
  bestAlternativeScore,
  confidenceBucket,
  evaluateSession,
  explainSttError,
  prepareSayIt,
  type FeedbackOptions,
  type ResolvedSuggestion,
  type SttResult,
  type SubmitInput,
  type SubmitResult,
  type Turn,
  type TranslationResult,
} from '@lw/engine';
import { BALANCE, hearts as heartsOf, mannerFits, ownedManners, type GoenItemDef } from '@lw/game';
import { useT, useWorld } from '../hooks';
import { useStore } from '../store';
import { requestAudioCheckFocus } from '../components/AudioCheck';
import { VoiceHint } from '../components/VoiceHint';
import { currentUa, sttErrorKey, touchDevice } from '../voiceHelp';
import { Icon } from '../components/Icon';
import { JaText } from '../components/JaText';
import { Portrait } from '../components/Portrait';
import { FittingMirror } from '../components/game/FittingMirror';
import { PriceChip } from '../components/game/PriceChip';
import { ReceiptSheet } from '../components/game/ReceiptSheet';
import { setDebrief, type KeepLine } from '../components/game/DebriefGame';
import { characterById, displayName, scenarioForCharacter } from '../content';
import { dispatch } from '../game/bridge';
import { cultureSaidIn } from '../game/cultureLogic';
import { showOutfit } from '../game/avatarFx';
import { createConvoGame, leaveAction } from '../game/convoHooks';
import { completeFriendFacts, giftEventOf, planFriendConvo } from '../game/friendsLogic';
import { planAccepted, planChat, planFlagEvent } from '../game/phoneLogic';
import { getGame, useGame } from '../game/gameStore';
import { MannerRow } from '../components/game/MannerRow';
import { useCrane } from '../game/craneLogic';
import { PACK } from '../game/pack';
import { gameView } from '../game/selectors';
import { isOwnGuestScenario, shownScenario } from '../game/ownLogic';
import { blip, haptic, stt, tts } from '../services';
import { sideWheel } from '../sideRow';
import { useKeyboardRoom } from '../keyboard';
import { convoFrame, showNewest } from '../convoLayout';
import { inPieces } from '../inPieces';
import { useUi } from '../ui';
import { IS_JAPANESE, LEXICON, scenarioById, segmentFree, TARGET_HTML_LANG, TARGET_LOCALE, TARGET_OWN_NAME, TL } from '../target';

interface Assist {
  l1Text: string;
  translation: TranslationResult | null;
  heard?: { text: string; score: number };
}

/** consecutive spoken lines that were not taken before the keyboard is offered (§12.2) */
const LOW_STREAK_MAX = 3;

type MicState = { listening: boolean; msg?: string; fix?: boolean; lang: 'ja' | 'l1' };

export function Conversation({ characterId, onClose }: { characterId: string; onClose: () => void }) {
  const worldCtx = useWorld();
  // a text chat from the phone (§8.7) has no camera, no speaker animation and no pause: the 3D world is not touched at all
  const [chat] = useState(() => {
    const c = useUi.getState().convo;
    return c?.channel === 'chat' && c.characterId === characterId;
  });
  const world = chat ? null : worldCtx;
  const { t, lang, dir } = useT();
  const profile = useStore((s) => s.profile)!;
  const settings = useStore((s) => s.settings);
  const go = useStore((s) => s.go);
  const say = useStore((s) => s.say);
  const openWord = useUi((s) => s.openWord);
  // voice guidance in the very first conversation (an in-app browser, Siri & Dictation, no Japanese voice): one line over the messages
  const [firstTalk] = useState(() => Object.keys(useStore.getState().completed).length === 0 && Object.keys(getGame().runs).length === 0);
  const [sttErr, setSttErr] = useState<ReturnType<typeof explainSttError> | null>(null);

  const character = characterById(characterId)!;
  const l1 = profile.l1;

  // everything the session needs is decided once, when the conversation opens: the request (scenario, mode, entry node), the
  // economy hooks and the session itself (docs/GAME_DESIGN.md §11.2)
  const [setup] = useState(() => {
    const c = useUi.getState().convo;
    const req = c && c.characterId === characterId ? c : null;
    const scenario = (req && scenarioById(req.scenarioId)) || scenarioForCharacter(characterId)!;
    const sessionId = uid('s_');
    const state = getGame();
    // a small talk or a gift hand-over with a friend: the topic, the profile fact, the callback, the reaction (4A, `friendsLogic`)
    // a phone thread has the friend's own flags (their place, plain or polite speech, 4C); small talk and gifts have the 4A plan
    const friend = chat
      ? planChat(PACK, state, characterId)
      : planFriendConvo(PACK, state, { scenarioId: scenario.id, characterId, startNode: req?.startNode, itemId: req?.itemId }, { nodeIds: Object.keys(scenario.nodes), interests: character.interests });
    const game = createConvoGame({ pack: PACK, scenarioId: scenario.id, sessionId, state: getGame, view: () => gameView(useStore.getState()), commit: dispatch, friend, characterId });
    const meta = game.meta;
    // Real mode only where the scenario allows it; the ramen shop starts after the ticket machine when a ticket is held
    const mode: 'guided' | 'real' = req?.mode === 'real' && meta?.real ? 'real' : 'guided';
    const startNode = req?.startNode ?? friend?.startNode ?? (meta?.startNode && state.tickets.ramen && scenario.id === 'ramen' ? meta.startNode : undefined);
    // the guest of the housewarming is the conversation's friend (the scenario has no `friendId` of its own)
    const friendId = meta?.friendId ?? (chat || isOwnGuestScenario(scenario.id) ? characterId : undefined);
    const friendDef = friendId ? PACK.friends.find((f) => f.id === friendId) : undefined;
    // a friend who has switched to plain speech makes casual forms correct, and stiff ones merely distant (§11.4)
    const casual = !!friendDef && (heartsOf(state, friendDef.id) >= friendDef.casualAt || (state.friends[friendDef.id]?.flags ?? []).includes('casual'));
    // a thread with a friend who still speaks polite form is judged as polite: the template's own register is the casual one (meta-chat)
    const feedback: FeedbackOptions = { register: casual ? 'casual' : chat ? 'polite' : meta?.register, friend: !!friendId, markers: PACK.lang.registerMarkers, speechPolicy: BALANCE.speech };
    const session = new ConversationSession({
      scenario,
      character,
      l1,
      profileName: profile.name,
      topics: profile.topics,
      sessionId,
      game: game.hooks,
      flags: game.flags,
      startNode,
      recalled: game.recalled,
      policy: BALANCE,
    });
    // the 3D camera only follows a face-to-face talk with someone standing in the street (phone chats and trips have no spawn)
    const onStage = !chat && !!world?.npcPosition(characterId);
    return { scenario, session, game, mode, feedback, onStage, startNode };
  });
  const { scenario, session, game, mode, feedback, onStage } = setup;
  const real = mode === 'real';

  const [, force] = useReducer((x: number) => x + 1, 0);
  const [visible, setVisible] = useState(0);
  const [typing, setTyping] = useState(false);
  const [phase, setPhase] = useState<'intro' | 'play' | 'ended'>('intro');
  const [input, setInput] = useState('');
  const [assist, setAssist] = useState<Assist | null>(null);
  const [showTr, setShowTr] = useState(settings.autoTranslate);
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [unveiled, setUnveiled] = useState<Set<number>>(new Set());
  // manners (所作): the one armed for the next line the player says (a ref too: afterSubmit runs later, from the engine's callback)
  const [armed, setArmedState] = useState<string | null>(null);
  const armedRef = useRef<string | null>(null);
  const setArmed = (id: string | null) => {
    armedRef.current = id;
    setArmedState(id);
  };
  const owned = useGame((g) => g.goen?.owned);
  const manners = useMemo(() => (chat ? [] : ownedManners(PACK, getGame())), [chat, owned]);
  const [hint, setHint] = useState<ResolvedSuggestion | null>(null);
  const [paused, setPaused] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  // A beginner in Tokyo says it in their own language first. In the towns the words of a chip can be read out from the first day: the microphone listens
  // for the town's language.
  const [mic, setMic] = useState<MicState>({ listening: false, lang: IS_JAPANESE && profile.level === 'A1' ? 'l1' : 'ja' });
  const [noVoice, setNoVoice] = useState(false);
  /** a spoken line the recogniser was only half sure of, waiting for "Yes / Edit / Try again" (§12.4) */
  const [heard, setHeard] = useState<SttResult | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  /** the numbers the clerk said, by the turn that said them (the price chip under the bubble) */
  const quoted = useRef(new Map<number, { amount: number; fare: boolean }>());
  /** consecutive spoken lines that were not taken straight away (low confidence): after three the draft moves to the keyboard */
  const lowStreak = useRef(0);
  const finished = useRef(false);
  /** set the moment a turn is submitted and cleared when the reply has appeared: `busy` below is React state and lags a tick, so two taps in one task would both get through */
  const submitting = useRef(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const speakToken = useRef(0);
  const speechGen = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const micSession = useRef<{ stop(): void; abort(): void } | null>(null);
  /** cancel speech and drop any follow-up line a pending speakTurn was about to say */
  const stopSpeech = () => {
    speechGen.current++;
    tts.cancel();
  };
  /** release the mic now (leaving, pausing, answering by tap): stop() would still deliver a late result */
  const dropMic = () => micSession.current?.abort();
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  // ---------- speaking ----------
  const speak = async (text: string, o: { slow?: boolean; talk?: boolean } = {}) => {
    const token = ++speakToken.current;
    const sp = character.speaking;
    setSpeaking(true);
    world?.setSpeaker(characterId, true);
    const done = () => {
      if (speakToken.current === token) {
        setSpeaking(false);
        world?.setSpeaker(characterId, false);
      }
    };
    if (!settings.autoSpeak && !o.talk) {
      // keep the character animated for a moment even when audio is off
      await new Promise((r) => later(() => r(null), Math.min(2600, 500 + text.length * 90)));
      done();
      return;
    }
    await tts.speak(text, { rate: sp.rate * (o.slow ? 0.58 : 1), pitch: sp.pitch, voice: sp.voice, who: characterId });
    if (tts.lastError()?.code === 'no-voice') setNoVoice(true); // checked after speaking: voices may only be reported by now
    done();
  };

  const speakTurn = async (turn: Turn, forceAudio = false) => {
    // a text message is read, not heard: the speaker button on the bubble is the way to listen
    if (chat && !forceAudio) return;
    world?.setEmotion(characterId, turn.emotion ?? 'neutral');
    const gen = speechGen.current;
    await speak(turn.line.plain, { talk: forceAudio });
    if (gen !== speechGen.current) return; // cancelled (left, replayed, answered): do not say the follow-up
    if (turn.followUp) await speak(turn.followUp.plain, { slow: true, talk: forceAudio });
  };

  // ---------- lifecycle ----------
  useEffect(() => {
    if (onStage && world) {
      // started from Prepare, a trip or "practise again": walk up to them first
      if (world.nearby !== characterId) world.teleportNear(characterId);
      world.enterConversation(characterId);
    }
    later(() => {
      const first = session.start();
      noteQuote(first);
      setVisible(session.turns.length);
      setPhase('play');
      force();
      void speakTurn(first);
    }, onStage ? 1050 : 350);
    return () => {
      timers.current.forEach(clearTimeout);
      micSession.current?.abort();
      stopSpeech();
      world?.setSpeaker(characterId, false);
      world?.setPlayerTalking(false);
      if (onStage) world?.exitConversation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the fitting room (Fuku-Fuku): while the conversation is on a try-on node the piece is on the avatar; on any other node, and when the
  // screen closes, the real outfit is back (so a piece that was not bought never stays on)
  const base = profile.avatar;
  const fitting = base && !chat && game.meta?.shop ? game.tryOn(session.nodeId, getGame(), base) : null;
  useEffect(() => {
    if (world && base && game.meta?.shop) showOutfit(world, PACK, getGame(), base, fitting);
  });
  useEffect(
    () => () => {
      if (world && base) showOutfit(world, PACK, getGame(), base, null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // what one's own words are looked up in is made ready while the first line is read: all at once, a slow phone stood still when Send was pressed
  useEffect(() => inPieces((enough) => prepareSayIt(TL, l1, enough)), [l1]);

  useEffect(() => showNewest(listRef.current), [visible, typing, assist, hint, heard, phase]);
  // above the on-screen keyboard, and the newest line with it
  useKeyboardRoom(rootRef, () => showNewest(listRef.current));

  // the person's face stays in what the header and the sheet leave free of the picture, also when the phone is turned
  useEffect(() => {
    const root = rootRef.current;
    const sheet = sheetRef.current;
    const head = headRef.current;
    if (!world || !root || !sheet || !head || typeof ResizeObserver === 'undefined') return;
    const place = () => {
      // (while typing the sheet may cover the person; they are back in their place when the keyboard closes)
      if (root.dataset.kb) return;
      const box = { left: sheet.offsetLeft, top: sheet.offsetTop, width: sheet.offsetWidth, height: sheet.offsetHeight };
      world.setConversationFrame(convoFrame({ width: root.clientWidth, height: root.clientHeight }, box, head.offsetTop + head.offsetHeight));
    };
    const watch = new ResizeObserver(place);
    watch.observe(root);
    watch.observe(sheet);
    place();
    return () => watch.disconnect();
  }, [world]);

  // ---------- sending ----------
  /** remembers the number a clerk's line quoted (price, total or fare) for the chip under its bubble */
  const noteQuote = (turn: Turn) => {
    if (turn.speaker !== 'character' || turn.kind !== 'say') return;
    const text = session.node.say.map((v) => v.line.ja).join(' ');
    const kind = (['total', 'price', 'fare', 'body'] as const).find((k) => text.includes(`{${k}}`));
    const amount = kind && game.amounts()[kind];
    if (kind && amount !== undefined) quoted.current.set(turn.id, { amount, fare: kind === 'fare' });
  };

  /** The armed manner, judged against the line the player just said: good manners (a friend counts it once a day) or a gentle hint. */
  const judgeManner = (text: string) => {
    const id = armedRef.current;
    if (!id) return;
    setArmed(null);
    const item = PACK.goen?.catalog.find((c) => c.id === id);
    if (!item?.manner) return;
    const name = item.name.ja;
    if (mannerFits(PACK, id, text)) {
      const isFriend = PACK.friends.some((f) => f.id === characterId);
      if (isFriend) dispatch({ t: 'manner_used', itemId: id, characterId, text });
      say(t(isFriend ? 'mn.goodFriend' : 'mn.good', { name, line: text, friend: displayName(character, lang) }), 'good');
    } else say(t('mn.miss', { name, phrase: item.manner.phrase.ja.replace(/\|/g, '') }), 'info');
  };
  const armManner = (m: GoenItemDef) => {
    if (!m.manner) return;
    world?.playerGesture(m.manner.gesture);
    if (armedRef.current === m.id) return setArmed(null);
    setArmed(m.id);
    say(t('mn.armed', { name: m.name.ja, phrase: m.manner.phrase.ja.replace(/\|/g, '') }), 'info');
  };

  const afterSubmit = (result: SubmitResult) => {
    submitting.current = true;
    judgeManner(result.learner.line.plain);
    // the game centre: Shota moves the prize closer, so this visit's goes get a kinder claw
    if (scenario.id === 'arcade_crane' && result.learner.intentId === 'ask_assist') useCrane.getState().setAssisted(true);
    // the shopkeeper asked the player's name and was told: they know it from now on (the greeting by name, game/regulars.ts)
    if (result.learner.intentId === 'tell_name') dispatch({ t: 'name_told', characterId });
    const idx = session.turns.indexOf(result.learner);
    setVisible(idx + 1);
    setHint(null);
    setAssist(null);
    setHeard(null);
    noteQuote(result.character);
    force();
    setTyping(true);
    if (!result.learner.matched) blip('bad', settings.autoSpeak);
    later(() => {
      submitting.current = false;
      setTyping(false);
      setVisible(session.turns.length);
      force();
      if (result.stepsDone.length) {
        const names = result.stepsDone.map((id) => scenario.steps.find((s) => s.id === id)?.text[lang]).filter(Boolean);
        say(names.join(' · '), 'good');
        blip('good', settings.autoSpeak);
        haptic(18);
      }
      if (result.ended) setPhase('ended');
      void speakTurn(result.character);
    }, 650 + Math.random() * 450);
  };

  const busy = typing || phase !== 'play' || paused;

  const run = (inp: SubmitInput) => {
    if (busy || submitting.current || session.ended) return;
    stopSpeech();
    dropMic();
    afterSubmit(session.submit(inp));
  };

  /** `speech`: the recogniser's result when the text was spoken in Japanese (confidence and n-best go to the engine) */
  const handleText = (raw: string, speech?: SttResult) => {
    const text = raw.trim();
    if (!text || busy) return;
    setInput('');
    setHeard(null);
    const kind = session.read(text, feedback.register !== 'casual');
    if (kind.kind === 'ja') run(speech ? { text: kind.text, mode: 'speech_ja', confidence: speech.confidence, alternatives: speech.alternatives } : { text: kind.text, mode: 'typed_ja' });
    else if (kind.kind === 'romaji') run({ text: kind.text, kana: kind.kana, mode: 'typed_romaji' });
    else {
      // the on-screen keyboard goes: there is nothing to type while the card is open, and it needs the room
      if (rootRef.current?.dataset.kb) document.getElementById('say')?.blur();
      setHint(null);
      setAssist({ l1Text: kind.text, translation: kind.translation });
      if (kind.translation) {
        const line = resolveLine({ ja: kind.translation.ja, en: '', ar: '' }, LEXICON, kind.translation.vars);
        // the preview is on screen now: typing it instead of sending it is a copy of a translation (class T, §3.2)
        session.noteShown('translations', line.written);
        void tts.speak(line.plain, { rate: 0.9 });
      }
    }
  };

  /** Spoken Japanese by confidence (§12.4): >= 0.75 goes straight in, 0.45-0.75 asks "I heard ...", below that no turn is used and no fallback counted. */
  const handleSpeech = (r: SttResult) => {
    const bucket = confidenceBucket(r.confidence, BALANCE.speech);
    if (bucket === 'direct') {
      lowStreak.current = 0;
      handleText(r.text, r);
      return;
    }
    setInput('');
    // only a line the recogniser could not use counts toward "Type it instead?"; one it half-heard is the learner's to confirm
    if (bucket === 'confirm') {
      setHeard(r);
      return;
    }
    offerTyping(r.text, true);
  };

  /** Counts a spoken line that was not taken; the third in a row moves the last thing heard to the keyboard (§12.2). */
  const offerTyping = (text: string, explain = false) => {
    if (++lowStreak.current < LOW_STREAK_MAX) {
      if (explain) setMic((m) => ({ ...m, msg: t('debrief.speechLow'), fix: false }));
      return;
    }
    setMic((m) => ({ ...m, msg: t('debrief.speechType'), fix: false }));
    setInput(text.trim());
    document.getElementById('say')?.focus();
  };

  const pick = (i: number) => {
    if (busy || submitting.current) return;
    stopSpeech();
    dropMic();
    afterSubmit(session.pickSuggestion(i));
  };

  // ---------- voice ----------
  const listen = (target: 'ja' | 'l1', onResult: (r: SttResult) => void) => {
    if (!stt.available()) {
      setMic((m) => ({ ...m, msg: t('audio.mic.err.unsupported'), fix: true }));
      return;
    }
    stopSpeech();
    const code = target === 'ja' ? TARGET_LOCALE : l1 === 'ar' ? 'ar-SA' : 'en-US';
    const s = stt.listen(code, (interim) => setInput(interim));
    micSession.current = s;
    setMic((m) => ({ ...m, listening: true, msg: t('c.mic.listening'), fix: false }));
    world?.setPlayerTalking(true);
    const mine = () => micSession.current === s; // a newer listen() replaced this one: its handlers own the UI now
    s.result
      .then((r) => {
        if (!mine()) return;
        setMic((m) => ({ ...m, listening: false, msg: undefined }));
        onResult(r);
      })
      .catch((e: unknown) => {
        if (!mine()) return;
        const id = explainSttError(e);
        const fix = id !== 'silent' && id !== 'cancelled' && id !== 'timeout' && id !== 'network';
        setSttErr(id);
        setMic((m) => ({ ...m, listening: false, msg: id === 'cancelled' ? undefined : t(sttErrorKey(id, currentUa(), touchDevice())), fix }));
        setInput('');
      })
      .finally(() => {
        if (!mine()) return;
        micSession.current = null;
        world?.setPlayerTalking(false);
      });
  };

  const toggleMic = () => {
    if (mic.listening) {
      micSession.current?.stop();
      return;
    }
    if (busy) return;
    setHeard(null);
    const lang = mic.lang;
    listen(lang, (r) => (lang === 'ja' ? handleSpeech(r) : handleText(r.text)));
  };

  const confirmHeard = () => {
    if (!heard) return;
    lowStreak.current = 0;
    handleText(heard.text, heard);
  };
  const editHeard = () => {
    if (!heard) return;
    lowStreak.current = 0;
    setInput(heard.text.trim());
    setHeard(null);
    document.getElementById('say')?.focus();
  };
  const retryHeard = () => {
    const last = heard;
    setHeard(null);
    if (last) offerTyping(last.text);
    if (!last || lowStreak.current < LOW_STREAK_MAX) toggleMic();
  };

  // ---------- helpers row ----------
  const lastChar = () => [...session.turns].reverse().find((x) => x.speaker === 'character' && x.kind !== 'fallback' && x.kind !== 'reaction') ?? session.turns[session.turns.length - 1];
  const replay = (slow: boolean) => {
    const turn = lastChar();
    if (!turn) return;
    stopSpeech();
    dropMic(); // the speaker would otherwise be heard as the player's answer
    void speak(turn.line.plain, { slow, talk: true });
  };
  const askHint = () => {
    if (busy) return;
    setHint(session.hint());
    force();
  };

  // ---------- finishing ----------
  /** Lines the debrief offers to keep: what the app wrote for the learner, and up to two corrected lines (§11.3 block 5). */
  const keepLines = (report: ReturnType<typeof evaluateSession>): KeepLine[] => {
    const pocket = (game.meta?.pocket ?? []).flatMap((id) => {
      const l = PACK.pockets[id]?.line;
      return l && !l.ja.includes('{') ? [{ id, written: l.ja.replace(/\|/g, '') }] : [];
    });
    const out: KeepLine[] = [];
    const add = (written: string, tokens: Token[], meaning: { en: string; ar: string }, assisted: boolean) => {
      const id = pocket.find((p) => p.written === written)?.id ?? `d:${written}`;
      if (!meaning.en && !meaning.ar) return; // the meaning is what stays on screen while the Japanese is hidden
      if (out.some((l) => l.id === id)) return;
      out.push({ id, written, tokens, plain: speakableText(tokens), ja: tokens.map((x) => x.s).join('|'), meaning, assisted });
    };
    for (const l of report.phrasesLearned) {
      // a tapped suggestion carries its meaning in the learner's language on the turn
      const said = l.en || l.ar ? null : session.turns.find((x) => x.speaker === 'learner' && x.line.written === l.written)?.l1Text;
      add(l.written, l.tokens, said ? { en: said, ar: said } : { en: l.en, ar: l.ar }, true);
    }
    for (const c of report.corrections.filter((x) => !x.soft).slice(0, 2)) {
      const ideal = session.turns.find((x) => x.id === c.turnId)?.ideal;
      if (ideal) add(c.better, segmentFree(c.better, LEXICON), { en: ideal.en, ar: ideal.ar }, false);
    }
    return out;
  };

  /**
   * Settles the conversation: the v1 bookkeeping first (it flushes), then `conversation_done` through the bridge so the debrief's
   * rows come from the derived events (the ledger), then the report shows (E10: leaving pays nothing, this pays once).
   */
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    stopSpeech();
    const report = evaluateSession(session, feedback);
    const facts0 = session.facts({ mode, prepared: game.prepared, feedback });
    const facts1 = game.friend ? completeFriendFacts(game.friend, facts0, session.stepsDone) : facts0;
    // the culture phrases the player said, judged with the engine's own turn normalisation (the reducer cannot read kanji)
    const facts = { ...facts1, cultureSaid: cultureSaidIn(PACK, facts1) };
    const turns = session.turns.map((x) => ({ id: x.id, speaker: x.speaker, written: x.line.written, en: x.line.en, ar: x.line.ar, assisted: x.assisted, tokens: x.line.tokens }));
    const data = useStore.getState().recordLoop({ scenarioId: scenario.id, report, turns });
    let derived = game.derived;
    try {
      // a gift is handed over first: the friend's reaction and affinity come before the talk is counted (§8.5)
      const gift = game.friend ? giftEventOf(game.friend, facts) : null;
      if (gift) derived = [...derived, ...dispatch(gift).derived];
      derived = [...derived, ...dispatch({ t: 'conversation_done', facts }).derived];
      // an accepted plan is today's pin on the friend's place (Phone > Map)
      if (chat && planAccepted(scenario.id, session.stepsDone)) dispatch(planFlagEvent(characterId, getGame().clock.dayIndex));
    } catch (e) {
      // the report still shows: the debrief just has no game rows
      console.error('conversation_done failed', e);
    }
    setDebrief({ forReport: data, facts, derived, purchases: game.purchases, keep: keepLines(report) });
    go('feedback');
    onClose();
  };

  const leave = () => {
    stopSpeech();
    onClose();
  };

  /** The X and the pause menu's Leave: a finished conversation is settled (its purchase is already paid), an open one asks first. */
  const requestLeave = () => {
    if (leaveAction(session.ended) === 'settle') finish();
    else setConfirmLeave(true);
  };

  /** Which language the microphone listens for. */
  const voiceLang = (
    <button type="button" className="seg" onClick={() => setMic((m) => ({ ...m, lang: m.lang === 'ja' ? 'l1' : 'ja' }))} aria-label={t('c.mic.lang', { lang: mic.lang === 'ja' ? TARGET_OWN_NAME : l1 === 'ar' ? 'العربية' : 'English' })}>
      <span className={mic.lang === 'l1' ? 'on' : ''}>{l1 === 'ar' ? 'العربية' : 'English'}</span>
      <span className={mic.lang === 'ja' ? 'on' : ''}>{TARGET_OWN_NAME}</span>
    </button>
  );

  const shownTurns = session.turns.slice(0, visible);
  const lastTurn = session.turns[visible - 1];
  // Real mode never shows the chips (and never marks them shown: only the Hint text is, §11.2)
  // while a line written for the learner waits to be sent, it stands alone; one that could not be translated leaves the chips in sight
  const suggestions = !real && !busy && !assist?.translation && !heard && !session.ended ? session.suggestions() : [];
  const needsHelp = lastTurn?.speaker === 'character' && lastTurn.needsHelp;
  const prog = session.progress();
  const assistLine = assist?.translation ? resolveLine({ ja: assist.translation.ja, en: '', ar: '' }, LEXICON, assist.translation.vars) : null;
  /** what that line says, in the learner's words: only when it is not just what they said */
  const assistMeaning = assist?.translation?.meaning?.[lang === 'ar' ? 'ar' : 'en'];

  const tapWord = (token: Token, example?: { ja: string; en: string; ar: string }) => openWord({ token, source: 'conversation', example });

  const turnTranslation = (turn: Turn) => (lang === 'ar' ? turn.line.ar : turn.line.en);

  return (
    <div className={`convo${chat ? ' ph-chat' : ''}`} dir={dir} ref={rootRef} data-channel={chat ? 'chat' : 'world'}>
      <header className="convo-head glass-bar" ref={headRef}>
        <button className="icon-btn ghost" onClick={requestLeave} aria-label={t('c.leave')}>
          <Icon name="x" size={22} />
        </button>
        <div className="who">
          <Portrait spec={character.avatar} talking={speaking} size={42} />
          <div>
            <strong>
              {displayName(character, lang)}
              {real && <span className="dbf-tag">{t('debrief.realTag')}</span>}
            </strong>
            <small dir="auto">{chat ? t('phone.chatSub') : character.job[lang]}</small>
          </div>
        </div>
        {chat ? (
          <span />
        ) : (
          <button className="icon-btn ghost" onClick={() => { stopSpeech(); dropMic(); setPaused(true); world?.setPaused(true); }} aria-label={t('c.pause')}>
            <Icon name="pause" size={20} />
          </button>
        )}
        <div className="goals" aria-label={t('c.goals')} onWheel={sideWheel}>
          {scenario.steps.map((s) => {
            const done = session.stepsDone.has(s.id);
            return (
              <span key={s.id} className={`goal ${done ? 'done' : ''}`} dir="auto">
                <Icon name={done ? 'check' : 'target'} size={13} stroke={done ? 3 : 2} /> {s.text[lang]}
              </span>
            );
          })}
        </div>
      </header>
      {fitting && <FittingMirror spec={fitting} />}

      <section className="sheet convo-sheet" aria-live="polite" ref={sheetRef}>
        <div className="messages" ref={listRef}>
          {firstTalk && !chat && <VoiceHint where="convo" sttError={sttErr} />}
          {phase === 'intro' && (
            <div className="setup" dir="auto">
              <strong>{shownScenario(PACK, profile.age, scenario).title[lang]}</strong>
              <p>{shownScenario(PACK, profile.age, scenario).setup[lang]}</p>
            </div>
          )}
          {shownTurns.map((turn) => {
            const isChar = turn.speaker === 'character';
            // Listen first: a character's words stay hidden (and untranslated) until tapped
            const veiled = isChar && settings.listenFirst && !unveiled.has(turn.id);
            const trOpen = !veiled && (showTr || shown.has(turn.id));
            return (
              <div key={turn.id} className={`msg ${isChar ? 'char' : 'me'} ${turn.kind === 'fallback' ? 'fb' : ''}`}>
                {isChar && (
                  <span className="msg-av">
                    <Portrait spec={character.avatar} size={30} />
                  </span>
                )}
                <div className="bubble">
                  {veiled ? (
                    <button type="button" className="lf-veil" data-veil={turn.id} onClick={() => setUnveiled((u) => new Set(u).add(turn.id))}>
                      <Icon name="volume" size={16} /> {t('lf.tap')}
                    </button>
                  ) : (
                    <>
                      <JaText tokens={turn.line.tokens} furigana={settings.furigana} romaji={settings.romaji} size="lg" onTap={(tk) => tapWord(tk)} />
                      {turn.followUp && <JaText tokens={turn.followUp.tokens} furigana={settings.furigana} romaji={settings.romaji} size="lg" onTap={(tk) => tapWord(tk)} className="follow" />}
                    </>
                  )}
                  {isChar && trOpen && (
                    <div className="tr" dir="auto">
                      {turnTranslation(turn)}
                      {turn.followUp && <div>{lang === 'ar' ? turn.followUp.ar : turn.followUp.en}</div>}
                    </div>
                  )}
                  {isChar && quoted.current.has(turn.id) && <PriceChip amount={quoted.current.get(turn.id)!.amount} fare={quoted.current.get(turn.id)!.fare} />}
                  {!isChar && turn.assisted && turn.l1Text && (
                    <div className="tr" dir="auto">
                      {turn.l1Text}
                    </div>
                  )}
                  <div className="msg-meta">
                    {isChar && (
                      <>
                        <button className="mini" onClick={() => { stopSpeech(); dropMic(); void speak(turn.line.plain, { talk: true }); }} aria-label={t('c.replay')}>
                          <Icon name="volume" size={15} />
                        </button>
                        <button
                          className={`mini ${trOpen ? 'on' : ''}`}
                          disabled={veiled}
                          onClick={() => setShown((s) => { const n = new Set(s); n.has(turn.id) ? n.delete(turn.id) : n.add(turn.id); return n; })}
                          aria-label={t('c.translate')}
                          aria-pressed={trOpen}
                        >
                          <Icon name="language" size={15} />
                        </button>
                      </>
                    )}
                    {!isChar && turn.assisted && (
                      <span className="tag assisted">
                        <Icon name="sparkle" size={12} /> {t('c.assisted')}
                      </span>
                    )}
                    {!isChar && !turn.matched && <span className="tag miss">{t('c.misheard')}</span>}
                  </div>
                </div>
              </div>
            );
          })}
          {typing && (
            <div className="msg char">
              <span className="msg-av">
                <Portrait spec={character.avatar} size={30} />
              </span>
              <div className="bubble typing" aria-label="…">
                <i />
                <i />
                <i />
              </div>
            </div>
          )}

          {assist && (
            <div className="assist">
              <div className="assist-said" dir="auto">
                <small>{t('c.assist.said')}</small>
                <span>{assist.l1Text}</span>
              </div>
              {assistLine ? (
                <>
                  <small className="assist-label">{t(assistMeaning && !assist.translation!.exact ? 'c.assist.closest' : 'c.assist.title')}</small>
                  <JaText tokens={assistLine.tokens} furigana={settings.furigana} romaji={settings.romaji || profile.level === 'A1'} size="xl" onTap={(tk) => tapWord(tk)} />
                  {assistMeaning && (
                    <p className="assist-means" dir="auto">
                      {assistMeaning}
                    </p>
                  )}
                  <p className="muted small assist-note">{t('c.assist.note')}</p>
                  {assist.heard && (
                    <p className={`heard ${assist.heard.score > 0.7 ? 'good' : ''}`} dir="auto">
                      {t('c.mic.heard', { text: assist.heard.text })} · {t('c.mic.match', { n: Math.round(assist.heard.score * 100) })}
                    </p>
                  )}
                  <div className="assist-actions">
                    <button className="btn soft" onClick={() => void tts.speak(assistLine.plain, { rate: 0.85 })}>
                      <Icon name="volume" size={18} /> <span className="assist-word">{t('common.listen')}</span>
                    </button>
                    {stt.available() && (
                      <button
                        className={`btn soft ${mic.listening ? 'rec' : ''}`}
                        onClick={() => (mic.listening ? micSession.current?.stop() : listen('ja', (r) => setAssist((a) => (a ? { ...a, heard: { text: r.text, score: bestAlternativeScore(alternativesOf(r), assistLine.written) } } : a))))}
                      >
                        <Icon name="mic" size={18} /> {mic.listening ? t('c.mic.stop') : t('c.assist.sayIt')}
                      </button>
                    )}
                    <button
                      className="btn primary"
                      onClick={() => run({ text: assistLine.written, mode: 'assist', l1Text: assist.l1Text, translation: assist.translation! })}
                    >
                      {t('c.assist.send')} <Icon name={dir === 'rtl' ? 'chevL' : 'chevR'} size={18} />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="nomatch" dir="auto">
                    {t(real ? 'c.assist.nomatchReal' : 'c.assist.nomatch')}
                  </p>
                  <div className="assist-actions">
                    <button className="btn soft" onClick={() => setAssist(null)}>
                      {t('common.cancel')}
                    </button>
                  </div>
                </>
              )}
              {assistLine && (
                <button className="link-btn" onClick={() => setAssist(null)}>
                  {t('common.cancel')}
                </button>
              )}
            </div>
          )}

          {hint && !assist && (
            <div className="hint-card">
              <small>
                <Icon name="bulb" size={14} /> {t('c.hint')}
              </small>
              <JaText tokens={hint.tokens} furigana={settings.furigana} romaji={settings.romaji} size="lg" />
              <div className="tr" dir="auto">
                {lang === 'ar' ? hint.ar : hint.en}
              </div>
              <button className="btn primary sm" onClick={() => pick(0)}>
                <Icon name="send" size={16} /> {t('c.assist.send')}
              </button>
            </div>
          )}
          {heard && !assist && (
            <div className="assist dbf-heard">
              <div className="assist-said" dir="auto">
                <small>{t('debrief.heard')}</small>
                <span lang={TARGET_HTML_LANG}>{heard.text}</span>
              </div>
              <div className="assist-actions">
                <button className="btn primary" onClick={confirmHeard}>
                  {t('debrief.yes')}
                </button>
                <button className="btn soft" onClick={editHeard}>
                  {t('debrief.edit')}
                </button>
                <button className="btn soft" onClick={retryHeard}>
                  <Icon name="mic" size={16} /> {t('debrief.tryAgain')}
                </button>
              </div>
            </div>
          )}
          {needsHelp && !hint && !assist && !heard && <p className="stuck">{real ? t('debrief.stuckReal') : t('c.stuck')}</p>}
          {noVoice && <p className="stuck dim">{t('c.noJaVoice')}</p>}
        </div>

        {phase === 'ended' ? (
          <div className="done-card">
            <div className="done-badge">
              <Icon name="star" size={26} />
            </div>
            <div>
              {session.endedBy === 'unmatched' ? (
                <>
                  <strong dir="auto">{t('debrief.tryLater')}</strong>
                  <small dir="auto">{t('debrief.tryLaterSub')}</small>
                </>
              ) : (
                <>
                  <strong>{prog.done >= prog.total ? t('c.complete') : t('debrief.over')}</strong>
                  <small>{t('c.completeSub', { done: prog.done, total: prog.total })}</small>
                </>
              )}
            </div>
            {game.purchases.length > 0 && (
              <button className="btn soft sm" onClick={() => setReceiptOpen(true)}>
                <Icon name="receipt" size={16} /> {t('debrief.receipt')}
              </button>
            )}
            <button className="btn primary" onClick={finish}>
              {t('c.seeFeedback')} <Icon name={dir === 'rtl' ? 'chevL' : 'chevR'} size={18} />
            </button>
          </div>
        ) : (
          <div className="dock">
            {suggestions.length > 0 && (
              <div className="suggest" role="group" aria-label={t('c.suggestions')} onWheel={sideWheel}>
                {suggestions.map((sg, i) => (
                  <button key={i} className={`sg ${hint && i === 0 ? 'hinted' : ''}`} onClick={() => pick(i)}>
                    <JaText tokens={sg.tokens} furigana={false} romaji={false} size="md" />
                    <small dir="auto">{lang === 'ar' ? sg.ar : sg.en}</small>
                  </button>
                ))}
              </div>
            )}
            {!assist && (
            <div className="tools" onWheel={sideWheel}>
              {voiceLang}
              <button className="tool" onClick={askHint} disabled={busy}>
                <Icon name="bulb" size={17} /> {t('c.hint')}
              </button>
              <button className={`tool ${showTr ? 'on' : ''}`} onClick={() => setShowTr(!showTr)} aria-pressed={showTr}>
                <Icon name="language" size={17} /> {t('c.translate')}
              </button>
              {!chat && (
                <>
                  <button className="tool" onClick={() => replay(true)}>
                    <span className="x06">0.6×</span> {t('c.slow')}
                  </button>
                  <button className="tool" onClick={() => replay(false)}>
                    <Icon name="replay" size={17} /> {t('c.replay')}
                  </button>
                </>
              )}
            </div>
            )}
            <MannerRow manners={manners} armed={armed} onArm={armManner} disabled={busy} />
            <form
              className="inputbar"
              onSubmit={(e) => {
                e.preventDefault();
                handleText(input);
              }}
            >
              <button type="button" className={`mic ${mic.listening ? 'rec' : ''}`} onClick={toggleMic} aria-label={mic.listening ? t('c.mic.stop') : t('c.mic')} aria-pressed={mic.listening}>
                <Icon name="mic" size={22} />
              </button>
              <input
                id="say"
                className="say"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('c.placeholder')}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                disabled={paused}
              />
              <button type="submit" className="send" disabled={!input.trim() || busy} aria-label={t('c.assist.send')}>
                <Icon name="send" size={20} />
              </button>
            </form>
            <div className={`mic-row ${mic.fix || (!mic.msg && !stt.available()) ? 'has-fix' : ''} ${mic.msg || !stt.available() ? '' : 'plain'} ${assist ? 'alone' : ''}`}>
              {voiceLang}
              {(mic.msg || !stt.available()) && <small className="mic-msg" dir="auto">{mic.msg ?? t('audio.mic.err.unsupported')}</small>}
              {(mic.fix || (!mic.msg && !stt.available())) && (
                <button type="button" className="mic-fix" onClick={() => { requestAudioCheckFocus(); go('settings'); }}>
                  {t('audio.mic.checkBtn')}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {receiptOpen && game.purchases.length > 0 && <ReceiptSheet receipt={game.purchases[game.purchases.length - 1].receipt} onClose={() => setReceiptOpen(false)} />}
      {paused && (
        <div className="scrim center" role="dialog" aria-modal="true">
          <div className="modal">
            <h3>{t('c.paused')}</h3>
            <button className="btn primary wide" onClick={() => { setPaused(false); world?.setPaused(false); }}>
              <Icon name="play" size={18} /> {t('c.resume')}
            </button>
            <button className="btn soft wide" onClick={() => { world?.setPaused(false); setPaused(false); requestLeave(); }}>
              {t('c.leave')}
            </button>
          </div>
        </div>
      )}
      {confirmLeave && (
        <div className="scrim center" role="alertdialog" aria-modal="true">
          <div className="modal">
            <p dir="auto">{t('c.leaveAsk')}</p>
            <div className="row">
              <button className="btn soft" onClick={() => setConfirmLeave(false)}>
                {t('common.stay')}
              </button>
              <button className="btn danger" onClick={leave}>
                {t('common.leave')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
