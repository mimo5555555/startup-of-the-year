import { useRef, useState } from 'react';
import { useT } from '../hooks';
import { stickOrigin, stickReading } from './stickMath';

/** On-screen stick. y is positive when pushed up (forward). The reading itself is in stickMath.ts. */
export function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const { t } = useT();
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);
  /** the stick's centre for the current touch, in px from the drawn centre */
  const origin = useRef({ x: 0, y: 0 });

  const offset = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    return { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) };
  };
  const update = (e: React.PointerEvent) => {
    const o = offset(e);
    const read = stickReading(o.x - origin.current.x, o.y - origin.current.y);
    setKnob(read.knob);
    onMove(read.x, read.y);
  };

  const end = (e: React.PointerEvent) => {
    // only the finger that holds the stick lets it go (a second finger on the screen does not stop the walk)
    if (active.current !== e.pointerId) return;
    active.current = null;
    origin.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={base}
      className="stick"
      role="application"
      aria-label={t('w.stick')}
      onPointerDown={(e) => {
        if (active.current !== null) return;
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = stickOrigin(offset(e).x, offset(e).y);
        update(e);
      }}
      onPointerMove={(e) => {
        if (active.current === e.pointerId) update(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div className="stick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
