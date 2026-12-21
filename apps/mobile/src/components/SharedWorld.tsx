// The shared world on screen (docs/SHARED_WORLD.md): the HUD chip, the sheet (start or join, the invitation, who is in, voice, messages,
// leave), the invitation prompt and the arrival / departure notices. Everything reads the `useShared` store (net/shared.ts); nothing here
// connects by itself, and in solo play none of it shows but the menu's "Play with a friend".
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CHAT_MAX, cleanRoomCode, type ErrorCode } from '../../../../api/_lib/worldproto';
import { useT } from '../hooks';
import type { StringKey } from '../i18n';
import { inviteFromUrl, inviteLink, useShared, type SharedMember } from '../net/shared';
import type { SharedStatus } from '../net/sharedSession';
import type { MicState, PeerVoice } from '../net/voice';
import { useStore } from '../store';
import { Icon } from './Icon';

const STATUS: Record<SharedStatus, StringKey> = {
  connecting: 'sw.status.connecting',
  connected: 'sw.status.connected',
  reconnecting: 'sw.status.reconnecting',
  failed: 'sw.status.failed',
  closed: 'sw.status.closed',
};
const ERROR: Record<ErrorCode | 'unreachable', StringKey> = {
  full: 'sw.err.full',
  version: 'sw.err.version',
  replaced: 'sw.err.replaced',
  unreachable: 'sw.err.unreachable',
  rate: 'sw.err.rate',
  bad: 'sw.err.bad',
};
const MIC: Record<MicState, StringKey> = {
  off: 'sw.mic.off',
  asking: 'sw.mic.asking',
  on: 'sw.mic.on',
  muted: 'sw.mic.muted',
  denied: 'sw.mic.denied',
  nomic: 'sw.mic.nomic',
  unsupported: 'sw.mic.unsupported',
  error: 'sw.mic.error',
};
const CALL: Record<PeerVoice, StringKey> = { connecting: 'sw.call.connecting', connected: 'sw.call.connected', failed: 'sw.call.failed' };

const tone = (s: SharedStatus) => (s === 'connected' ? 'ok' : s === 'failed' || s === 'closed' ? 'bad' : 'wait');
const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?';

/** A room from what was typed or pasted: the code itself, or a whole invitation link. */
export function roomFromInput(v: string): string | null {
  const s = v.trim();
  if (/[?&]world=/.test(s)) return inviteFromUrl(/^https?:\/\//.test(s) ? s : `https://x/${s.replace(/^.*?\?/, '?')}`)?.room ?? null;
  return cleanRoomCode(s.toLowerCase());
}

/** On the HUD while in a shared world: who is in (counting this player), the connection, unread messages. Opens the sheet. */
export function SharedChip() {
  const { t } = useT();
  const status = useShared((s) => s.status);
  const n = useShared((s) => s.members.length) + 1;
  const unread = useShared((s) => s.unread);
  const openSheet = useShared((s) => s.openSheet);
  if (status === 'off') return null;
  return (
    <button className={`chip glass sw-chip ${tone(status)}`} data-sw-chip onClick={() => openSheet(true)} aria-label={t('sw.chipLabel', { status: t(STATUS[status]), n })}>
      <i className="sw-dot" aria-hidden="true" />
      <Icon name="people" size={16} />
      <span>{t('sw.chip', { n })}</span>
      {unread > 0 && <span className="dot-badge">{unread}</span>}
    </button>
  );
}

/** The shared-world sheet. `placeOf` says where this player is now (the 3D world's place), to tell who is in the same spot. */
export function SharedSheet({ placeOf }: { placeOf: () => string }) {
  const { t, dir } = useT();
  const open = useShared((s) => s.sheet);
  const status = useShared((s) => s.status);
  const openSheet = useShared((s) => s.openSheet);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openSheet(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, openSheet]);
  if (!open) return null;
  const close = () => openSheet(false);
  return (
    <div className="scrim hud-scrim" onClick={close}>
      <div className="word-sheet hud-sheet sw-sheet" role="dialog" aria-modal="true" aria-labelledby="sw-title" dir={dir} onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn ghost word-close" onClick={close} aria-label={t('common.close')}>
          <Icon name="x" size={20} />
        </button>
        <header className="hud-sheet-head">
          <span className="sw-badge" aria-hidden="true">
            <Icon name="people" size={26} />
          </span>
          <div>
            <h2 id="sw-title">{t('sw.title')}</h2>
            {status !== 'off' && (
              <p className={`sw-status ${tone(status)}`} role="status" data-sw-status={status}>
                <i className="sw-dot" aria-hidden="true" /> {t(STATUS[status])}
              </p>
            )}
          </div>
        </header>
        {status === 'off' ? <StartPane /> : <RoomPane placeOf={placeOf} />}
      </div>
    </div>
  );
}

