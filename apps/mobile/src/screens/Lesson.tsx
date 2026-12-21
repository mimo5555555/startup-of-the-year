import { useMemo, useRef, useState } from 'react';
import { lessonById, romajiText, tokenize } from '@lw/content';
import { normJa, romajiAsKana } from '@lw/core';
import { Icon } from '../components/Icon';
import { JaText } from '../components/JaText';
import { Portrait } from '../components/Portrait';
import { useStore } from '../store';
import { useT } from '../hooks';
import { characterById } from '../content';
import { lessonFinished } from '../game/bridge';
import { blip, speakJa, stt } from '../services';
import { LEXICON, TARGET_LOCALE } from '../target';

type Stage = 'intro' | 'cards' | 'quiz' | 'say' | 'done';

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

export function Lesson() {
  const { t, lang, dir } = useT();
  const lessonId = useStore((s) => s.lessonId)!;
  const go = useStore((s) => s.go);
  const settings = useStore((s) => s.settings);
  const saveWord = useStore((s) => s.saveWord);
  const completeLesson = useStore((s) => s.completeLesson);
  const recordLessonMistake = useStore((s) => s.recordLessonMistake);
  const reviewSoon = useStore((s) => s.reviewSoon);
  const lesson = lessonById(lessonId)!;
  const teacher = characterById('hanako')!;

  const cards = useMemo(
    () =>
      lesson.cards.map((c) => {
        const tokens = tokenize(c.ja, LEXICON).tokens;
        return { ...c, tokens, rom: romajiText(tokens), meaning: lang === 'ar' ? c.ar : c.en, note: c.note?.[lang] };
      }),
    [lesson, lang],
  );

  const [stage, setStage] = useState<Stage>('intro');
  const [i, setI] = useState(0);
  const quiz = useMemo(() => shuffle(cards).slice(0, 5), [cards]);
  const sayItems = useMemo(() => shuffle(cards).slice(0, lesson.sayCount), [cards, lesson.sayCount]);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<null | 'right' | 'almost'>(null);
  const [listening, setListening] = useState(false);
  /** checks of the current typing item: only a right first try scores (a second try is practice) */
  const [tries, setTries] = useState(0);
  /** the phrases answered wrong (quiz or typing): saved for the review's front, and named on the done screen */
  const [missed, setMissed] = useState<string[]>([]);
  /** what the screen reader says after an answer (a live region that is always there, so the change is read out) */
  const [live, setLive] = useState('');
  const sayInput = useRef<HTMLInputElement>(null);

  const options = useMemo(() => {
    const q = quiz[i];
    if (!q) return [];
    return shuffle([q, ...shuffle(cards.filter((c) => c.ja !== q.ja)).slice(0, 3)]);
  }, [quiz, i, cards]);

  const start = (s: Stage) => {
    setStage(s);
    setI(0);
    setPicked(null);
    setVerdict(null);
    setTyped('');
    setTries(0);
    setLive('');
    blip('tap', settings.autoSpeak);
    if (s === 'cards') speakJa(cards[0].ja, { rate: 0.85 });
    if (s === 'quiz') speakJa(quiz[0].ja, { rate: 0.85 });
  };

  const miss = (ja: string, kind: 'quiz' | 'typing') => {
    recordLessonMistake(kind);
    setMissed((m) => (m.includes(ja) ? m : [...m, ja]));
  };

  const finish = () => {
    for (const c of cards) saveWord({ kind: 'phrase', s: c.ja, rom: c.rom, meaning: { en: c.en, ar: c.ar }, source: 'lesson' });
    // what was answered wrong comes up first in the review (a phrase already saved by an earlier lesson or the starter words too)
    reviewSoon(missed);
    completeLesson(lessonId, 25 + score * 3);
    // a replay is not a new lesson for the v1 store, but it still counts for today's goal
    lessonFinished(lessonId);
    blip('level', settings.autoSpeak);
    setStage('done');
  };

  const total = stage === 'cards' ? cards.length : stage === 'quiz' ? quiz.length : sayItems.length;

  const check = (text: string) => {
    const target = sayItems[i];
    const kana = romajiAsKana(text) ?? text;
    const ok = normJa(kana) === normJa(target.ja);
    const first = tries === 0;
    setTries((n) => n + 1);
    setVerdict(ok ? 'right' : 'almost');
    if (ok) {
      if (first) setScore((s) => s + 1);
      setLive(first ? t('l.right') : t('l.say.retried'));
      blip('good', settings.autoSpeak);
    } else {
      if (first) miss(target.ja, 'typing');
      setLive(`${t('l.say.wrong')} ${target.ja}, ${target.rom}. ${t('l.say.next')}`);
      blip('bad', settings.autoSpeak);
      // the field stays open for another try: its text selected, so typing replaces it
      requestAnimationFrame(() => sayInput.current?.select());
    }
  };

  const pick = (o: (typeof cards)[number]) => {
    const q = quiz[i];
    setPicked(o.ja);
    if (o.ja === q.ja) {
      setScore((s) => s + 1);
      setLive(`${t('l.quiz.right')} ${q.meaning}`);
      blip('good', settings.autoSpeak);
    } else {
      miss(q.ja, 'quiz');
      setLive(t('l.quiz.wrong', { answer: q.meaning }));
      blip('bad', settings.autoSpeak);
    }
  };

  const mic = () => {
    if (!stt.available()) return;
    setListening(true);
    stt
      .listen(TARGET_LOCALE)
      .result.then((r) => {
        setTyped(r.text);
        check(r.text);
      })
      .catch(() => undefined)
      .finally(() => setListening(false));
  };

  return (
    <div className="panel lesson" dir={dir}>
      <header className="panel-head">
        <button className="icon-btn ghost" onClick={() => go('world')} aria-label={t('common.close')}>
          <Icon name="x" size={22} />
        </button>
        <h1>{lesson.title[lang]}</h1>
        {(stage === 'cards' || stage === 'quiz' || stage === 'say') && (
          <span className="pill">{t('l.card', { n: Math.min(i + 1, total), total })}</span>
        )}
      </header>

      {/* read out after each answer: right or not, and the right answer (an element that stays, so the change is announced) */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {live}
      </p>

      <div className="panel-body">
        {stage === 'intro' && (
          <div className="center-col">
            <Portrait spec={teacher.avatar} size={120} />
            <h2>{teacher.name.ja}</h2>
            <p className="lead" dir="auto">
              {lesson.intro[lang]}
            </p>
            <button className="btn primary block" onClick={() => start('cards')}>
              {t('l.start')} <Icon name={dir === 'rtl' ? 'chevL' : 'chevR'} size={18} />
            </button>
          </div>
        )}

        {stage === 'cards' && (
          <div className="lesson-card" key={i}>
            <JaText tokens={cards[i].tokens} furigana={settings.furigana} romaji size="xl" />
            <div className="meaning" dir="auto">
              {cards[i].meaning}
            </div>
            {cards[i].note && (
              <p className="note" dir="auto">
                {cards[i].note}
              </p>
            )}
            <button className="btn soft" onClick={() => speakJa(cards[i].ja, { rate: 0.8 })}>
              <Icon name="volume" size={18} /> {t('common.listen')}
            </button>
          </div>
        )}

        {stage === 'quiz' && quiz[i] && (
          <div className="lesson-card" key={i}>
            <p className="muted">{t('l.quizQ')}</p>
            <JaText tokens={quiz[i].tokens} furigana={settings.furigana} romaji={false} size="xl" />
            <button className="btn soft" onClick={() => speakJa(quiz[i].ja, { rate: 0.8 })}>
              <Icon name="volume" size={18} /> {t('common.listen')}
            </button>
            <div className="options col">
              {options.map((o) => {
                const right = o.ja === quiz[i].ja;
                const state = picked ? (right ? 'right' : o.ja === picked ? 'wrong' : '') : '';
                return (
                  <button key={o.ja} className={`option ${state}`} disabled={!!picked} dir="auto" data-state={state || undefined} onClick={() => pick(o)}>
                    <span className="opt-text">{o.meaning}</span>
                    {/* not colour alone: a mark and a word on the right answer and on a wrong pick */}
                    {state && (
                      <span className={`opt-tag ${state}`}>
                        <Icon name={state === 'right' ? 'check' : 'x'} size={14} stroke={3} />
                        {state === 'right' ? t('l.opt.right') : t('l.opt.wrong')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {picked && (
              <p className={`verdict ${picked === quiz[i].ja ? 'right' : 'wrong'}`} dir="auto">
                <Icon name={picked === quiz[i].ja ? 'check' : 'x'} size={18} stroke={3} />
                <span>{picked === quiz[i].ja ? t('l.quiz.right') : t('l.quiz.wrong', { answer: quiz[i].meaning })}</span>
              </p>
            )}
          </div>
        )}

        {stage === 'say' && sayItems[i] && (
          <div className="lesson-card" key={i}>
            <p className="muted">{t('l.sayPrompt')}</p>
            <div className="meaning" dir="auto">
              {sayItems[i].meaning}
            </div>
            <JaText tokens={sayItems[i].tokens} furigana={false} romaji size="lg" className="dim-text" />
            <form
              className="inputbar"
              onSubmit={(e) => {
                e.preventDefault();
                if (verdict !== 'right' && typed.trim()) check(typed);
              }}
            >
              {stt.available() && (
                <button type="button" className={`mic ${listening ? 'rec' : ''}`} onClick={mic} aria-label={t('c.mic')} disabled={verdict === 'right'}>
                  <Icon name="mic" size={22} />
                </button>
              )}
              {/* the hint is this item's own words (the old one was always こんにちは); a wrong answer leaves the field open for another try */}
              <input
                id="lesson-say"
                ref={sayInput}
                className="say"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={t('l.say.placeholder', { ja: sayItems[i].ja, rom: sayItems[i].rom })}
                aria-label={t('l.say.input')}
                lang="ja"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={verdict === 'right'}
              />
              <button className="send" type="submit" disabled={!typed.trim() || verdict === 'right'} aria-label={t('l.check')}>
                <Icon name="check" size={20} />
              </button>
            </form>
            {verdict === 'right' && (
              <p className="verdict right" dir="auto">
                <Icon name="check" size={18} stroke={3} />
                <span>{tries > 1 ? t('l.say.retried') : t('l.right')}</span>
              </p>
            )}
            {verdict === 'almost' && (
              <div className="verdict almost say-answer" dir="auto">
                <p className="say-answer-head">
                  <Icon name="x" size={18} stroke={3} />
                  <span>{t('l.say.wrong')}</span>
                </p>
                <JaText tokens={sayItems[i].tokens} furigana={false} romaji size="lg" />
                <p className="say-answer-next">{t('l.say.next')}</p>
              </div>
            )}
          </div>
        )}

        {stage === 'done' && (
          <div className="center-col">
            <div className="done-badge big">
              <Icon name="star" size={34} />
            </div>
            <h2>{t('l.done')}</h2>
            <p className="lead" dir="auto">
              {t('l.doneSub')}
            </p>
            <p className="pill">{t('f.xp', { n: 25 + score * 3 })}</p>
            {missed.length > 0 && (
              <p className="lead done-review" dir="auto">
                {t('l.doneReview', { words: missed.join(lang === 'ar' ? '، ' : ', ') })}
              </p>
            )}
            <button className="btn primary block" onClick={() => go('world')}>
              <Icon name="home" size={18} /> {t('f.back')}
            </button>
          </div>
        )}
      </div>

      {(stage === 'cards' || stage === 'quiz' || stage === 'say') && (
        <footer className="panel-foot">
          <span />
          <button
            className="btn primary wide"
            disabled={(stage === 'quiz' && !picked) || (stage === 'say' && !verdict && false)}
            onClick={() => {
              const last = i + 1 >= total;
              if (stage === 'cards') {
                if (last) return start('quiz');
                setI(i + 1);
                speakJa(cards[i + 1].ja, { rate: 0.85 });
              } else if (stage === 'quiz') {
                if (last) return start('say');
                setI(i + 1);
                setPicked(null);
                setLive('');
                speakJa(quiz[i + 1].ja, { rate: 0.85 });
              } else {
                if (last) return finish();
                setI(i + 1);
                setTyped('');
                setVerdict(null);
                setTries(0);
                setLive('');
              }
            }}
          >
            {t('common.next')} <Icon name={dir === 'rtl' ? 'chevL' : 'chevR'} size={18} />
          </button>
        </footer>
      )}
    </div>
  );
}
