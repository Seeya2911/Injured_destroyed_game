import type { ButtonHTMLAttributes, DragEventHandler } from 'react';
import { Clock, X } from 'lucide-react';
import {
  UNIT_META,
  type BoardUnit,
  type CalledCellRecord,
  type CellId,
  type DecoyTrap,
  type MineTrap,
  type UnitType,
} from '@injured-destroyed/shared';
import {
  describeNoteKind,
  getEffectiveInjuredEntries,
  noteKindToUnitType,
  type ClientCellNote,
} from '../../utils/notes';
import { DecoyMaskIcon, UNIT_COLORS, UnitIcon } from '../UnitIcons';

export type GridCellState =
  | 'empty'
  | 'nothing'
  | 'injured'
  | 'destroyed'
  | 'note'
  | 'selected'
  | 'last-called';

export interface GridCellProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  cellId: CellId;
  mode: 'setup' | 'fair' | 'rough' | 'replay';
  call?: CalledCellRecord;
  note?: ClientCellNote;
  unit?: BoardUnit;
  mine?: MineTrap | null;
  decoy?: DecoyTrap | null;
  selected?: boolean;
  lastCalled?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  scanHighlighted?: boolean;
  onCellClick?: (cell: CellId, shiftKey: boolean) => void;
  onCellDoubleClick?: (cell: CellId) => void;
  onCellContextMenu?: (cell: CellId, e: React.MouseEvent) => void;
  onCellPointerDown?: (cell: CellId, e: React.PointerEvent<HTMLButtonElement>) => void;
  onCellPointerEnter?: (cell: CellId, e: React.PointerEvent<HTMLButtonElement>) => void;
  onCellDrop?: DragEventHandler<HTMLButtonElement>;
  onCellDragOver?: DragEventHandler<HTMLButtonElement>;
  draggableUnit?: boolean;
  onUnitDragStart?: DragEventHandler<HTMLButtonElement>;
}

export function buildCellTooltip(
  cellId: CellId,
  mode: 'setup' | 'fair' | 'rough' | 'replay',
  call?: CalledCellRecord,
  note?: ClientCellNote,
  unit?: BoardUnit,
  mine?: MineTrap | null,
  decoy?: DecoyTrap | null
): string {
  if (mode === 'rough' || mode === 'replay') {
    if (call) {
      const entries = getEffectiveInjuredEntries(call);
      if (call.hit === 'unit' && call.destroyedUnitType) {
        return `${cellId}: called. ${UNIT_META[call.destroyedUnitType].label} destroyed!`;
      }
      if (call.hit === 'mine') {
        return `${cellId}: called. Mine triggered (turn skipped).`;
      }
      if (call.hit === 'decoy') {
        return `${cellId}: called. Decoy hit (false clue).`;
      }
      if (entries.length > 0) {
        const phrases = entries.map(({ type, count }) =>
          count === 1
            ? `${UNIT_META[type].label} injured (at least one ${UNIT_META[type].label} touches this cell)`
            : `${count} ${UNIT_META[type].pluralLabel} injured (${count} ${UNIT_META[type].pluralLabel} are touching this cell)`
        );
        return `${cellId}: called. ${phrases.join(', ')}.`;
      }
      return `${cellId}: called. Nothing nearby.`;
    }
    if (note) {
      return `${cellId}: your note — ${describeNoteKind(note)}${
        note.outdated ? ' (may be outdated)' : ''
      }.`;
    }
    return `${cellId}: uncalled.`;
  }

  if (unit) {
    return `${cellId}: your ${UNIT_META[unit.type].label}${
      unit.alive ? '' : ' (destroyed)'
    }.`;
  }
  if (mine) {
    return `${cellId}: your Mine (${mine.active ? 'armed' : 'triggered'}).`;
  }
  if (decoy) {
    return `${cellId}: your Decoy (${UNIT_META[decoy.fakeType].label}).`;
  }
  if (call) {
    return `${cellId}: opponent called here (miss).`;
  }
  return `${cellId}`;
}

