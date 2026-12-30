import { useEffect } from 'react';
import { useStore } from './store';
import { Onboarding } from './screens/Onboarding';
import { WorldScreen } from './screens/WorldScreen';
import { InvitePrompt } from './components/SharedWorld';
import { Feedback } from './screens/Feedback';
import { Vocab } from './screens/Vocab';
import { Stats } from './screens/Stats';
import { Settings } from './screens/Settings';
import { Lesson } from './screens/Lesson';
import { Quests } from './screens/Quests';
import { Friends } from './screens/Friends';
import { Phone } from './screens/Phone';
import { Shift } from './screens/Shift';
import { Prepare } from './screens/Prepare';
import { Wallet } from './screens/Wallet';
import { Letter } from './screens/Letter';
import { Culture } from './screens/Culture';
import { StoryBeat } from './screens/StoryBeat';
import { Shrine } from './screens/Shrine';
import { Season } from './screens/Season';
import { Ears } from './screens/Ears';
import { Crane } from './screens/Crane';
import { Theatre } from './screens/Theatre';
import { Calls } from './screens/Calls';
import { CrashGuard } from './components/CrashGuard';
import { WordSheet } from './components/WordSheet';
import { Toasts } from './components/Toasts';
import { dirOf } from './i18n';
import { watchFontsReady } from './fonts';
import { tts, unlockOnFirstGesture } from './services';
import { init, observeDay } from './game/bridge';
import { startPay } from './game/goenPay';
import { PACK } from './game/pack';
import { BeatGate, ConversationHost } from './game/host';
import { CultureCardHost } from './components/game/CultureCard';
import { useGameReady } from './game/hooks';

export default function App() {
  const ready = useStore((s) => s.ready);
  const screen = useStore((s) => s.screen);
  const profile = useStore((s) => s.profile);
  const lang = useStore((s) => s.uiLang);
  const gameReady = useGameReady();

  useEffect(() => {
    // hydrates the v1 store, then the game store, then seeds (docs/GAME_DESIGN.md §14.7)
    void init();
    watchFontsReady();
    unlockOnFirstGesture();
  }, []);

  // the voice player knows the player's name: a line that greets them by name keeps the character's recorded voice for its other sentences
  const playerName = profile?.name;
  useEffect(() => {
    tts.setPlayerName(playerName);
  }, [playerName]);

  // the day is observed on mount (inside init), on focus and on visibilitychange (inside init); a profile created now needs it once too
  const playing = !!profile;
  useEffect(() => {
    if (ready && gameReady && playing) observeDay();
  }, [ready, gameReady, playing]);

  // Goen stage 2: the shop, the way back from Stripe's payment page, the spend reports (docs/GOEN.md)
  useEffect(() => {
    // a pack without Goen (Berlin) has no shop to load
    if (ready && gameReady && PACK.goen) startPay();
  }, [ready, gameReady]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dirOf(lang);
  }, [lang]);

  if (!ready || !gameReady) return null;

  return (
    <div className="app">
      {profile && <WorldScreen />}
      <CrashGuard screen={screen}>
        {screen === 'onboarding' && <Onboarding />}
        {screen === 'feedback' && <Feedback />}
        {screen === 'vocab' && <Vocab />}
        {screen === 'stats' && <Stats />}
        {screen === 'settings' && <Settings />}
        {screen === 'lesson' && <Lesson />}
        {screen === 'quests' && <Quests />}
        {screen === 'friends' && <Friends />}
        {screen === 'phone' && <Phone />}
        {screen === 'shift' && <Shift />}
        {screen === 'prepare' && <Prepare />}
        {screen === 'wallet' && <Wallet />}
        {screen === 'letter' && <Letter />}
        {screen === 'culture' && <Culture />}
        {screen === 'beat' && <StoryBeat />}
        {screen === 'shrine' && <Shrine />}
        {screen === 'season' && <Season />}
        {screen === 'ears' && <Ears />}
        {screen === 'crane' && <Crane />}
        {screen === 'theatre' && <Theatre />}
        {screen === 'calls' && <Calls />}
        <ConversationHost />
        <BeatGate />
        <CultureCardHost />
        <WordSheet />
        <Toasts />
        <InvitePrompt />
      </CrashGuard>
    </div>
  );
}
