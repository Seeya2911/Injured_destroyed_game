import { useEffect, useState } from 'react';
import { Check, Copy, RotateCcw, Shuffle } from 'lucide-react';
import {
  TOTAL_UNITS_PER_PLAYER,
  UNIT_ROSTER_COUNTS,
  UNIT_TYPES,
  randomizePlacements,
  type BoardUnit,
  type CellId,
  type ClientGameView,
  type UnitPlacementInput,
  type UnitType,
} from '@injured-destroyed/shared';
import { UNIT_COLORS, UnitIcon, getUnitLabel } from './UnitIcons';
import { soundEngine } from '../utils/sound';
import { Button, Grid, Panel } from './ui';

interface SetupScreenProps {
  view: ClientGameView;
  onPlaceUnits: (placements: UnitPlacementInput[]) => Promise<{ ok: boolean; error?: string }>;
  onSetReady: (ready: boolean) => Promise<{ ok: boolean; error?: string }>;
}

const UNIT_ABILITY_SUBTITLE: Record<UnitType, string> = {
  submarine: 'Can relocate once per game',
  tank: 'Can scan a row or column',
  firefighter: 'No special ability',
  army: 'No special ability',
};

export function SetupScreen({ view, onPlaceUnits, onSetReady }: SetupScreenProps) {
  const [localPlacements, setLocalPlacements] = useState<UnitPlacementInput[]>(() =>
    view.fairGrid.units.map((u) => ({ type: u.type, cell: u.cell }))
  );
  const [activeTrayType, setActiveTrayType] = useState<UnitType | null>('submarine');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (view.fairGrid.units.length > 0 && localPlacements.length === 0) {
      setLocalPlacements(view.fairGrid.units.map((u) => ({ type: u.type, cell: u.cell })));
    }
  }, [view.fairGrid.units, localPlacements.length]);

  const countsPlaced: Record<UnitType, number> = {
    submarine: 0,
    tank: 0,
    firefighter: 0,
    army: 0,
  };
  for (const p of localPlacements) {
    countsPlaced[p.type] += 1;
  }

  const remainingFor = (t: UnitType) => UNIT_ROSTER_COUNTS[t] - countsPlaced[t];

  const selectNextRemainingType = (
    nextList: UnitPlacementInput[],
    current: UnitType | null
  ): UnitType | null => {
    const nextCounts: Record<UnitType, number> = {
      submarine: 0,
      tank: 0,
      firefighter: 0,
      army: 0,
    };
    for (const p of nextList) nextCounts[p.type] += 1;
    if (current && UNIT_ROSTER_COUNTS[current] - nextCounts[current] > 0) return current;
    return UNIT_TYPES.find((t) => UNIT_ROSTER_COUNTS[t] - nextCounts[t] > 0) ?? null;
  };

  const commitPlacements = async (nextList: UnitPlacementInput[]) => {
    setLocalPlacements(nextList);
    if (nextList.length === TOTAL_UNITS_PER_PLAYER) {
      await onPlaceUnits(nextList);
    }
  };

  const handleCellClick = (cell: CellId) => {
    if (view.yourReady) return;
    const existingIdx = localPlacements.findIndex((p) => p.cell === cell);
    if (existingIdx !== -1) {
      const removed = localPlacements[existingIdx];
      const next = localPlacements.filter((_, i) => i !== existingIdx);
      setLocalPlacements(next);
      setActiveTrayType(removed.type);
      soundEngine.playPenScribble();
      return;
    }

    if (!activeTrayType || remainingFor(activeTrayType) <= 0) return;
    const next = [...localPlacements, { type: activeTrayType, cell }];
    soundEngine.playPenScribble();
    setActiveTrayType(selectNextRemainingType(next, activeTrayType));
    void commitPlacements(next);
  };

  const handleCellDrop = (
    targetCell: CellId,
    payload: { unitType?: UnitType; fromCell?: CellId }
  ) => {
    if (view.yourReady || !payload.unitType) return;
    const targetOccupiedIdx = localPlacements.findIndex((p) => p.cell === targetCell);

    if (payload.fromCell) {
      const fromIdx = localPlacements.findIndex((p) => p.cell === payload.fromCell);
      if (fromIdx === -1) return;
      const next = [...localPlacements];
      if (targetOccupiedIdx !== -1) {
        const tmp = next[fromIdx].cell;
        next[fromIdx] = { ...next[fromIdx], cell: targetCell };
        next[targetOccupiedIdx] = { ...next[targetOccupiedIdx], cell: tmp };
      } else {
        next[fromIdx] = { ...next[fromIdx], cell: targetCell };
      }
      soundEngine.playPenScribble();
      void commitPlacements(next);
    } else {
      if (remainingFor(payload.unitType) <= 0 || targetOccupiedIdx !== -1) return;
      const next = [...localPlacements, { type: payload.unitType, cell: targetCell }];
      soundEngine.playPenScribble();
      setActiveTrayType(selectNextRemainingType(next, activeTrayType));
      void commitPlacements(next);
    }
  };

  const handleRandomize = () => {
    if (view.yourReady) return;
    const rand = randomizePlacements();
    soundEngine.playPenScribble();
    setActiveTrayType(null);
    void commitPlacements(rand);
  };

  const handleReset = () => {
    if (view.yourReady) return;
    setLocalPlacements([]);
    setActiveTrayType('submarine');
    soundEngine.playPenScribble();
  };

  const handleCopyCode = async () => {
    try {
      const url = `${window.location.origin}?room=${view.roomCode}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const previewUnits: BoardUnit[] = localPlacements.map((p, idx) => ({
    id: `preview-${p.type}-${idx}`,
    type: p.type,
    cell: p.cell,
    alive: true,
  }));

  const placedCount = localPlacements.length;
  const remainingCount = TOTAL_UNITS_PER_PLAYER - placedCount;
  const allPlaced = placedCount === TOTAL_UNITS_PER_PLAYER;
  const progressPct = Math.round((placedCount / TOTAL_UNITS_PER_PLAYER) * 100);

  return (
    <div className="h-full min-h-0 max-w-6xl w-full mx-auto px-3 sm:px-6 py-2.5 flex flex-col gap-2.5 overflow-y-auto md:overflow-hidden tactical-bg">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 shrink-0">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.04em] text-[#E8F1F5] leading-none">
            DEPLOY YOUR FORCES
          </h1>
          <p className="font-ui text-xs sm:text-sm text-[#7F9BAA] mt-0.5">
            Place all 8 units anywhere on the grid. Your opponent can&apos;t see them.
          </p>
        </div>

        {!view.isBotMatch && (
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#112230] border border-[#25475A] hover:border-[#3DF2A6]/60 font-coord-mono text-xs text-[#E8F1F5] cursor-pointer"
          >
            <span className="text-[#7F9BAA]">INVITE:</span>
            <span className="text-[#3DF2A6] font-bold">{view.roomCode}</span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#3DF2A6]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#7F9BAA]" />
            )}
          </button>
        )}
      </div>

      {/* Main 2-column layout */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4 items-stretch">
        {/* Left: Placement Grid + Tip */}
        <div className="flex-[1.35] min-w-0 min-h-0 flex flex-col gap-2">
          <Grid
            mode="setup"
            units={previewUnits}
            draggableUnits={!view.yourReady}
            onCellClick={(cell) => handleCellClick(cell)}
            onCellDrop={handleCellDrop}
            enablePinchZoom
            className="flex-1 min-h-0"
          />

          <div className="hidden md:flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#112230]/90 border border-[#25475A] shrink-0">
            <span className="font-coord-mono text-[10px] font-bold uppercase tracking-widest text-[#4CC9F0]">
              TIP
            </span>
            <span className="font-ui text-xs text-[#7F9BAA]">
              Units can touch each other. Spread out to make the clues harder to read.
            </span>
          </div>
        </div>

        {/* Right: Unit Tray Panel */}
        <Panel className="md:w-[340px] lg:w-[370px] shrink-0 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="hidden md:block font-display text-2xl tracking-[0.06em] text-[#FFB547] leading-none">
              UNIT TRAY
            </div>

            {/* Desktop vertical list / Mobile 4-col grid */}
            <div className="grid grid-cols-4 md:grid-cols-1 gap-2">
              {UNIT_TYPES.map((t) => {
                const count = countsPlaced[t];
                const max = UNIT_ROSTER_COUNTS[t];
                const isSelected = activeTrayType === t && remainingFor(t) > 0;
                const color = UNIT_COLORS[t];

                return (
                  <button
                    key={t}
                    type="button"
                    disabled={view.yourReady || remainingFor(t) <= 0}
                    onClick={() => setActiveTrayType(t)}
                    className={`rounded-xl border p-2 md:px-3 md:py-2.5 flex flex-col md:flex-row items-center md:justify-between gap-1.5 md:gap-3 text-center md:text-left transition-all cursor-pointer disabled:cursor-default ${
                      isSelected
                        ? 'border-[#3DF2A6] bg-[#17303F] shadow-[0_0_16px_rgba(61,242,166,0.22)]'
                        : 'border-[#25475A] bg-[#0A1520]/60 hover:border-[#3DF2A6]/40'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row items-center gap-1.5 md:gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: `${color}55`,
                          backgroundColor: `${color}15`,
                        }}
                      >
                        <UnitIcon type={t} className="w-5 h-5" style={{ color }} />
                      </span>
                      <div className="min-w-0">
                        <div className="font-ui text-xs md:text-sm font-bold text-[#E8F1F5] leading-tight truncate">
                          {getUnitLabel(t)}
                        </div>
                        <div
                          className={`hidden md:block font-ui text-xs leading-tight ${
                            isSelected ? 'text-[#3DF2A6]' : 'text-[#7F9BAA]'
                          }`}
                        >
                          {isSelected ? 'Selected: click a cell to place it' : UNIT_ABILITY_SUBTITLE[t]}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="hidden md:flex items-center gap-1">
                        {Array.from({ length: max }, (_, idx) => (
                          <span
                            key={idx}
                            className="w-2.5 h-2.5 rounded-full border"
                            style={{
                              borderColor: color,
                              backgroundColor: idx < count ? color : 'transparent',
                            }}
                          />
                        ))}
                      </span>
                      <span className="font-coord-mono text-[11px] md:text-xs text-[#7F9BAA]">
                        {count}/{max}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress & Actions */}
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-ui font-bold">
                <span className="text-[#E8F1F5]">{placedCount} of 8 placed</span>
                {view.opponentJoined && (
                  <span className="text-[#4CC9F0]">
                    {view.opponentReady ? 'Opponent ready' : 'Opponent placing...'}
                  </span>
                )}
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#0A1520] border border-[#25475A] overflow-hidden">
                <div
                  className="h-full bg-[#3DF2A6] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="md"
                data-testid="randomize-btn"
                disabled={view.yourReady}
                onClick={handleRandomize}
              >
                <Shuffle className="w-3.5 h-3.5" /> RANDOMIZE
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={view.yourReady}
                onClick={handleReset}
              >
                <RotateCcw className="w-3.5 h-3.5" /> RESET
              </Button>
            </div>

            <Button
              variant="primary"
              size="lg"
              data-testid="ready-btn"
              disabled={!allPlaced}
              onClick={() => void onSetReady(!view.yourReady)}
              className="w-full"
            >
              {view.yourReady
                ? 'READY ✓ (CLICK TO EDIT)'
                : allPlaced
                  ? 'READY FOR BATTLE'
                  : `READY · PLACE ${remainingCount} MORE`}
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