export function GridCell({
  cellId,
  mode,
  call,
  note,
  unit,
  mine = null,
  decoy = null,
  selected = false,
  lastCalled = false,
  highlighted = false,
  dimmed = false,
  scanHighlighted = false,
  onCellClick,
  onCellDoubleClick,
  onCellContextMenu,
  onCellPointerDown,
  onCellPointerEnter,
  onCellDrop,
  onCellDragOver,
  draggableUnit = false,
  onUnitDragStart,
  className = '',
  ...rest
}: GridCellProps) {
  const isRough = mode === 'rough' || mode === 'replay';
  const isDestroyedRough = Boolean(isRough && call?.hit === 'unit' && call.destroyedUnitType);
  const isDestroyedFair = Boolean(!isRough && unit && !unit.alive);
  const isNoteOnly = Boolean(isRough && !call && note);

  const tooltip = buildCellTooltip(
    cellId,
    mode,
    call,
    note,
    unit,
    mine,
    decoy
  );

  // Determine border & background classes by priority
  let borderClass = 'border-[#25475A]';
  let bgClass = 'bg-[#112230]/85 hover:bg-[#17303F]';
  let extraStyle: React.CSSProperties = {};

  if (isDestroyedRough || isDestroyedFair) {
    borderClass = 'border-[#FF4D5E]/65';
    bgClass = 'bg-[#FF4D5E]/15';
  } else if (isNoteOnly) {
    borderClass = 'border-dashed border-[#7F9BAA]/55';
    bgClass = 'bg-[#112230]/60 hover:bg-[#17303F]/75';
  } else if (unit && !isRough) {
    const uColor = UNIT_COLORS[unit.type];
    extraStyle = {
      borderColor: `${uColor}99`,
      backgroundColor: `${uColor}18`,
    };
  }

  if (scanHighlighted) {
    borderClass = 'border-[#B8E04A]';
    bgClass = 'bg-[#B8E04A]/18';
  } else if (highlighted) {
    borderClass = 'border-[#3DF2A6]/70';
    bgClass = 'bg-[#3DF2A6]/15';
  }

  if (lastCalled && !selected) {
    borderClass = 'border-[#FFB547]';
    extraStyle = {
      ...extraStyle,
      boxShadow: '0 0 12px rgba(255, 181, 71, 0.38)',
      backgroundColor: 'rgba(255, 181, 71, 0.14)',
    };
  }

  if (selected) {
    borderClass = 'border-2 border-dashed border-[#3DF2A6]';
    extraStyle = {
      ...extraStyle,
      boxShadow: '0 0 12px rgba(61, 242, 166, 0.42)',
      backgroundColor: 'rgba(61, 242, 166, 0.14)',
    };
  }

  return (
    <button
      type="button"
      data-cell-id={cellId}
      title={tooltip}
      aria-label={tooltip}
      draggable={draggableUnit}
      onDragStart={onUnitDragStart}
      onDragOver={onCellDragOver}
      onDrop={onCellDrop}
      onClick={(e) => onCellClick?.(cellId, e.shiftKey)}
      onDoubleClick={() => onCellDoubleClick?.(cellId)}
      onContextMenu={(e) => onCellContextMenu?.(cellId, e)}
      onPointerDown={(e) => onCellPointerDown?.(cellId, e)}
      onPointerEnter={(e) => onCellPointerEnter?.(cellId, e)}
      className={`relative aspect-square w-full rounded-[5px] border flex items-center justify-center transition-colors duration-75 select-none overflow-hidden cursor-pointer ${borderClass} ${bgClass} ${
        dimmed ? 'opacity-35' : ''
      } ${className}`}
      style={extraStyle}
      {...rest}
    >
      {isRough ? (
        <RoughCellInner
          call={call}
          note={note}
        />
      ) : (
        <FairCellInner unit={unit} mine={mine} decoy={decoy} call={call} />
      )}
    </button>
  );
}

