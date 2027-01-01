import { useEffect, useMemo, useRef, useState } from 'react';
import { TokyoWorld, keyOf } from '@lw/world';
import { levelProgress } from '@lw/core';
import { WorldCtx, useT } from '../hooks';
import { useStore } from '../store';
import { Icon } from '../components/Icon';
import { Joystick } from '../components/Joystick';
import { JumpButton } from '../components/JumpButton';
import { MiniMap } from '../components/MiniMap';
import { mapPins } from '../game/phoneLogic';
import { Portrait } from '../components/Portrait';
import { DreamChip } from '../components/game/DreamChip';
import { GameMenu } from '../components/game/GameMenu';
import { GoodsSheet } from '../components/game/GoodsSheet';
import { InteractionSheet, runPlan } from '../components/game/InteractionSheet';
import { TrackerCard } from '../components/game/TrackerCard';
import { WalletPill } from '../components/game/WalletPill';
import { DoorTip, HomeStage, type DoorTipStatus } from '../components/game/HomeStage';
import { HomeOwn } from '../components/game/HomeOwn';
import { TicketPanel } from './TicketPanel';
import { VendingPanel } from './VendingPanel';
import { WISH_HOST, WishRitual } from '../components/game/WishRitual';
import { KyotoPanel, beginKyoto } from '../components/game/KyotoPanel';
import { useKyoto, useShrine } from '../game/goenStore';
import { inKyoto } from '../game/goenLogic';
import { TOTAL_SIGNS, characterById, displayName, entryForSign, npcLabels, registeredLessonIds, registeredScenarioIds, tokenOf } from '../content';
import { useUi } from '../ui';
import { blip, haptic } from '../services';
import { dispatch, openScreen } from '../game/bridge';
import { useHome } from '../game/homeStore';
import { beginOwn, useOwn } from '../game/ownStore';
import { useDisclosure, useGameState, useGameView, useTracker } from '../game/hooks';
import { getGame } from '../game/gameStore';
import { KaraokeInvite } from '../components/game/KaraokeInvite';
import { SentoBath } from '../components/game/SentoBath';
import { useKaraoke } from '../game/karaokeStore';
import { PACK, shopById } from '../game/pack';
import { festivalLineOf } from '../game/festivalSync';
import {
  approachPoint,
  doorStatus,
  goalTarget,
  goodsShopOf,
  hudElements,
  interactionRows,
  keeperOf,
  legacyGoal,
  legacyPlan,
  needsSheet,
  openRows,
  ownDoorStatus,
  pinOf,
  planFor,
  routePick,
  festivalPlan,
  syncWorld,
  type InteractionEnv,
  type Plan,
  type PickRoute,
} from '../game/worldSync';
import { TOWN } from '../game/town';
import { SCENARIOS, CHARACTERS, SIGNS } from '../target';
import { GuideTour } from '../guide/GuideTour';
import { GuideButton } from '../guide/GuideButton';
import { GuideSheet } from '../guide/GuideSheet';
import { useGuide } from '../guide/guideStore';
import { InviteButton, SharedBar, SharedChat, SharedNews } from '../components/SharedChat';
import { SharedSheet, useSharedNotices } from '../components/SharedWorld';
import { attachSharedWorld, useShared } from '../net/shared';

/** What the player is looking at over the world: the NPC's options, a shop front, or Hanako's lesson list. */
type Sheet = { kind: 'npc'; id: string; lessonsOnly?: boolean } | { kind: 'shop'; id: string };