function StartPane() {
  const { t } = useT();
  const host = useShared((s) => s.host);
  const join = useShared((s) => s.join);
  const error = useShared((s) => s.error);
  const [code, setCode] = useState('');
  const room = roomFromInput(code);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (room) join(room);
  };
  return (
    <>
      <p className="sw-intro">{t('sw.intro')}</p>
      {error && (
        <p className="sw-error" role="alert">
          {t(ERROR[error])}
        </p>
      )}
      <button className="btn primary block" data-sw-start onClick={host}>
        <Icon name="people" size={20} /> {t('sw.start')}
      </button>
      <form className="sw-code" onSubmit={submit}>
        <label htmlFor="sw-code-in">{t('sw.code')}</label>
        <div className="sw-row">
          <input
            id="sw-code-in"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            dir="ltr"
            maxLength={300}
            placeholder="abcd2345xy"
          />
          <button className="btn soft" type="submit" disabled={!room}>
            {t('sw.codeJoin')}
          </button>
        </div>
      </form>
    </>
  );
}

function RoomPane({ placeOf }: { placeOf: () => string }) {
  const { t } = useT();
  const status = useShared((s) => s.status);
  const room = useShared((s) => s.room);
  const error = useShared((s) => s.error);
  const members = useShared((s) => s.members);
  const mic = useShared((s) => s.mic);
  const retry = useShared((s) => s.retry);
  const leave = useShared((s) => s.leave);
  const name = useStore((s) => s.profile?.name ?? '');
  const link = room ? inviteLink(room, name) : '';
  const [copied, setCopied] = useState(false);
  const here = placeOf();
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // no clipboard permission: the link is selected for a manual copy
      const el = document.querySelector<HTMLInputElement>('.sw-link');
      el?.focus();
      el?.select();
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = () => void navigator.share?.({ title: t('sw.title'), text: t('sw.shareText'), url: link }).catch(() => undefined);

  return (
    <>
      {error && (
        <p className="sw-error" role="alert">
          {t(ERROR[error])}
        </p>
      )}
      {(status === 'failed' || status === 'closed') && (
        <button className="btn soft block" onClick={retry}>
          <Icon name="replay" size={18} /> {t('sw.retry')}
        </button>
      )}

      <section className="sw-section" aria-labelledby="sw-h-invite">
        <h3 id="sw-h-invite">{t('sw.invite')}</h3>
        <p className="sw-hint">{t('sw.inviteHint')}</p>
        <div className="sw-row">
          <input className="sw-link" readOnly value={link} dir="ltr" aria-label={t('sw.invite')} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn soft" onClick={() => void copy()} data-sw-copy>
            <Icon name={copied ? 'check' : 'copy'} size={18} /> {copied ? t('sw.copied') : t('sw.copy')}
          </button>
        </div>
        <p className="sw-codeline">
          {t('sw.codeLabel')}:{' '}
          <b dir="ltr" data-sw-code>
            {room}
          </b>
          {canShare && (
            <button className="btn soft sm sw-share" onClick={share}>
              {t('sw.share')}
            </button>
          )}
        </p>
      </section>

      <section className="sw-section" aria-labelledby="sw-h-people">
        <h3 id="sw-h-people">
          {t('sw.people')} · {members.length + 1}
        </h3>
        <ul className="sw-people">
          <li className="sw-person me">
            <span className="sw-avatar" aria-hidden="true">
              {initial(name)}
            </span>
            <span className="sw-who">
              <span className="sw-name" dir="auto">
                {name}
              </span>
              <span className="sw-meta">{t(MIC[mic])}</span>
            </span>
            <span className="sw-tag me">{t('sw.you')}</span>
          </li>
          {members.map((m) => (
            <PersonRow key={m.pid} m={m} here={here} />
          ))}
        </ul>
        {members.length === 0 && status === 'connected' && <p className="sw-hint">{t('sw.alone')}</p>}
      </section>

      <VoicePane />
      <ChatPane />

      <button className="btn danger-text block sw-leave" onClick={leave} data-sw-leave>
        {t('sw.leave')}
      </button>
    </>
  );
}

function PersonRow({ m, here }: { m: SharedMember; here: string }) {
  const { t } = useT();
  const place = m.away ? t('sw.away') : m.place === here ? t('sw.place.same') : m.place.includes('/') ? t('sw.place.inside') : t('sw.place.other');
  const voice = !m.voice ? t('sw.call.voiceOffThem') : m.call ? t(CALL[m.call]) : t('sw.call.voiceOn');
  return (
    <li className={`sw-person ${m.away ? 'away' : ''}`} data-pid={m.pid}>
      <span className="sw-avatar" aria-hidden="true">
        {initial(m.name)}
      </span>
      <span className="sw-who">
        <span className="sw-name" dir="auto">
          {m.name}
        </span>
        <span className="sw-meta">
          {place} · {voice}
        </span>
      </span>
      <span className="sw-tag">
        <Icon name="people" size={13} /> {t('sw.player')}
      </span>
    </li>
  );
}

