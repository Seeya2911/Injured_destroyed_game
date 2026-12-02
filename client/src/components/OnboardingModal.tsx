import { useEffect, useState } from 'react';
import {
  Bomb,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  HelpCircle,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  ArmyIcon,
  DecoyMaskIcon,
  FirefighterIcon,
  SubmarineIcon,
  TankIcon,
  UNIT_COLORS,
} from './UnitIcons';
import { Button, UnitChip } from './ui';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    title: '1. Hide your 8 units on the grid',
    body: 'Before battle starts, place 2 Submarines, 2 Tanks, 2 Firefighters, and 2 Armies anywhere on your 12×10 grid (A–J, 1–12). Units can touch each other—even diagonally—and your opponent never sees your board.',
  },
  {
    title: '2. Call coordinates & read 8-way clues',
    body: 'On your turn, pick any uncalled cell on Enemy Waters and click Call. A faded × means nothing is on or touching that cell. A unit icon with a red dot means at least one enemy unit of that type is in the 8 surrounding cells (including diagonals).',
  },
  {
    title: '3. Destroy units & earn an Extra Turn',
    body: 'If you call the exact cell of a living enemy unit, it is destroyed (circled in red) and you immediately get an Extra Turn to fire again! First commander to destroy all 8 enemy units wins.',
  },
  {
    title: '4. Tactical Abilities: Relocate & Scan',
    body: 'Submarine Relocate (once/game, requires a living Submarine) moves a Submarine 1 cell to an empty, uncalled neighbour and erases old Submarine injury clues. Tank Scan (once/game, requires a living Tank) scans an entire Row or Column for living units.',
  },
  {
    title: '5. Hidden Traps: Mine & Decoy',
    body: 'Mine (once/game) hides on an empty uncalled cell on Your Fleet—if the opponent calls it, their next normal turn is skipped. Decoy (once/game) pretends to be a unit type and emits false injury clues until hit.',
  },
  {
    title: '6. Free Notes & Quick-Mark Tools',
    body: 'Click any cell on Enemy Waters to mark × (clear), ? (maybe), or unit notes anytime—even during the opponent’s turn. Shift+click or drag to select multiple cells, or right-click / press N for neighbor shortcuts.',
  },
] as const;