export function WorldScreen() {
  const { t, lang, dir } = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState<TokyoWorld | null>(null);
  const [failed, setFailed] = useState(false);
  const [nearby, setNearby] = useState<string | null>(null);
  /** a "take me there" walk is under way: the HUD shows its Stop button */
  const [walking, setWalking] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [goods, setGoods] = useState<{ shopId: string; window: boolean } | null>(null);
  const [panel, setPanel] = useState<{ t: 'vending' } | { t: 'ticket'; kind: 'ramen' | 'station' } | null>(null);
  /** a door that did not open: 「まだ入れません」 with the reason, or how long to wait (Release 2 wave B1) */
  const [doorTip, setDoorTip] = useState<{ status: DoorTipStatus; friend: string } | null>(null);
  /** a friend's home is on (the 3D room or the panel fallback): the street HUD stays out of the way */
  const visit = useHome((s) => s.visit);
  /** the player's own room is on (the dorm or the flat; Release 2 wave B2): the same hush */
  const own = useOwn((s) => s.room);
  const panelRoom = visit?.mode === 'panel' || own?.mode === 'panel';
  /** Goen: the wish ritual at the shrine (a sheet over the 3D shrine) and the Kyoto Journey (a panel over the street) */
  const ritual = useShrine((s) => s.ritual);
  const kyotoAway = useKyoto((s) => s.away);

  const screen = useStore((s) => s.screen);
  const xp = useStore((s) => s.xp);
  const streak = useStore((s) => s.streak);
  const completed = useStore((s) => s.completed);
  const lessonsDone = useStore((s) => s.lessonsDone);
  const discovered = useStore((s) => s.discovered);
  const settings = useStore((s) => s.settings);
  const pendingTalk = useStore((s) => s.pendingTalk);
  const go = useStore((s) => s.go);
  const discover = useStore((s) => s.discover);
  const say = useStore((s) => s.say);
  const openWord = useUi((s) => s.openWord);
  const inConvo = useUi((s) => !!s.convo);

  // ---- game state the HUD reads ----
  const game = useGameState();
  // friends the player agreed to meet today by chat: their dot is pink on the minimap
  const planPins = useMemo(() => mapPins(PACK, game).filter((p) => p.plan).map((p) => p.friendId), [game]);
  const view = useGameView();
  const disclosure = useDisclosure();
  const tracked = useTracker();
  const scenarios = useMemo(registeredScenarioIds, []);
  const lessons = useMemo(registeredLessonIds, []);
  const env: InteractionEnv = useMemo(() => ({ pack: PACK, state: game, view, scenarios, lessons }), [game, view, scenarios, lessons]);
  const envRef = useRef(env);
  envRef.current = env;
  const elements = hudElements(disclosure);
  const kyoto = inKyoto(game, kyotoAway);
  const unread = Object.values(game.friends).reduce((n, f) => n + (f.unread ?? 0), 0);

  // ---- create the 3D world once ----
  useEffect(() => {
    let w: TokyoWorld | null = null;
    try {
      const mode = useStore.getState().settings.graphics;
      w = new TokyoWorld({
        canvas: canvasRef.current!,
        characters: CHARACTERS,
        playerSpec: useStore.getState().profile!.avatar,
        quality: mode === 'auto' ? 'auto' : mode,
        labels: npcLabels(useStore.getState().uiLang),
        // learning German, Dutch, Spanish or Russian: Berlin's, Amsterdam's, Madrid's or Moscow's street instead of Tokyo's
        district: TOWN,
      });
      w.start();
      setWorld(w);
      (window as unknown as { __world?: TokyoWorld }).__world = w;
    } catch (e) {
      console.error('3D view failed', e);
      setFailed(true);
    }
    return () => {
      w?.dispose();
    };
  }, []);

  /** Carries out a plan; a window plan opens the read-only Goods sheet over the world. */
  const run = (plan: Plan) => {
    setSheet(null);
    setMenu(false);
    if (plan.t === 'window') setGoods({ shopId: plan.shopId, window: true });
    else if (plan.t === 'kyoto') beginKyoto();
    else runPlan(plan);
  };

  /** Panels, doors and shop fronts are routed game first (§7.6); returns whether the pick was taken. */
  const routePicked = (id: string, route: PickRoute): boolean => {
    if (!route) return false;
    const e = envRef.current;
    if (route.t === 'vending' || route.t === 'ticket') {
      // the panel's first open grants the sign discovery and its word card, so nothing of the old behaviour is lost
      const entry = entryForSign(id);
      if (entry && discover(id)) {
        blip('good', useStore.getState().settings.autoSpeak);
        haptic(12);
        openWord({ token: tokenOf(entry), source: 'sign' });
      }
      setPanel(route.t === 'vending' ? { t: 'vending' } : { t: 'ticket', kind: route.kind });
    } else if (route.t === 'own') {
      // the player's own room: the dorm is theirs until they move, the flat from the day it is rented; the other door says why it is shut
      const st = ownDoorStatus(e.state, route.door);
      if (st.t === 'open') beginOwn();
      else setDoorTip({ status: st, friend: '' });
    } else if (route.t === 'door') {
      // one entry path: an open door and the "Visit home" row both end in HomeStage (planFor: Prepare first when the pocket is not ready)
      const st = doorStatus(e, route.friend);
      const row = route.friend ? interactionRows(e, route.friend).find((r) => r.it.kind === 'visit') : undefined;
      if (st.t === 'open' && route.friend && row) run(planFor(e, row.it, route.friend));
      else if (st.t === 'hearts' || st.t === 'wait') setDoorTip({ status: st, friend: route.friend! });
      else say(t('hud.doorLocked'));
    } else if (route.t === 'shrine') {
      // the offering box opens the Shrine panel; the water basin shows the shrine manners card (wash, bow, clap, bow)
      if (route.what === 'box') go('shrine');
      else if (PACK.culture.some((c) => c.id === 'cc_sanpai')) useUi.getState().showCulture('cc_sanpai');
    } else if (route.t === 'crane') {
      // the crane game: goes are bought from Shota first (in Japanese); the machine says so when there are none
      if ((getGame().arcade?.plays ?? 0) > 0) go('crane');
      else say(t('cr.noPlays'));
    } else if (route.t === 'karaoke') {
      // the door: the invite sheet says who can come, or that a room is booked at Nanami's desk first
      useKaraoke.getState().setOpen(true);
    } else if (route.t === 'festival') {
      // a festival stall (Kenji's row) or the stage (the speech, through its rehearsal); nothing while the row is not open. The goldfish
      // scoop sells no food: a line of its own
      const line = festivalLineOf(route.pick);
      if (line) {
        say(t(line));
        return true;
      }
      const plan = festivalPlan(e, route.pick);
      if (!plan) return false;
      run(plan);
    } else {
      const shop = shopById(route.shopId);
      if (!shop) return false;
      if (e.state.chapter.n >= shop.openChapter) setGoods({ shopId: shop.id, window: false });
      else setSheet({ kind: 'shop', id: shop.id });
    }
    return true;
  };

  // ---- world events ----
  useEffect(() => {
    if (!world) return;
    return world.on((e) => {
      if (e.type === 'nearby') setNearby(e.id);
      else if (e.type === 'pick') {
        if (routePicked(e.id, routePick(e.id))) return;
        const entry = entryForSign(e.id);
        if (!entry) return;
        const fresh = discover(e.id);
        blip(fresh ? 'good' : 'tap', useStore.getState().settings.autoSpeak);
        haptic(12);
        openWord({ token: tokenOf(entry), source: 'sign' });
        if (fresh) say(t('sign.found', { n: 2 }), 'good');
      } else if (e.type === 'spot') {
        // `stats.spots` keeps the id without the world's prefix (objective `visit spot:pond`)
        dispatch({ t: 'spot', id: e.id.replace(/^spot:/, '') });
      } else if (e.type === 'quality' && e.quality === 'low') {
        // (not over Koko's tour on a first visit: the switch is made either way, and Settings shows it)
        if (useStore.getState().settings.seenTutorial) say(t('w.lowFps'));
      } else if (e.type === 'walk' && e.auto) {
        // the goal card's walk (and the map's, the phone's): a Stop button while it lasts, a word when the way stayed shut
        setWalking(e.phase === 'start');
        if (e.phase === 'blocked') say(t('hud.walk.blocked'));
      }
    });
    // routePicked reads everything through refs and stable store actions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, t, discover, openWord, say]);

  // the shared world (docs/SHARED_WORLD.md) draws the other real people in this world and reads this player's position from it
  const myName = useStore((s) => s.profile?.name ?? '');
  useEffect(() => {
    if (!world) return;
    attachSharedWorld(world, myName);
    return () => attachSharedWorld(null, myName);
  }, [world, myName]);
  // the street with its HUD is in sight; a friend's home and the player's own room have the chat too, but not the HUD's news
  const inHome = !!visit || !!own;
  const streetView = screen === 'world' && !inConvo && !ritual && !kyoto;
  useSharedNotices(streetView && !inHome);
  const sharedOpen = useShared((s) => s.sheet);
  const chatOpen = useShared((s) => s.chatOpen);
  // the chat closes when the street goes out of sight: it would be in the way when the player comes back from a conversation
  useEffect(() => {
    if (!streetView) useShared.getState().openChat(false);
  }, [streetView]);

  // keep the 3D scene in step with app state
  useEffect(() => {
    if (!world) return;
    // the panel fallback covers the street: nothing behind it needs drawing
    world.setActive(screen === 'world' && !panelRoom && !kyoto);
  }, [world, screen, panelRoom, kyoto]);
  // the wish ritual: the shrine priest stands by the shrine while it runs, so the shrine_wish talk happens there (world: setShrineGuest)
  const ritualOn = !!ritual;
  useEffect(() => {
    (world as unknown as { setShrineGuest?: (id: string | null) => void } | null)?.setShrineGuest?.(ritualOn ? WISH_HOST : null);
  }, [world, ritualOn]);
  // the karaoke room: the friend the player sings with stands at the karaoke box while the talk runs
  const karaokeGuest = useUi((s) => (s.convo?.scenarioId === 'karaoke_room' ? s.convo.characterId : null));
  useEffect(() => {
    world?.setKaraokeGuest(karaokeGuest);
  }, [world, karaokeGuest]);
  useEffect(() => {
    world?.setDiscovered(discovered);
  }, [world, discovered]);
  useEffect(() => {
    world?.setNpcLabels(npcLabels(lang));
  }, [world, lang]);
  useEffect(() => {
    world?.setQualityMode(settings.graphics);
  }, [world, settings.graphics]);
  // shutters by chapter, NPC badges (lesson / new / done / locked), ride and speed
  useEffect(() => {
    if (world) syncWorld(world, env, { completed, lessonsDone });
  }, [world, env, completed, lessonsDone]);

  /** What Talk does: the one open option directly, or the sheet when there are several (§6.1). */
  const talk = (id: string) => {
    const c = characterById(id);
    if (!c) return;
    setMenu(false);
    const rows = interactionRows(env, id);
    const open = openRows(rows);
    if (needsSheet(rows) || (open.length === 0 && rows.length > 0)) {
      setSheet({ kind: 'npc', id });
      return;
    }
    if (open.length === 1) {
      run(planFor(env, open[0].it, id));
      return;
    }
    // no table for this character: what Talk always did
    const plan = legacyPlan(c);
    if (plan) run(plan);
  };

  // "practise again" from the feedback screen
  useEffect(() => {
    if (!world || !pendingTalk) return;
    world.teleportNear(pendingTalk);
    useStore.getState().setPendingTalk(null);
    const c = characterById(pendingTalk);
    const plan = c && legacyPlan(c);
    if (plan) run(plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, pendingTalk]);

  const tourOn = !settings.seenTutorial;
  const guideOpen = useGuide((s) => s.sheet);
  const busy = inConvo || !!sheet || !!goods || !!panel || !!visit || !!own || !!ritual || kyoto || tourOn || guideOpen || sharedOpen;
  // the keys walk and jump on the street and in a room; behind an open sheet they scroll the sheet instead
  const reading = inConvo || !!sheet || !!goods || !!panel || !!ritual || kyoto || guideOpen || sharedOpen;
  useEffect(() => {
    world?.setKeys(!reading);
  }, [world, reading]);
  // E or Enter talks to whoever is closest: not with the menu or a sheet open, not while typing, and not over a focused button or link
  // (Enter is that control's own there). T opens the chat of a shared world.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      if (e.key === 'Enter' && (tag === 'BUTTON' || tag === 'A')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = keyOf(e);
      if ((key === 'e' || key === 'enter') && nearby && !busy && !menu && screen === 'world') talk(nearby);
      else if (key === 't' && streetView && !reading && useShared.getState().status !== 'off') {
        e.preventDefault(); // (the letter would land in the box that opens)
        setMenu(false);
        useShared.getState().openChat(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const lvl = levelProgress(xp);
  const due = view.vocab.dueCount;

  // the tracker: the pack's next best goal (locked until done), else the first unfinished stop of the original tour
  const goal = tracked ?? legacyGoal(completed, lessonsDone);
  const walkToNpc = (id: string) => {
    const p = approachPoint(id);
    if (p && world) world.walkTo(p.x, p.z);
  };
  const goalText = goal ? goal.text[lang] : null;
  // what Koko's tour points at: the stick on a touch screen (the keys on a computer), the signs' counter, the level chips, the goal card
  const touch = useMemo(() => typeof window !== 'undefined' && !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches, []);
  const hasSigns = elements.includes('found') && TOTAL_SIGNS > 0;
  const hasLevel = elements.includes('level');
  const hasGoal = !!goal;
  const tourEnv = useMemo(() => ({ touch, signs: hasSigns, level: hasLevel, goal: hasGoal }), [touch, hasSigns, hasLevel, hasGoal]);
  const goToGoal = () => {
    const target = goalTarget(goal);
    blip('tap', settings.autoSpeak);
    if (target?.t === 'npc') walkToNpc(target.id);
    else if (target?.t === 'point') world?.walkTo(target.x, target.z);
    else if (target?.t === 'screen' && target.screen === 'vocab') go('vocab');
    else openScreen('quests', { tab: target?.t === 'screen' ? target.tab : undefined });
  };

  /** Menu > Lessons: the one lesson directly, Hanako's lesson list when there are several. */
  const talkLessons = () => {
    const rows = openRows(interactionRows(env, 'hanako').filter((r) => r.it.kind === 'lesson'));
    setMenu(false);
    if (rows.length === 1) run(planFor(env, rows[0].it, 'hanako'));
    else setSheet({ kind: 'npc', id: 'hanako', lessonsOnly: true });
  };

  const nearChar = nearby ? characterById(nearby) : null;
  const nearGoods = nearChar ? goodsShopOf(PACK, nearChar.id) : null;
  const found = discovered.filter((d) => SIGNS.some((s) => s.id === d)).length;

  // what the sheet shows
  const sheetChar = sheet?.kind === 'npc' ? characterById(sheet.id) : sheet ? characterById(keeperOf(sheet.id) ?? '') : undefined;
  const sheetShop = sheet?.kind === 'shop' ? shopById(sheet.id) : undefined;
  const sheetRows = !sheet
    ? []
    : sheet.kind === 'npc'
      ? interactionRows(env, sheet.id).filter((r) => !sheet.lessonsOnly || r.it.kind === 'lesson')
      : sheetChar
        ? interactionRows(env, sheetChar.id).filter((r) => r.it.kind === 'window')
        : [];

  return (
    <WorldCtx.Provider value={world}>
      <div className="world" dir={dir}>
        <canvas ref={canvasRef} className="world-canvas" />

        {failed && (
          <div className="world-error">
            <h2>{t('w.noWebgl')}</h2>
            <p>{t('w.noWebgl.sub')}</p>
          </div>
        )}

        {world && !inConvo && screen === 'world' && !visit && !own && !ritual && !kyoto && (
          <div
            className="hud"
            // a button clicked with the mouse lets the keyboard go again, or the space bar would press it once more instead of jumping
            onClick={(e) => {
              if (e.detail > 0) (e.target as HTMLElement).closest('button')?.blur();
            }}
          >
            <div className="hud-top">
              <div className="hud-left">
                <div className="hud-row">
                  <button className="icon-btn glass" data-guide="menu" aria-label={t('w.menu')} aria-expanded={menu} onClick={() => (setMenu(!menu), setDoorTip(null))}>
                    <Icon name={menu ? 'x' : 'menu'} size={22} />
                    {due > 0 && !menu && <span className="dot-badge">{due}</span>}
                  </button>
                  {elements.includes('level') && (
                    <>
                      <div className="chip glass lvl" title={t('s.xp', { n: xp })}>
                        <span className="lvl-n">{t('w.level', { n: lvl.level })}</span>
                        <span className="bar">
                          <i style={{ width: `${Math.round(lvl.fraction * 100)}%` }} />
                        </span>
                      </div>
                      <div className={`chip glass flame ${streak.days > 0 ? 'on' : ''}`} title={t('s.streak')}>
                        <Icon name="flame" size={16} />
                        <span>{streak.days}</span>
                      </div>
                    </>
                  )}
                  {elements.includes('phone') && (
                    <button className="icon-btn glass hud-phone" aria-label={t('hud.phone')} onClick={() => openScreen('phone', {})}>
                      <Icon name="phone" size={22} />
                      {unread > 0 && <span className="dot-badge">{unread}</span>}
                    </button>
                  )}
                </div>
                <WalletPill />
                {elements.includes('dream') && <DreamChip />}
                <SharedBar />
              </div>
              <div className="hud-right">
                <MiniMap world={world} pin={pinOf(goal)} plans={planPins} />
                {/* signs to read: Tokyo's kanji signs (Berlin has none yet) */}
                {elements.includes('found') && TOTAL_SIGNS > 0 && (
                  <div className="found glass chip" title={t('w.found', { n: found, total: TOTAL_SIGNS })}>
                    <Icon name="sparkle" size={14} /> {found}/{TOTAL_SIGNS}
                  </div>
                )}
                <InviteButton />
              </div>
            </div>

            {menu && <GameMenu showLevel={!elements.includes('level')} onClose={() => setMenu(false)} onLessons={() => talkLessons()} />}

            {/* always on the HUD (§7.5): the old "next up" card hid itself next to an NPC, but the tracker is the one thing that must stay */}
            {goal && <TrackerCard goal={goal} onGo={goToGoal} />}
            {walking && (
              <button className="walk-stop glass-card" onClick={() => world.cancelWalk()} aria-label={t('hud.walk.stopLabel')}>
                <Icon name="walk" size={16} />
                <span>{t('hud.walk.on')}</span>
                <span className="walk-stop-x">
                  <Icon name="x" size={14} /> {t('hud.walk.stop')}
                </span>
              </button>
            )}
            {!goal && (
              <div className="next-up glass-card static">
                <span className="next-text">
                  <strong>{t('f.again')}</strong>
                </span>
              </div>
            )}

            <div className="hud-bottom">
              <Joystick onMove={(x, y) => world.setMove(x, y)} />
              {nearChar && (
                <div className="hud-talk">
                  {nearGoods && (
                    <button className="icon-btn glass hud-goods-btn" aria-label={t('shop.goods')} onClick={() => setGoods({ shopId: nearGoods, window: false })}>
                      <Icon name="bag" size={22} />
                    </button>
                  )}
                  <button className="talk-btn" dir={dir} onClick={() => talk(nearChar.id)}>
                    <Portrait spec={nearChar.avatar} size={46} />
                    <span>
                      <small>{nearChar.lessonId ? t('w.lesson', { name: '' }).trim() : t('w.talk', { name: '' }).trim()}</small>
                      <strong>{displayName(nearChar, lang)}</strong>
                    </span>
                    <Icon name={dir === 'rtl' ? 'chevL' : 'chevR'} size={22} />
                  </button>
                </div>
              )}
            </div>

            <JumpButton world={world} />
            <SharedNews />

            {/* Koko, the guide: its button (and the nudge bubble) on the HUD, and its tour of the HUD until it is seen or skipped */}
            <GuideButton goal={goalText} busy={busy || menu || chatOpen} />
            {tourOn && <GuideTour env={tourEnv} goal={goalText} />}
          </div>
        )}
        {world && !inConvo && screen === 'world' && !visit && !own && !ritual && !kyoto && <GuideSheet goal={goalText} onGo={goToGoal} />}

        <HomeStage world={world} />
        <HomeOwn world={world} />
        {doorTip && !visit && !own && screen === 'world' && !inConvo && (
          <DoorTip
            status={doorTip.status}
            name={(() => {
              const c = characterById(doorTip.friend);
              return c ? displayName(c, lang) : '';
            })()}
            onClose={() => setDoorTip(null)}
          />
        )}
        {world && !inConvo && screen === 'world' && sheet && (
          <InteractionSheet
            character={sheetChar && sheet.kind === 'npc' ? sheetChar : undefined}
            shopName={sheetShop?.name}
            rows={sheetRows}
            closedUntil={sheetShop && env.state.chapter.n < sheetShop.openChapter ? sheetShop.openChapter : undefined}
            hasGoods={sheet.kind === 'npc' && !sheet.lessonsOnly && !!goodsShopOf(PACK, sheet.id)}
            onPick={(row) => run(planFor(env, row.it, sheetChar?.id ?? ''))}
            onGoods={() => {
              const shopId = sheet.kind === 'npc' ? goodsShopOf(PACK, sheet.id) : null;
              setSheet(null);
              if (shopId) setGoods({ shopId, window: false });
            }}
            onClose={() => setSheet(null)}
          />
        )}
        {world && screen === 'world' && !inConvo && <SharedSheet placeOf={() => world.place()} />}
        {world && streetView && <SharedChat />}
        {goods && screen === 'world' && <GoodsSheet shopId={goods.shopId} window={goods.window} onClose={() => setGoods(null)} />}
        {screen === 'world' && <KaraokeInvite />}
        {screen === 'world' && <SentoBath />}
        {panel?.t === 'vending' && screen === 'world' && <VendingPanel onClose={() => setPanel(null)} />}
        {panel?.t === 'ticket' && screen === 'world' && <TicketPanel kind={panel.kind} onClose={() => setPanel(null)} />}
        {ritual && !kyoto && screen === 'world' && !inConvo && <WishRitual />}
        {kyoto && screen === 'world' && !inConvo && <KyotoPanel />}
      </div>
    </WorldCtx.Provider>
  );
}

export { SCENARIOS };
