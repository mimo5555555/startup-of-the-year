// The favour of the day (game/favourLogic.ts): the card in Quests with its steps, and the line in the debrief after one of its conversations.
import { useT } from '../../hooks';
import { characterById, displayName } from '../../content';
import { favourCard, favourGoal, favourNews, firstName } from '../../game/favourLogic';
import { useGameState, useGameView } from '../../game/hooks';
import { PACK } from '../../game/pack';
import { walkTo } from '../../game/worldSync';
import { Icon } from '../Icon';
import { Portrait } from '../Portrait';
import { Ltr } from '../Ltr';
import type { DebriefData } from './DebriefGame';

function WalkButton({ to }: { to: string }) {
  const { t, lang } = useT();
  const who = characterById(to);
  return (
    <button className="btn soft fav-walk" data-act="favour-walk" aria-label={who ? t('phone.map.walkTo', { name: displayName(who, lang) }) : undefined} onClick={() => walkTo(to)}>
      <Icon name="walk" size={18} /> {t('phone.map.walk')}
    </button>
  );
}

/** Quests: who needs something today, what is done and what comes next, with the way there. Nothing in a town (or a chapter) without favours. */
export function FavourCard() {
  const { t, lang } = useT();
  const game = useGameState();
  const view = useGameView();
  const card = favourCard(PACK, game, view);
  const who = card && characterById(card.friend);
  if (!card || !who) return null;
  return (
    <section className="card fav-card" data-favour={card.done ? 'done' : card.steps.filter((s) => s.done).length}>
      <header className="fav-head">
        <Portrait spec={who.avatar} size={44} />
        <h3 className="h2" dir="auto">
          {t('favour.title', { name: firstName(who, lang) })}
        </h3>
      </header>
      <ul className="qst-list">
        {card.steps.map((s) => (
          <li key={s.id} className={`qst-obj${s.done ? ' done' : ''}`} data-favour-step={s.id} data-done={s.done ? '1' : '0'}>
            <span className="qst-tick" aria-hidden="true">
              {s.done && <Icon name="check" size={16} />}
            </span>
            <div className="qst-obj-body">
              <strong dir="auto">
                <Ltr text={s.text[lang]} />
              </strong>
            </div>
          </li>
        ))}
      </ul>
      {card.to && <WalkButton to={card.to} />}
      {card.done && (
        <p className="muted small" dir="auto">
          {t('favour.todayDone')}
        </p>
      )}
      {card.total > 0 && (
        <p className="muted small" data-favours={card.total} dir="auto">
          <Ltr text={t('favour.total', { n: card.total })} />
        </p>
      )}
    </section>
  );
}

/** The debrief: what to do next for the friend after the promise and the shopping; what the friend gave after the hand-over. */
export function FavourStrip({ data }: { data: DebriefData }) {
  const { t, lang } = useT();
  const game = useGameState();
  const view = useGameView();
  const news = favourNews(PACK, data.derived);
  const who = news && characterById(news.friend);
  if (!news || !who) return null;
  const name = firstName(who, lang);
  const goal = news.t === 'next' ? favourGoal(PACK, game, view) : null;
  if (news.t === 'next' && !goal) return null;
  return (
    <section className="card dbf-card" data-favour-news={news.t}>
      <h2 className="h2" dir="auto">
        {t('favour.title', { name })}
      </h2>
      <p dir="auto">
        <Ltr text={news.t === 'next' ? goal!.text[lang] : news.treat ? t('favour.treat', { name }) : t('favour.paid', { n: news.paid })} />
      </p>
      {goal?.pin?.friend && <WalkButton to={goal.pin.friend} />}
    </section>
  );
}
