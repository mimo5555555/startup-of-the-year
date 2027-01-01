import { useEffect, useLayoutEffect, useState } from 'react';
import { useStore } from '../store';
import { Icon } from './Icon';
import { Ltr } from './Ltr';

export function Toasts() {
  const toast = useStore((s) => s.toast);
  const screen = useStore((s) => s.screen);
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : {})), 2300);
    return () => clearTimeout(id);
  }, [toast]);
  // on the street a toast goes under the HUD's top (the wallet, the counters, the goal card), not over it; elsewhere at the top
  useLayoutEffect(() => {
    if (!toast || screen !== 'world') return setTop(null);
    const parts = [...document.querySelectorAll('.hud .hud-top, .hud .hud-track')];
    const place = () => {
      const bottom = Math.max(0, ...parts.map((el) => el.getBoundingClientRect().bottom));
      setTop(bottom > 0 ? Math.round(bottom + 10) : null);
    };
    place();
    // the goal card can grow while the toast shows: the next goal has a longer name, or the font arrives
    const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    for (const el of parts) seen?.observe(el);
    return () => seen?.disconnect();
  }, [toast, screen]);
  if (!toast) return null;
  return (
    <div className={`toast ${toast.tone ?? 'info'}`} role="status" key={toast.id} style={top === null ? undefined : { top }}>
      {toast.tone === 'good' && <Icon name="check" size={16} stroke={2.6} />}
      <span dir="auto">
        <Ltr text={toast.text} />
      </span>
    </div>
  );
}
