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
import { LobbyScreen } from './components/LobbyScreen';
import { SetupScreen } from './components/SetupScreen';
import { GamePlayScreen } from './components/GamePlayScreen';
import { ReplayScreen } from './components/ReplayScreen';

export function App() {
  const {
    connected,
    reconnecting,
    view,
    error,
    notice,
    clearError,
    clearNotice,
    createRoom,
    joinRoom,
    leaveRoom,
    placeUnits,
    setReady,
    sendIntent,
    requestRematch,
  } = useGameSocket();

  const [theme, setTheme] = useState<'light' | 'dark'>(loadTheme);
  const [muted, setMuted] = useState<boolean>(loadMuted);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => !loadTutorialSeen());
  const [localToast, setLocalToast] = useState<string | null>(null);
  const [mineSkippedBanner, setMineSkippedBanner] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const clockOffsetRef = useRef<number>(0);

  const initialUrlRoom =
    new URLSearchParams(window.location.search)
      .get('room')
      ?.trim()
      .toUpperCase()
      .slice(0, 5) ?? '';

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

  const phaseKey = !view ? 'lobby' : view.phase;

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
        onLeaveRoom={leaveRoom}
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

          {(localToast || (notice && notice.kind !== 'submarine_relocated')) && (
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
            {!view || view.phase === 'lobby' ? (
              view?.phase === 'lobby' ? (
                <SetupScreen
                  key={`setup-${view.gameNumber}`}
                  view={view}
                  onPlaceUnits={placeUnits}
                  onSetReady={setReady}
                />
              ) : (
                <LobbyScreen
                  connected={connected}
                  initialRoomCode={initialUrlRoom}
                  onCreateRoom={async (settings, options) => {
                    await createRoom(settings, options);
                  }}
                  onJoinRoom={async (code) => {
                    await joinRoom(code);
                  }}
                  onOpenTutorial={() => setTutorialOpen(true)}
                />
              )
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
                onRequestRematch={requestRematch}
                onLeaveRoom={leaveRoom}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <OnboardingModal open={tutorialOpen} onClose={handleCloseTutorial} />
    </div>
  );
}

export default App;
