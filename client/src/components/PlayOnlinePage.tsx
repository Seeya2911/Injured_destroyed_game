import { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { ArmyIcon } from './UnitIcons';
import { Button } from './ui';
import type { MenuRoute } from './TitleScreen';

interface PlayOnlinePageProps {
  connected: boolean;
  onJoinQueue: () => Promise<{ ok: boolean; error?: string }>;
  onCancelQueue: () => Promise<{ ok: boolean }>;
  onBack: () => void;
  onNavigate: (path: MenuRoute) => void;
}

export function PlayOnlinePage({
  connected,
  onJoinQueue,
  onCancelQueue,
  onBack,
  onNavigate,
}: PlayOnlinePageProps) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!connected) return;
    void onJoinQueue();
    return () => {
      void onCancelQueue();
    };
  }, [connected, onJoinQueue, onCancelQueue]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');

  const handleCancel = async () => {
    await onCancelQueue();
    onBack();
  };

  return (
    <div className="relative h-full w-full overflow-y-auto md:overflow-hidden bg-[#0A1520] flex flex-col px-5 sm:px-8 py-4 sm:py-6">
      {/* Concentric Radar Rings + Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(61,242,166,0.12) 0%, rgba(10,21,32,0) 60%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] rounded-full border border-[#3DF2A6]/12 animate-pulse"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] sm:w-[680px] sm:h-[680px] rounded-full border border-[#3DF2A6]/8"
        aria-hidden="true"
      />

      {/* Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between shrink-0">
        <Button variant="secondary" size="sm" onClick={() => void handleCancel()}>
          <ChevronLeft className="w-4 h-4" /> BACK
        </Button>
        <span className="font-display text-2xl tracking-[0.06em] text-[#E8F1F5]">
          INJURED <span className="text-[#FFB547]">&amp;</span> DESTROYED
        </span>
        <div className="w-20" />
      </header>

      {/* Centered Searching Area */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-5 max-w-xl w-full mx-auto">
        <div className="space-y-1">
          <h1 className="font-display text-5xl sm:text-6xl tracking-[0.04em] text-[#E8F1F5] leading-none">
            FINDING AN OPPONENT
          </h1>
          <p className="font-ui text-sm sm:text-base text-[#7F9BAA]">
            {connected
              ? 'Matching you with another player who is online right now...'
              : 'Connecting to matchmaking server...'}
          </p>
        </div>

        {/* Avatars */}
        <div className="flex items-center justify-center gap-8 sm:gap-12 py-2">
          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-[#3DF2A6] bg-[#3DF2A6]/15 shadow-[0_0_24px_rgba(61,242,166,0.28)] flex items-center justify-center">
              <ArmyIcon className="w-9 h-9" style={{ color: '#3DF2A6' }} />
            </div>
            <span className="font-ui text-sm font-bold text-[#3DF2A6]">You</span>
          </div>

          <div className="flex items-center gap-2 text-[#3DF2A6] font-bold tracking-widest animate-pulse">
            <span>•</span>
            <span>•</span>
            <span>•</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-dashed border-[#25475A] bg-[#112230]/70 flex items-center justify-center font-display text-3xl text-[#7F9BAA]">
              ?
            </div>
            <span className="font-ui text-sm font-semibold text-[#7F9BAA]">
              Searching...
            </span>
          </div>
        </div>

        {/* Elapsed Timer */}
        <div className="font-coord-mono text-4xl sm:text-5xl text-[#3DF2A6] tracking-wider">
          {mins}:{secs}
        </div>

        {/* Classic / Advanced Segmented (Classic only for now) */}
        <div className="w-full max-w-xs space-y-1">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#112230] border border-[#25475A]">
            <span className="py-1.5 rounded-lg bg-[#3DF2A6] text-[#0A1520] font-ui text-xs font-bold uppercase tracking-wider text-center">
              Classic
            </span>
            <span
              title="Quick matchmaking uses Classic rules"
              className="py-1.5 rounded-lg text-[#7F9BAA]/60 font-ui text-xs font-bold uppercase tracking-wider text-center cursor-not-allowed"
            >
              Advanced
            </span>
          </div>
          <p className="font-ui text-[11px] text-[#7F9BAA]">
            Quick matchmaking uses Classic rules (1 mine, 1 decoy, 1 scan).
          </p>
        </div>

        <Button
          variant="secondary"
          size="md"
          data-testid="cancel-search-btn"
          onClick={() => void handleCancel()}
          className="min-w-[220px]"
        >
          CANCEL SEARCH
        </Button>

        {/* After 30 seconds: Amber Play vs Bot suggestion */}
        {seconds >= 30 && (
          <div
            data-testid="queue-bot-fallback"
            className="w-full rounded-2xl border border-[#FFB547]/60 bg-[#112230]/95 px-4 py-3 flex items-center justify-between gap-4 text-left shadow-[0_0_24px_rgba(255,181,71,0.14)]"
          >
            <div>
              <div className="font-ui text-sm font-bold text-[#FFB547]">
                Taking a while?
              </div>
              <div className="font-ui text-xs text-[#7F9BAA]">
                No one else may be online. Play a bot while you wait.
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await onCancelQueue();
                onNavigate('/bot');
              }}
            >
              PLAY VS BOT
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
