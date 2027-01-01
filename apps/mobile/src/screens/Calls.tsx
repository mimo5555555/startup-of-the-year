// AI video calls: pick who to call (a friend of the city, or the host who interviews), what about and how simply they should speak; then a
// video call with an AI character who answers in the language being learned, reacts to what the learner says and builds the next turn on
// it (the server: api/call.ts); then a summary: what went well, the corrections, the words to keep, and what the character will remember
// next time. The character's face is the app's portrait with a mood; their voice is the device's; the learner speaks or types, or taps
// one of the suggestions. The camera, when the learner turns it on, only shows them to themselves.
import { useEffect, useMemo, useRef, useState } from 'react';
import { explainSttError, type SttSession } from '@lw/engine';
import { hasCyrillic, ruToLatin } from '@lw/core';
import type { CallFeedback, CallLevel, CallLine, CallMode, CallReply } from '../../../../api/_lib/callcore';
import { Icon } from '../components/Icon';
import { JaText } from '../components/JaText';
import { Portrait } from '../components/Portrait';
import { useT } from '../hooks';
import type { StringKey } from '../i18n';
import { useStore } from '../store';
import { useUi } from '../ui';
import { useGameState } from '../game/hooks';
import { blip, deviceTts, stt } from '../services';
import { sideWheel } from '../sideRow';
import { useKeyboardRoom } from '../keyboard';
import { IS_JAPANESE, IS_RUSSIAN, TARGET_HTML_LANG, TARGET_LOCALE } from '../target';
import { currentUa, sttErrorKey, touchDevice } from '../voiceHelp';
import { callStatus, callTurn, type CallError, type CallStatus } from '../calls/callClient';
import { CALL_LEVEL_IDS, callTokens, callWords, callXp, callsAllowed, topicsFor, turnRequest } from '../calls/callLogic';
import { callPartners, HOST_ID, type PartnerView } from '../calls/partners';
import { useCalls } from '../calls/callStore';
import { GuideNote } from '../guide/GuideNote';
import { useShared } from '../net/shared';

interface CallPlan {
  partner: PartnerView;
  mode: CallMode;
  topic: string;
  level: CallLevel;
}

interface CallResult {
  plan: CallPlan;
  seconds: number;
  learnerTurns: number;
  replies: CallReply[];
  corrections: CallFeedback[];
  summary: CallReply['summary'];
  xp: number;
}

export function Calls() {
  const [plan, setPlan] = useState<CallPlan | null>(null);
  const [result, setResult] = useState<CallResult | null>(null);
  /** the last call's choices: the setup opens on them again */
  const [last, setLast] = useState<CallPlan | null>(null);
  const [n, setN] = useState(0);
  if (result)
    return (
      <CallSummary
        result={result}
        onAgain={() => {
          setResult(null);
          setPlan(result.plan);
          setN((x) => x + 1);
        }}
        onDone={() => setResult(null)}
      />
    );
  if (plan)
    return (
      <CallRoom
        key={n}
        plan={plan}
        onEnd={(r) => {
          setPlan(null);
          setLast(r.plan);
          setResult(r);
        }}
      />
    );
  return <CallSetup onStart={setPlan} initial={last} />;
}

// ---------------------------------------------------------------------------------------------------------------
// Who, what, how
// ---------------------------------------------------------------------------------------------------------------

