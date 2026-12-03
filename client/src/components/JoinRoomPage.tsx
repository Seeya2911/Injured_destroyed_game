import { useRef, useState } from 'react';
import { ChevronLeft, ClipboardPaste } from 'lucide-react';
import { Button, Panel } from './ui';
import type { MenuRoute } from './TitleScreen';

interface JoinRoomPageProps {
  connected: boolean;
  initialRoomCode?: string;
  onJoinRoom: (roomCode: string) => Promise<void>;
  onBack: () => void;
  onNavigate: (path: MenuRoute) => void;
}

export function JoinRoomPage({
  connected,
  initialRoomCode = '',
  onJoinRoom,
  onBack,
  onNavigate,
}: JoinRoomPageProps) {
  const [joinCode, setJoinCode] = useState(
    initialRoomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
  );
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const chars = Array.from({ length: 5 }, (_, i) => joinCode[i] ?? '');
  const readyToJoin = connected && !busy && joinCode.trim().length === 5;

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readyToJoin) return;
    setBusy(true);
    try {
      await onJoinRoom(joinCode.trim().toUpperCase());
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      if (cleaned) setJoinCode(cleaned);
    } catch {
      inputRef.current?.focus();
    }
  };

  return (
    <div className="relative h-full w-full overflow-y-auto md:overflow-hidden bg-[#0A1520] flex flex-col px-5 sm:px-8 py-4 sm:py-6">
      {/* Concentric Radar Rings + Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(61,242,166,0.12) 0%, rgba(10,21,32,0) 58%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[520px] sm:h-[520px] rounded-full border border-[#3DF2A6]/12"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[580px] h-[580px] sm:w-[760px] sm:h-[760px] rounded-full border border-[#3DF2A6]/8"
        aria-hidden="true"
      />

      {/* Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between shrink-0">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <ChevronLeft className="w-4 h-4" /> BACK
        </Button>
        <span className="font-display text-2xl tracking-[0.06em] text-[#E8F1F5]">
          INJURED <span className="text-[#FFB547]">&amp;</span> DESTROYED
        </span>
        <div className="w-20" />
      </header>

      {/* Centered Join Card */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-4 max-w-lg w-full mx-auto">
        <Panel className="w-full p-6 sm:p-8 text-center space-y-5">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#FFB547] leading-none">
              JOIN A ROOM
            </h1>
            <p className="font-ui text-sm text-[#7F9BAA] mt-1.5">
              Type the 5-character code your friend sent you.
            </p>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <div
              className="relative grid grid-cols-5 gap-2 sm:gap-3 cursor-text"
              onClick={() => inputRef.current?.focus()}
            >
              <input
                ref={inputRef}
                type="text"
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
                  )
                }
                maxLength={5}
                autoFocus
                aria-label="5-character room code"
                className="absolute inset-0 opacity-0 w-full h-full cursor-text z-10"
              />
              {chars.map((ch, idx) => {
                const isFocusedSlot = idx === Math.min(joinCode.length, 4);
                return (
                  <div
                    key={idx}
                    className={`h-16 sm:h-[72px] rounded-xl border bg-[#0A1520]/85 flex items-center justify-center font-coord-mono text-3xl transition-colors ${
                      ch
                        ? 'border-[#3DF2A6] text-[#3DF2A6]'
                        : isFocusedSlot
                          ? 'border-[#3DF2A6]/70 text-[#3DF2A6]'
                          : 'border-[#25475A] text-[#7F9BAA]'
                    }`}
                  >
                    {ch || (isFocusedSlot ? '|' : '')}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handlePaste()}
              >
                <ClipboardPaste className="w-3.5 h-3.5" /> PASTE CODE
              </Button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              data-testid="join-battle-btn"
              disabled={!readyToJoin}
              className="w-full"
            >
              {busy ? 'JOINING...' : 'JOIN BATTLE'}
            </Button>
          </form>

          <p className="font-ui text-xs text-[#7F9BAA]">
            {joinCode.length < 5
              ? 'Enter all 5 characters to join. Codes are not case sensitive.'
              : 'Ready to enter battle!'}
          </p>
        </Panel>

        <p className="font-ui text-xs text-[#7F9BAA]">
          No code yet?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/friend')}
            className="text-[#3DF2A6] font-semibold hover:underline cursor-pointer"
          >
            Create a room instead ›
          </button>
        </p>
      </div>
    </div>
  );
}
