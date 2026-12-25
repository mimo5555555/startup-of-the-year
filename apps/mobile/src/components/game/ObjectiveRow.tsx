import { Fragment } from 'react';
import type { ObjectiveRow as ObjectiveData } from '@lw/game';
import { characterById } from '../../content';
import { useT } from '../../hooks';
import { Icon } from '../Icon';
import { Portrait } from '../Portrait';
import { Ltr } from './WalletPill';

/**
 * An Arabic sentence that quotes the language being learned (「سؤال لغريتا: Geht es ein bisschen billiger?」): each quote is a left-to-right
 * island with its own marks, so its question mark stays at its end. Other text comes out as it is.
 */
export function Quoted({ text }: { text: string }) {
  if (!/[\u0600-\u06ff]/.test(text)) return <>{text}</>;
  const parts = text.split(/([¿¡’]?[A-Za-z\u00c0-\u024f\u0400-\u04ff][^\u0600-\u06ff«»():،؛\n]*[A-Za-z\u00c0-\u024f\u0400-\u04ff!?.…]|[A-Za-z\u00c0-\u024f\u0400-\u04ff])/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <bdi key={i} dir="ltr">
            {part}
          </bdi>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * One objective of the Story tab (§7.5): a tick, the text, "2/4" progress with a bar, the hint, and, after three attempts, Hanako's offer to
 * make it easier (D40); a bonus goal also says what it pays. The row is a plain list item; `data-obj` / `data-easier` are the hooks of the
 * e2e script.
 */
export function ObjectiveRow({ row, onEasier }: { row: ObjectiveData; onEasier?: (id: string) => void }) {
  const { t, lang } = useT();
  const hanako = characterById('hanako');
  const { done, total } = row.progress;
  const counting = !row.done && total > 1;

  return (
    <li className={`qst-obj${row.done ? ' done' : ''}`} data-obj={row.id} data-done={row.done ? '1' : '0'}>
      <span className="qst-tick" aria-hidden="true">
        {row.done && <Icon name="check" size={16} />}
      </span>
      <div className="qst-obj-body">
        <strong dir="auto">{row.text[lang]}</strong>
        <span className="qst-sr">{row.done ? t('common.done') : ''}</span>
        {row.bonus !== undefined && (
          <span className="pill qst-bonus-pay">
            <Icon name="coin" size={14} /> <Ltr text={t('quests.bonusPays', { n: row.bonus })} />
          </span>
        )}
        {counting && (
          <span className="qst-prog">
            <span className="qst-bar" aria-hidden="true">
              <i style={{ width: `${Math.round((done / total) * 100)}%` }} />
            </span>
            <bdi dir="ltr" className="qst-count">
              {done}/{total}
            </bdi>
          </span>
        )}
        {!row.done && row.hint && (
          <small className="muted" dir="auto">
            <Quoted text={row.hint[lang]} />
          </small>
        )}
        {!row.done && row.easier === 'accepted' && <span className="pill qst-eased">{t('quests.easierOn')}</span>}
        {!row.done && row.easier === 'offered' && onEasier && (
          <div className="qst-easier">
            {hanako && <Portrait spec={hanako.avatar} size={36} />}
            <span dir="auto">
              <Ltr text={t('quests.easierSay')} />
            </span>
            <button className="btn soft sm" data-easier={row.id} onClick={() => onEasier(row.id)}>
              {t('quests.easier')}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
