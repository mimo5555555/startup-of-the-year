import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GUIDE_LIMITS } from '../../../../api/_lib/guidecore';
import { useT } from '../hooks';
import { translate } from '../i18n';
import { useStore } from '../store';
import { Icon } from '../components/Icon';
import { PACK } from '../game/pack';
import { TARGET } from '../target';
import { Koko } from './Koko';
import { answerQuestion, chipsFor } from './guideClient';
import { faqAnswer, faqQuestion, hintLine, type FaqTopic } from './guideLogic';
import { useGuide } from './guideStore';

/**
 * What a tap on Koko opens: the next goal in Koko's words with "Take me there" (the tracker's own walk), a question (the chips are
 * answered by heart at once; a typed one goes to the AI when the server has it), and the tour again.
 */
export function GuideSheet({ goal, onGo }: { goal: string | null; onGo: () => void }) {
  const { t, lang, dir } = useT();
  const open = useGuide((s) => s.sheet);
  const opens = useGuide((s) => s.opens);
  const log = useGuide((s) => s.log);
  const thinking = useGuide((s) => s.thinking);
  const close = useGuide((s) => s.closeSheet);
  const updateSettings = useStore((s) => s.updateSettings);
  const [asking, setAsking] = useState(false);
  const [q, setQ] = useState('');
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const goen = !!PACK.goen;

  // the newest line in view
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length, thinking, asking]);
  useEffect(() => {
    if (open) setAsking(false);
  }, [open]);

  if (!open) return null;

  const ask = async (question: string, topic?: FaqTopic) => {
    const g = useGuide.getState();
    const text = question.trim();
    if (!text || g.thinking) return;
    const history = g.log.slice(-GUIDE_LIMITS.history);
    g.addLine({ who: 'me', text });
    if (topic) {
      g.addLine({ who: 'koko', text: t(faqAnswer(topic)) });
      return;
    }
    g.setThinking(true);
    try {
      const res = await answerQuestion(text, { ui: lang, lang: TARGET, goal: goal ?? undefined, goen, history }, (k) => translate(lang, k));
      useGuide.getState().addLine({ who: 'koko', text: res.text });
    } finally {
      useGuide.getState().setThinking(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = q;
    setQ('');
    void ask(text);
  };

  return (
    <div className="scrim hud-scrim guide-scrim" onClick={close}>
      <div className="word-sheet hud-sheet guide-sheet" role="dialog" aria-modal="true" aria-label={t('guide.name')} dir={dir} onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn ghost word-close" onClick={close} aria-label={t('common.close')}>
          <Icon name="x" size={22} />
        </button>
        <header className="guide-head">
          <Koko mood={thinking ? 'thinking' : log.length ? 'happy' : 'excited'} size={68} talking={thinking} />
          <span className="guide-who">
            <strong>{t('guide.name')}</strong>
            <small>{t('guide.role')}</small>
          </span>
        </header>

        <div className="guide-log" ref={logRef} aria-live="polite">
          <p className="guide-say koko" dir="auto" data-hint>
            {goal ? (
              <>
                {t(hintLine(opens - 1))} <strong dir="auto">{goal}</strong>
                {/[.!?。！？؟]$/.test(goal) ? ' ' : '. '}
                {t('guide.hint.go')}
              </>
            ) : (
              t('guide.hint.none')
            )}
          </p>
          {log.map((l, n) => (
            <p key={n} className={`guide-say ${l.who}`} dir="auto">
              {l.who === 'me' && <small>{t('guide.you')}</small>}
              {l.text}
            </p>
          ))}
          {thinking && (
            <p className="guide-say koko thinking" dir="auto">
              {t('guide.thinking')}
            </p>
          )}
        </div>

        {!asking ? (
          <div className="guide-actions">
            {goal && (
              <button
                className="btn primary wide guide-go"
                onClick={() => {
                  close();
                  onGo();
                }}
              >
                <Icon name="walk" size={20} /> {t('guide.go')}
              </button>
            )}
            <button
              className="btn soft wide guide-ask"
              onClick={() => {
                setAsking(true);
                window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
              }}
            >
              <Icon name="message" size={20} /> {t('guide.ask')}
            </button>
            <button
              className="btn soft wide guide-replay"
              onClick={() => {
                close();
                updateSettings({ seenTutorial: false });
              }}
            >
              <Icon name="replay" size={20} /> {t('guide.replay')}
            </button>
          </div>
        ) : (
          <div className="guide-askbox">
            <h3 className="guide-ask-title">{t('guide.askTitle')}</h3>
            <div className="guide-chips">
              {chipsFor(goen).map((topic) => (
                <button key={topic} className="chip guide-chip" data-topic={topic} disabled={thinking} onClick={() => void ask(t(faqQuestion(topic)), topic)}>
                  {t(faqQuestion(topic))}
                </button>
              ))}
            </div>
            <form className="guide-form" onSubmit={submit}>
              <input
                ref={inputRef}
                className="guide-input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('guide.askHolder')}
                maxLength={GUIDE_LIMITS.q}
                dir="auto"
                enterKeyHint="send"
                aria-label={t('guide.askHolder')}
              />
              <button className="btn primary guide-send" type="submit" disabled={!q.trim() || thinking} aria-label={t('guide.askSend')}>
                <Icon name="send" size={20} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