function CallSetup({ onStart, initial }: { onStart(p: CallPlan): void; initial: CallPlan | null }) {
  const { t, lang, dir } = useT();
  const go = useStore((s) => s.go);
  const profile = useStore((s) => s.profile);
  const chapter = useGameState().chapter.n;
  const partners = useMemo(() => callPartners(chapter), [chapter]);
  const memory = useCalls((s) => s.memory);
  const forget = useCalls((s) => s.forget);
  const [status, setStatus] = useState<CallStatus>('loading');
  useEffect(() => {
    let live = true;
    void callStatus().then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, []);
  const [mode, setMode] = useState<CallMode>(initial?.mode ?? 'chat');
  const [partnerId, setPartnerId] = useState<string>(() => {
    const pending = useCalls.getState().pending;
    useCalls.getState().setPending(null);
    if (pending && partners.some((p) => p.id === pending)) return pending;
    return initial && partners.some((p) => p.id === initial.partner.id) ? initial.partner.id : partners[0]!.id;
  });
  const [topic, setTopic] = useState(initial?.topic ?? 'intro');
  const [level, setLevel] = useState<CallLevel>(initial?.level ?? profile?.level ?? 'A1');
  const allowed = callsAllowed(profile?.age);
  // an interview is the host's: a friend chats
  const shown = mode === 'interview' ? partners.filter((p) => p.id === HOST_ID) : partners;
  const partner = shown.find((p) => p.id === partnerId) ?? shown[0]!;
  const topics = topicsFor(mode);
  const topicNow = topics.includes(topic) ? topic : topics[0]!;
  const remembered = memory[partner.id]?.length ?? 0;
  const ready = status === 'on' && allowed;
  const note = !allowed ? t('call.kids') : status === 'loading' ? t('call.loading') : status === 'off' ? t('call.off') : status === 'offline' ? t('call.offline') : null;

  return (
    <div className="panel calls" dir={dir} data-screen="calls">
      <header className="panel-head">
        <button className="icon-btn ghost" onClick={() => go('world')} aria-label={t('common.close')}>
          <Icon name={dir === 'rtl' ? 'chevR' : 'chevL'} size={22} />
        </button>
        <h1>{t('call.title')}</h1>
        <span />
      </header>
      <div className="panel-body">
        <GuideNote screen="calls" />
        <p className="muted" dir="auto">
          {t('call.intro')}
        </p>
        <div className="call-modes" role="tablist">
          {(['chat', 'interview'] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={`choice ${mode === m ? 'on' : ''}`} data-mode={m} onClick={() => (setMode(m), blip('tap'))}>
              {t(`call.mode.${m}`)}
            </button>
          ))}
        </div>

        <h2 className="call-h">{t('call.who')}</h2>
        <div className="call-partners">
          {shown.map((p) => (
            <button key={p.id} className={`call-partner ${p.id === partner.id ? 'on' : ''}`} data-partner={p.id} onClick={() => (setPartnerId(p.id), blip('tap'))}>
              <Portrait spec={p.avatar} size={52} />
              <span className="grow">
                <strong dir="auto">{p.name[lang]}</strong>
                <small className="muted" dir="auto">
                  {p.job[lang]}
                </small>
              </span>
              {/* not a person: said in words on every partner (docs/SHARED_WORLD.md) */}
              <span className="call-ai-tag">{t('call.ai')}</span>
            </button>
          ))}
        </div>
        <div className="call-ai-note">
          <p dir="auto">{t('sw.ai.note')}</p>
          <button
            className="btn soft"
            data-sw-from-calls
            onClick={() => {
              go('world');
              useShared.getState().openSheet(true);
            }}
          >
            <Icon name="people" size={18} /> {t('sw.ai.friend')}
          </button>
        </div>
        {remembered > 0 && (
          <p className="call-memory small" dir="auto" data-memory={remembered}>
            {t('call.memory', { name: partner.name[lang], n: remembered })}{' '}
            <button className="link-btn" onClick={() => forget(partner.id)}>
              {t('call.forget')}
            </button>
          </p>
        )}

        <h2 className="call-h">{t(mode === 'chat' ? 'call.subject' : 'call.interview')}</h2>
        <div className="chips wrap">
          {topics.map((id) => (
            <button key={id} className={`chip ${id === topicNow ? 'on' : ''}`} data-topic={id} onClick={() => (setTopic(id), blip('tap'))}>
              {t(`call.t.${id}` as StringKey)}
            </button>
          ))}
        </div>

        <h2 className="call-h">{t('call.level')}</h2>
        <div className="chips wrap">
          {CALL_LEVEL_IDS.map((l) => (
            <button key={l} className={`chip ${l === level ? 'on' : ''}`} data-level={l} onClick={() => (setLevel(l), blip('tap'))}>
              {t(`call.lvl.${l}` as StringKey)} <bdi dir="ltr">{l}</bdi>
            </button>
          ))}
        </div>

        <p className="muted small call-privacy" dir="auto">
          {t('call.privacy')}
        </p>
        {note && (
          <p className="call-note" dir="auto" data-call-status={allowed ? status : 'kids'}>
            {note}
          </p>
        )}
        <button className="btn primary big call-start" data-act="start-call" disabled={!ready} onClick={() => onStart({ partner, mode, topic: topicNow, level })}>
          <Icon name="video" size={20} /> {t('call.start')}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The call
// ---------------------------------------------------------------------------------------------------------------

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const errorKey: Record<CallError, StringKey> = {
  off: 'call.err.off',
  busy: 'call.err.busy',
  offline: 'call.err.offline',
  model: 'call.err.model',
  refused: 'call.err.refused',
  timeout: 'call.err.timeout',
};

function CallRoom({ plan, onEnd }: { plan: CallPlan; onEnd(r: CallResult): void }) {
  const { t, lang, dir } = useT();
  const profile = useStore((s) => s.profile);
  const settings = useStore((s) => s.settings);
  const addXp = useStore((s) => s.addXp);
  const openWord = useUi((s) => s.openWord);
  const memories = useCalls((s) => s.memory);
  const memory = memories[plan.partner.id] ?? [];
  const { partner } = plan;
  const name = partner.name[lang];

  const [history, setHistory] = useState<CallLine[]>([]);
  const [replies, setReplies] = useState<CallReply[]>([]);
  /** the correction of each thing the learner said, by its index in the history */
  const [fixes, setFixes] = useState<Record<number, CallFeedback>>({});
  const [waiting, setWaiting] = useState(true);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<CallError | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [micMsg, setMicMsg] = useState<string | null>(null);
  const [showTr, setShowTr] = useState(settings.autoTranslate);
  const [showLog, setShowLog] = useState(false);
  const [camera, setCamera] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const started = useRef(Date.now());
  const room = useRef<HTMLDivElement>(null);
  useKeyboardRoom(room);
  const mic = useRef<SttSession | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const live = useRef(true);
  /** the turn to send again after an error */
  const retry = useRef<(() => void) | null>(null);
  /** the learner hung up while the character's answer was on its way: the goodbye follows it */
  const hangAfter = useRef(false);

  const last = replies.at(-1) ?? null;
  const myTurns = history.filter((h) => h.who === 'me').length;

  useEffect(() => {
    const id = setInterval(() => setSeconds(Math.round((Date.now() - started.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const speak = async (text: string, slow = false) => {
    if (!text) return;
    setSpeaking(true);
    try {
      await deviceTts.speak(text, { voice: partner.voice, rate: slow ? 0.7 : 1 });
    } finally {
      if (live.current) setSpeaking(false);
    }
  };

  const finish = (reply: CallReply | null, hist: CallLine[], reps: CallReply[], fx: Record<number, CallFeedback>) => {
    const turns = hist.filter((h) => h.who === 'me').length;
    const xp = callXp(turns);
    if (xp > 0) addXp(xp);
    const calls = useCalls.getState();
    if (reply?.summary?.remember.length) calls.remember(partner.id, reply.summary.remember);
    const secs = Math.round((Date.now() - started.current) / 1000);
    calls.record({ partner: partner.id, topic: plan.topic, at: new Date().toISOString(), seconds: secs, turns });
    onEnd({ plan, seconds: secs, learnerTurns: turns, replies: reps, corrections: Object.values(fx), summary: reply?.summary ?? null, xp });
  };

  /** ask for the character's next turn after `hist` (or the goodbye) */
  const ask = async (hist: CallLine[], end = false) => {
    setWaiting(true);
    setError(null);
    const r = await callTurn(turnRequest({ ui: lang, level: plan.level, topic: plan.topic, partner, profile, memory, history: hist, end }));
    if (!live.current) return;
    setWaiting(false);
    if ('error' in r) {
      if (end || hangAfter.current) {
        // the line broke while saying goodbye: the call still ends, with what the app has
        finish(null, hist, replies, fixes);
        return;
      }
      setError(r.error);
      retry.current = () => void ask(hist, end);
      return;
    }
    const reply = r.reply;
    const nextHist: CallLine[] = [...hist, { who: 'ai', text: reply.reply }];
    const nextReps = [...replies, reply];
    const meIdx = hist.length - 1;
    const nextFix = reply.feedback && hist.at(-1)?.who === 'me' ? { ...fixes, [meIdx]: reply.feedback } : fixes;
    setHistory(nextHist);
    setReplies(nextReps);
    setFixes(nextFix);
    blip('tap');
    if (hangAfter.current && !end && !reply.ended) {
      hangAfter.current = false;
      void ask(nextHist, true);
      return;
    }
    if (settings.autoSpeak) await speak(reply.reply);
    if (!live.current) return;
    if (reply.ended || end) {
      setEnding(true);
      finish(reply, nextHist, nextReps, nextFix);
    }
  };

  useEffect(() => {
    void ask([]);
    return () => {
      live.current = false;
      deviceTts.cancel();
      mic.current?.abort();
      stream.current?.getTracks().forEach((tr) => tr.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = (text: string) => {
    const s = text.trim();
    if (!s || waiting || ending) return;
    deviceTts.cancel();
    setInput('');
    setMicMsg(null);
    const hist: CallLine[] = [...history, { who: 'me', text: s.slice(0, 400) }];
    setHistory(hist);
    void ask(hist);
  };

  const hangUp = () => {
    if (ending) return;
    deviceTts.cancel();
    mic.current?.abort();
    setEnding(true);
    blip('tap');
    // nothing said yet, or the line is down: the call just ends
    if (!history.length || error) {
      finish(null, history, replies, fixes);
      return;
    }
    // an answer is on its way: the goodbye is asked for once it is here
    if (waiting) {
      hangAfter.current = true;
      return;
    }
    void ask(history, true);
  };

  const toggleMic = () => {
    if (listening) {
      mic.current?.stop();
      return;
    }
    if (!stt.available()) {
      setMicMsg(t('audio.mic.err.unsupported'));
      return;
    }
    deviceTts.cancel();
    const s = stt.listen(TARGET_LOCALE, (interim) => setInput(interim));
    mic.current = s;
    setListening(true);
    setMicMsg(null);
    s.result
      .then((r) => {
        if (mic.current !== s) return;
        send(r.text);
      })
      .catch((e: unknown) => {
        if (mic.current !== s) return;
        const id = explainSttError(e);
        if (id !== 'cancelled') setMicMsg(t(sttErrorKey(id, currentUa(), touchDevice())));
      })
      .finally(() => {
        if (mic.current !== s) return;
        mic.current = null;
        if (live.current) setListening(false);
      });
  };

  const toggleCamera = async () => {
    if (camera) {
      stream.current?.getTracks().forEach((tr) => tr.stop());
      stream.current = null;
      setCamera(false);
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (!live.current) return s.getTracks().forEach((tr) => tr.stop());
      stream.current = s;
      setCamera(true);
      requestAnimationFrame(() => {
        if (video.current) video.current.srcObject = s;
      });
    } catch {
      setCamera(false);
    }
  };

  const tokens = useMemo(() => (last ? callTokens(last.reply, last.glossary) : []), [last]);
  const lastMine = [...history].reverse().find((h) => h.who === 'me');
  const lastMineIdx = lastMine ? history.lastIndexOf(lastMine) : -1;
  const fix = lastMineIdx >= 0 ? fixes[lastMineIdx] : undefined;
  const mood = waiting ? 'thinking' : (last?.mood ?? 'happy');
  const status = ending ? t('call.ending') : waiting ? t(replies.length ? 'call.thinking' : 'call.connecting', { name }) : null;

  return (
    <div className="call-room" ref={room} dir={dir} data-screen="call" data-call-waiting={waiting ? 1 : 0}>
      <div className="call-video">
        <header className="call-top">
          <span className="call-name" dir="auto">
            {name}
          </span>
          <span className="call-ai">{t('call.ai')}</span>
          <bdi className="call-timer" dir="ltr">
            {clock(seconds)}
          </bdi>
        </header>
        <div className={`call-face ${speaking ? 'speaking' : ''} ${waiting ? 'waiting' : ''}`} data-mood={mood}>
          <Portrait spec={partner.avatar} size={220} talking={speaking} mood={mood} />
        </div>
        <div className="call-self" aria-hidden={!camera}>
          {camera ? <video ref={video} autoPlay muted playsInline /> : profile ? <Portrait spec={profile.avatar} size={64} /> : null}
        </div>
        {status && (
          <div className="call-status" dir="auto">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>{' '}
            {status}
          </div>
        )}
      </div>

      <div className="call-captions">
        {last && (
          <div className="call-line" data-who="ai">
            <JaText tokens={tokens} furigana={settings.furigana} romaji={settings.romaji} size="md" onTap={(tk) => openWord({ token: tk, source: 'conversation' })} />
            {IS_JAPANESE && settings.furigana && last.reading && (
              <p className="call-reading" lang="ja" dir="ltr">
                {last.reading}
              </p>
            )}
            {showTr && last.translation && (
              <p className="call-tr" dir="auto">
                {last.translation}
              </p>
            )}
            <div className="call-line-acts">
              <button className="chip" data-act="replay" onClick={() => void speak(last.reply)}>
                <Icon name="replay" size={16} /> {t('call.replay')}
              </button>
              <button className="chip" data-act="slow" onClick={() => void speak(last.reply, true)}>
                <Icon name="volume" size={16} /> {t('call.slow')}
              </button>
              <button className={`chip ${showTr ? 'on' : ''}`} data-act="translate" onClick={() => setShowTr((v) => !v)}>
                <Icon name="language" size={16} /> {t('call.translate')}
              </button>
            </div>
          </div>
        )}
        {lastMine && (
          <div className="call-line mine" data-who="me">
            <small className="muted">{t('call.you')}</small>
            <p lang={TARGET_HTML_LANG} dir="auto">
              {lastMine.text}
            </p>
            {fix && (
              <div className="call-fix" data-call-fix>
                <span>{t('call.better')}</span>{' '}
                <strong lang={TARGET_HTML_LANG} dir="auto">
                  {fix.better}
                </strong>
                {IS_RUSSIAN && hasCyrillic(fix.better) && (
                  <small className="muted" dir="ltr">
                    {' '}
                    {ruToLatin(fix.better)}
                  </small>
                )}
                {fix.note && (
                  <p className="small" dir="auto">
                    {fix.note}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
        {error && (
          <div className="call-error" role="alert" dir="auto" data-call-error={error}>
            {t(errorKey[error], { name })}{' '}
            <button className="btn soft" data-act="retry" onClick={() => retry.current?.()}>
              {t('call.retry')}
            </button>
          </div>
        )}
      </div>

      {!waiting && !ending && last && last.suggestions.length > 0 && (
        <div className="call-suggest" onWheel={sideWheel}>
          {last.suggestions.map((s, i) => (
            <button key={i} className="sg call-sg" data-sg={i} onClick={() => send(s.text)}>
              <span lang={TARGET_HTML_LANG} dir="auto">
                {s.text}
              </span>
              <small className="muted" dir="auto">
                {s.meaning}
              </small>
            </button>
          ))}
        </div>
      )}

      <div className="call-controls">
        {micMsg && (
          <p className="call-mic-msg small" dir="auto">
            {micMsg}
          </p>
        )}
        <form
          className="call-say"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <button type="button" className={`icon-btn mic ${listening ? 'on' : ''}`} data-act="mic" aria-label={listening ? t('call.listening') : t('call.mic')} onClick={toggleMic} disabled={waiting || ending}>
            <Icon name="mic" size={22} />
          </button>
          <input id="call-say" value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? t('call.listening') : t('call.say')} lang={TARGET_HTML_LANG} dir="auto" maxLength={400} autoComplete="off" />
          <button type="submit" className="icon-btn send" data-act="send" aria-label={t('call.send')} disabled={!input.trim() || waiting || ending}>
            <Icon name="send" size={20} />
          </button>
        </form>
        <div className="call-buttons">
          <button className={`chip ${showLog ? 'on' : ''}`} data-act="transcript" onClick={() => setShowLog((v) => !v)}>
            <Icon name="book" size={16} /> {t('call.transcript')}
          </button>
          <button className={`chip ${camera ? 'on' : ''}`} data-act="camera" onClick={() => void toggleCamera()} title={t('call.cameraNote')}>
            <Icon name="video" size={16} /> {t('call.camera')}
          </button>
          <button className="btn danger call-end" data-act="end-call" onClick={hangUp} disabled={ending}>
            <Icon name="hangup" size={20} /> {t('call.end')}
          </button>
        </div>
      </div>

      {showLog && (
        <div className="call-log" data-call-log>
          {history.map((h, i) => (
            <p key={i} className={h.who === 'me' ? 'mine' : ''} lang={TARGET_HTML_LANG} dir="auto">
              <small className="muted">{h.who === 'me' ? t('call.you') : name}</small> {h.text}
            </p>
          ))}
          <small className="muted">{myTurns > 0 ? `${myTurns}` : ''}</small>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// After the call
// ---------------------------------------------------------------------------------------------------------------

function CallSummary({ result, onAgain, onDone }: { result: CallResult; onAgain(): void; onDone(): void }) {
  const { t, lang, dir } = useT();
  const go = useStore((s) => s.go);
  const vocab = useStore((s) => s.vocab);
  const saveWord = useStore((s) => s.saveWord);
  const name = result.plan.partner.name[lang];
  const words = useMemo(() => callWords(result.replies), [result.replies]);
  const saved = new Set(vocab.map((v) => v.s.toLocaleLowerCase()));
  const sum = result.summary;
  return (
    <div className="panel calls call-summary" dir={dir} data-screen="call-summary">
      <header className="panel-head">
        <button className="icon-btn ghost" onClick={() => (onDone(), go('world'))} aria-label={t('common.close')}>
          <Icon name={dir === 'rtl' ? 'chevR' : 'chevL'} size={22} />
        </button>
        <h1 dir="auto">{t('call.sum.title', { name })}</h1>
        <span />
      </header>
      <div className="panel-body">
        <section className="card call-sum-head">
          <Portrait spec={result.plan.partner.avatar} size={64} mood="happy" />
          <div className="grow">
            <strong>{t(`call.t.${result.plan.topic}` as StringKey)}</strong>
            <small className="muted" dir="auto">
              {t('call.sum.time', { m: Math.max(1, Math.round(result.seconds / 60)), n: result.learnerTurns })}
            </small>
          </div>
          {result.xp > 0 && <span className="pill">{t('call.sum.xp', { n: result.xp })}</span>}
        </section>

        {sum?.praise && (
          <section className="card" data-call-praise>
            <h2 className="call-h">{t('call.sum.good')}</h2>
            <p dir="auto">{sum.praise}</p>
          </section>
        )}
        {!!sum?.tips.length && (
          <section className="card">
            <h2 className="call-h">{t('call.sum.tips')}</h2>
            <ul>
              {sum.tips.map((x, i) => (
                <li key={i} dir="auto">
                  {x}
                </li>
              ))}
            </ul>
          </section>
        )}
        {result.corrections.length > 0 && (
          <section className="card">
            <h2 className="call-h">{t('call.sum.fixes')}</h2>
            <ul className="call-fixes">
              {result.corrections.map((f, i) => (
                <li key={i}>
                  <s lang={TARGET_HTML_LANG} dir="auto">
                    {f.said}
                  </s>{' '}
                  {dir === 'rtl' ? '←' : '→'}{' '}
                  <strong lang={TARGET_HTML_LANG} dir="auto">
                    {f.better}
                  </strong>
                  {f.note && (
                    <small className="muted" dir="auto">
                      {' '}
                      {f.note}
                    </small>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {words.length > 0 && (
          <section className="card">
            <h2 className="call-h">{t('call.sum.words')}</h2>
            <ul className="call-words">
              {words.map((w) => {
                const has = saved.has(w.word.toLocaleLowerCase());
                return (
                  <li key={w.word}>
                    <span className="grow">
                      <strong lang={TARGET_HTML_LANG}>{w.word}</strong>
                      {IS_RUSSIAN && hasCyrillic(w.word) && <small className="muted"> {ruToLatin(w.word)}</small>}
                      <small className="muted" dir="auto">
                        {' '}
                        {w.meaning}
                      </small>
                    </span>
                    <button
                      className="chip"
                      data-save={w.word}
                      disabled={has}
                      onClick={() => saveWord({ kind: /\s/.test(w.word) ? 'phrase' : 'word', s: w.word, rom: IS_RUSSIAN ? ruToLatin(w.word) : '', meaning: { [lang]: w.meaning }, source: 'conversation' })}
                    >
                      {has ? t('call.sum.saved') : t('call.sum.save')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {!!sum?.remember.length && (
          <section className="card">
            <h2 className="call-h">{t('call.sum.remember', { name })}</h2>
            <ul className="muted small">
              {sum.remember.map((x, i) => (
                <li key={i} dir="ltr">
                  {x}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="panel-foot">
        <button className="btn soft" data-act="call-again" onClick={onAgain}>
          <Icon name="video" size={18} /> {t('call.again')}
        </button>
        <button className="btn primary" data-act="call-done" onClick={onDone}>
          {t('call.done')}
        </button>
      </div>
    </div>
  );
}
