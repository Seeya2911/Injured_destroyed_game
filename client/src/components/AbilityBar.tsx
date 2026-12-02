import { Bomb, NotebookPen, X } from 'lucide-react';
import {
  type CellId,
  type ClientAbilityAvailability,
  type ClientGameView,
} from '@injured-destroyed/shared';
import { DecoyMaskIcon, SubmarineIcon, TankIcon } from './UnitIcons';
import { Button } from './ui';

export type AbilityMode =
  | { kind: 'none' }
  | { kind: 'submarine_relocate'; selectedSubCell: CellId | null }
  | { kind: 'tank_scan' }
  | { kind: 'place_mine' }
  | { kind: 'place_decoy'; pendingCell: CellId | null };

interface ActionBarProps {
  view: ClientGameView;
  isMyTurn: boolean;
  selectedCells: CellId[];
  notesOpen: boolean;
  abilityMode: AbilityMode;
  submitting: boolean;
  contextHint: string;
  onCallSelected: () => void;
  onToggleNotes: () => void;
  onChangeAbilityMode: (mode: AbilityMode) => void;
}

function getShortDisabledReason(
  avail: ClientAbilityAvailability,
  isMyTurn: boolean
): string {
  if (!avail.enabledByRoom) return 'OFF';
  if (avail.used) return 'USED';
  if (!isMyTurn) return 'WAIT';
  if (avail.reasonIfDisabled?.toLowerCase().includes('tank')) return 'NO TANK';
  if (avail.reasonIfDisabled?.toLowerCase().includes('submarine')) return 'NO SUB';
  return 'LOCKED';
}