function VoicePane() {
  const { t } = useT();
  const mic = useShared((s) => s.mic);
  const level = useShared((s) => s.level);
  const status = useShared((s) => s.status);
  const voiceOn = useShared((s) => s.voiceOn);
  const voiceOff = useShared((s) => s.voiceOff);
  const mute = useShared((s) => s.mute);
  const on = mic === 'on' || mic === 'muted';
  const pct = mic === 'on' ? Math.round(Math.min(1, level) * 100) : 0;
  return (
    <section className="sw-section" aria-labelledby="sw-h-voice">
      <h3 id="sw-h-voice">{t('sw.voice')}</h3>
      <p className={`sw-mic ${mic}`} role="status" data-sw-mic={mic}>
        <Icon name="mic" size={16} /> {t(MIC[mic])}
      </p>
      {on && (
        <div className="sw-level" role="meter" aria-label={t('sw.mic.level')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <i style={{ width: `${pct}%` }} />
        </div>
      )}
      <div className="sw-row">
        {on ? (
          <>
            <button className="btn soft" onClick={voiceOff} data-sw-voice="off">
              {t('sw.voiceOff')}
            </button>
            <button className="btn soft" aria-pressed={mic === 'muted'} onClick={() => mute(mic !== 'muted')}>
              {mic === 'muted' ? t('sw.unmute') : t('sw.mute')}
            </button>
          </>
        ) : (
          <button className="btn soft" data-sw-voice="on" disabled={mic === 'asking' || mic === 'unsupported' || status !== 'connected'} onClick={() => void voiceOn()}>
            <Icon name="mic" size={18} /> {t('sw.voiceOn')}
          </button>
        )}
      </div>
      <p className="sw-hint">{t('sw.voiceNote')}</p>
    </section>
  );
}

function ChatPane() {
  const { t } = useT();
  const chat = useShared((s) => s.chat);
  const you = useShared((s) => s.you);
  const status = useShared((s) => s.status);
  const say = useShared((s) => s.say);
  const readChat = useShared((s) => s.readChat);
  const [text, setText] = useState('');
  const logRef = useRef<HTMLOListElement>(null);
  // the sheet is open: what arrives is read, and the log keeps its newest line in view
  useEffect(() => {
    readChat();
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.length, readChat]);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (say(text)) setText('');
  };
  const live = status === 'connected';
  return (
    <section className="sw-section" aria-labelledby="sw-h-chat">
      <h3 id="sw-h-chat">{t('sw.chat')}</h3>
      <ol className="sw-log" ref={logRef} role="log" aria-live="polite" aria-labelledby="sw-h-chat">
        {chat.length === 0 && <li className="sw-hint">{t('sw.chatEmpty')}</li>}
        {chat.map((l) => (
          <li key={l.id} className={l.pid === you ? 'mine' : ''}>
            <b dir="auto">{l.pid === you ? t('sw.you') : l.name}</b> <span dir="auto">{l.text}</span>
          </li>
        ))}
      </ol>
      <form className="sw-row sw-send" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={CHAT_MAX}
          placeholder={t('sw.chatPh')}
          aria-label={t('sw.chatLabel')}
          dir="auto"
          enterKeyHint="send"
          disabled={!live}
          data-sw-chat-input
        />
        <button className="btn primary" type="submit" disabled={!live || !text.trim()} aria-label={t('sw.send')}>
          <Icon name="send" size={18} />
        </button>
      </form>
    </section>
  );
}

/** An invitation link was opened: an explicit Join (nothing connects before it), once the learner has a name and a look. */
export function InvitePrompt() {
  const { t, dir } = useT();
  const invite = useShared((s) => s.invite);
  const accept = useShared((s) => s.acceptInvite);
  const dismiss = useShared((s) => s.dismissInvite);
  // the world is there as soon as there is a character (App mounts it under every screen): joining needs nothing else
  const ready = useStore((s) => !!s.profile);
  if (!invite || !ready) return null;
  return (
    <div className="scrim sw-invite-scrim">
      <div className="card sw-invite" role="alertdialog" aria-modal="true" aria-labelledby="sw-inv-title" aria-describedby="sw-inv-body" dir={dir}>
        <span className="sw-badge big" aria-hidden="true">
          <Icon name="people" size={30} />
        </span>
        <h2 id="sw-inv-title">{t('sw.invite.title')}</h2>
        <p className="sw-from" dir="auto">
          {invite.from ? t('sw.invite.from', { name: invite.from }) : t('sw.invite.anon')}
        </p>
        <p id="sw-inv-body" className="sw-hint">
          {t('sw.invite.body')}
        </p>
        <button
          className="btn primary block"
          data-sw-accept
          autoFocus
          onClick={accept}
        >
          {t('sw.invite.join')}
        </button>
        <button className="btn soft block" onClick={dismiss}>
          {t('sw.invite.later')}
        </button>
      </div>
    </div>
  );
}

/** A short notice when someone comes into the shared world or leaves it (not when this player leaves). */
export function useSharedNotices() {
  const { t } = useT();
  const say = useStore((s) => s.say);
  useEffect(
    () =>
      useShared.subscribe((now, before) => {
        if (now.members === before.members || now.status === 'off') return;
        const was = new Map(before.members.map((m) => [m.pid, m.name]));
        const is = new Map(now.members.map((m) => [m.pid, m.name]));
        for (const [pid, name] of is) if (!was.has(pid)) say(t('sw.joinedToast', { name }), 'good');
        for (const [pid, name] of was) if (!is.has(pid)) say(t('sw.leftToast', { name }));
      }),
    [t, say],
  );
}
