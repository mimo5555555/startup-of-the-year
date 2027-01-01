// The language being learned (German step 3): read once at start from `lw.target`. Japanese by default, with every registry, the
// pack, the stores and the app's words as before; German switches all of them, keeps its own saves, and speaks of German and Berlin.
import './_fakeStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { putSaved, saved, wipeSaved } from './_fakeStorage';

afterEach(() => {
  wipeSaved();
  vi.resetModules();
});

describe('learning Japanese (the default)', () => {
  it('reads Tokyo’s registries, the Japanese pack and engine, the store prefix it always had', async () => {
    const t = await import('../src/target');
    const { JP_PACK, LEXICON } = await import('@lw/content');
    const { targetLanguage } = await import('@lw/engine');
    const { PACK } = await import('../src/game/pack');
    expect(t.TARGET).toBe('ja');
    expect(t.IS_GERMAN).toBe(false);
    expect(t.LEXICON).toBe(LEXICON);
    expect(t.STORE_PREFIX).toBe('lw.v1.');
    expect(t.TARGET_LOCALE).toBe('ja-JP');
    expect(t.scenarioById('konbini')).toBeDefined();
    expect(t.scenarioById('berlin_bakery')).toBeUndefined();
    expect(targetLanguage().id).toBe('ja');
    expect(PACK).toBe(JP_PACK);
    const { translate } = await import('../src/i18n');
    expect(translate('en', 'app.tagline')).toContain('Tokyo');
    expect(translate('en', 'quests.reward', { n: '2,500' })).toBe('Reward: ¥2,500');
  });
});

