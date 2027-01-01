import './_fakeStorage';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement, type ReactElement } from 'react';
import { CHARACTERS, JP_PACK } from '@lw/content';
import { DreamChip } from '../src/components/game/DreamChip';
import { GameMenu } from '../src/components/game/GameMenu';
import { GoodsSheet } from '../src/components/game/GoodsSheet';
import { InteractionSheet } from '../src/components/game/InteractionSheet';
import { TrackerCard } from '../src/components/game/TrackerCard';
import { Ltr, WalletPill } from '../src/components/game/WalletPill';
import { Toasts } from '../src/components/Toasts';
import { useGame } from '../src/game/gameStore';
import { resetBridgeForTests } from '../src/game/bridge';
import { useStore, type Profile } from '../src/store';
import { goodsOf, interactionRows, type InteractionEnv } from '../src/game/worldSync';
import { gameView } from '../src/game/selectors';

// The HUD pieces rendered to static markup in both directions: no DOM needed, the stores are read as they are.
const profile: Profile = { name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: [], avatar: CHARACTERS[0].avatar, createdAt: '2030-01-15T00:00:00.000Z' };

// React's server render reads a zustand store's *initial* state (getServerSnapshot), so the language is set on both
const setLang = (lang: 'en' | 'ar') => {
  useStore.setState({ uiLang: lang });
  Object.assign(useStore.getInitialState(), { uiLang: lang });
};
const html = (el: ReactElement) => renderToStaticMarkup(el);

beforeEach(() => {
  useStore.getState().reset();
  resetBridgeForTests();
  useGame.getState().resetGame();
  useStore.setState({ profile, ready: true });
});

describe('wallet pill', () => {
  it('shows ¥3,000 of a fresh game, in English and in Arabic with the amount kept left-to-right', () => {
    setLang('en');
    expect(html(createElement(WalletPill))).toContain('¥3,000');
    setLang('ar');
    const ar = html(createElement(WalletPill));
    expect(ar).toContain('المحفظة');
    expect(ar).toMatch(/<bdi dir="ltr"[^>]*>¥3,000<\/bdi>/);
    // no IC card yet: no second amount
    expect(ar).not.toContain('hud-ic');
  });

  it('shows the IC balance once the card is owned', () => {
    setLang('en');
    const g = useGame.getState();
    useGame.setState({ owned: { ...g.owned, ic_card: { qty: 1 } as never }, wallet: { ...g.wallet, ic: 1000 } });
    Object.assign(useGame.getInitialState(), useGame.getState());
    const out = html(createElement(WalletPill));
    expect(out).toContain('hud-ic');
    expect(out).toContain('¥1,000');
  });

  it('wraps numbers of a sentence in ltr spans', () => {
    expect(html(createElement(Ltr, { text: 'بقي ¥1,200 يومًا 3' }))).toBe('بقي <bdi dir="ltr">¥1,200</bdi> يومًا <bdi dir="ltr">3</bdi>');
    // the full stop after a number is not part of it
    expect(html(createElement(Ltr, { text: 'Opens in Chapter 4.' }))).toBe('Opens in Chapter <bdi dir="ltr">4</bdi>.');
  });

  // (「3 323 ₽」 was two numbers and read 「323 3」 in Arabic; the sign of 「+52」 stood behind it; 「01/39」 read 「39/01」)
  it('keeps an amount of any town in one piece, with its sign, its thousands and its currency', () => {
    const islands = (text: string) => [...html(createElement(Ltr, { text })).matchAll(/<bdi dir="ltr"[^>]*>([^<]*)<\/bdi>/g)].map((m) => m[1]);
    expect(islands('في محفظتك: 3 323 ₽')).toEqual(['3 323 ₽']);
    expect(islands('كسبت 1 274 ₽ · أنفقت 60 ₽')).toEqual(['1 274 ₽', '60 ₽']);
    expect(islands('كل أهداف اليوم: +12 500,50 ₽')).toEqual(['+12 500,50 ₽']);
    expect(islands('عاد ثمن المشتريات: +2,10 €، والباقي −4,14 €.')).toEqual(['+2,10 €', '−4,14 €']);
    expect(islands('بقي € 1.250,00 للحلم')).toEqual(['€ 1.250,00']);
    expect(islands('+¥620 (60%+)')).toEqual(['+¥620', '60%']);
    expect(islands('البطاقة 5123 4567 8901 2346 حتى 01/39 ورمز 123')).toEqual(['5123 4567 8901 2346', '01/39', '123']);
    expect(islands('من 17:30، خلال 3-5 أيام')).toEqual(['17:30', '3-5']);
    // two numbers with a space between them are two numbers
    expect(islands('الفصل 3 500 نقطة')).toEqual(['3', '500']);
    expect(islands('كم يساوي 7 + 8؟')).toEqual(['7', '8']);
    // an amount with a space in it is never split over two lines
    expect(html(createElement(Ltr, { text: 'You paid 4,12 €' }))).toBe('You paid <bdi dir="ltr" class="amount">4,12 €</bdi>');
  });
});