export function ActionBar({
  view,
  isMyTurn,
  selectedCells,
  notesOpen,
  abilityMode,
  submitting,
  contextHint,
  onCallSelected,
  onToggleNotes,
  onChangeAbilityMode,
}: ActionBarProps) {
  const { yourAbilities, roughGrid } = view;

  const singleCell = selectedCells.length === 1 ? selectedCells[0] : null;
  const singleIsCalled = Boolean(singleCell && roughGrid.calls[singleCell]);

  const canCall =
    isMyTurn &&
    abilityMode.kind === 'none' &&
    singleCell !== null &&
    !singleIsCalled &&
    !submitting;

  let callLabel = 'CALL IT!';
  let callDisabledReason: string | null = null;

  if (selectedCells.length > 1) {
    callDisabledReason = 'Select 1 cell to call';
  } else if (!isMyTurn) {
    callDisabledReason = 'Wait for your turn';
  } else if (abilityMode.kind !== 'none') {
    callDisabledReason = 'Finish or cancel ability';
  } else if (!singleCell) {
    callDisabledReason = 'Select a cell first';
  } else if (singleIsCalled) {
    callDisabledReason = `${singleCell} already called`;
  } else {
    callLabel = `CALL ${singleCell}!`;
  }

  const abilities = [
    {
      id: 'submarine_relocate' as const,
      name: 'Relocate',
      availability: yourAbilities.submarineRelocate,
      tooltip:
        'Once per game (requires a living Submarine): click a living Submarine on Your Fleet, then click an adjacent empty uncalled cell.',
      isActive: abilityMode.kind === 'submarine_relocate',
      accent: '#4CC9F0',
      renderIcon: (dimmed: boolean) => (
        <SubmarineIcon
          className={`w-5 h-5 ${dimmed ? 'opacity-35' : ''}`}
          style={{ color: '#4CC9F0' }}
        />
      ),
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'submarine_relocate'
            ? { kind: 'none' }
            : { kind: 'submarine_relocate', selectedSubCell: null }
        ),
    },
    {
      id: 'tank_scan' as const,
      name: 'Scan',
      availability: yourAbilities.tankScan,
      tooltip:
        'Once per game (requires a living Tank): scan any row (A–J) or column (1–12).',
      isActive: abilityMode.kind === 'tank_scan',
      accent: '#B8E04A',
      renderIcon: (dimmed: boolean) => (
        <TankIcon
          className={`w-5 h-5 ${dimmed ? 'opacity-35' : ''}`}
          style={{ color: '#B8E04A' }}
        />
      ),
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'tank_scan' ? { kind: 'none' } : { kind: 'tank_scan' }
        ),
    },
    {
      id: 'place_mine' as const,
      name: 'Mine',
      availability: yourAbilities.mine,
      tooltip: 'Hide 1 Mine on Your Fleet. Opponent skips a turn if they call it.',
      isActive: abilityMode.kind === 'place_mine',
      accent: '#FF4D5E',
      renderIcon: (dimmed: boolean) => (
        <Bomb
          className={`w-4 h-4 ${dimmed ? 'opacity-35' : ''}`}
          style={{ color: '#FF4D5E' }}
        />
      ),
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'place_mine' ? { kind: 'none' } : { kind: 'place_mine' }
        ),
    },
    {
      id: 'place_decoy' as const,
      name: 'Decoy',
      availability: yourAbilities.decoy,
      tooltip: 'Hide 1 Decoy on Your Fleet that emits false injury clues.',
      isActive: abilityMode.kind === 'place_decoy',
      accent: '#4CC9F0',
      renderIcon: (dimmed: boolean) => (
        <DecoyMaskIcon
          className={`w-4 h-4 ${dimmed ? 'opacity-35' : ''}`}
          style={{ color: '#4CC9F0' }}
        />
      ),
      onClick: () =>
        onChangeAbilityMode(
          abilityMode.kind === 'place_decoy'
            ? { kind: 'none' }
            : { kind: 'place_decoy', pendingCell: null }
        ),
    },
  ];

  const myCallsCount = view.logs.filter((l) => l.kind === 'call' && l.actor === view.you).length;
  const myHitsCount = view.logs.filter(
    (l) =>
      l.kind === 'call' &&
      l.actor === view.you &&
      (l.hit === 'unit' || (l.injuredTypes && l.injuredTypes.length > 0))
  ).length;

  return (
    <footer className="shrink-0 w-full z-20 px-3 sm:px-5 pb-2.5 pt-1">
      <div className="max-w-[1600px] mx-auto space-y-2">
        {/* HINT strip */}
        <div className="bg-[#112230]/95 border border-[#25475A] rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] text-[#4CC9F0] shrink-0">
              HINT
            </span>
            <p className="font-ui text-xs sm:text-[13px] font-medium text-[#E8F1F5]/90 truncate">
              {contextHint}
            </p>
          </div>
          {abilityMode.kind !== 'none' && (
            <button
              type="button"
              onClick={() => onChangeAbilityMode({ kind: 'none' })}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF4D5E]/15 border border-[#FF4D5E]/50 text-[#FF4D5E] font-ui text-[11px] font-bold cursor-pointer"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
          )}
        </div>

        {/* DESKTOP ACTION ROW */}
        <div className="hidden md:flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {/* SELECTED coord readout */}
            <div className="h-[50px] min-w-[84px] px-3 rounded-xl bg-[#112230] border border-[#25475A] flex flex-col justify-center">
              <span className="font-ui text-[10px] font-bold uppercase tracking-[0.14em] text-[#7F9BAA] leading-none">
                SELECTED
              </span>
              <span className="font-coord-mono text-xl font-bold text-[#3DF2A6] leading-tight mt-0.5">
                {singleCell ?? (selectedCells.length > 1 ? `${selectedCells.length}×` : '—')}
              </span>
            </div>

            {/* CALL button */}
            <Button
              variant="primary"
              size="lg"
              data-testid="call-it-btn"
              disabled={!canCall}
              onClick={onCallSelected}
              title={callDisabledReason ?? 'Submit your coordinate call'}
              className="min-w-[170px]"
            >
              {submitting ? 'CALLING...' : canCall ? callLabel : callDisabledReason ?? 'CALL IT!'}
            </Button>
          </div>

          {/* 4 Ability Cards + Notes button */}
          <div className="flex items-center gap-2 flex-1 justify-center">
            {abilities.map((ab) => {
              const disabled = !isMyTurn || !ab.availability.canUseNow || submitting;
              const statusText = ab.isActive
                ? 'ACTIVE'
                : ab.availability.canUseNow && isMyTurn
                  ? 'AVAILABLE'
                  : getShortDisabledReason(ab.availability, isMyTurn);

              return (
                <button
                  key={ab.id}
                  type="button"
                  data-testid={`ability-${ab.id}`}
                  disabled={disabled && !ab.isActive}
                  title={ab.tooltip}
                  onClick={ab.onClick}
                  className={`h-[50px] px-3 rounded-xl border flex items-center gap-2.5 transition-all select-none ${
                    ab.isActive
                      ? 'bg-[#17303F] border-[#FFB547] shadow-[0_0_14px_rgba(255,181,71,0.28)] cursor-pointer'
                      : disabled
                        ? 'bg-[#112230]/60 border-[#25475A]/60 opacity-55 cursor-not-allowed'
                        : 'bg-[#112230] border-[#25475A] hover:border-[#3DF2A6]/60 hover:bg-[#17303F] cursor-pointer'
                  }`}
                >
                  <span className="w-7 h-7 rounded-lg bg-[#0A1520]/80 border border-[#25475A] flex items-center justify-center shrink-0">
                    {ab.renderIcon(disabled && !ab.isActive)}
                  </span>
                  <div className="flex flex-col items-start leading-none">
                    <span className="font-ui text-xs font-bold text-[#E8F1F5]">
                      {ab.name}
                    </span>
                    <span
                      className="font-coord-mono text-[9px] font-bold uppercase tracking-wider mt-0.5"
                      style={{
                        color: ab.isActive
                          ? '#FFB547'
                          : ab.availability.canUseNow && isMyTurn
                            ? '#3DF2A6'
                            : '#7F9BAA',
                      }}
                    >
                      {statusText}
                    </span>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              data-testid="toggle-notes-btn"
              onClick={onToggleNotes}
              title="Toggle Pencil Notes (N)"
              className={`h-[50px] px-3 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                notesOpen
                  ? 'bg-[#17303F] border-[#3DF2A6] text-[#3DF2A6]'
                  : 'bg-[#112230] border-[#25475A] text-[#E8F1F5] hover:border-[#3DF2A6]/60'
              }`}
            >
              <NotebookPen className="w-4 h-4" />
              <span className="font-ui text-xs font-bold uppercase tracking-wider">
                Notes
              </span>
            </button>
          </div>

          {/* Right stats */}
          <div className="hidden lg:flex flex-col items-end justify-center shrink-0 text-right">
            <span className="font-coord-mono text-[11px] uppercase tracking-wider text-[#7F9BAA]">
              TURN {view.turnNumber}
            </span>
            <span className="font-ui text-xs font-semibold text-[#E8F1F5]">
              {myCallsCount} calls · {myHitsCount} hits
            </span>
          </div>
        </div>

        {/* MOBILE ACTION ROW (<768px): M4 (your turn) vs M5 (opponent turn) */}
        <div className="md:hidden space-y-2">
          {isMyTurn ? (
            <>
              <div className="flex items-stretch gap-2">
                <div className="w-[76px] shrink-0 rounded-xl bg-[#112230] border border-[#25475A] px-2.5 py-1.5 flex flex-col justify-center">
                  <span className="font-ui text-[9px] font-bold uppercase tracking-[0.12em] text-[#7F9BAA] leading-none">
                    SELECTED
                  </span>
                  <span className="font-coord-mono text-lg font-bold text-[#3DF2A6] leading-tight">
                    {singleCell ?? (selectedCells.length > 1 ? `${selectedCells.length}×` : '—')}
                  </span>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  data-testid="call-it-btn-mobile"
                  disabled={!canCall}
                  onClick={onCallSelected}
                  className="flex-1"
                >
                  {submitting
                    ? 'CALLING...'
                    : canCall
                      ? callLabel
                      : callDisabledReason ?? 'CALL IT!'}
                </Button>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {abilities.map((ab) => {
                  const disabled = !isMyTurn || !ab.availability.canUseNow || submitting;
                  return (
                    <button
                      key={ab.id}
                      type="button"
                      disabled={disabled && !ab.isActive}
                      onClick={ab.onClick}
                      className={`rounded-xl border py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 ${
                        ab.isActive
                          ? 'bg-[#17303F] border-[#FFB547]'
                          : disabled
                            ? 'bg-[#112230]/60 border-[#25475A]/60 opacity-45'
                            : 'bg-[#112230] border-[#25475A]'
                      }`}
                    >
                      {ab.renderIcon(disabled && !ab.isActive)}
                      <span className="font-ui text-[10px] font-bold text-[#E8F1F5] leading-none">
                        {ab.name}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onToggleNotes}
                  className={`rounded-xl border py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 ${
                    notesOpen
                      ? 'bg-[#17303F] border-[#3DF2A6] text-[#3DF2A6]'
                      : 'bg-[#112230] border-[#25475A] text-[#E8F1F5]'
                  }`}
                >
                  <NotebookPen className="w-4 h-4" />
                  <span className="font-ui text-[10px] font-bold leading-none">Notes</span>
                </button>
              </div>
            </>
          ) : (
            <Button variant="secondary" size="lg" disabled className="w-full">
              WAIT FOR YOUR TURN
            </Button>
          )}
        </div>
      </div>
    </footer>
  );
}