const MOCK_CELLS = [
  'A1', 'A2', 'A3', 'A4',
  'B1', 'B2', 'B3', 'B4',
  'C1', 'C2', 'C3', 'C4',
] as const;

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

        {/* Step progress bars */}
        <div className="flex items-center gap-1.5">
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

        {/* Interactive Mock Grid + Step Text */}
        <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 sm:gap-5 items-center">
          {/* Tiny 4x3 mock grid */}
          <div
            className="rounded-xl border border-[#25475A] p-2.5 bg-[#0A1520]"
            aria-label="Tutorial example grid"
          >
            <div className="grid grid-cols-4 gap-1.5">
              {MOCK_CELLS.map((cell) => {
                const isNeighborOfB2 =
                  step === 1 &&
                  ['A1', 'A2', 'A3', 'B1', 'B3', 'C1', 'C2', 'C3'].includes(cell);
                return (
                  <div
                    key={cell}
                    className={`aspect-square rounded-[5px] border flex items-center justify-center relative text-[10px] font-coord-mono transition-colors ${
                      isNeighborOfB2
                        ? 'border-dashed border-[#FFB547] bg-[#FFB547]/12'
                        : step === 1 && cell === 'B2'
                          ? 'border-[#FFB547] bg-[#FFB547]/20'
                          : 'border-[#25475A] bg-[#112230]'
                    }`}
                  >
                    {step === 0 && cell === 'A1' && <SubmarineIcon className="w-5 h-5" />}
                    {step === 0 && cell === 'A2' && <TankIcon className="w-5 h-5" />}
                    {step === 0 && cell === 'B4' && <FirefighterIcon className="w-5 h-5" />}
                    {step === 0 && cell === 'C3' && <ArmyIcon className="w-5 h-5" />}

                    {step === 1 && cell === 'B2' && (
                      <div className="relative flex items-center justify-center w-full h-full">
                        <ArmyIcon className="w-5 h-5" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D5E] absolute top-1 right-1" />
                      </div>
                    )}
                    {step === 1 && cell === 'C3' && (
                      <ArmyIcon className="w-4 h-4 opacity-45" />
                    )}

                    {step === 2 && cell === 'B2' && (
                      <div className="w-7 h-7 rounded-full border-2 border-[#FF4D5E] bg-[#FF4D5E]/15 flex items-center justify-center">
                        <TankIcon className="w-4 h-4" />
                      </div>
                    )}

                    {step === 3 && cell === 'B2' && (
                      <SubmarineIcon className="w-5 h-5" />
                    )}
                    {step === 3 && cell === 'B3' && (
                      <div className="w-full h-full rounded-[4px] border border-dashed border-[#3DF2A6] bg-[#3DF2A6]/15 flex items-center justify-center text-[#3DF2A6] font-bold">
                        →
                      </div>
                    )}

                    {step === 4 && cell === 'B2' && (
                      <Bomb className="w-4 h-4 text-[#FF4D5E]" />
                    )}
                    {step === 4 && cell === 'C4' && (
                      <DecoyMaskIcon className="w-4 h-4 text-[#4CC9F0]" />
                    )}

                    {step === 5 && (cell === 'A1' || cell === 'B1') && (
                      <X className="w-4 h-4 text-[#7F9BAA] opacity-65" />
                    )}
                    {step === 5 && cell === 'B2' && (
                      <span className="text-xs font-bold text-[#7F9BAA]">?</span>
                    )}
                    {step === 5 && cell === 'C3' && (
                      <Crosshair className="w-4 h-4 text-[#3DF2A6]" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-2 text-center font-ui text-xs font-bold text-[#4CC9F0]">
              {step === 0 && 'Your hidden fleet (8 units)'}
              {step === 1 && 'Army injured at B2 → check 8 neighbours'}
              {step === 2 && 'Tank destroyed → Extra Turn!'}
              {step === 3 && 'Submarine relocates 1 cell safely'}
              {step === 4 && 'Hide a Mine or Decoy on Your Fleet'}
              {step === 5 && 'Mark ×, ?, or units freely'}
            </div>
          </div>

          {/* Step description */}
          <div className="space-y-3">
            <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#3DF2A6] leading-tight">
              {current.title}
            </h3>
            <p className="font-ui text-sm sm:text-base text-[#E8F1F5]/90 leading-relaxed">
              {current.body}
            </p>

            {step === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {(
                  [
                    ['submarine', 'Submarine ×2'],
                    ['tank', 'Tank ×2'],
                    ['firefighter', 'Firefighter ×2'],
                    ['army', 'Army ×2'],
                  ] as const
                ).map(([type, lbl]) => (
                  <span
                    key={type}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#25475A] bg-[#17303F] text-xs font-ui font-bold text-[#E8F1F5]"
                  >
                    <UnitChip type={type} size="xs" />
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFB547]/15 border border-[#FFB547]/50 text-xs font-ui font-bold text-[#FFB547]">
                <Sparkles className="w-3.5 h-3.5" /> Extra Turn granted immediately on every destroy!
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-wrap gap-2 text-xs font-ui">
                <span className="px-2.5 py-1 rounded-lg bg-[#4CC9F0]/12 border border-[#4CC9F0]/40 text-[#4CC9F0] font-bold">
                  Submarine: 1-cell Relocate
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#B8E04A]/12 border border-[#B8E04A]/40 text-[#B8E04A] font-bold">
                  Tank: Row/Col Scan
                </span>
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-wrap gap-2 text-xs font-ui">
                <span className="px-2.5 py-1 rounded-lg bg-[#FF4D5E]/12 border border-[#FF4D5E]/40 text-[#FF4D5E] font-bold">
                  Mine: Skip opponent turn
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#4CC9F0]/12 border border-[#4CC9F0]/40 text-[#4CC9F0] font-bold">
                  Decoy: False injury clue
                </span>
              </div>
            )}

            {step === 5 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3DF2A6]/15 border border-[#3DF2A6]/50 text-xs font-ui font-bold text-[#3DF2A6]">
                <Trophy className="w-3.5 h-3.5" /> Full board reveal &amp; replay after match!
              </div>
            )}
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

          <span className="font-coord-mono text-xs text-[#7F9BAA]">
            Step {step + 1} of {STEPS.length}
          </span>

          {step < STEPS.length - 1 ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              Next <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={onClose}>
              Start Playing!
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
