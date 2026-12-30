// Talking with friends in a shared world, over the street (docs/SHARED_WORLD.md): the row on the HUD (who is here, the chat, the microphone),
// the chat itself, which leaves the street in sight, and the newest lines for a few seconds while it is closed. In solo play there is only
// the button that invites a friend.
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { CHAT_MAX, type ChatLine } from '../../../../api/_lib/worldproto';
import { useT } from '../hooks';
import { meaningOf, quickPhrases } from '../net/quickPhrases';
import { useShared } from '../net/shared';
import { useStore } from '../store';
import { TARGET } from '../target';
import { Icon } from './Icon';
import { ERROR, MIC, SharedChip, STATUS } from './SharedWorld';

/** how long a new line stays on the street while the chat is closed, and how many at once */
const NEWS_MS = 7000;
const NEWS_MAX = 3;

/** a mouse and a keyboard: the box to write in is ready at once (on a phone the keyboard waits for a tap on it, or it would hide the chat) */
const hasKeyboard = () => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/** what was being written when the chat was closed: still there when it opens again */
let draft = '';

/** On the HUD in solo play: a friend can be invited (the menu has the same entry). */
export function InviteButton() {
  const { t } = useT();
  const solo = useShared((s) => s.status === 'off');
  const openSheet = useShared((s) => s.openSheet);
  if (!solo) return null;
  return (
    <button className="chip glass sw-invite-btn" data-sw-invite onClick={() => openSheet(true)} aria-label={t('sw.inviteBtn')} title={t('sw.inviteBtn')}>
      <Icon name="addPerson" size={18} />
      <span className="sw-word">{t('sw.inviteBtn')}</span>
    </button>
  );
}

/** On the HUD (and in a home) while in a shared world. */
export function SharedBar() {
  const on = useShared((s) => s.status !== 'off');
  if (!on) return null;
  return (
    <div className="sw-bar">
      <SharedChip />
      <ChatButton />
      <MicButton />
    </div>
  );
}

function ChatButton() {
  const { t } = useT();
  const unread = useShared((s) => s.unread);
  const open = useShared((s) => s.chatOpen);
  const openChat = useShared((s) => s.openChat);
  const label = unread > 0 && !open ? t('sw.chatNew', { n: unread }) : t('sw.chat');
  return (
    <button className={`chip glass sw-act ${open ? 'on' : ''}`} data-sw-chat onClick={() => openChat(!open)} aria-expanded={open} aria-label={label} title={t('sw.chat')}>
      <Icon name="message" size={20} />
      <span className="sw-word">{t('sw.chat')}</span>
      <kbd className="sw-key">T</kbd>
      {unread > 0 && !open && <span className="dot-badge">{unread}</span>}
    </button>
  );
}

/** Voice from the street: the first press turns it on (the browser asks for the microphone), then it mutes and unmutes. */
function MicButton() {
  const { t } = useT();
  const mic = useShared((s) => s.mic);
  const level = useShared((s) => s.level);
  const connected = useShared((s) => s.status === 'connected');
  const voiceOn = useShared((s) => s.voiceOn);
  const mute = useShared((s) => s.mute);
  const say = useStore((s) => s.say);
  const on = mic === 'on' || mic === 'muted';
  const label = mic === 'on' ? t('sw.mute') : mic === 'muted' ? t('sw.unmute') : t('sw.voiceOn');
  const press = async () => {
    if (on) return mute(mic === 'on');
    await voiceOn();
    const now = useShared.getState().mic;
    if (now === 'on') say(t('sw.voiceNear'), 'good');
    else if (now !== 'off') say(t(MIC[now]));
  };
  return (
    <button
      className={`chip glass sw-act sw-mic-btn ${mic === 'on' ? 'on' : ''}`}
      data-sw-mic-btn={mic}
      disabled={mic === 'asking' || (!on && !connected)}
      onClick={() => void press()}
      aria-label={label}
      title={label}
      style={{ ['--lv' as string]: mic === 'on' ? Math.min(1, level).toFixed(2) : 0 }}
    >
      <Icon name={mic === 'on' ? 'mic' : 'micOff'} size={20} />
      <span className="sw-word">{mic === 'on' ? t('sw.voice') : mic === 'muted' ? t('sw.muted') : t('sw.voice')}</span>
    </button>
  );
}

/** The newest lines of the others on the street while the chat is closed; a tap opens it. */
export function SharedNews() {
  const { t, lang } = useT();
  const on = useShared((s) => s.status !== 'off');
  const open = useShared((s) => s.chatOpen);
  const openChat = useShared((s) => s.openChat);
  const [lines, setLines] = useState<ChatLine[]>([]);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = useShared.subscribe((now, before) => {
      const line = now.news;
      if (!line || line === before.news || line.pid === now.you || now.chatOpen) return;
      setLines((l) => [...l, line].slice(-NEWS_MAX));
      const timer = setTimeout(() => {
        timers.delete(timer);
        setLines((l) => l.filter((x) => x !== line));
      }, NEWS_MS);
      timers.add(timer);
    });
    return () => {
      stop();
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (open || !on) setLines([]);
  }, [open, on]);
  if (!on) return null;
  return (
    <div className="sw-news" role="log" aria-live="polite" aria-label={t('sw.chat')}>
      {lines.map((l) => (
        <button key={l.id} className="glass-card sw-news-line" onClick={() => openChat(true)}>
          <span className="sw-news-text">
            <b dir="auto">{l.name}</b>
            <span dir="auto">{l.text}</span>
          </span>
          {meaningOf(l.text, lang) && <small dir="auto">{meaningOf(l.text, lang)}</small>}
        </button>
      ))}
    </div>
  );
}

