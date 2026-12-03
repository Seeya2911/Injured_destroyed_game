import { useState } from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import {
  ADVANCED_DEFAULT_LIMITS,
  CLASSIC_LIMITS,
  type BotDifficulty,
  type RoomLimits,
  type RoomSettings,
  type Ruleset,
} from '@injured-destroyed/shared';
import { Button, Panel, Toggle } from './ui';

interface BotSetupPageProps {
  connected: boolean;
  onStartBotMatch: (
    settings: RoomSettings,
    botDifficulty: BotDifficulty
  ) => Promise<void>;
  onBack: () => void;
}

const DIFFICULTY_CARDS: Array<{
  id: BotDifficulty;
  title: string;
  subtitle: string;
  bullets: string[];
  bestFor: string;
  accent: string;
  bars: number;
}> = [
  {
    id: 'easy',
    title: 'EASY',
    subtitle: 'A friendly warm-up',
    bullets: [
      'Calls cells at random',
      'Mostly ignores injured clues',
      'Never uses abilities',
    ],
    bestFor: 'First games',
    accent: '#4CC9F0',
    bars: 1,
  },
  {
    id: 'medium',
    title: 'MEDIUM',
    subtitle: 'A solid opponent',
    bullets: [
      'Follows injured clues',
      'Checks the cells around a hit',
      'Sometimes uses abilities',
    ],
    bestFor: 'Casual play',
    accent: '#FFB547',
    bars: 2,
  },
  {
    id: 'hard',
    title: 'HARD',
    subtitle: 'A real challenge',
    bullets: [
      'Tracks every clue it hears',
      'Always picks the likeliest cell',
      'Uses abilities cleverly',
    ],
    bestFor: 'Experienced players',
    accent: '#FF4D5E',
    bars: 3,
  },
];

export function BotSetupPage({
  connected,
  onStartBotMatch,
  onBack,
}: BotSetupPageProps) {
  const [selectedDiff, setSelectedDiff] = useState<BotDifficulty>('medium');
  const [settings, setSettings] = useState<RoomSettings>({
    ruleset: 'classic',
    limits: { ...CLASSIC_LIMITS },
    turnTimerSeconds: 0,
  });
  const [busy, setBusy] = useState(false);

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

  const handleStart = async () => {
    setBusy(true);
    try {
      await onStartBotMatch(settings, selectedDiff);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto md:overflow-hidden tactical-bg flex flex-col">
      {/* Header */}
      <header className="shrink-0 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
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

      {/* Main */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 sm:px-6 py-2 flex flex-col justify-center gap-4">
        <div className="space-y-1 shrink-0">
          <Button variant="secondary" size="sm" onClick={onBack}>
            <ChevronLeft className="w-4 h-4" /> BACK
          </Button>
          <h1 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#E8F1F5] leading-none pt-1">
            PLAY VS BOT
          </h1>
          <p className="font-ui text-sm sm:text-base text-[#7F9BAA]">
            Pick how tough your opponent is.
          </p>
        </div>

        {/* 3 Difficulty Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {DIFFICULTY_CARDS.map((card) => {
            const active = selectedDiff === card.id;
            return (
              <Panel
                key={card.id}
                data-testid={`bot-diff-${card.id}`}
                onClick={() => setSelectedDiff(card.id)}
                className="relative p-5 flex flex-col justify-between gap-3 cursor-pointer transition-all"
                style={{
                  borderColor: active ? card.accent : '#25475A',
                  boxShadow: active ? `0 0 24px ${card.accent}28` : undefined,
                }}
              >
                {active && (
                  <span
                    className="absolute top-4 right-4 w-6 h-6 rounded-full flex items-center justify-center text-[#0A1520]"
                    style={{ backgroundColor: card.accent }}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-end gap-1.5 h-6">
                    {[1, 2, 3].map((b) => (
                      <span
                        key={b}
                        className="w-2.5 rounded-sm"
                        style={{
                          height: `${b * 7 + 4}px`,
                          backgroundColor:
                            b <= card.bars ? card.accent : '#25475A',
                        }}
                      />
                    ))}
                  </div>

                  <div>
                    <h2
                      className="font-display text-3xl sm:text-4xl tracking-[0.04em] leading-none"
                      style={{ color: card.accent }}
                    >
                      {card.title}
                    </h2>
                    <div className="font-ui text-sm font-bold text-[#E8F1F5] mt-0.5">
                      {card.subtitle}
                    </div>
                  </div>

                  <ul className="space-y-1 font-ui text-xs sm:text-sm text-[#7F9BAA]">
                    {card.bullets.map((b) => (
                      <li key={b} className="flex items-center gap-2">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: card.accent }}
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className="rounded-lg border px-3 py-1.5 font-ui text-xs flex items-center gap-2"
                  style={{
                    borderColor: `${card.accent}44`,
                    backgroundColor: `${card.accent}12`,
                  }}
                >
                  <span
                    className="font-coord-mono text-[10px] uppercase tracking-wider font-bold"
                    style={{ color: card.accent }}
                  >
                    BEST FOR
                  </span>
                  <span className="text-[#E8F1F5] font-semibold">
                    {card.bestFor}
                  </span>
                </div>
              </Panel>
            );
          })}
        </div>

        {/* Advanced Steppers (shown when Advanced is selected) */}
        {settings.ruleset === 'advanced' && (
          <Panel className="p-3.5 flex flex-wrap items-center justify-between gap-4">
            {(
              [
                ['mines', 'Mines', 5],
                ['decoys', 'Decoys', 3],
                ['scans', 'Tank scans', 3],
              ] as const
            ).map(([key, label, max]) => {
              const val = settings.limits[key];
              return (
                <div key={key} className="flex items-center gap-2.5">
                  <span className="font-ui text-xs font-bold text-[#E8F1F5]">
                    {label}
                  </span>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-[#25475A] bg-[#0A1520] p-0.5">
                    <button
                      type="button"
                      disabled={val <= 0}
                      onClick={() => adjustLimit(key, -1, max)}
                      className="w-6 h-6 rounded bg-[#17303F] text-[#E8F1F5] font-bold text-xs cursor-pointer disabled:opacity-40"
                    >
                      −
                    </button>
                    <span className="w-5 text-center font-coord-mono text-xs font-bold text-[#E8F1F5]">
                      {val}
                    </span>
                    <button
                      type="button"
                      disabled={val >= max}
                      onClick={() => adjustLimit(key, 1, max)}
                      className="w-6 h-6 rounded bg-[#17303F] text-[#E8F1F5] font-bold text-xs cursor-pointer disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="flex items-center gap-2.5">
              <span className="font-ui text-xs font-bold text-[#E8F1F5]">
                Turn timer (30s)
              </span>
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
          </Panel>
        )}

        {/* Bottom Controls: Rules Toggle + Start Game */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-3">
            <span className="font-coord-mono text-xs uppercase tracking-[0.16em] text-[#7F9BAA]">
              RULES
            </span>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#112230] border border-[#25475A] min-w-[210px]">
              {(['classic', 'advanced'] as const).map((mode) => {
                const active = settings.ruleset === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setRuleset(mode)}
                    className={`py-1.5 px-3 rounded-lg font-ui text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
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
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5 sm:min-w-[320px]">
            <Button
              variant="primary"
              size="lg"
              data-testid="play-bot-btn"
              disabled={!connected || busy}
              onClick={() => void handleStart()}
              className="w-full"
            >
              {busy ? 'STARTING...' : 'START GAME'}
            </Button>
            <span className="font-ui text-xs text-[#7F9BAA] text-center sm:text-right">
              Bot games do not count toward your win/loss record.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
