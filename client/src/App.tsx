import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameSocket } from './hooks/useGameSocket';
import {
  loadMuted,
  loadTheme,
  loadTutorialSeen,
  saveMuted,
  saveTheme,
  saveTutorialSeen,
} from './utils/storage';
import { soundEngine } from './utils/sound';
import { TopBar } from './components/TopBar';
import { OnboardingModal } from './components/OnboardingModal';
import { TitleScreen, type MenuRoute } from './components/TitleScreen';
import { PlayOnlinePage } from './components/PlayOnlinePage';
import { FriendRoomPage } from './components/FriendRoomPage';
import { JoinRoomPage } from './components/JoinRoomPage';
import { BotSetupPage } from './components/BotSetupPage';
import { AuthModal } from './components/AuthModal';
import { SetupScreen } from './components/SetupScreen';
import { GamePlayScreen } from './components/GamePlayScreen';
import { ReplayScreen } from './components/ReplayScreen';

function readRouteFromLocation(hasUrlRoom: boolean): MenuRoute {
  const path = window.location.pathname;
  if (path === '/play' || path === '/friend' || path === '/join' || path === '/bot') {
    return path;
  }
  return hasUrlRoom ? '/join' : '/';
}

export function App() {
  const {
    connected,
    reconnecting,
    view,
    error,
    notice,
    rematchDeclinedBy,
    clearError,
    clearNotice,
    createRoom,
    joinRoom,
    leaveRoom,
    placeUnits,
    setReady,
    sendIntent,
    requestRematch,
    acceptRematch,
    declineRematch,
    cancelRematch,
    joinQueue,
    cancelQueue,
  } = useGameSocket();

  const initialUrlRoom =
    new URLSearchParams(window.location.search)
      .get('room')
      ?.trim()
      .toUpperCase()
      .slice(0, 5) ?? '';

  const [route, setRoute] = useState<MenuRoute>(() =>
    readRouteFromLocation(Boolean(initialUrlRoom))
  );
  const [authModal, setAuthModal] = useState<'login' | 'signup' | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadTheme);
  const [muted, setMuted] = useState<boolean>(loadMuted);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => !loadTutorialSeen());
  const [localToast, setLocalToast] = useState<string | null>(null);
  const [mineSkippedBanner, setMineSkippedBanner] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const clockOffsetRef = useRef<number>(0);

  const navigate = useCallback((nextPath: MenuRoute) => {
    setRoute(nextPath);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const hasRoom = Boolean(new URLSearchParams(window.location.search).get('room'));
      setRoute(readRouteFromLocation(hasRoom));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    soundEngine.setMuted(muted);
    saveMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (!view) {
      setSecondsLeft(null);
      setMineSkippedBanner(false);
      return;
    }
    clockOffsetRef.current = view.serverNow - Date.now();
  }, [view]);

  useEffect(() => {
    if (!view || view.phase !== 'playing' || !view.turnDeadline || view.settings.turnTimerSeconds <= 0) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const approxServerNow = Date.now() + clockOffsetRef.current;
      const rem = Math.max(0, Math.ceil((view.turnDeadline! - approxServerNow) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [view]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => clearNotice(), 4000);
    return () => window.clearTimeout(t);
  }, [notice, clearNotice]);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => clearError(), 4500);
    return () => window.clearTimeout(t);
  }, [error, clearError]);

  useEffect(() => {
    if (!localToast) return;
    const t = window.setTimeout(() => setLocalToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [localToast]);

  useEffect(() => {
    if (!view || view.phase === 'finished') {
      setLocalToast(null);
    }
  }, [view]);

  const handleCloseTutorial = useCallback(() => {
    saveTutorialSeen(true);
    setTutorialOpen(false);
  }, []);

  const handleMineSkippedBanner = useCallback((active: boolean) => {
    setMineSkippedBanner(active);
  }, []);

  const handleShowToast = useCallback((message: string) => {
    setLocalToast(message);
  }, []);

  const handleLeaveToHome = useCallback(() => {
    leaveRoom();
    navigate('/');
  }, [leaveRoom, navigate]);

  const phaseKey = !view ? `menu-${route}` : view.phase;

  return (
    <div className="tactical-bg h-[100dvh] w-full overflow-hidden flex flex-col transition-colors">
      <TopBar
        connected={connected}
        reconnecting={reconnecting}
        view={view}
        muted={muted}
        theme={theme}
        secondsLeft={secondsLeft}
        mineSkippedNoticeActive={mineSkippedBanner}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenHelp={() => setTutorialOpen(true)}
        onLeaveRoom={handleLeaveToHome}
      />

      {/* Non-blocking Floating Error & Notice Toasts */}
      <div className="fixed bottom-24 right-5 z-40 max-w-md space-y-2 pointer-events-none">
        <AnimatePresence>
          {error && (
            <motion.div
              key="err-toast"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="alert"
              onClick={clearError}
              className="pointer-events-auto px-4 py-2 rounded-xl border font-ui text-sm font-bold cursor-pointer shadow-xl bg-[#112230] border-[#FF4D5E] text-[#FF4D5E]"
            >
              {error}
            </motion.div>
          )}

          {(localToast || notice) && (
            <motion.div
              key={`toast-${localToast ?? notice?.id}`}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="status"
              onClick={() => {
                if (localToast) setLocalToast(null);
                else clearNotice();
              }}
              className="pointer-events-auto px-4 py-2 rounded-xl border font-ui text-sm font-bold cursor-pointer shadow-xl bg-[#112230] border-[#FFB547] text-[#FFB547]"
            >
              {localToast ?? notice?.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Single-Screen Phase View */}
      <main className="flex-1 min-h-0 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={phaseKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="h-full min-h-0 overflow-hidden"
          >
            {!view ? (
              route === '/play' ? (
                <PlayOnlinePage
                  connected={connected}
                  onJoinQueue={joinQueue}
                  onCancelQueue={cancelQueue}
                  onBack={() => navigate('/')}
                  onNavigate={navigate}
                />
              ) : route === '/friend' ? (
                <FriendRoomPage
                  connected={connected}
                  view={null}
                  onCreateRoom={async (settings) => {
                    await createRoom(settings);
                  }}
                  onLeaveRoom={handleLeaveToHome}
                  onBack={() => navigate('/')}
                />
              ) : route === '/join' ? (
                <JoinRoomPage
                  connected={connected}
                  initialRoomCode={initialUrlRoom}
                  onJoinRoom={async (code) => {
                    await joinRoom(code);
                  }}
                  onBack={() => navigate('/')}
                  onNavigate={navigate}
                />
              ) : route === '/bot' ? (
                <BotSetupPage
                  connected={connected}
                  onStartBotMatch={async (settings, botDifficulty) => {
                    await createRoom(settings, { vsBot: true, botDifficulty });
                  }}
                  onBack={() => navigate('/')}
                />
              ) : (
                <TitleScreen
                  muted={muted}
                  onToggleMute={() => setMuted((m) => !m)}
                  onNavigate={navigate}
                  onOpenTutorial={() => setTutorialOpen(true)}
                  onOpenAuth={(mode) => setAuthModal(mode)}
                />
              )
            ) : view.phase === 'lobby' ? (
              <FriendRoomPage
                connected={connected}
                view={view}
                onCreateRoom={async (settings) => {
                  await createRoom(settings);
                }}
                onLeaveRoom={handleLeaveToHome}
                onBack={handleLeaveToHome}
              />
            ) : view.phase === 'setup' ? (
              <SetupScreen
                key={`setup-${view.gameNumber}`}
                view={view}
                onPlaceUnits={placeUnits}
                onSetReady={setReady}
              />
            ) : view.phase === 'playing' ? (
              <GamePlayScreen
                view={view}
                notice={notice}
                onSendIntent={sendIntent}
                onMineSkippedBanner={handleMineSkippedBanner}
                onShowToast={handleShowToast}
              />
            ) : (
              <ReplayScreen
                view={view}
                rematchDeclinedBy={rematchDeclinedBy}
                onRequestRematch={requestRematch}
                onAcceptRematch={acceptRematch}
                onDeclineRematch={declineRematch}
                onCancelRematch={cancelRematch}
                onLeaveRoom={handleLeaveToHome}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <OnboardingModal open={tutorialOpen} onClose={handleCloseTutorial} />
      <AuthModal
        key={authModal ?? 'closed'}
        open={authModal !== null}
        initialMode={authModal ?? 'login'}
        onClose={() => setAuthModal(null)}
      />
    </div>
  );
}

export default App;
