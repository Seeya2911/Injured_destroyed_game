import { useState } from 'react';
import { Check, ChevronLeft, Clock, Copy, Share2 } from 'lucide-react';
import {
  ADVANCED_DEFAULT_LIMITS,
  CLASSIC_LIMITS,
  DEFAULT_ROOM_SETTINGS,
  type ClientGameView,
  type RoomLimits,
  type RoomSettings,
  type Ruleset,
} from '@injured-destroyed/shared';
import { DecoyMaskIcon, TankIcon } from './UnitIcons';
import { Button, Panel, Toggle } from './ui';

interface FriendRoomPageProps {
  connected: boolean;
  view: ClientGameView | null;
  onCreateRoom: (settings: RoomSettings) => Promise<void>;
  onLeaveRoom: () => void;
  onBack: () => void;
}

export function FriendRoomPage({
  connected,
  view,
  onCreateRoom,
  onLeaveRoom,
  onBack,
}: FriendRoomPageProps) {
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_ROOM_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const roomCreated = Boolean(view && view.phase === 'lobby');
  const activeSettings = roomCreated && view ? view.settings : settings;

  const setRuleset = (ruleset: Ruleset) => {
    if (roomCreated) return;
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
    if (roomCreated) return;
    setSettings((prev) => {
      if (prev.ruleset !== 'advanced') return prev;
      const nextVal = Math.max(0, Math.min(max, prev.limits[key] + delta));
      return {
        ...prev,
        limits: { ...prev.limits, [key]: nextVal },
      };
    });
  };

  const handleCreate = async () => {
    setBusy(true);
    try {
      await onCreateRoom(settings);
    } finally {
      setBusy(false);
    }
  };

  const handleBack = () => {
    if (roomCreated) {
      onLeaveRoom();
    }
    onBack();
  };

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // ignore clipboard errors
    }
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

  const roomCode = view?.roomCode ?? '';
  const codeChars = Array.from({ length: 5 }, (_, i) => roomCode[i] ?? '—');
  const inviteUrl = roomCode
    ? `${window.location.origin}/?room=${roomCode}`
    : '';
  const whatsappUrl = roomCode
    ? `https://wa.me/?text=${encodeURIComponent(
        `Join my Injured & Destroyed game! Room code: ${roomCode} — ${inviteUrl}`
      )}`
    : '';

  return (
    <div className="h-full w-full overflow-y-auto md:overflow-hidden tactical-bg flex flex-col">
      {/* Header */}
      <header className="shrink-0 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={handleBack}
          className="font-display text-2xl tracking-[0.06em] text-[#E8F1F5] hover:opacity-85 cursor-pointer"
        >
          INJURED <span className="text-[#FFB547]">&amp;</span> DESTROYED
        </button>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#112230] border border-[#25475A]">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              connected ? 'bg-[#3DF2A6]' : 'bg-[#FF4D5E]'
            }`}
          />
          <span className="font-ui text-xs font-bold text-[#E8F1F5]">
            {connected ? 'Online' : 'Connecting...'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 sm:px-6 py-2 flex flex-col justify-center gap-3">
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1">
            <Button variant="secondary" size="sm" onClick={handleBack}>
              <ChevronLeft className="w-4 h-4" /> BACK
            </Button>
            <h1 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#E8F1F5] leading-none pt-1">
              PLAY WITH A FRIEND
            </h1>
            <p className="font-ui text-sm sm:text-base text-[#7F9BAA]">
              Choose the rules, then send the code to your friend.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          {/* Left: RULES card */}
          <Panel className="p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl tracking-[0.06em] text-[#FFB547] leading-none">
                RULES
              </h2>

              <div className="space-y-1.5">
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0A1520] border border-[#25475A]">
                  {(['classic', 'advanced'] as const).map((mode) => {
                    const active = activeSettings.ruleset === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={roomCreated}
                        data-testid={`ruleset-${mode}`}
                        onClick={() => setRuleset(mode)}
                        className={`py-1.5 rounded-lg font-ui text-xs font-bold uppercase tracking-[0.1em] transition-colors ${
                          roomCreated ? 'cursor-default' : 'cursor-pointer'
                        } ${
                          active
                            ? 'bg-[#3DF2A6] text-[#0A1520]'
                            : 'text-[#7F9BAA] hover:text-[#E8F1F5]'
                        }`}
                      >
                        {mode === 'classic' ? 'CLASSIC' : 'ADVANCED'}
                      </button>
                    );
                  })}
                </div>
                <p className="font-ui text-xs text-[#7F9BAA]">
                  {activeSettings.ruleset === 'classic'
                    ? 'Classic: the normal game. Each player gets 1 tank scan, 1 mine and 1 decoy.'
                    : 'Advanced: choose how many each player gets, up to 5 mines, 3 decoys and 3 scans.'}
                </p>
              </div>

              <div className="space-y-2.5">
                {ruleRows.map((row) => {
                  const locked = roomCreated || activeSettings.ruleset === 'classic';
                  const value = activeSettings.limits[row.key];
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
                    disabled={roomCreated}
                    checked={activeSettings.turnTimerSeconds > 0}
                    onChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        turnTimerSeconds: val ? 30 : 0,
                      }))
                    }
                  />
                </div>
              </div>

              <p className="font-ui text-xs text-[#7F9BAA]">
                Every mine, decoy or scan uses your whole turn. Both players get the same numbers. Rules are locked once the room is created.
              </p>
            </div>

            {!roomCreated && (
              <Button
                variant="primary"
                size="lg"
                data-testid="create-room-btn"
                disabled={!connected || busy}
                onClick={() => void handleCreate()}
                className="w-full"
              >
                {busy ? 'CREATING...' : 'CREATE ROOM'}
              </Button>
            )}
          </Panel>

          {/* Right: YOUR ROOM card */}
          <Panel className="p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl tracking-[0.06em] text-[#FFB547] leading-none">
                  YOUR ROOM
                </h2>
                <p className="font-ui text-xs sm:text-sm text-[#7F9BAA] mt-1">
                  {roomCreated
                    ? 'Share this code with your friend'
                    : 'Create your room on the left to generate an invite code.'}
                </p>
              </div>

              <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
                {codeChars.map((ch, idx) => (
                  <div
                    key={idx}
                    className={`h-14 sm:h-16 rounded-xl border bg-[#0A1520]/80 flex items-center justify-center font-coord-mono text-2xl sm:text-3xl ${
                      roomCreated
                        ? 'border-[#3DF2A6] text-[#3DF2A6]'
                        : 'border-[#25475A] text-[#7F9BAA]'
                    }`}
                  >
                    {ch}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={!roomCreated}
                  onClick={() => void copyText(roomCode, 'code')}
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="w-4 h-4 text-[#3DF2A6]" /> COPIED
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> COPY CODE
                    </>
                  )}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={!roomCreated}
                  onClick={() => void copyText(inviteUrl, 'link')}
                >
                  {copiedType === 'link' ? (
                    <>
                      <Check className="w-4 h-4 text-[#3DF2A6]" /> COPIED
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> COPY INVITE LINK
                    </>
                  )}
                </Button>
              </div>

              <a
                href={roomCreated ? whatsappUrl : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={`h-11 px-5 rounded-[10px] border font-ui font-bold uppercase tracking-[0.08em] text-sm inline-flex items-center justify-center gap-2 w-full transition-colors ${
                  roomCreated
                    ? 'border-[#3DF2A6] bg-[#3DF2A6]/10 text-[#3DF2A6] hover:bg-[#3DF2A6]/20 cursor-pointer'
                    : 'border-[#25475A] bg-[#17303F] text-[#7F9BAA] opacity-50 pointer-events-none'
                }`}
              >
                <Share2 className="w-4 h-4" /> SHARE ON WHATSAPP
              </a>
            </div>

            <div className="space-y-2.5">
              <div className="font-coord-mono text-[10px] uppercase tracking-[0.18em] text-[#7F9BAA]">
                PLAYERS
              </div>

              <div className="rounded-xl border border-[#3DF2A6] bg-[#0A1520]/80 px-3.5 py-2.5 flex items-center gap-3">
                <span className="w-7 h-7 rounded-full border-2 border-[#3DF2A6] bg-[#3DF2A6]/20 shrink-0" />
                <div className="font-ui text-sm font-bold text-[#E8F1F5]">
                  You · Host · Ready
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-[#25475A] bg-[#0A1520]/40 px-3.5 py-2.5">
                <div className="font-ui text-sm font-bold text-[#E8F1F5]">
                  Waiting for your friend...
                </div>
                <div className="font-ui text-xs text-[#7F9BAA]">
                  The game starts as soon as they join
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