function RoughCellInner({
  call,
  note,
}: {
  call?: CalledCellRecord;
  note?: ClientCellNote;
}) {
  if (call) {
    const injuredEntries = getEffectiveInjuredEntries(call);
    const injuredVisible = injuredEntries.map((e) => e.type);

    if (call.hit === 'unit' && call.destroyedUnitType) {
      return (
        <div className="relative flex items-center justify-center w-full h-full">
          <div className="w-[78%] h-[78%] rounded-full border-2 border-[#FF4D5E] bg-[#FF4D5E]/15 flex items-center justify-center shadow-[0_0_8px_rgba(255,77,94,0.35)]">
            <UnitIcon
              type={call.destroyedUnitType}
              className="w-[64%] h-[64%]"
              style={{ color: UNIT_COLORS[call.destroyedUnitType] }}
            />
          </div>
          {injuredVisible.length > 0 && (
            <InjuredDotsOverlay types={injuredVisible} />
          )}
        </div>
      );
    }

    if (call.hit === 'mine') {
      return (
        <div className="relative flex items-center justify-center w-full h-full">
          <svg viewBox="0 0 24 24" className="w-[65%] h-[65%] text-[#FF4D5E]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="12" cy="12" r="4.5" fill="currentColor" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" />
          </svg>
        </div>
      );
    }

    if (call.hit === 'decoy') {
      return (
        <div className="relative flex items-center justify-center w-full h-full">
          <DecoyMaskIcon className="w-[62%] h-[62%]" style={{ color: '#FFB547' }} />
        </div>
      );
    }

    if (injuredEntries.length > 0) {
      return (
        <div className="relative flex items-center justify-center w-full h-full px-0.5">
          <div
            className={`flex items-center justify-center flex-wrap gap-0.5 ${
              injuredEntries.length > 2 ? 'scale-90' : ''
            }`}
          >
            {injuredEntries.map(({ type, count }) => (
              <span key={type} className="relative inline-flex items-center justify-center">
                <UnitIcon
                  type={type}
                  className={
                    injuredEntries.length > 1
                      ? 'w-3 h-3 sm:w-3.5 sm:h-3.5'
                      : 'w-[56%] h-[56%] min-w-[14px] min-h-[14px]'
                  }
                  style={{ color: UNIT_COLORS[type] }}
                />
                {count >= 2 && (
                  <span className="font-coord-mono text-[9px] font-bold leading-none text-[#E8F1F5] bg-[#0A1520]/90 border border-[#25475A] rounded px-0.5 -ml-0.5">
                    {count}
                  </span>
                )}
              </span>
            ))}
          </div>
          <span
            className="absolute top-[3px] right-[3px] w-1.5 h-1.5 rounded-full bg-[#FF4D5E] shadow-[0_0_4px_#FF4D5E]"
            aria-hidden="true"
          />
        </div>
      );
    }

    // Nothing nearby (faded ×)
    return (
      <X
        className="w-[42%] h-[42%] text-[#7F9BAA] opacity-55"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    );
  }

  if (!note) return null;

  const noteOpacity = note.outdated ? 'opacity-40' : 'opacity-55';
  const unitType = noteKindToUnitType(note.kind);

  return (
    <div className={`relative flex items-center justify-center w-full h-full ${noteOpacity}`}>
      {note.kind === 'empty' && (
        <>
          <X className="w-[42%] h-[42%] text-[#7F9BAA]" strokeWidth={2.2} />
          {note.outdated && (
            <Clock className="w-2.5 h-2.5 text-[#FFB547] absolute top-0.5 right-0.5" />
          )}
        </>
      )}
      {note.kind === 'maybe_any' && (
        <span className="font-coord-mono text-xs sm:text-sm font-bold text-[#7F9BAA] leading-none">
          ?
        </span>
      )}
      {unitType && (
        <UnitIcon
          type={unitType}
          className="w-[54%] h-[54%]"
          style={{ color: UNIT_COLORS[unitType] }}
        />
      )}
    </div>
  );
}

function FairCellInner({
  unit,
  mine,
  decoy,
  call,
}: {
  unit?: BoardUnit;
  mine: MineTrap | null;
  decoy: DecoyTrap | null;
  call?: CalledCellRecord;
}) {
  if (unit) {
    return (
      <div className="relative flex items-center justify-center w-full h-full">
        {!unit.alive ? (
          <div className="w-[78%] h-[78%] rounded-full border-2 border-[#FF4D5E] bg-[#FF4D5E]/15 flex items-center justify-center">
            <UnitIcon
              type={unit.type}
              className="w-[62%] h-[62%]"
              style={{ color: UNIT_COLORS[unit.type] }}
            />
          </div>
        ) : (
          <UnitIcon
            type={unit.type}
            className="w-[62%] h-[62%]"
            style={{ color: UNIT_COLORS[unit.type] }}
          />
        )}
        {call && unit.alive && (
          <span className="absolute top-[3px] right-[3px] w-1.5 h-1.5 rounded-full bg-[#FF4D5E]" />
        )}
      </div>
    );
  }

  if (mine) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`w-[58%] h-[58%] ${mine.active ? 'text-[#FF4D5E]' : 'text-[#7F9BAA] opacity-50'}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4.2" fill="currentColor" />
        <path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2 18 18M18 6l-1.8 1.8M7.8 16.2 6 18" />
      </svg>
    );
  }

  if (decoy) {
    return (
      <div className="relative flex items-center justify-center w-full h-full">
        <UnitIcon
          type={decoy.fakeType}
          className="w-[54%] h-[54%] opacity-65"
          style={{ color: UNIT_COLORS[decoy.fakeType] }}
        />
        <span className="absolute bottom-0.5 right-0.5 font-coord-mono text-[9px] font-bold text-[#4CC9F0] leading-none">
          ?
        </span>
      </div>
    );
  }

  if (call) {
    return (
      <X
        className="w-[40%] h-[40%] text-[#FF4D5E] opacity-75"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    );
  }

  return null;
}

function InjuredDotsOverlay({ types }: { types: UnitType[] }) {
  return (
    <div className="absolute bottom-0.5 right-0.5 flex items-center gap-0.5 bg-[#0A1520]/85 rounded px-0.5">
      {types.map((t) => (
        <span
          key={t}
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: UNIT_COLORS[t] }}
        />
      ))}
    </div>
  );
}
