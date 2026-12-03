import { HelpCircle, LogOut, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import type { ClientGameView } from '@injured-destroyed/shared';
import { Roster, TurnBanner } from './ui';

interface TopBarProps {
  connected: boolean;
  reconnecting: boolean;
  view: ClientGameView | null;
  muted: boolean;
  theme: 'light' | 'dark';
  secondsLeft: number | null;
  mineSkippedNoticeActive: boolean;
  onToggleMute: () => void;
  onToggleTheme: () => void;
  onOpenHelp: () => void;
  onLeaveRoom: () => void;
}

export function TopBar({
  connected,
  reconnecting,
  view,
  muted,
  secondsLeft,
  mineSkippedNoticeActive,
  onToggleMute,
  onOpenHelp,
  onLeaveRoom,
}: TopBarProps) {
  const isPlaying = view?.phase === 'playing';
  const isMyTurn = Boolean(isPlaying && view && view.currentTurn === view.you);
  const isExtraTurn = Boolean(isMyTurn && view?.isExtraTurn);
  const timerEnabled = Boolean(
    isPlaying && view && view.settings.turnTimerSeconds > 0 && secondsLeft !== null
  );
  const timerPct =
    timerEnabled && view
      ? Math.max(0, Math.min(100, ((secondsLeft ?? 0) / view.settings.turnTimerSeconds) * 100))
      : 0;

  if (!view || view.phase === 'finished') {
    return null;
  }

  return (
    <header className="shrink-0 w-full z-20 bg-[#0A1520]/95 border-b border-[#25475A]/70">
      <div className="max-w-[1600px] mx-auto h-14 sm:h-16 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Wordmark (hidden on narrow mobile during gameplay so TurnBanner fits) */}
        <div
          className={`${
            isPlaying ? 'hidden md:flex' : 'flex'
          } items-center gap-2.5 shrink-0`}
        >
          <span className="font-display text-2xl tracking-[0.06em] leading-none text-[#E8F1F5]">
            INJURED <span className="text-[#FFB547]">&amp;</span> DESTROYED
          </span>
          <span
            className={`inline-flex items-center gap-1 font-coord-mono text-[11px] px-2 py-0.5 rounded-full border ${
              connected
                ? 'border-[#3DF2A6]/40 text-[#3DF2A6] bg-[#3DF2A6]/10'
                : 'border-[#FF4D5E]/50 text-[#FF4D5E] bg-[#FF4D5E]/10'
            }`}
            title={connected ? 'Connected to server' : 'Disconnected — reconnecting'}
          >
            {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span className="hidden xl:inline">
              {reconnecting ? 'REJOINING' : view.isBotMatch ? 'BOT' : view.roomCode}
            </span>
          </span>
        </div>

        {/* Center: TurnBanner during gameplay, or Setup status */}
        {isPlaying && view ? (
          <div className="flex-1 min-w-0 flex items-center justify-center">
            <div data-testid="turn-banner" className="w-full md:w-auto flex justify-center">
              <TurnBanner
                isMyTurn={isMyTurn}
                isExtraTurn={isExtraTurn}
                mineBonusTurn={view.mineBonusTurn}
                mineSkipped={mineSkippedNoticeActive}
                isBotMatch={view.isBotMatch}
                botDifficulty={view.botDifficulty}
                secondsLeft={timerEnabled ? secondsLeft : null}
                className="w-full md:w-auto justify-center"
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 min-w-0 flex items-center justify-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2 font-coord-mono text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#3DF2A6]">
                <span className="w-5 h-5 rounded-full bg-[#3DF2A6] text-[#0A1520] font-bold inline-flex items-center justify-center text-[11px]">
                  1
                </span>
                SETUP
              </span>
              <span className="w-8 h-[1px] bg-[#25475A]" />
              <span className="inline-flex items-center gap-1.5 text-[#7F9BAA]">
                <span className="w-5 h-5 rounded-full bg-[#17303F] border border-[#25475A] text-[#7F9BAA] font-bold inline-flex items-center justify-center text-[11px]">
                  2
                </span>
                BATTLE
              </span>
            </div>
            <span className="font-coord-mono text-xs px-2.5 py-1 rounded-full border border-[#25475A] bg-[#112230] text-[#7F9BAA]">
              ROOM <span className="text-[#3DF2A6] font-bold">{view.isBotMatch ? 'BOT' : view.roomCode}</span>
            </span>
          </div>
        )}

        {/* Right: Desktop Roster + Utility Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {isPlaying && view && (
            <div className="hidden md:block mr-1">
              <Roster
                yourRoster={view.yourRoster}
                opponentRoster={view.opponentRoster}
                layout="stacked"
              />
            </div>
          )}

          <button
            type="button"
            onClick={onOpenHelp}
            data-testid="help-tutorial-btn"
            aria-label="How to play tutorial"
            title="How to play (?)"
            className="w-8 h-8 rounded-full border border-[#25475A] bg-[#112230] text-[#7F9BAA] hover:text-[#E8F1F5] hover:border-[#3DF2A6]/50 flex items-center justify-center cursor-pointer transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="hidden sm:flex w-8 h-8 rounded-full border border-[#25475A] bg-[#112230] text-[#7F9BAA] hover:text-[#E8F1F5] hover:border-[#3DF2A6]/50 items-center justify-center cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            aria-label="Leave room"
            title="Leave current room"
            className="h-8 px-2.5 rounded-full border border-[#25475A] bg-[#112230] text-[#FF4D5E] hover:border-[#FF4D5E]/60 inline-flex items-center gap-1 font-ui text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Leave</span>
          </button>
        </div>
      </div>

      {timerEnabled && (
        <div className="w-full h-[3px] bg-[#112230] overflow-hidden" aria-hidden="true">
          <div
            className="h-full transition-[width] duration-250 ease-linear"
            style={{
              width: `${timerPct}%`,
              backgroundColor:
                (secondsLeft ?? 30) <= 8
                  ? '#FF4D5E'
                  : (secondsLeft ?? 30) <= 15
                    ? '#FFB547'
                    : '#3DF2A6',
            }}
          />
        </div>
      )}
    </header>
  );
}
