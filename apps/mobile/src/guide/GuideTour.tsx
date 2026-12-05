import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../hooks';
import { useStore } from '../store';
import { Koko } from './Koko';
import { tourSteps, tourText, type TourEnv } from './guideLogic';

type Box = { x: number; y: number; w: number; h: number };

/** The box around every target of a step that is on screen, in the tour's own coordinates; null when none is. */
function measure(selectors: string[], root: HTMLElement): Box | null {
  const base = root.getBoundingClientRect();
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const sel of selectors)
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      x1 = Math.min(x1, r.left);
      y1 = Math.min(y1, r.top);
      x2 = Math.max(x2, r.right);
      y2 = Math.max(y2, r.bottom);
    }
  return x1 === Infinity ? null : { x: x1 - base.left, y: y1 - base.top, w: x2 - x1, h: y2 - y1 };
}

const PAD = 6;
const GAP = 14;

/**
 * Koko's tour of the HUD (replaces the old tip card): a card per part of the screen, the rest dimmed around a spotlight on the part it
 * talks about. The first card offers the tour or a skip; the last names the first goal. Seen or skipped, it stays away until "Replay the
 * tour" (the sheet, Settings) brings it back.
 */
export function GuideTour({ env, goal }: { env: TourEnv; goal: string | null }) {
  const { t, dir } = useT();
  const updateSettings = useStore((s) => s.updateSettings);
  const steps = useMemo(() => tourSteps(env), [env]);
  const [i, setI] = useState(0);
  const step = steps[Math.min(i, steps.length - 1)]!;
  const last = i >= steps.length - 1;
  const rootRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [height, setHeight] = useState(0);

  // the spotlight follows its target: measured now, on resize, and every half second (a toast or a growing chip moves the HUD)
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      const b = step.targets.length ? measure(step.targets, root) : null;
      setBox((old) => (old && b && Math.abs(old.x - b.x) + Math.abs(old.y - b.y) + Math.abs(old.w - b.w) + Math.abs(old.h - b.h) < 1 ? old : b));
      setHeight(root.clientHeight);
    };
    update();
    window.addEventListener('resize', update);
    const id = window.setInterval(update, 500);
    return () => {
      window.removeEventListener('resize', update);
      window.clearInterval(id);
    };
  }, [step]);

  const finish = () => updateSettings({ seenTutorial: true });
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // finish only writes the settings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  // the card sits under the spotlight when that is in the top half of the screen, above it otherwise, in the middle when there is none
  const place = !box ? 'center' : box.y + box.h / 2 < height / 2 ? 'below' : 'above';
  const cardStyle = box ? (place === 'below' ? { top: box.y + box.h + PAD + GAP } : { bottom: height - box.y + PAD + GAP }) : undefined;

  return (
    <div className="guide-tour" role="dialog" aria-modal="true" aria-label={t('guide.name')} ref={rootRef} data-step={step.id} dir={dir}>
      {box ? <div className="guide-spot" style={{ left: box.x - PAD, top: box.y - PAD, width: box.w + 2 * PAD, height: box.h + 2 * PAD }} /> : <div className="guide-dim" />}
      <div className={`guide-card guide-${place}`} style={cardStyle} key={step.id}>
        <div className="guide-card-head">
          <Koko mood={step.mood} size={step.id === 'hello' ? 84 : 60} talking />
          <span className="guide-who">
            <strong>{t('guide.name')}</strong>
            {step.id === 'hello' ? <small>{t('guide.role')}</small> : <small>{t('guide.tour.step', { n: i, total: steps.length - 1 })}</small>}
          </span>
        </div>
        <p className="guide-say" dir="auto">
          {t(tourText(step, env), goal ? { goal } : undefined)}
        </p>
        <div className="guide-ctl">
          {!last && (
            <button className="guide-skip" onClick={finish}>
              {t('guide.tour.skip')}
            </button>
          )}
          <span className="guide-grow" />
          {i > 0 && !last && (
            <button className="btn soft guide-back" onClick={() => setI(i - 1)}>
              {t('guide.tour.back')}
            </button>
          )}
          <button ref={nextRef} className="btn primary guide-next" onClick={() => (last ? finish() : setI(i + 1))}>
            {i === 0 ? t('guide.tour.start') : last ? t('guide.tour.done') : t('guide.tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