/** The chat over the street. It is no dialog: the street stays in sight, and with a keyboard the walking keys work outside the box. */
export function SharedChat() {
  const open = useShared((s) => s.chatOpen && s.status !== 'off');
  return open ? <ChatPanel /> : null;
}

function ChatPanel() {
  const { t, lang, dir } = useT();
  const chat = useShared((s) => s.chat);
  const you = useShared((s) => s.you);
  const status = useShared((s) => s.status);
  const error = useShared((s) => s.error);
  const members = useShared((s) => s.members);
  const say = useShared((s) => s.say);
  const readChat = useShared((s) => s.readChat);
  const openChat = useShared((s) => s.openChat);
  const openSheet = useShared((s) => s.openSheet);
  const [text, setText] = useState(draft);
  const [refused, setRefused] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const live = status === 'connected';
  draft = text;

  // what arrives while it is open is read, and the newest line stays in view
  const newest = chat[chat.length - 1]?.id;
  useEffect(() => {
    readChat();
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [newest, readChat]);

  useEffect(() => {
    if (hasKeyboard()) inputRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openChat(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openChat]);

  // above the on-screen keyboard (iOS leaves the layout viewport alone), as in a conversation
  useEffect(() => {
    const vv = window.visualViewport;
    const el = rootRef.current;
    if (!vv || !el) return;
    const update = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      el.style.setProperty('--kb', `${kb}px`);
      el.classList.toggle('typing', kb > 80);
      const log = logRef.current;
      if (log) log.scrollTop = log.scrollHeight;
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  const send = (line: string) => {
    const ok = say(line);
    setRefused(!ok);
    return ok;
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && send(text)) setText('');
  };
  const trouble = !live ? t(STATUS[status as Exclude<typeof status, 'off'>]) : error ? t(ERROR[error]) : refused ? t('sw.err.bad') : null;

  return (
    <section className="sw-chat" ref={rootRef} dir={dir} aria-label={t('sw.chat')} data-sw-chat-panel>
      <header className="sw-chat-head">
        <Icon name="message" size={20} />
        <div>
          <h2>{t('sw.chat')}</h2>
          <p>
            {members.length === 0 && t('sw.chatAlone')}
            {members.map((m, i) => (
              <Fragment key={m.pid}>
                {i > 0 && ' · '}
                <bdi>{m.name}</bdi>
              </Fragment>
            ))}
          </p>
        </div>
        {members.length === 0 && (
          <button className="btn soft sm" onClick={() => openSheet(true)}>
            <Icon name="addPerson" size={16} /> {t('sw.invite')}
          </button>
        )}
        <button className="icon-btn ghost" onClick={() => openChat(false)} aria-label={t('common.close')} data-sw-chat-close>
          <Icon name="x" size={20} />
        </button>
      </header>
      {trouble && (
        <p className="sw-error" role="alert">
          {trouble}
        </p>
      )}
      <ol className="sw-log" ref={logRef} role="log" aria-live="polite" aria-label={t('sw.chatLog')} tabIndex={0}>
        {chat.length === 0 && <li className="sw-hint">{t('sw.chatEmpty')}</li>}
        {chat.map((l, i) => {
          const mine = l.pid === you;
          const meaning = meaningOf(l.text, lang);
          return (
            <li key={l.id} className={mine ? 'mine' : ''}>
              <b className={chat[i - 1]?.pid === l.pid ? 'sr-only' : ''} dir="auto">
                {mine ? t('sw.you') : l.name}
              </b>
              <span className="sw-line" dir="auto">
                {l.text}
              </span>
              {meaning && <small dir="auto">{meaning}</small>}
            </li>
          );
        })}
      </ol>
      <div className="sw-quick" role="group" aria-label={t('sw.quick')}>
        {quickPhrases(TARGET, lang).map((q) => (
          <button key={q.id} type="button" disabled={!live} data-sw-quick={q.id} onMouseDown={(e) => e.preventDefault()} onClick={() => send(q.text)}>
            <span lang={TARGET} dir="ltr">
              {q.text}
            </span>
            <small>{q.meaning}</small>
          </button>
        ))}
      </div>
      <form className="sw-row sw-send" onSubmit={submit}>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={CHAT_MAX}
          placeholder={t('sw.chatPh')}
          aria-label={t('sw.chatLabel')}
          dir="auto"
          autoComplete="off"
          enterKeyHint="send"
          data-sw-chat-input
        />
        {/* (the box keeps the focus, so a phone's keyboard stays for the next line) */}
        <button className="btn primary" type="submit" disabled={!live || !text.trim()} aria-label={t('sw.send')} onMouseDown={(e) => e.preventDefault()}>
          <Icon name="send" size={18} />
        </button>
      </form>
    </section>
  );
}
