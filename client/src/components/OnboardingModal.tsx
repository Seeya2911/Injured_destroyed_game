import { useEffect, useState, type ReactNode } from 'react';
import {
  Bomb,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ArmyIcon,
  DecoyMaskIcon,
  FirefighterIcon,
  SubmarineIcon,
  TankIcon,
} from './UnitIcons';
import { Button, Stamp, UnitChip } from './ui';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

interface TutorialStep {
  title: string;
  illustration: ReactNode;
  content: ReactNode;
}

const STEPS: TutorialStep[] = [
  {
    title: 'Hide your 8 units',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-2.5 bg-[#0A1520]">
        <div className="grid grid-cols-8 gap-1">
          {Array.from({ length: 48 }, (_, i) => {
            const r = Math.floor(i / 8);
            const c = i % 8;
            const key = `${r},${c}`;
            const map: Record<string, ReactNode> = {
              '1,2': <SubmarineIcon className="w-4 h-4" />,
              '4,5': <SubmarineIcon className="w-4 h-4" />,
              '2,5': <TankIcon className="w-4 h-4" />,
              '5,1': <TankIcon className="w-4 h-4" />,
              '3,0': <FirefighterIcon className="w-4 h-4" />,
              '0,4': <FirefighterIcon className="w-4 h-4" />,
              '5,6': <ArmyIcon className="w-4 h-4" />,
              '2,2': <ArmyIcon className="w-4 h-4" />,
            };
            return (
              <div
                key={i}
                className="aspect-square rounded-[3px] border border-[#25475A] bg-[#112230] flex items-center justify-center"
              >
                {map[key] ?? null}
              </div>
            );
          })}
        </div>
        <div className="mt-2 text-center font-ui text-xs font-bold text-[#4CC9F0]">
          Your hidden fleet (8 units)
        </div>
      </div>
    ),
    content: (
      <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
        Place <strong>2 Submarines, 2 Tanks, 2 Firefighters and 2 Armies</strong> anywhere on the
        grid. One unit per cell, and they may touch. Your opponent cannot see them.
      </p>
    ),
  },
  {
    title: 'Take turns calling a cell',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-2.5 bg-[#0A1520] space-y-2.5">
        <div className="grid grid-cols-8 gap-1">
          {Array.from({ length: 48 }, (_, i) => {
            const r = Math.floor(i / 8);
            const c = i % 8;
            const selected = r === 2 && c === 3;
            return (
              <div
                key={i}
                className={`aspect-square rounded-[3px] border ${
                  selected
                    ? 'border-2 border-dashed border-[#3DF2A6] bg-[#3DF2A6]/15 shadow-[0_0_8px_rgba(61,242,166,0.45)]'
                    : 'border-[#25475A] bg-[#112230]'
                }`}
              />
            );
          })}
        </div>
        <div className="rounded-lg bg-[#3DF2A6] text-[#0A1520] font-ui font-bold text-xs text-center py-1.5 tracking-wider">
          CALL C4!
        </div>
      </div>
    ),
    content: (
      <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
        On your turn, <strong>tap a cell, then press &ldquo;Call it!&rdquo;</strong>. You get one
        call per turn.
      </p>
    ),
  },
  {
    title: 'Hit a unit: destroyed, go again',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-4 bg-[#0A1520] flex flex-col items-center justify-center gap-3 min-h-[160px]">
        <Stamp text="TANK DESTROYED!" tone="red" size="sm" tilt="left" />
        <div className="px-3 py-1.5 rounded-lg border border-[#F5C84C]/60 bg-[#F5C84C]/12 text-center">
          <div className="font-display text-lg text-[#F5C84C] leading-none">
            EXTRA TURN
          </div>
          <div className="font-ui text-[11px] text-[#E8F1F5]/85">
            You destroyed a unit, go again!
          </div>
        </div>
      </div>
    ),
    content: (
      <div className="space-y-2.5">
        <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
          If your call lands on a unit, it is <strong>destroyed</strong> and you get an{' '}
          <strong>extra turn</strong>.
        </p>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFB547]/15 border border-[#FFB547]/50 text-xs font-ui font-bold text-[#FFB547]">
          <Sparkles className="w-3.5 h-3.5" /> Extra turn granted immediately!
        </div>
      </div>
    ),
  },
  {
    title: 'No hit? Listen for “injured”',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-2.5 bg-[#0A1520] space-y-2">
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 35 }, (_, i) => {
            const r = Math.floor(i / 7);
            const c = i % 7;
            const isHit = r === 2 && c === 3;
            const isNeighbor = !isHit && Math.abs(r - 2) <= 1 && Math.abs(c - 3) <= 1;
            return (
              <div
                key={i}
                className={`aspect-square rounded-[3px] border flex items-center justify-center relative ${
                  isHit
                    ? 'border-[#FFB547] bg-[#FFB547]/20'
                    : isNeighbor
                      ? 'border-dashed border-[#FFB547]/80 bg-[#FFB547]/10'
                      : 'border-[#25475A] bg-[#112230]'
                }`}
              >
                {isHit && (
                  <>
                    <ArmyIcon className="w-3.5 h-3.5" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D5E] absolute top-0.5 right-0.5" />
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="text-center">
          <Stamp text="ARMY INJURED" tone="amber" size="sm" tilt="none" />
        </div>
      </div>
    ),
    content: (
      <div className="space-y-2">
        <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
          If units touch the cell you called, <strong>diagonals included</strong>, you hear each
          type and how many (for example, <strong>2 Armies injured</strong>). Here an Army is hiding
          in one of the 8 cells around your call.
        </p>
        <p className="font-ui text-xs sm:text-sm font-semibold text-[#FFB547]">
          Destroyed units go silent and never count.
        </p>
      </div>
    ),
  },
  {
    title: 'Destroy all 8 to win',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-4 bg-[#0A1520] flex flex-wrap gap-2 items-center justify-center min-h-[160px]">
        {(
          [
            'submarine',
            'submarine',
            'tank',
            'tank',
            'firefighter',
            'firefighter',
            'army',
            'army',
          ] as const
        ).map((t, idx) => (
          <UnitChip key={idx} type={t} destroyed size="md" />
        ))}
      </div>
    ),
    content: (
      <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
        The first player to destroy <strong>all 8</strong> enemy units wins. Destroyed units go
        silent and give no more clues.
      </p>
    ),
  },
  {
    title: 'Meet your units',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-3 bg-[#0A1520] grid grid-cols-2 gap-2">
        {[
          { type: 'submarine' as const, label: 'Submarine ×2', note: 'No special ability' },
          { type: 'tank' as const, label: 'Tank ×2', note: 'Lets you use Tank Scan' },
          { type: 'firefighter' as const, label: 'Firefighter ×2', note: 'No special ability' },
          { type: 'army' as const, label: 'Army ×2', note: 'No special ability' },
        ].map((u) => (
          <div
            key={u.type}
            className="rounded-lg border border-[#25475A] bg-[#112230] p-2 flex items-center gap-2"
          >
            <UnitChip type={u.type} size="sm" />
            <div className="min-w-0">
              <div className="font-ui text-xs font-bold text-[#E8F1F5] truncate">{u.label}</div>
              <div className="font-ui text-[10px] text-[#7F9BAA] leading-tight">{u.note}</div>
            </div>
          </div>
        ))}
      </div>
    ),
    content: (
      <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
        Each unit fills <strong>one cell</strong>. The type only matters for clues and for Tank
        Scan.
      </p>
    ),
  },
  {
    title: 'Reading the marks',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-3 bg-[#0A1520] space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded border border-[#25475A] bg-[#112230] flex items-center justify-center text-[#7F9BAA] font-bold">
            ×
          </span>
          <span className="font-ui text-xs text-[#E8F1F5]">
            <strong>Nothing nearby</strong> — No unit touches that cell.
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded border border-[#25475A] bg-[#112230] flex items-center justify-center relative">
            <ArmyIcon className="w-4 h-4" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D5E] absolute top-1 right-1" />
          </span>
          <span className="font-ui text-xs text-[#E8F1F5]">
            <strong>Injured</strong> — That unit type touches the cell.
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full border-2 border-[#FF4D5E] bg-[#FF4D5E]/15 flex items-center justify-center">
            <TankIcon className="w-4 h-4" />
          </span>
          <span className="font-ui text-xs text-[#E8F1F5]">
            <strong>Destroyed</strong> — You hit and destroyed that unit.
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded border border-dashed border-[#7F9BAA]/70 bg-[#112230] flex items-center justify-center text-[#7F9BAA] font-coord-mono text-xs opacity-70">
            ?
          </span>
          <span className="font-ui text-xs text-[#E8F1F5]">
            <strong>Your note</strong> — Grey and dashed. Only a reminder.
          </span>
        </div>
      </div>
    ),
    content: (
      <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
        Every cell on Enemy Waters shows its exact status at a glance: cleared cells, injured
        signals, destroyed units, and your own dashed notes.
      </p>
    ),
  },
  {
    title: 'Keep notes as you go',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-3 bg-[#0A1520] space-y-2.5">
        <div className="flex items-center gap-1.5 justify-center">
          <span className="px-2 py-1 rounded bg-[#17303F] border border-[#3DF2A6] text-[#3DF2A6] font-coord-mono text-[11px]">
            Multi
          </span>
          <span className="px-2 py-1 rounded bg-[#17303F] border border-[#25475A] text-[#E8F1F5] text-xs font-bold">
            ×
          </span>
          <span className="px-2 py-1 rounded bg-[#17303F] border border-[#25475A] text-[#E8F1F5] text-xs font-bold">
            ?
          </span>
          <span className="px-2 py-1 rounded bg-[#17303F] border border-[#25475A]">
            <ArmyIcon className="w-3.5 h-3.5" />
          </span>
        </div>
        <div className="text-center font-ui text-xs text-[#7F9BAA]">
          Quick-Mark bar &amp; Pencil Notes
        </div>
      </div>
    ),
    content: (
      <ul className="space-y-1.5 font-ui text-xs sm:text-sm text-[#E8F1F5]/90 list-disc list-inside">
        <li>
          <strong>Right-click, long-press or press N</strong> on a cell to add a note: Empty,
          Maybe something, or Maybe a unit type.
        </li>
        <li>
          <strong>Drag across cells</strong> (or Shift+click / Multi) to mark many cells at once.
        </li>
        <li>
          After an &ldquo;injured&rdquo; result, tap <strong>&ldquo;Mark neighbours&rdquo;</strong>{' '}
          to note all 8 cells around it in one tap.
        </li>
        <li>
          Made a mistake? <strong>Ctrl/Cmd+Z</strong> undoes it.
        </li>
      </ul>
    ),
  },
  {
    title: 'Special actions',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-3 bg-[#0A1520] space-y-2">
        <div className="rounded-lg border border-[#25475A] bg-[#112230] px-3 py-2 flex items-center gap-2.5">
          <TankIcon className="w-5 h-5" />
          <div>
            <div className="font-ui text-xs font-bold text-[#E8F1F5]">Tank Scan</div>
            <div className="font-ui text-[10px] text-[#7F9BAA]">Scan a row or column</div>
          </div>
        </div>
        <div className="rounded-lg border border-[#25475A] bg-[#112230] px-3 py-2 flex items-center gap-2.5">
          <Bomb className="w-4 h-4 text-[#FF4D5E]" />
          <div>
            <div className="font-ui text-xs font-bold text-[#E8F1F5]">Mine</div>
            <div className="font-ui text-[10px] text-[#7F9BAA]">Set a trap</div>
          </div>
        </div>
        <div className="rounded-lg border border-[#25475A] bg-[#112230] px-3 py-2 flex items-center gap-2.5">
          <DecoyMaskIcon className="w-4 h-4 text-[#4CC9F0]" />
          <div>
            <div className="font-ui text-xs font-bold text-[#E8F1F5]">Decoy</div>
            <div className="font-ui text-[10px] text-[#7F9BAA]">A fake unit</div>
          </div>
        </div>
      </div>
    ),
    content: (
      <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
        Each use takes your <strong>whole turn</strong>. <strong>Classic rooms</strong> give each
        player <strong>1 scan, 1 mine and 1 decoy</strong>. In <strong>Advanced rooms</strong> the
        host chooses how many each player gets: up to{' '}
        <strong>3 scans, 5 mines and 3 decoys</strong>.
      </p>
    ),
  },
  {
    title: 'Mine',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-4 bg-[#0A1520] flex flex-col items-center justify-center gap-3 min-h-[160px]">
        <Stamp text="MINE!" tone="red" size="md" tilt="left" />
        <div className="font-ui text-xs text-[#7F9BAA] text-center">
          Caller skips their next turn — owner plays twice in a row
        </div>
      </div>
    ),
    content: (
      <ul className="space-y-1.5 font-ui text-xs sm:text-sm text-[#E8F1F5]/90 list-disc list-inside">
        <li>
          Placing a mine uses your <strong>whole turn</strong>. Pick an empty cell the enemy has not
          called. One mine per turn.
        </li>
        <li>
          Mines give <strong>no clues</strong>. The enemy is only told &ldquo;Trap placed&rdquo;.
        </li>
        <li>
          If the enemy calls it, they hear <strong>&ldquo;Mine!&rdquo;</strong>, their call ends,
          and they <strong>skip their next turn</strong>. You play twice in a row.
        </li>
        <li>
          If nobody finds it, that turn was wasted, so place it where they are likely to look.
        </li>
      </ul>
    ),
  },
  {
    title: 'Tank Scan and Decoy',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-3 bg-[#0A1520] space-y-2.5">
        <div className="rounded-lg border border-[#B8E04A]/40 bg-[#B8E04A]/10 p-2.5">
          <div className="flex items-center gap-2 font-ui text-xs font-bold text-[#B8E04A]">
            <TankIcon className="w-4 h-4" /> Tank Scan
          </div>
          <div className="font-ui text-[11px] text-[#E8F1F5]/85 mt-1">
            &ldquo;Something here&rdquo; or &ldquo;Nothing here&rdquo;
          </div>
        </div>
        <div className="rounded-lg border border-[#4CC9F0]/40 bg-[#4CC9F0]/10 p-2.5">
          <div className="flex items-center gap-2 font-ui text-xs font-bold text-[#4CC9F0]">
            <DecoyMaskIcon className="w-4 h-4" /> Decoy
          </div>
          <div className="font-ui text-[11px] text-[#E8F1F5]/85 mt-1">
            Emits false injured clues until hit
          </div>
        </div>
      </div>
    ),
    content: (
      <div className="space-y-2 font-ui text-xs sm:text-sm text-[#E8F1F5]/90 leading-relaxed">
        <p>
          <strong>Tank Scan:</strong> Needs a living Tank. Pick a row letter or a column number. You
          are told only <strong>&ldquo;Something here&rdquo;</strong> or{' '}
          <strong>&ldquo;Nothing here&rdquo;</strong>. Takes your whole turn.
        </p>
        <p>
          <strong>Decoy:</strong> Place a fake unit that gives{' '}
          <strong>false &ldquo;injured&rdquo; clues</strong>. It vanishes when the enemy calls its
          cell and does not count toward winning. Takes your whole turn.
        </p>
      </div>
    ),
  },
  {
    title: 'Quick tips',
    illustration: (
      <div className="rounded-xl border border-[#25475A] p-4 bg-[#0A1520] flex flex-col items-center justify-center gap-2.5 min-h-[160px]">
        <div className="px-3 py-1 rounded-lg border border-[#3DF2A6] bg-[#3DF2A6]/15 font-display text-lg text-[#3DF2A6]">
          YOUR TURN
        </div>
        <div className="font-display text-2xl text-[#3DF2A6] tracking-wider">
          GOOD LUCK, COMMANDER!
        </div>
      </div>
    ),
    content: (
      <ul className="space-y-1.5 font-ui text-xs sm:text-sm text-[#E8F1F5]/90 list-disc list-inside">
        <li>
          A <strong>green glowing banner</strong> means it is your turn. Grey means wait.
        </li>
        <li>
          The <strong>call log</strong> keeps every call. Collapse it to give the grids more room.
        </li>
        <li>
          On a phone, <strong>pinch to zoom</strong> the grid for precise taps.
        </li>
        <li>
          After a game, press <strong>Rematch</strong>. Your opponent gets a request.
        </li>
        <li>
          Logging in is optional—you can always play as a guest.
        </li>
      </ul>
    ),
  },
];

export function OnboardingModal({ open, onClose }: OnboardingModalProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const current = STEPS[step];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#112230] border border-[#25475A] rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)] space-y-4 text-[#E8F1F5]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#25475A]">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#3DF2A6] shrink-0" />
            <h2
              id="onboarding-title"
              className="font-display text-2xl sm:text-3xl tracking-[0.06em] text-[#E8F1F5] leading-none"
            >
              HOW TO PLAY — <span className="text-[#FFB547]">RULES &amp; GUIDE</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tutorial"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#25475A] bg-[#17303F] font-ui text-xs font-bold text-[#E8F1F5] hover:border-[#3DF2A6]/60 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> Close
          </button>
        </div>

        {/* 12 Step progress segments */}
        <div className="flex items-center gap-1">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className="h-2 flex-1 rounded-full cursor-pointer transition-all"
              style={{
                backgroundColor:
                  idx === step ? '#3DF2A6' : idx < step ? '#4CC9F0' : '#25475A',
              }}
            />
          ))}
        </div>

        {/* Illustration on left, Text on right */}
        <div className="grid grid-cols-1 sm:grid-cols-[230px_1fr] gap-4 sm:gap-5 items-center min-h-[210px]">
          <div aria-label="Tutorial illustration">{current.illustration}</div>

          <div className="space-y-3">
            <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#3DF2A6] leading-tight">
              {current.title}
            </h3>
            {current.content}
          </div>
        </div>

        {/* Permanent reminder */}
        <div className="px-3.5 py-2 rounded-xl border border-dashed border-[#25475A] bg-[#0A1520]/80 text-xs sm:text-sm font-ui font-semibold text-center text-[#7F9BAA]">
          Your notes (<span className="text-[#E8F1F5]">×</span>, <span className="text-[#E8F1F5]">?</span>, unit icons) are private reminders only — the game never uses them.
        </div>

        {/* Navigation footer */}
        <div className="flex items-center justify-between pt-1">
          <Button
            variant="secondary"
            size="sm"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>

          <span data-testid="tutorial-step-counter" className="font-coord-mono text-xs text-[#7F9BAA]">
            Step {step + 1} of {STEPS.length}
          </span>

          {step < STEPS.length - 1 ? (
            <Button
              variant="primary"
              size="sm"
              data-testid="tutorial-next-btn"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              Next <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              data-testid="tutorial-finish-btn"
              onClick={onClose}
            >
              Start Playing!
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