describe('learning German', () => {
  it('reads Berlin’s registries, the Berlin pack and the German engine, and saves under its own prefix', async () => {
    putSaved('lw.target', 'de');
    const t = await import('../src/target');
    const { BERLIN_PACK, DE_LEXICON } = await import('@lw/content');
    const { targetLanguage } = await import('@lw/engine');
    const { PACK } = await import('../src/game/pack');
    expect(t.TARGET).toBe('de');
    expect(t.LEXICON).toBe(DE_LEXICON);
    expect(t.STORE_PREFIX).toBe('lw.de.v1.');
    expect(t.TARGET_LOCALE).toBe('de-DE');
    expect(t.scenarioById('berlin_bakery')).toBeDefined();
    expect(t.scenarioById('konbini')).toBeUndefined();
    expect(t.CHARACTERS.map((c) => c.id)).toContain('jana');
    expect(t.segmentFree('zwei broetchen, bitte').map((x) => x.s)).toEqual(['zwei', 'broetchen', ',', 'bitte']);
    expect(targetLanguage().id).toBe('de');
    expect(PACK).toBe(BERLIN_PACK);
  });

  it('speaks of German and Berlin in the app’s own words, and writes amounts in euros', async () => {
    putSaved('lw.target', 'de');
    const { translate } = await import('../src/i18n');
    expect(translate('en', 'app.tagline')).toBe('Walk around Berlin. Talk to people. Learn German by using it.');
    expect(translate('en', 'audio.speaker.noVoice')).toBe('No German voice installed');
    expect(translate('ar', 'audio.speaker.noVoice')).toContain('ألماني');
    expect(translate('en', 'quests.reward', { n: '3,000' })).toBe('Reward: 30,00 €');
    expect(translate('en', 'quests.reward', { n: 123456 })).toBe('Reward: 1.234,56 €');
    expect(translate('en', 'shop.notEnough')).toBe('Not enough euros');
    expect(translate('ar', 'hud.enoughYen')).toBe('لديك ما يكفي من اليورو');
  });

  it('starts the German notebook with German greetings, and keeps the UI language picked before the restart', async () => {
    putSaved('lw.target', 'de');
    putSaved('lw.target.ui', 'ar');
    const { useStore } = await import('../src/store');
    expect(useStore.getState().uiLang).toBe('ar');
    useStore.getState().completeOnboarding({ name: 'Sam', l1: 'ar', level: 'A1', goal: 'travel', age: 'adults', topics: ['food', 'music', 'travel'], avatar: {} as never, createdAt: new Date().toISOString() });
    expect(useStore.getState().vocab.map((v) => v.s)).toEqual(['Hallo!', 'Guten Morgen!', 'Bitte.', 'Danke!', 'Tschüss!']);
  });

  it('a Berlin regular gets the regular’s flag and small talk Berlin has lines for, on every visit and any day of the year', async () => {
    putSaved('lw.target', 'de');
    const { regularFlags } = await import('../src/game/regulars');
    const { BERLIN_PACK, BERLIN_TALK_TOPICS } = await import('@lw/content');
    const { createGameState } = await import('@lw/game');
    const meta = BERLIN_PACK.scenarioMeta.find((m) => m.id === 'berlin_bakery')!;
    const base = createGameState(BERLIN_PACK, Date.UTC(2030, 0, 1));
    expect(regularFlags(BERLIN_PACK, base, meta)).toEqual({});
    for (let plays = 1; plays <= 12; plays++) {
      for (let day = 0; day < 365; day += 9) {
        const state = { ...base, runs: { berlin_bakery: { ...(base.runs.berlin_bakery ?? {}), count: plays } as never } };
        const flags = regularFlags(BERLIN_PACK, state, meta, Date.UTC(2030, 0, 1) + day * 86_400_000);
        expect(flags.regular, `${plays}`).toBe(true);
        for (const f of Object.keys(flags).filter((k) => k.startsWith('talk_'))) expect(BERLIN_TALK_TOPICS[f.slice(5)], f).toBeDefined();
      }
    }
  });

  it('keeps Tokyo’s lessons and Mini-theatre out of Berlin’s menu; Japanese keeps them', async () => {
    putSaved('lw.target', 'de');
    const de = await import('../src/game/worldSync');
    expect(de.menuIds({ friends: true, phoneIcon: false })).toEqual({ play: ['quests', 'friends', 'calls', 'together', 'wallet'], study: ['vocab', 'stats', 'settings'] });
    wipeSaved();
    vi.resetModules();
    const ja = await import('../src/game/worldSync');
    expect(ja.menuIds({ friends: true, phoneIcon: false })).toEqual({ play: ['quests', 'friends', 'calls', 'together', 'wallet', 'lessons'], study: ['vocab', 'theatre', 'stats', 'settings'] });
  });

  it('Berlin’s friends: a chat of the day at a German topic, a callback naming the hobby in German, presents named in German', async () => {
    putSaved('lw.target', 'de');
    const { planFriendConvo, handOverOption, giftChoices, pickCallback } = await import('../src/game/friendsLogic');
    const { BERLIN_PACK, berlinScenarioById } = await import('@lw/content');
    const { createGameState, emptyFriend } = await import('@lw/game');
    const st = createGameState(BERLIN_PACK, Date.UTC(2030, 0, 1));
    const sc = berlinScenarioById('smalltalk_lena')!;
    const plan = planFriendConvo(BERLIN_PACK, st, { scenarioId: 'smalltalk_lena', characterId: 'lena' }, { nodeIds: Object.keys(sc.nodes), interests: ['food'], rng: () => 0.3 })!;
    expect(plan.kind).toBe('talk');
    expect(plan.startNode && sc.nodes[plan.startNode]).toBeTruthy();
    const f = { ...emptyFriend(0), ap: 9999, facts: { hobby: 'cooking', favFood: 'currywurst' } };
    const cb = pickCallback(f, 5, 3)!;
    expect(Object.values(cb.vars)[0]?.ja).toMatch(/^(Kochen|Currywurst)$/);
    expect(handOverOption(BERLIN_PACK, 'bakery:brezel')?.ja).toBe('eine Brezel');
    expect(handOverOption(BERLIN_PACK, 'flohmarkt:platte')?.ja).toBe('eine Schallplatte');
    const owned = { ...st, owned: { ...st.owned, 'bakery:pfannkuchen': { ...(st.owned['bakery:pfannkuchen'] ?? {}), qty: 1 } } } as typeof st;
    expect(giftChoices(BERLIN_PACK, owned).map((c) => c.itemId)).toContain('bakery:pfannkuchen');
  });

  it('a choice saves the target and the UI language, then restarts', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    const t = await import('../src/target');
    t.chooseTarget('de', 'ar');
    expect(saved('lw.target')).toBe('de');
    expect(saved('lw.target.ui')).toBe('ar');
    expect(reload).toHaveBeenCalledTimes(1);
    t.chooseTarget('ja'); // the language already learned in this run: nothing to do
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('learning Dutch', () => {
  it('reads Amsterdam’s registries, the Amsterdam pack and the Dutch engine, and saves under its own prefix', async () => {
    putSaved('lw.target', 'nl');
    const t = await import('../src/target');
    const { AMSTERDAM_PACK, AMSTERDAM_SIGNS, NL_LEXICON } = await import('@lw/content');
    const { targetLanguage } = await import('@lw/engine');
    const { PACK } = await import('../src/game/pack');
    expect(t.TARGET).toBe('nl');
    expect(t.IS_DUTCH).toBe(true);
    expect(t.IS_JAPANESE).toBe(false);
    expect(t.IS_GERMAN).toBe(false);
    expect(t.LEXICON).toBe(NL_LEXICON);
    expect(t.SIGNS).toBe(AMSTERDAM_SIGNS);
    expect(t.STORE_PREFIX).toBe('lw.nl.v1.');
    expect(t.TARGET_LOCALE).toBe('nl-NL');
    expect(t.VOICE_BASE).toBe('voice-nl/');
    expect(t.TARGET_OWN_NAME).toBe('Nederlands');
    expect(t.scenarioById('ams_cafe')).toBeDefined();
    expect(t.scenarioById('berlin_bakery')).toBeUndefined();
    expect(t.scenarioById('konbini')).toBeUndefined();
    expect(t.CHARACTERS.map((c) => c.id)).toContain('femke');
    expect(t.segmentFree('twee koffie, graag').map((x) => x.s)).toEqual(['twee', 'koffie', ',', 'graag']);
    expect(targetLanguage().id).toBe('nl');
    expect(PACK).toBe(AMSTERDAM_PACK);
  });

  it('speaks of Dutch and Amsterdam in the app’s own words, and writes amounts the Dutch way', async () => {
    putSaved('lw.target', 'nl');
    const { translate } = await import('../src/i18n');
    expect(translate('en', 'app.tagline')).toBe('Walk around Amsterdam. Talk to people. Learn Dutch by using it.');
    expect(translate('en', 'audio.speaker.noVoice')).toBe('No Dutch voice installed');
    expect(translate('ar', 'audio.speaker.noVoice')).toContain('هولندي');
    expect(translate('en', 'quests.reward', { n: '3,000' })).toBe('Reward: € 30,00');
    expect(translate('en', 'quests.reward', { n: 123456 })).toBe('Reward: € 1.234,56');
    // the pickers name every language in its own words, whatever is learned
    expect(translate('en', 'ob.learn.ja')).toBe('Japanese in Tokyo');
    expect(translate('en', 'ob.learn.nl')).toBe('Dutch in Amsterdam');
  });

  it('prices in conversations read the Dutch way, and a quoted price reads back as cents', async () => {
    putSaved('lw.target', 'nl');
    const { yenVar } = await import('../src/game/convoHooks');
    const v = yenVar(250);
    expect(v.gloss?.en).toBe('€2.50');
    expect(v.ja).toContain('2,50');
  });

  it('starts the Dutch notebook with Dutch greetings', async () => {
    putSaved('lw.target', 'nl');
    const { useStore } = await import('../src/store');
    useStore.getState().completeOnboarding({ name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: ['food', 'music', 'travel'], avatar: {} as never, createdAt: new Date().toISOString() });
    expect(useStore.getState().vocab.map((v) => v.s)).toEqual(['Hallo!', 'Goedemorgen!', 'Graag.', 'Dank u wel!', 'Doei!']);
    expect(saved('lw.v1.state')).toBeNull();
  });

  it('an Amsterdam regular gets the regular’s flag and small talk Amsterdam has lines for, in every shop, any day of the year', async () => {
    putSaved('lw.target', 'nl');
    const { regularFlags } = await import('../src/game/regulars');
    const { AMSTERDAM_PACK, AMSTERDAM_TALK_TOPICS, AMSTERDAM_SHOP_TALK } = await import('@lw/content');
    const { createGameState } = await import('@lw/game');
    const base = createGameState(AMSTERDAM_PACK, Date.UTC(2030, 0, 1));
    const shops = AMSTERDAM_PACK.scenarioMeta.filter((m) => m.kind === 'shop');
    expect(shops.map((m) => m.id).sort()).toEqual(Object.keys(AMSTERDAM_SHOP_TALK).sort());
    for (const meta of shops) {
      expect(regularFlags(AMSTERDAM_PACK, base, meta)).toEqual({});
      for (let plays = 1; plays <= 9; plays++) {
        for (let day = 0; day < 365; day += 13) {
          const state = { ...base, chapter: { ...base.chapter, n: 3 }, runs: { [meta.id]: { ...(base.runs[meta.id] ?? {}), count: plays } as never } };
          const flags = regularFlags(AMSTERDAM_PACK, state, meta, Date.UTC(2030, 0, 1) + day * 86_400_000);
          expect(flags.regular, `${meta.id} ${plays}`).toBe(true);
          for (const f of Object.keys(flags).filter((k) => k.startsWith('talk_'))) expect(AMSTERDAM_TALK_TOPICS[f.slice(5)], `${meta.id} ${f}`).toBeDefined();
        }
      }
    }
  });

  it('keeps Tokyo’s lessons and Mini-theatre out of Amsterdam’s menu, and offers all five languages', async () => {
    putSaved('lw.target', 'nl');
    const nl = await import('../src/game/worldSync');
    expect(nl.menuIds({ friends: true, phoneIcon: false })).toEqual({ play: ['quests', 'friends', 'calls', 'together', 'wallet'], study: ['vocab', 'stats', 'settings'] });
    const t = await import('../src/target');
    expect(t.TARGETS).toEqual(['ja', 'de', 'nl', 'es', 'ru']);
    expect(t.TARGET_NAMES).toEqual({ ja: '日本語', de: 'Deutsch', nl: 'Nederlands', es: 'Español', ru: 'Русский' });
  });
});

describe('learning Spanish', () => {
  it('reads Madrid’s registries, the Madrid pack and the Spanish engine, and saves under its own prefix', async () => {
    putSaved('lw.target', 'es');
    const t = await import('../src/target');
    const { MADRID_PACK, MADRID_SIGNS, ES_LEXICON } = await import('@lw/content');
    const { targetLanguage } = await import('@lw/engine');
    const { PACK } = await import('../src/game/pack');
    expect(t.TARGET).toBe('es');
    expect(t.IS_SPANISH).toBe(true);
    expect(t.IS_JAPANESE || t.IS_GERMAN || t.IS_DUTCH).toBe(false);
    expect(t.LEXICON).toBe(ES_LEXICON);
    expect(t.SIGNS).toBe(MADRID_SIGNS);
    expect(t.STORE_PREFIX).toBe('lw.es.v1.');
    expect(t.TARGET_LOCALE).toBe('es-ES');
    expect(t.VOICE_BASE).toBe('voice-es/');
    expect(t.TARGET_OWN_NAME).toBe('Español');
    expect(t.scenarioById('mad_bar')).toBeDefined();
    expect(t.scenarioById('ams_cafe')).toBeUndefined();
    expect(t.CHARACTERS.map((c) => c.id)).toContain('lola');
    expect(t.segmentFree('dos cafés, por favor').map((x) => x.s)).toEqual(['dos', 'cafés', ',', 'por', 'favor']);
    expect(targetLanguage().id).toBe('es');
    expect(PACK).toBe(MADRID_PACK);
  });

  it('speaks of Spanish and Madrid in the app’s own words, and writes amounts the Spanish way', async () => {
    putSaved('lw.target', 'es');
    const { translate } = await import('../src/i18n');
    expect(translate('en', 'app.tagline')).toBe('Walk around Madrid. Talk to people. Learn Spanish by using it.');
    expect(translate('en', 'audio.speaker.noVoice')).toBe('No Spanish voice installed');
    expect(translate('ar', 'audio.speaker.noVoice')).toContain('إسباني');
    expect(translate('en', 'quests.reward', { n: '3,000' })).toBe('Reward: 30,00 €');
    expect(translate('en', 'ob.learn.es')).toBe('Spanish in Madrid');
    expect(translate('en', 'ob.learn.nl')).toBe('Dutch in Amsterdam');
  });

  it('prices in conversations read the Spanish way; the notebook starts with Spanish greetings', async () => {
    putSaved('lw.target', 'es');
    const { yenVar } = await import('../src/game/convoHooks');
    const v = yenVar(250);
    expect(v.gloss?.en).toBe('€2.50');
    expect(v.ja).toBe('2,50 €');
    const { useStore } = await import('../src/store');
    useStore.getState().completeOnboarding({ name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: ['food', 'music', 'travel'], avatar: {} as never, createdAt: new Date().toISOString() });
    expect(useStore.getState().vocab.map((v) => v.s)).toEqual(['¡Hola!', '¡Buenos días!', 'Por favor.', '¡Gracias!', '¡Hasta luego!']);
    expect(saved('lw.v1.state')).toBeNull();
  });

  it('keeps Tokyo’s lessons and Mini-theatre out of Madrid’s menu', async () => {
    putSaved('lw.target', 'es');
    const es = await import('../src/game/worldSync');
    expect(es.menuIds({ friends: true, phoneIcon: false })).toEqual({ play: ['quests', 'friends', 'calls', 'together', 'wallet'], study: ['vocab', 'stats', 'settings'] });
  });

  it('a Madrid regular gets the regular’s flag and small talk Madrid has lines for, in every shop, any day of the year', async () => {
    putSaved('lw.target', 'es');
    const { regularFlags } = await import('../src/game/regulars');
    const { MADRID_PACK, MADRID_TALK_TOPICS, MADRID_TALK_TOPICS_TU, MADRID_SHOP_TALK } = await import('@lw/content');
    const { createGameState } = await import('@lw/game');
    const base = createGameState(MADRID_PACK, Date.UTC(2030, 0, 1));
    const shops = MADRID_PACK.scenarioMeta.filter((m) => m.kind === 'shop');
    expect(shops.map((m) => m.id).sort()).toEqual(Object.keys(MADRID_SHOP_TALK).sort());
    for (const meta of shops) {
      expect(regularFlags(MADRID_PACK, base, meta)).toEqual({});
      for (let plays = 1; plays <= 9; plays++) {
        for (let day = 0; day < 365; day += 13) {
          const state = { ...base, chapter: { ...base.chapter, n: 3 }, runs: { [meta.id]: { ...(base.runs[meta.id] ?? {}), count: plays } as never } };
          const flags = regularFlags(MADRID_PACK, state, meta, Date.UTC(2030, 0, 1) + day * 86_400_000);
          expect(flags.regular, `${meta.id} ${plays}`).toBe(true);
          for (const f of Object.keys(flags).filter((k) => k.startsWith('talk_'))) {
            expect(MADRID_TALK_TOPICS[f.slice(5)], `${meta.id} ${f}`).toBeDefined();
            expect(MADRID_TALK_TOPICS_TU[f.slice(5)], `${meta.id} ${f}`).toBeDefined();
          }
        }
      }
    }
  });

  it('Madrid’s friends: a chat of the day at a Spanish topic, a callback naming the hobby in Spanish, presents named in Spanish', async () => {
    putSaved('lw.target', 'es');
    const { planFriendConvo, handOverOption, giftChoices, pickCallback } = await import('../src/game/friendsLogic');
    const { MADRID_PACK, madridScenarioById } = await import('@lw/content');
    const { createGameState, emptyFriend } = await import('@lw/game');
    const st = createGameState(MADRID_PACK, Date.UTC(2030, 0, 1));
    const sc = madridScenarioById('smalltalk_lucia')!;
    const plan = planFriendConvo(MADRID_PACK, st, { scenarioId: 'smalltalk_lucia', characterId: 'lucia' }, { nodeIds: Object.keys(sc.nodes), interests: ['food'], rng: () => 0.3 })!;
    expect(plan.kind).toBe('talk');
    expect(plan.startNode && sc.nodes[plan.startNode]).toBeTruthy();
    const f = { ...emptyFriend(0), ap: 9999, facts: { hobby: 'movies', favFood: 'paella' } };
    const cb = pickCallback(f, 5, 3)!;
    expect(Object.values(cb.vars)[0]?.ja).toMatch(/^(el cine|paella)$/);
    expect(handOverOption(MADRID_PACK, 'panaderia:napolitana')?.ja).toBe('una napolitana');
    expect(handOverOption(MADRID_PACK, 'churreria:cafe')?.ja).toBe('un café con leche');
    expect(handOverOption(MADRID_PACK, 'mad_aceite')?.ja).toBe('una lata de aceite');
    const owned = { ...st, owned: { ...st.owned, 'mad_aceite': { ...(st.owned['mad_aceite'] ?? {}), qty: 1 } } } as typeof st;
    expect(giftChoices(MADRID_PACK, owned).map((c) => c.itemId)).toContain('mad_aceite');
  });
});

describe('learning Russian', () => {
  it('reads Moscow’s registries, the Moscow pack and the Russian engine, and saves under its own prefix', async () => {
    putSaved('lw.target', 'ru');
    const t = await import('../src/target');
    const { MOSCOW_PACK, MOSCOW_SIGNS, RU_LEXICON } = await import('@lw/content');
    const { targetLanguage } = await import('@lw/engine');
    const { PACK } = await import('../src/game/pack');
    expect(t.TARGET).toBe('ru');
    expect(t.IS_RUSSIAN).toBe(true);
    expect(t.IS_JAPANESE || t.IS_GERMAN || t.IS_DUTCH || t.IS_SPANISH).toBe(false);
    expect(t.LEXICON).toBe(RU_LEXICON);
    expect(t.SIGNS).toBe(MOSCOW_SIGNS);
    expect(t.STORE_PREFIX).toBe('lw.ru.v1.');
    expect(t.TARGET_LOCALE).toBe('ru-RU');
    expect(t.VOICE_BASE).toBe('voice-ru/');
    expect(t.TARGET_OWN_NAME).toBe('Русский');
    expect(t.scenarioById('mos_kofeinya')).toBeDefined();
    expect(t.scenarioById('mad_bar')).toBeUndefined();
    expect(t.CHARACTERS.map((c) => c.id)).toContain('dasha');
    expect(t.segmentFree('два капучино, пожалуйста').map((x) => x.s)).toEqual(['два', 'капучино', ',', 'пожалуйста']);
    for (const s of MOSCOW_SIGNS) expect(RU_LEXICON.get(s.lex), s.id).toBeDefined();
    expect(targetLanguage().id).toBe('ru');
    expect(PACK).toBe(MOSCOW_PACK);
  });

  it('speaks of Russian and Moscow in the app’s own words, and writes amounts in rubles', async () => {
    putSaved('lw.target', 'ru');
    const { translate } = await import('../src/i18n');
    expect(translate('en', 'app.tagline')).toBe('Walk around Moscow. Talk to people. Learn Russian by using it.');
    expect(translate('en', 'audio.speaker.noVoice')).toBe('No Russian voice installed');
    expect(translate('ar', 'audio.speaker.noVoice')).toContain('روسي');
    expect(translate('en', 'quests.reward', { n: '300000' })).toBe('Reward: 3 000 ₽');
    expect(translate('en', 'quests.reward', { n: '2150' })).toBe('Reward: 21,50 ₽');
    expect(translate('en', 'ob.learn.ru')).toBe('Russian in Moscow');
    // the money is named as Moscow's: the dream tracker, the pay panel, the hints
    expect(translate('en', 'hud.enoughYen')).toBe('You have enough rubles');
    expect(translate('ar', 'hud.enoughYen')).toBe('لديك ما يكفي من الروبل');
    expect(translate('en', 'shop.notEnough')).toBe('Not enough rubles');
    expect(translate('ar', 'shop.notEnough')).toBe('الروبل لا يكفي');
    expect(translate('en', 'hud.moreYen', { n: '50,000' })).toBe('500 ₽ to go');
    expect(translate('en', 'dream.yenLabel')).toBe('Rubles');
    for (const lang of ['en', 'ar'] as const) for (const k of ['hud.enoughYen', 'shop.notEnough', 'panel.hint.earn', 'wallet.emptyReceipts', 'dream.yenLabel', 'debrief.keepSub', 'prep.peek.echo'] as const) expect(translate(lang, k), `${lang} ${k}`).not.toMatch(/\byen\b|\bYen\b|الين/);
  });

  it('prices in conversations read the Russian way; the notebook starts with Russian greetings; the reading aid is on', async () => {
    putSaved('lw.target', 'ru');
    const { yenVar } = await import('../src/game/convoHooks');
    const v = yenVar(25000);
    expect(v.gloss?.en).toBe('250 rubles');
    expect(v.ja).toBe('250 ₽');
    const { useStore } = await import('../src/store');
    expect(useStore.getState().settings.romaji).toBe(true);
    useStore.getState().completeOnboarding({ name: 'Sam', l1: 'en', level: 'A1', goal: 'travel', age: 'adults', topics: ['food', 'music', 'travel'], avatar: {} as never, createdAt: new Date().toISOString() });
    const vocab = useStore.getState().vocab;
    expect(vocab.map((v) => v.s)).toEqual(['Здравствуйте!', 'Привет!', 'Пожалуйста.', 'Спасибо!', 'До свидания!']);
    expect(vocab[1]!.rom).toBe('privét!');
    expect(saved('lw.v1.state')).toBeNull();
  });

  it('keeps Tokyo’s lessons and Mini-theatre out of Moscow’s menu', async () => {
    putSaved('lw.target', 'ru');
    const ru = await import('../src/game/worldSync');
    expect(ru.menuIds({ friends: true, phoneIcon: false })).toEqual({ play: ['quests', 'friends', 'calls', 'together', 'wallet'], study: ['vocab', 'stats', 'settings'] });
  });

  it('a Moscow regular gets the regular’s flag and small talk Moscow has lines for, in every shop, any day of the year', async () => {
    putSaved('lw.target', 'ru');
    const { regularFlags } = await import('../src/game/regulars');
    const { MOSCOW_PACK, MOSCOW_TALK_TOPICS, MOSCOW_SHOP_TALK } = await import('@lw/content');
    const { createGameState } = await import('@lw/game');
    const base = createGameState(MOSCOW_PACK, Date.UTC(2030, 0, 1));
    const shops = MOSCOW_PACK.scenarioMeta.filter((m) => m.kind === 'shop');
    expect(shops.map((m) => m.id).sort()).toEqual(Object.keys(MOSCOW_SHOP_TALK).sort());
    for (const meta of shops) {
      expect(regularFlags(MOSCOW_PACK, base, meta)).toEqual({});
      for (let plays = 1; plays <= 9; plays++) {
        for (let day = 0; day < 365; day += 13) {
          const state = { ...base, chapter: { ...base.chapter, n: 3 }, runs: { [meta.id]: { ...(base.runs[meta.id] ?? {}), count: plays } as never } };
          const flags = regularFlags(MOSCOW_PACK, state, meta, Date.UTC(2030, 0, 1) + day * 86_400_000);
          expect(flags.regular, `${meta.id} ${plays}`).toBe(true);
          for (const f of Object.keys(flags).filter((k) => k.startsWith('talk_'))) expect(MOSCOW_TALK_TOPICS[f.slice(5)], `${meta.id} ${f}`).toBeDefined();
        }
      }
    }
  });

  it('Moscow’s friends: a chat of the day at a Russian topic, a callback naming the hobby and the food in Russian', async () => {
    putSaved('lw.target', 'ru');
    const { planFriendConvo, pickCallback } = await import('../src/game/friendsLogic');
    const { MOSCOW_PACK, moscowScenarioById } = await import('@lw/content');
    const { createGameState, emptyFriend } = await import('@lw/game');
    const st = createGameState(MOSCOW_PACK, Date.UTC(2030, 0, 1));
    const sc = moscowScenarioById('smalltalk_anya')!;
    const plan = planFriendConvo(MOSCOW_PACK, st, { scenarioId: 'smalltalk_anya', characterId: 'anya' }, { nodeIds: Object.keys(sc.nodes), interests: ['food'], rng: () => 0.3 })!;
    expect(plan.kind).toBe('talk');
    expect(plan.startNode && sc.nodes[plan.startNode]).toBeTruthy();
    const f = { ...emptyFriend(0), ap: 9999, facts: { hobby: 'movies', favFood: 'pizza' } };
    const cb = pickCallback(f, 5, 3)!;
    expect(Object.values(cb.vars)[0]?.ja).toMatch(/^(кино|пиццу)$/);
  });

  it('Moscow’s friends: presents named in Russian, the gingerbread among them', async () => {
    putSaved('lw.target', 'ru');
    const { handOverOption, giftChoices } = await import('../src/game/friendsLogic');
    const { MOSCOW_PACK } = await import('@lw/content');
    const { createGameState } = await import('@lw/game');
    const st = createGameState(MOSCOW_PACK, Date.UTC(2030, 0, 1));
    expect(handOverOption(MOSCOW_PACK, 'bulochnaya:vishnya')?.ja).toBe('пирожок с вишней');
    expect(handOverOption(MOSCOW_PACK, 'tsvety:rozy')?.ja).toBe('роза');
    expect(handOverOption(MOSCOW_PACK, 'mos_pryanik')?.ja).toBe('тульский пряник');
    expect(handOverOption(MOSCOW_PACK, 'stolovaya:borshch')).toBeUndefined();
    const owned = { ...st, owned: { ...st.owned, mos_pryanik: { ...(st.owned['mos_pryanik'] ?? {}), qty: 1 } } } as typeof st;
    expect(giftChoices(MOSCOW_PACK, owned).map((c) => c.itemId)).toContain('mos_pryanik');
  });
});

describe.each(['ja', 'es', 'nl', 'de', 'ru'])('names on the screens, learning %s', (target) => {
  // (the friends and shopkeepers of Moscow were 「Аня Смирнова」 in the English screens too, while the goals said 「Anya」)
  it('people, shops and goods are written in letters the player reads; the street shows the name as the town writes it, too', async () => {
    if (target !== 'ja') putSaved('lw.target', target);
    const { CHARACTERS } = await import('../src/target');
    const { displayName, npcLabels } = await import('../src/content');
    const { PACK } = await import('../src/game/pack');
    for (const c of CHARACTERS) {
      expect(displayName(c, 'en'), c.id).toMatch(/^[\p{Script=Latin}\p{P}\s]+$/u);
      expect(displayName(c, 'ar'), c.id).toMatch(/^[\p{Script=Arabic}\p{M}\p{P}\s]+$/u);
      for (const lang of ['en', 'ar'] as const) expect(npcLabels(lang)[c.id], c.id).toContain(c.name.ja);
      expect(npcLabels('en')[c.id], c.id).toContain(c.name.en);
    }
    for (const x of [...PACK.shops, ...PACK.items, ...PACK.menu]) {
      expect(x.name.en, x.id).toMatch(/\p{Script=Latin}/u);
      expect(x.name.ar, x.id).toMatch(/\p{Script=Arabic}/u);
    }
  });
});

describe.each(['es', 'nl', 'de', 'ru'])('the app’s own words, learning %s', (target) => {
  // (receipts said 「小計 · Subtotal」 and 「ありがとうございました」 in every town, a shut door 「まだ入れません」)
  it('have no Japanese in them, apart from the screens that are Sakura-chō’s alone', async () => {
    putSaved('lw.target', target);
    const { STRINGS, translate } = await import('../src/i18n');
    /** the shrine, the crane game and the bath house; the kana name of Chapter 1; the station desk and the shop counter of Tokyo's jobs (the towns' have their own: TownTalk) */
    const TOKYO = /^(gn|cr|sb)\.|^jobs\.(deskPh\.|placeholder)|^quests\.nameKanaPlaceholder$|^social\.giftHow$/;
    const keys = (Object.keys(STRINGS.en) as Array<Parameters<typeof translate>[1]>).filter((k) => !TOKYO.test(k));
    const left = keys.flatMap((k) => (['en', 'ar'] as const).map((lang) => `${k}: ${translate(lang, k)}`)).filter((x) => /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(x));
    expect(left).toEqual([]);
    // a word the town shares with the screen is said once
    expect(translate('en', 'receipt.total')).toBe({ es: 'Total', nl: 'Totaal · Total', de: 'Summe · Total', ru: 'Итого · Total' }[target]);
    expect(translate('ar', 'receipt.total')).toMatch(/^\S+ · الإجمالي$/);
  });
});
