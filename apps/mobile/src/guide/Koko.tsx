import { useId } from 'react';
import type { KokoMood } from './guideLogic';

// Koko, drawn: a round city pigeon facing the player, an iridescent neck, coral feet, and a headset whose light blinks (the translator
// chip in its ear). The eyes and the beak carry the mood; the head bobs (faster while it talks) and the eyes blink, both in CSS (guide.css),
// still for players who ask for less motion.

const HEAD = '#aab5cc';
const BODY = '#94a0ba';
const WING = '#7a87a3';
const BAR = '#3d4460';
const INK = '#1d1a2e';
const IRIS = '#ff9f3d';
const FOOT = '#ef7b7b';
const SET = '#2a2447';

/** one eye at (x, y): open (with the pupil looking dx, dy), half shut, wide, or a happy arc */
function Eye({ x, y, kind, look = [0, 0] }: { x: number; y: number; kind: 'open' | 'lid' | 'wide' | 'arc'; look?: [number, number] }) {
  if (kind === 'arc') return <path className="koko-arc" d={`M${x - 4.6} ${y + 1.2}q4.6-5.6 9.2 0`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />;
  const r = kind === 'wide' ? 6.4 : 5.4;
  const pupil = kind === 'wide' ? 1.7 : 2.7;
  return (
    <g className="koko-eye">
      <circle cx={x} cy={y} r={r} fill={kind === 'wide' ? '#fff' : IRIS} stroke={kind === 'wide' ? IRIS : 'none'} strokeWidth="1.6" />
      <circle cx={x + look[0]} cy={y + look[1]} r={pupil} fill={INK} />
      <circle cx={x + look[0] + 1.2} cy={y + look[1] - 1.3} r="1.05" fill="#fff" />
      {kind === 'lid' && (
        <>
          <path d={`M${x - r - 0.4} ${y + 0.3}a${r + 0.4} ${r + 0.4} 0 0 1 ${2 * r + 0.8} 0z`} fill={HEAD} />
          <path d={`M${x - r} ${y + 0.3}h${2 * r}`} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

export function Koko({ mood = 'happy', size = 64, talking = false, className = '' }: { mood?: KokoMood; size?: number; talking?: boolean; className?: string }) {
  // the neck's gradient needs an id of its own on a page that shows two Kokos (the tour card and the HUD button)
  const neck = `koko-neck-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const left: Parameters<typeof Eye>[0]['kind'] = mood === 'happy' ? 'arc' : mood === 'smug' ? 'lid' : mood === 'shocked' ? 'wide' : 'open';
  const right: Parameters<typeof Eye>[0]['kind'] = mood === 'wink' ? 'arc' : left;
  const look: [number, number] = mood === 'thinking' ? [-1.3, -1.6] : mood === 'smug' ? [1.2, 0.8] : [0, 0];
  const open = mood === 'excited' || mood === 'shocked' || talking;
  return (
    <svg className={['koko', talking && 'talking', className].filter(Boolean).join(' ')} data-mood={mood} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={neck} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4fb79c" />
          <stop offset="0.55" stopColor="#6f8fd0" />
          <stop offset="1" stopColor="#9a6cc8" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="95" rx="22" ry="3.4" fill="rgba(20,16,40,0.18)" />
      {/* feet */}
      <g stroke={FOOT} strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M42 86v7M42 88l-4 5M42 88l4 5" />
        <path d="M58 86v7M58 88l-4 5M58 88l4 5" />
      </g>
      {/* body, wings and their two dark bars */}
      <g className="koko-body">
        <ellipse cx="50" cy="67" rx="26" ry="23" fill={BODY} />
        <ellipse cx="50" cy="73" rx="16" ry="15" fill="#b9c3d7" />
        <path d="M27 56q-9 17 3 31q9-2 12-11q-10-7-15-20z" fill={WING} />
        <path d="M73 56q9 17-3 31q-9-2-12-11q10-7 15-20z" fill={WING} />
        <g stroke={BAR} strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M28 68q4 3 9 3M29 75q4 3 9 3" />
          <path d="M72 68q-4 3-9 3M71 75q-4 3-9 3" />
        </g>
        <ellipse cx="50" cy="49" rx="18.5" ry="8.5" fill={`url(#${neck})`} />
      </g>
      {/* the head: tuft, face, headset */}
      <g className="koko-head">
        <path d="M48 17q-3-8 4-9q-3 4-1 9z" fill={HEAD} />
        <circle cx="50" cy="33" r="17" fill={HEAD} />
        <circle cx="38.5" cy="41" r="3.2" fill="#ff8fa8" opacity="0.45" />
        <circle cx="61.5" cy="41" r="3.2" fill="#ff8fa8" opacity="0.45" />
        <g className="koko-eyes">
          <Eye x={43} y={31} kind={left} look={look} />
          <Eye x={57} y={31} kind={right} look={look} />
        </g>
        {/* the beak, open when it talks or something is exciting; the white bump on top is a pigeon's cere */}
        {open ? (
          <g className="koko-beak open">
            <path d="M46 37.5h8l-4 4.2z" fill="#4a4f63" />
            <path d="M47 43.2h6l-3 3.6z" fill="#4a4f63" />
            <path d="M47.4 41.9h5.2l-2.6 1.6z" fill="#d9536f" />
          </g>
        ) : (
          <path className="koko-beak" d="M46 37.5h8l-4 6.5z" fill="#4a4f63" />
        )}
        <path d="M46.8 37.2q3.2-2.6 6.4 0q-3.2 1.7-6.4 0z" fill="#efe9df" />
        <g fill="none" stroke={SET} strokeLinecap="round">
          <path d="M33.5 30q16.5-27 33 0" strokeWidth="2.8" />
          <path d="M68.5 36q2 8.5-8 10.5" strokeWidth="1.9" />
        </g>
        <rect x="64.6" y="26.4" width="7.4" height="10.4" rx="3.2" fill={SET} />
        <rect x="28" y="26.4" width="7.4" height="10.4" rx="3.2" fill={SET} />
        <circle cx="60.2" cy="46.6" r="2.1" fill={SET} />
        <circle className="koko-led" cx="68.3" cy="29.8" r="1.6" fill="#5ff2c8" />
      </g>
    </svg>
  );
}
