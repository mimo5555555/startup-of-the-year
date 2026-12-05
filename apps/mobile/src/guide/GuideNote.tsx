import { useEffect, useState } from 'react';
import { useT } from '../hooks';
import { useStore } from '../store';
import { Koko } from './Koko';
import { noteShows, type NoteScreen } from './guideLogic';

/**
 * Koko's word about a screen, the first time it opens (Koko's tips on): a card at the top of the screen's content, in the flow so it
 * never covers a button. It counts as seen as soon as it shows; "Got it" folds it away.
 */
export function GuideNote({ screen }: { screen: NoteScreen }) {
  const { t } = useT();
  // decided once, when the screen opens: a later visit, or the setting turned off meanwhile, never brings this one back
  const [show] = useState(() => noteShows(screen, useStore.getState().settings));
  const [open, setOpen] = useState(show);

  useEffect(() => {
    if (!show) return;
    const s = useStore.getState();
    if (!s.settings.guideSeen.includes(screen)) s.updateSettings({ guideSeen: [...s.settings.guideSeen, screen] });
  }, [show, screen]);

  if (!open) return null;
  return (
    <aside className="guide-note" data-note={screen}>
      <Koko mood="wink" size={46} />
      <p dir="auto">{t(`guide.note.${screen}`)}</p>
      <button className="guide-note-ok" onClick={() => setOpen(false)}>
        {t('guide.note.ok')}
      </button>
    </aside>
  );
}
