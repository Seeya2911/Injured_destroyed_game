import { useRef, useState } from 'react';
import { Bot, Clock, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import {
  ADVANCED_DEFAULT_LIMITS,
  CLASSIC_LIMITS,
  DEFAULT_ROOM_SETTINGS,
  type BotDifficulty,
  type RoomLimits,
  type RoomSettings,
  type Ruleset,
} from '@injured-destroyed/shared';
import { DecoyMaskIcon, TankIcon } from './UnitIcons';
import { Button, Panel, Stamp, Toggle } from './ui';

interface LobbyScreenProps {
  connected: boolean;
  initialRoomCode?: string;
  onCreateRoom: (
    settings: RoomSettings,
    options?: { vsBot?: boolean; botDifficulty?: BotDifficulty }
  ) => Promise<void>;
  onJoinRoom: (roomCode: string) => Promise<void>;
  onOpenTutorial: () => void;
}

export function LobbyScreen({
  connected,
  initialRoomCode = '',
  onCreateRoom,
  onJoinRoom,
  onOpenTutorial,
}: LobbyScreenProps) {
  const [screen, setScreen] = useState<'title' | 'lobby'>(
    initialRoomCode ? 'lobby' : 'title'
  );
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_ROOM_SETTINGS);
  const [botDifficulty] = useState<BotDifficulty>('medium');
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase().slice(0, 5));
  const [busy, setBusy] = useState(false);
  const [soundHint, setSoundHint] = useState(false);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreate = async (vsBot = false) => {
    setBusy(true);
    try {
      await onCreateRoom(
        settings,
        vsBot ? { vsBot: true, botDifficulty } : undefined
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length !== 5) return;
    setBusy(true);
    try {
      await onJoinRoom(joinCode.trim().toUpperCase());
    } finally {
      setBusy(false);
    }
  };

  if (screen === 'title') {
    return (
      <div className="relative h-full w-full overflow-y-auto md:overflow-hidden bg-[#0A1520] flex items-center justify-center px-5 py-6">
        {/* Ambient radial glow + concentric radar rings */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 68% 48%, rgba(61,242,166,0.12) 0%, rgba(10,21,32,0) 58%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-[8%] top-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-[#3DF2A6]/10 hidden md:block"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-[2%] top-1/2 -translate-y-1/2 w-[740px] h-[740px] rounded-full border border-[#3DF2A6]/6 hidden md:block"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-6xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
          {/* Preview Grid + Stamps (Top on mobile, Right on desktop) */}
          <div className="order-1 md:order-2 flex items-center justify-center">
            <div className="relative w-full max-w-[340px] sm:max-w-[420px] bg-[#112230]/90 border border-[#25475A] rounded-2xl p-3 sm:p-4 shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
              <div className="absolute -top-4 left-6 z-20">
                <Stamp text="ARMY INJURED" tone="amber" size="sm" tilt="left" />
              </div>
              <div className="grid grid-cols-12 gap-1">
                {Array.from({ length: 120 }, (_, i) => {
                  const isMiss = i === 14 || i === 55 || i === 99;
                  const isDestroyed = i === 42;
                  const isInjured = i === 31 || i === 41 || i === 54;
                  const isSelected = i === 79;
                  return (
                    <div
                      key={i}
                      className={`aspect-square rounded-[3px] border flex items-center justify-center text-[9px] ${
                        isSelected
                          ? 'border-2 border-dashed border-[#3DF2A6] bg-[#3DF2A6]/15 shadow-[0_0_8px_rgba(61,242,166,0.4)]'
                          : isDestroyed
                            ? 'border-[#FF4D5E] bg-[#FF4D5E]/20'
                            : 'border-[#25475A]/80 bg-[#0A1520]/60'
                      }`}
                    >
                      {isMiss && <span className="text-[#7F9BAA]/60 font-bold">×</span>}
                      {isDestroyed && (
                        <span className="w-2.5 h-2.5 rounded-full border-2 border-[#FF4D5E] bg-[#B8E04A]/70" />
                      )}
                      {isInjured && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFB547]" />
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="absolute -bottom-4 right-8 z-20">
                <Stamp text="TANK DESTROYED!" tone="red" size="sm" tilt="left" />
              </div>
            </div>
          </div>

          {/* Left / Bottom Hero Copy & CTAs */}
          <div className="order-2 md:order-1 flex flex-col items-center md:items-start text-center md:text-left space-y-4">
            <span className="font-coord-mono text-xs uppercase tracking-[0.22em] text-[#3DF2A6]">
              A GAME OF HIDDEN FORCES
            </span>

            <h1 className="font-display leading-[0.88] tracking-[0.03em]">
              <span className="block text-6xl sm:text-7xl lg:text-8xl text-[#E8F1F5]">
                INJURED
              </span>
              <span className="block text-4xl sm:text-5xl lg:text-6xl text-[#FFB547] mt-1">
                &amp; DESTROYED
              </span>
            </h1>

            <p className="font-ui text-base sm:text-lg text-[#7F9BAA] max-w-md leading-snug">
              Hide your forces. Read the clues. Hunt down the enemy before they find you.
            </p>

            <div className="w-full max-w-sm space-y-2.5 pt-2">
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => setScreen('lobby')}
              >
                PLAY ONLINE
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={() => {
                  setScreen('lobby');
                  setTimeout(() => codeInputRef.current?.focus(), 80);
                }}
              >
                JOIN WITH CODE
              </Button>

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={onOpenTutorial}
                >
                  <HelpCircle className="w-4 h-4" /> HOW TO PLAY
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setSoundHint((s) => !s)}
                >
                  {soundHint ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  SETTINGS
                </Button>
              </div>
              {soundHint && (
                <p className="font-ui text-xs text-[#7F9BAA] text-center">
                  Audio &amp; match rules can be configured in the Lobby and Top Bar.
                </p>
              )}
            </div>

            <div className="space-y-1.5 pt-2 max-w-md">
              <div className="font-coord-mono text-[11px] text-[#7F9BAA]">
                Free to play · No account needed · Play with a friend via a room code
              </div>
              <details className="group text-left">
                <summary className="font-ui text-xs font-bold text-[#4CC9F0] cursor-pointer select-none list-none inline-flex items-center gap-1 hover:underline">
                  How to play (5 quick rules)
                </summary>
                <ol className="mt-1.5 space-y-0.5 font-ui text-xs text-[#7F9BAA] list-decimal list-inside leading-snug">
                  <li>Hide 8 units (2 Submarines, 2 Tanks, 2 Firefighters, 2 Armies) on your 12×10 grid.</li>
                  <li>Take turns calling coordinates on Enemy Waters.</li>
                  <li>&ldquo;Injured&rdquo; means a matching unit is in the 8 surrounding cells; &ldquo;Nothing&rdquo; means all 8 are clear.</li>
                  <li>Direct hits destroy the unit and grant an immediate Extra Turn.</li>
                  <li>Use Tank Scan, Mines, and Decoys—destroy all 8 enemy units first to win.</li>
                </ol>
              </details>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const setRuleset = (ruleset: Ruleset) => {
    setSettings((prev) => ({
      ...prev,
      ruleset,
      limits:
        ruleset === 'classic'
          ? { ...CLASSIC_LIMITS }
          : { ...ADVANCED_DEFAULT_LIMITS },
    }));
  };

  const adjustLimit = (key: keyof RoomLimits, delta: number, max: number) => {
    setSettings((prev) => {
      if (prev.ruleset !== 'advanced') return prev;
      const nextVal = Math.max(0, Math.min(max, prev.limits[key] + delta));
      return {
        ...prev,
        limits: { ...prev.limits, [key]: nextVal },
      };
    });
  };

  const ruleRows: Array<{
    key: keyof RoomLimits;
    title: string;
    desc: string;
    max: number;
    color: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'mines',
      title: 'Mines',
      desc: 'Traps: the enemy skips a turn if they hit one',
      max: 5,
      color: '#FF4D5E',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FF4D5E]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" fill="currentColor" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" />
        </svg>
      ),
    },
    {
      key: 'decoys',
      title: 'Decoys',
      desc: 'Fake units that give false clues',
      max: 3,
      color: '#4CC9F0',
      icon: <DecoyMaskIcon className="w-4 h-4" style={{ color: '#4CC9F0' }} />,
    },
    {
      key: 'scans',
      title: 'Tank scans',
      desc: 'Scan a row or column (needs a living tank)',
      max: 3,
      color: '#B8E04A',
      icon: <TankIcon className="w-5 h-5" style={{ color: '#B8E04A' }} />,
    },
  ];

  const chars = Array.from({ length: 5 }, (_, i) => joinCode[i] ?? '');

  return (
    <div className="h-full w-full overflow-y-auto md:overflow-hidden tactical-bg flex flex-col">
      {/* Lobby Top Header */}
      <header className="shrink-0 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setScreen('title')}
          className="font-display text-2xl tracking-[0.06em] text-[#E8F1F5] hover:opacity-85 cursor-pointer"
        >
          INJURED <span className="text-[#FFB547]">&amp;</span> DESTROYED
        </button>

        <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#112230] border border-[#25475A]">
          <span
            className={`w-3 h-3 rounded-full border-2 ${
              connected ? 'border-[#3DF2A6] bg-[#3DF2A6]/25' : 'border-[#FF4D5E]'
            }`}
          />
          <div className="hidden sm:flex flex-col leading-none">
            <span className="font-ui text-xs font-bold text-[#E8F1F5]">
              {connected ? 'Online' : 'Connecting...'}
            </span>
            <span className="font-ui text-[10px] text-[#7F9BAA]">Private Match</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 sm:px-6 py-2 flex flex-col justify-center gap-4">
        <div className="space-y-0.5 shrink-0">
          <h1 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#E8F1F5] leading-none">
            CHOOSE YOUR BATTLE
          </h1>
          <p className="font-ui text-sm sm:text-base text-[#7F9BAA]">
            Create a private room and send the code to a friend, or join one with their code.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          {/* JOIN ROOM (Top on mobile M2, Right on desktop 2) */}
          <Panel className="order-1 md:order-2 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl tracking-[0.06em] text-[#FFB547] leading-none">
                  JOIN ROOM
                </h2>
                <p className="font-ui text-xs sm:text-sm text-[#7F9BAA] mt-1">
                  Enter the 5-character code from your friend.
                </p>
              </div>

              <form onSubmit={handleJoin} className="space-y-4">
                <div
                  className="relative grid grid-cols-5 gap-2 sm:gap-2.5 cursor-text"
                  onClick={() => codeInputRef.current?.focus()}
                >
                  <input
                    ref={codeInputRef}
                    type="text"
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
                      )
                    }
                    maxLength={5}
                    aria-label="5-character room code"
                    className="absolute inset-0 opacity-0 w-full h-full cursor-text z-10"
                  />
                  {chars.map((ch, idx) => {
                    const isFocusedSlot = idx === Math.min(joinCode.length, 4);
                    return (
                      <div
                        key={idx}
                        className={`h-14 sm:h-16 rounded-xl border bg-[#0A1520]/80 flex items-center justify-center font-coord-mono text-2xl sm:text-3xl transition-colors ${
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

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={!connected || busy || joinCode.trim().length !== 5}
                  className="w-full"
                >
                  JOIN BATTLE
                </Button>
              </form>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3 text-[#7F9BAA]">
                <span className="h-[1px] flex-1 bg-[#25475A]" />
                <span className="font-coord-mono text-[11px] uppercase tracking-widest">
                  OR
                </span>
                <span className="h-[1px] flex-1 bg-[#25475A]" />
              </div>

              <Button
                variant="secondary"
                size="md"
                data-testid="play-bot-btn"
                disabled={!connected || busy}
                onClick={() => void handleCreate(true)}
                className="w-full"
              >
                <Bot className="w-4 h-4 text-[#4CC9F0]" /> PLAY VS BOT
              </Button>
            </div>
          </Panel>

          {/* CREATE ROOM (Bottom on mobile M2, Left on desktop 2) */}
          <Panel className="order-2 md:order-1 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl tracking-[0.06em] text-[#FFB547] leading-none">
                  CREATE ROOM
                </h2>
                <p className="font-ui text-xs sm:text-sm text-[#7F9BAA] mt-1">
                  Choose the rules, then send the code to your friend.
                </p>
              </div>

              {/* Classic / Advanced Segmented Control */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0A1520] border border-[#25475A]">
                  {(['classic', 'advanced'] as const).map((mode) => {
                    const active = settings.ruleset === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        data-testid={`ruleset-${mode}`}
                        onClick={() => setRuleset(mode)}
                        className={`py-1.5 rounded-lg font-ui text-xs font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3DF2A6] text-[#0A1520]'
                            : 'text-[#7F9BAA] hover:text-[#E8F1F5]'
                        }`}
                      >
                        {mode === 'classic' ? 'Classic' : 'Advanced'}
                      </button>
                    );
                  })}
                </div>
                <p className="font-ui text-xs text-[#7F9BAA]">
                  {settings.ruleset === 'classic'
                    ? 'Classic: the normal game. Each player gets 1 tank scan, 1 mine and 1 decoy.'
                    : 'Advanced: choose how many each player gets, up to 5 mines, 3 decoys and 3 scans.'}
                </p>
              </div>

              <div className="space-y-2.5">
                {ruleRows.map((row) => {
                  const locked = settings.ruleset === 'classic';
                  const value = settings.limits[row.key];
                  return (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-3 py-1"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: `${row.color}55`,
                            backgroundColor: `${row.color}14`,
                          }}
                        >
                          {row.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="font-ui text-sm font-bold text-[#E8F1F5] leading-tight">
                            {row.title}
                          </div>
                          <div className="font-ui text-xs text-[#7F9BAA] truncate">
                            {row.desc}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1 rounded-lg border border-[#25475A] bg-[#0A1520]/80 p-0.5 shrink-0 ${
                          locked ? 'opacity-55' : ''
                        }`}
                      >
                        <button
                          type="button"
                          disabled={locked || value <= 0}
                          onClick={() => adjustLimit(row.key, -1, row.max)}
                          aria-label={`Decrease ${row.title}`}
                          className="w-7 h-7 rounded-md bg-[#17303F] text-[#E8F1F5] font-bold text-sm flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#1e3d50]"
                        >
                          −
                        </button>
                        <span
                          data-testid={`limit-${row.key}`}
                          className="w-6 text-center font-coord-mono text-sm font-bold text-[#E8F1F5]"
                        >
                          {value}
                        </span>
                        <button
                          type="button"
                          disabled={locked || value >= row.max}
                          onClick={() => adjustLimit(row.key, 1, row.max)}
                          aria-label={`Increase ${row.title}`}
                          className="w-7 h-7 rounded-md bg-[#17303F] text-[#E8F1F5] font-bold text-sm flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#1e3d50]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Turn timer row */}
                <div className="flex items-center justify-between gap-3 py-1">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-lg border border-[#F5C84C]/40 bg-[#F5C84C]/10 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-[#F5C84C]" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-ui text-sm font-bold text-[#E8F1F5] leading-tight">
                        Turn timer
                      </div>
                      <div className="font-ui text-xs text-[#7F9BAA]">
                        30 seconds per turn
                      </div>
                    </div>
                  </div>

                  <Toggle
                    label="Turn timer"
                    checked={settings.turnTimerSeconds > 0}
                    onChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        turnTimerSeconds: val ? 30 : 0,
                      }))
                    }
                  />
                </div>
              </div>
              <p className="font-ui text-xs text-[#7F9BAA] pt-1">
                Every mine, decoy or scan uses your whole turn. Both players get the same numbers. Rules are locked once the room is created.
              </p>
            </div>

            <Button
              variant="primary"
              size="lg"
              data-testid="create-room-btn"
              disabled={!connected || busy}
              onClick={() => void handleCreate(false)}
              className="w-full"
            >
              {busy ? 'CREATING...' : 'CREATE ROOM'}
            </Button>
          </Panel>
        </div>
      </div>
    </div>
  );
}