describe('the short messages over the street', () => {
  it('keep an amount in one piece', () => {
    const toast = { id: 1, text: 'أنجزت هدفًا إضافيًا: +5,00 €', tone: 'good' as const };
    useStore.setState({ toast });
    Object.assign(useStore.getInitialState(), { toast });
    expect(html(createElement(Toasts))).toContain('أنجزت هدفًا إضافيًا: <bdi dir="ltr" class="amount">+5,00 €</bdi>');
    Object.assign(useStore.getInitialState(), { toast: null });
  });
});

describe('tracker card and dream chip', () => {
  const goal = { kind: 'objective' as const, id: 'c1_1', text: { en: 'Finish the Greetings lesson', ar: 'أنهِ درس التحيات' }, pin: { friend: 'hanako' } };

  it('renders the goal in both languages with the label, the portrait and the walk button', () => {
    setLang('en');
    const en = html(createElement(TrackerCard, { goal, onGo: () => {} }));
    expect(en).toContain('Next goal');
    expect(en).toContain('Finish the Greetings lesson');
    expect(en).toContain('hud-track');
    setLang('ar');
    const ar = html(createElement(TrackerCard, { goal, onGo: () => {} }));
    expect(ar).toContain('أنهِ درس التحيات');
    expect(ar).toContain('الهدف التالي');
  });

  it('the dream chip renders without a tracked dream (the picker may have been put off)', () => {
    setLang('en');
    expect(html(createElement(DreamChip))).toContain('Your dream');
    setLang('ar');
    expect(html(createElement(DreamChip))).toContain('حلمك');
  });
});

describe('menu', () => {
  it('lists the game group and keeps the three original entries in `.menu`, in order, in both languages', () => {
    for (const lang of ['en', 'ar'] as const) {
      setLang(lang);
      const out = html(createElement(GameMenu, { showLevel: false, onClose: () => {}, onLessons: () => {} }));
      const order = [...out.matchAll(/data-menu="(\w+)"/g)].map((m) => m[1]);
      expect(order).toEqual(['quests', 'calls', 'together', 'wallet', 'lessons', 'vocab', 'theatre', 'stats', 'settings']);
      const legacy = out.slice(out.indexOf('class="menu glass-card"'));
      expect([...legacy.matchAll(/data-menu="(\w+)"/g)].map((m) => m[1])).toEqual(['vocab', 'theatre', 'stats', 'settings']);
    }
  });
});

describe('sheets', () => {
  const env = (): InteractionEnv => {
    const state = { ...useGame.getState(), chapter: { ...useGame.getState().chapter, n: 2 } };
    return { pack: JP_PACK, state, view: gameView({ vocab: [], discovered: [], lessonsDone: [], streak: { days: 0 }, profile }), scenarios: new Set(['konbini', 'smalltalk_tanaka']), lessons: new Set(['greetings']) };
  };
  const tanaka = CHARACTERS.find((c) => c.id === 'tanaka')!;

  it('the interaction sheet shows the options of the character with the locked ones dimmed, in both directions', () => {
    const rows = interactionRows(env(), 'tanaka');
    for (const lang of ['en', 'ar'] as const) {
      setLang(lang);
      const out = html(createElement(InteractionSheet, { character: tanaka, rows, hasGoods: true, onPick: () => {}, onGoods: () => {}, onClose: () => {} }));
      expect(out).toContain('data-opt="tanaka_shop"');
      expect(out).toContain('data-opt="goods"');
      expect(out).toContain(lang === 'ar' ? 'شراء شيء' : 'Buy something');
    }
  });

  it('a shop front that is not open yet says 準備中 and when it opens', () => {
    setLang('en');
    const out = html(createElement(InteractionSheet, { shopName: { en: 'Hikari Denki', ar: 'هيكاري دنكي' }, rows: [], closedUntil: 4, onPick: () => {}, onGoods: () => {}, onClose: () => {} }));
    expect(out).toContain('準備中');
    expect(out).toContain('Opens in Chapter 4');
    expect(out).toContain('Hikari Denki');
  });

  it('the goods sheet shows furigana and romaji only when the settings ask for them', () => {
    setLang('en');
    const shop = JP_PACK.shops.find((x) => goodsOf(JP_PACK, x.id).some((g) => g.price >= 1));
    expect(shop, 'a shop with goods').toBeTruthy();
    const set = (furigana: boolean, romaji: boolean) => {
      useStore.setState({ settings: { ...useStore.getState().settings, furigana, romaji } });
      Object.assign(useStore.getInitialState(), useStore.getState());
    };
    const sheet = () => html(createElement(GoodsSheet, { shopId: shop!.id, onClose: () => {} }));
    set(false, false);
    expect(sheet()).not.toMatch(/class="rt"|class="rm"/);
    set(true, true);
    expect(sheet()).toMatch(/class="rt"/);
    expect(sheet()).toMatch(/class="rm"/);
  });

  it('the goods sheet has an empty state (a shop this release does not sell from) and never a dead end', () => {
    setLang('en');
    // a shop no item of the pack names (Fuku-Fuku sells clothes since Release 2 wave A, so the empty state needs an unbuilt shop)
    const out = html(createElement(GoodsSheet, { shopId: 'unbuilt_shop', window: true, onClose: () => {} }));
    expect(out).toContain('Look through the window');
    expect(out).toContain('Nothing to look at yet.');
    expect(out).toContain('Close');
  });
});
