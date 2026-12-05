import { useEffect, useRef } from 'react';
import { useT } from '../hooks';
import { useStore } from '../store';
import { Koko } from './Koko';
import { nudgeDue, nudgeLine } from './guideLogic';
import { useGuide } from './guideStore';

/** how often the nudge rule is checked, and how long a bubble stays up */
const CHECK_MS = 5_000;
const BUBBLE_MS = 14_000;

/**
 * Koko on the HUD: the pigeon button on the right (a tap opens the sheet), and the bubble it speaks in when the player seems stuck: no
 * touch, key or step for a while, Koko's tips on and the tour done. Three nudges at most in a sitting, minutes apart; a tap on the
 * bubble opens the sheet too.
 */
export function GuideButton({ goal, busy }: { goal: string | null; busy: boolean }) {
  const { t } = useT();
  const bubble = useGuide((s) => s.bubble);
  const openSheet = useGuide((s) => s.openSheet);
  const hush = useGuide((s) => s.hush);
  const goalRef = useRef(goal);
  goalRef.current = goal;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    let last = Date.now();
    const mark = () => {
      last = Date.now();
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
    for (const e of events) window.addEventListener(e, mark, { passive: true });
    const id = window.setInterval(() => {
      const g = useGuide.getState();
      const s = useStore.getState().settings;
      if (!s.guideTips || !s.seenTutorial || busyRef.current || g.sheet || g.bubble || document.hidden) return;
      const now = Date.now();
      if (!nudgeDue({ idleMs: now - last, sinceLastMs: g.lastNudgeAt === null ? null : now - g.lastNudgeAt, shown: g.nudges })) return;
      const target = goalRef.current;
      g.say(nudgeLine(g.nudges, !!target), target ? { goal: target } : undefined);
      g.nudged(now);
      last = now;
    }, CHECK_MS);
    return () => {
      for (const e of events) window.removeEventListener(e, mark);
      window.clearInterval(id);
    };
  }, []);

  // a bubble goes by itself after a while
  useEffect(() => {
    if (!bubble) return;
    const id = window.setTimeout(hush, BUBBLE_MS);
    return () => window.clearTimeout(id);
  }, [bubble, hush]);

  return (
    <div className="guide-dock">
      {bubble && (
        <button className="guide-bubble" onClick={openSheet} dir="auto">
          {t(bubble.key, bubble.vars)}
        </button>
      )}
      <button className="guide-btn" aria-label={t('guide.open')} onClick={openSheet} data-talking={bubble ? 1 : 0}>
        <Koko mood={bubble ? 'excited' : 'happy'} size={48} talking={!!bubble} />
      </button>
    </div>
  );
}
