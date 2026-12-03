import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, HelpCircle, X } from 'lucide-react';
import {
  COLS,
  ROWS,
  UNIT_META,
  formatInjuredCountsPhrase,
  type BoardUnit,
  type CalledCellRecord,
  type CellId,
  type ColNumber,
  type DecoyTrap,
  type MineTrap,
  type RowLetter,
  type UnitType,
} from '@injured-destroyed/shared';
import {
  NOTE_OPTIONS,
  describeNoteKind,
  getEffectiveInjuredEntries,
  noteKindToUnitType,
  type ClientCellNote,
  type ClientNotesMap,
} from '../utils/notes';
import { WobblyGridSvg } from './WobblyGridSvg';
import { HandCircleUnit, HandCrossX, HandMineMark } from './HandDrawnMarks';
import { DecoyMaskIcon, UnitIcon } from './UnitIcons';
import { ResultStampOverlay, type StampDisplay } from './ResultStampOverlay';

export interface PersistentScanOverlay {
  id: string;
  axis: 'row' | 'col';
  target: RowLetter | ColNumber;
  detected: boolean;
}

export interface NotebookGridProps {
  title: string;
  subtitle?: string;
  mode: 'setup' | 'fair' | 'rough' | 'replay';
  rotated?: boolean;
  /** CSS length for `--grid-vh-reserve` (used to scale grid inside 100dvh without overflow). */
  heightReservePx?: number;
  maxBoardWidthPx?: number;
  activeGlow?: 'attack' | 'defend' | 'gold' | null;
  units?: BoardUnit[];
  mine?: MineTrap | null;
  decoy?: DecoyTrap | null;
  calls?: Record<string, CalledCellRecord>;
  roughNotes?: ClientNotesMap;
  latestOppRelocateTurn?: number;
  selectedCells?: CellId[];
  highlightedCells?: Set<CellId>;
  dimInvalidCells?: boolean;
  isScanMode?: boolean;
  scanPendingTarget?: { axis: 'row' | 'col'; target: RowLetter | ColNumber } | null;
  activeScans?: PersistentScanOverlay[];
  scanHighlight?: { axis: 'row' | 'col'; target: RowLetter | ColNumber } | null;
  onHeaderClick?: (axis: 'row' | 'col', target: RowLetter | ColNumber, shiftKey: boolean) => void;
  onConfirmScan?: () => void;
  onCancelScanPending?: () => void;
  onCancelScanMode?: () => void;
  onDismissScanResult?: (id: string) => void;
  onSelectCells?: (cells: CellId[], openNotes?: boolean) => void;
  onToggleCellSelection?: (cell: CellId, openNotes?: boolean) => void;
  onOpenNotesForCell?: (cell: CellId) => void;
  onClearSelection?: () => void;
  onCellClick?: (cell: CellId) => void;
  onCellDrop?: (cell: CellId, payload: { unitType?: UnitType; fromCell?: CellId }) => void;
  draggableUnits?: boolean;
  lastCalledCell?: CellId | null;
  boardStamp?: StampDisplay | null;
  onDismissBoardStamp?: () => void;
  showLegend?: boolean;
  isSmallCellVariant?: boolean;
}

export function NotebookGrid({
  title,
  subtitle,
  mode,
  rotated = false,
  heightReservePx = 280,
  maxBoardWidthPx,
  activeGlow = null,
  units = [],
  mine = null,
  decoy = null,
  calls = {},
  roughNotes = {},
  latestOppRelocateTurn = 0,
  selectedCells = [],
  highlightedCells,
  dimInvalidCells = false,
  isScanMode = false,
  scanPendingTarget = null,
  activeScans = [],
  scanHighlight = null,
  onHeaderClick,
  onConfirmScan,
  onCancelScanPending,
  onCancelScanMode,
  onDismissScanResult,
  onSelectCells,
  onToggleCellSelection,
  onOpenNotesForCell,
  onClearSelection,
  onCellClick,
  onCellDrop,
  draggableUnits = false,
  lastCalledCell = null,
  boardStamp = null,
  onDismissBoardStamp,
  showLegend = false,
  isSmallCellVariant = false,
}: NotebookGridProps) {
  const [hoverCell, setHoverCell] = useState<CellId | null>(null);
  const [hoverHeader, setHoverHeader] = useState<{ axis: 'row' | 'col'; target: RowLetter | ColNumber } | null>(null);
  const [focusedCell, setFocusedCell] = useState<CellId>('A1');
  const [legendExpanded, setLegendExpanded] = useState(false);

  // Drag-rectangle multi-select state (Rough grid only)
  const dragRef = useRef<{
    startVr: number;
    startVc: number;
    moved: boolean;
  } | null>(null);
  const [dragPreviewCells, setDragPreviewCells] = useState<Set<CellId> | null>(null);
  const suppressClickRef = useRef(false);
  const longPressTimerRef = useRef<number | null>(null);

  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const unitMap = useMemo(() => {
    const m = new Map<string, BoardUnit>();
    for (const u of units) m.set(u.cell, u);
    return m;
  }, [units]);

  const selectedSet = useMemo(() => new Set(selectedCells), [selectedCells]);

  const singleSelectedCell = selectedCells.length === 1 ? selectedCells[0] : null;
  const activeCoords = hoverCell ?? singleSelectedCell;
  const activeRow = activeCoords ? activeCoords[0] : null;
  const activeCol = activeCoords ? Number(activeCoords.slice(1)) : null;

  const visualCols = rotated ? ROWS.length : COLS.length;
  const visualRows = rotated ? COLS.length : ROWS.length;

  const getCellAtVisual = (vr: number, vc: number): { cellId: CellId; row: RowLetter; col: ColNumber } => {
    const row = rotated ? ROWS[vc] : ROWS[vr];
    const col = rotated ? COLS[vr] : COLS[vc];
    return { cellId: `${row}${col}` as CellId, row, col };
  };

  const computeRectCells = (r1: number, c1: number, r2: number, c2: number): CellId[] => {
    const minR = Math.max(0, Math.min(r1, r2));
    const maxR = Math.min(visualRows - 1, Math.max(r1, r2));
    const minC = Math.max(0, Math.min(c1, c2));
    const maxC = Math.min(visualCols - 1, Math.max(c1, c2));
    const out: CellId[] = [];
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        out.push(getCellAtVisual(r, c).cellId);
      }
    }
    return out;
  };

  // Finish drag rectangle anywhere in window
  useEffect(() => {
    if (mode !== 'rough') return;
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-visual-row]') as HTMLElement | null;
      if (!el) return;
      const vr = Number(el.dataset.visualRow);
      const vc = Number(el.dataset.visualCol);
      if (Number.isNaN(vr) || Number.isNaN(vc)) return;
      if (vr !== dragRef.current.startVr || vc !== dragRef.current.startVc) {
        dragRef.current.moved = true;
        if (longPressTimerRef.current) {
          window.clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        const cells = computeRectCells(dragRef.current.startVr, dragRef.current.startVc, vr, vc);
        setDragPreviewCells(new Set(cells));
      } else if (dragRef.current.moved) {
        setDragPreviewCells(new Set([getCellAtVisual(vr, vc).cellId]));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (!dragRef.current) return;
      const wasMoved = dragRef.current.moved;
      const { startVr, startVc } = dragRef.current;
      dragRef.current = null;

      if (wasMoved) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-visual-row]') as HTMLElement | null;
        const endVr = el ? Number(el.dataset.visualRow) : startVr;
        const endVc = el ? Number(el.dataset.visualCol) : startVc;
        const cells = computeRectCells(
          startVr,
          startVc,
          Number.isNaN(endVr) ? startVr : endVr,
          Number.isNaN(endVc) ? startVc : endVc
        );
        setDragPreviewCells(null);
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
        if (cells.length > 0) {
          onSelectCells?.(cells, cells.length > 1);
        }
      } else {
        setDragPreviewCells(null);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  });

  const moveFocus = (vr: number, vc: number) => {
    const clampedRow = Math.max(0, Math.min(visualRows - 1, vr));
    const clampedCol = Math.max(0, Math.min(visualCols - 1, vc));
    const { cellId: nextId } = getCellAtVisual(clampedRow, clampedCol);
    setFocusedCell(nextId);
    cellRefs.current[nextId]?.focus();
  };

  const buildPlainEnglishTooltip = (cellId: CellId): string => {
    const call = calls[cellId];
    const unit = unitMap.get(cellId);
    const hasMine = mine && mine.cell === cellId;
    const hasDecoy = decoy && decoy.cell === cellId;

    if (mode === 'rough') {
      if (call) {
        const injuredPhrase = formatInjuredCountsPhrase(call.injuredCounts);
        const visible = getEffectiveInjuredEntries(call);
        if (call.hit === 'unit' && call.destroyedUnitType) {
          const base = `${cellId}: called. Enemy ${UNIT_META[call.destroyedUnitType].label} destroyed`;
          return injuredPhrase ? `${base}; also ${injuredPhrase}.` : `${base}.`;
        }
        if (call.hit === 'mine') {
          return `${cellId}: called. Mine triggered here${
            injuredPhrase ? ` (${injuredPhrase})` : ''
          }.`;
        }
        if (call.hit === 'decoy') {
          return `${cellId}: called. Decoy exposed here (not a real unit)${
            injuredPhrase ? `; ${injuredPhrase}` : ''
          }.`;
        }
        if (visible.length > 0) {
          const injuredDesc = visible
            .map(({ type, count }) =>
              count === 1
                ? `${UNIT_META[type].label} injured (1 ${UNIT_META[type].label} touches this cell)`
                : `${count} ${UNIT_META[type].pluralLabel} injured (${count} ${UNIT_META[type].pluralLabel} touch this cell)`
            )
            .join('; ');
          return `${cellId}: called. ${injuredDesc}.`;
        }
        return `${cellId}: called. Clear (nothing on this cell or touching it).`;
      }

      const note = roughNotes[cellId];
      if (note) {
        return `${cellId}: uncalled. Note: ${describeNoteKind(note)}. Right-click or press N for notes.`;
      }
      return `${cellId}: uncalled. Click to select, Shift/drag to multi-select, right-click or press N for notes.`;
    }

    if (mode === 'setup') {
      return unit
        ? `${cellId}: ${UNIT_META[unit.type].label} placed. Click to pick up or drag to move.`
        : `${cellId}: empty. Click to place the selected unit.`;
    }

    if (unit) {
      return `${cellId}: Your ${UNIT_META[unit.type].label} (${unit.alive ? 'alive' : 'destroyed'})${
        call ? ' — called by opponent' : ''
      }.`;
    }
    if (hasMine) {
      return `${cellId}: Your Mine (${mine.active ? 'hidden and armed' : 'triggered by opponent'}).`;
    }
    if (hasDecoy) {
      return `${cellId}: Your Decoy pretending to be ${UNIT_META[decoy.fakeType].label} (${
        decoy.active ? 'active' : 'revealed'
      }).`;
    }
    return call ? `${cellId}: empty (called by opponent).` : `${cellId}: empty water.`;
  };

  const glowStyle =
    activeGlow === 'gold'
      ? { borderColor: '#b45309', boxShadow: '0 0 0 2px rgba(180, 83, 9, 0.28), 0 0 22px rgba(217, 119, 6, 0.25)' }
      : activeGlow === 'attack'
        ? { borderColor: 'var(--ink-green)', boxShadow: '0 0 0 2px rgba(22, 101, 52, 0.25), 0 0 22px rgba(24, 78, 163, 0.18)' }
        : activeGlow === 'defend'
          ? { borderColor: 'var(--ink-amber)', boxShadow: '0 0 0 2px rgba(180, 83, 9, 0.2), 0 0 18px rgba(180, 83, 9, 0.14)' }
          : undefined;

  const canShiftHeaderSelect = mode === 'rough' && !isScanMode && Boolean(onHeaderClick);
  const headersInteractive = isScanMode || canShiftHeaderSelect;

  const labelColWidth = rotated ? '20px' : '26px';

  return (
    <section
      className="relative notebook-card rounded-xl px-2.5 py-2 border-2 flex flex-col min-h-0 h-full transition-shadow select-none"
      style={glowStyle}
      onClick={(e) => {
        if (e.target === e.currentTarget && mode === 'rough') {
          onClearSelection?.();
        }
      }}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 mb-1 shrink-0">
        <div className="min-w-0 flex items-baseline gap-2">
          <h2 className="font-hand text-xl font-bold leading-none truncate" style={{ color: 'var(--ink-primary)' }}>
            {title}
          </h2>
          {subtitle && (
            <span className="font-note text-xs opacity-75 truncate hidden xl:inline" style={{ color: 'var(--ink-pencil)' }}>
              {subtitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedCells.length > 1 && mode === 'rough' && (
            <span
              className="font-coord text-[11px] font-bold px-2 py-0.5 rounded border"
              style={{
                borderColor: 'var(--ink-blue)',
                color: 'var(--ink-blue)',
                backgroundColor: 'var(--highlight-cell)',
              }}
            >
              {selectedCells.length} selected
            </span>
          )}
          {singleSelectedCell && (
            <span
              className="font-coord text-[11px] font-bold px-2 py-0.5 rounded border"
              style={{
                borderColor: 'var(--ink-blue)',
                color: 'var(--ink-blue)',
                backgroundColor: 'var(--highlight-cell)',
              }}
            >
              {singleSelectedCell}
            </span>
          )}
        </div>
      </div>

      {/* Tank Scan inline mode hint & confirmation bar */}
      {mode === 'rough' && isScanMode && (
        <div
          data-testid="scan-mode-banner"
          className="mb-1.5 px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-xs font-note font-bold shrink-0"
          style={{
            borderColor: 'var(--ink-blue)',
            backgroundColor: 'var(--highlight-cell)',
            color: 'var(--ink-blue)',
          }}
        >
          {scanPendingTarget ? (
            <>
              <span>
                Scan {scanPendingTarget.axis === 'row' ? `Row ${scanPendingTarget.target}` : `Column ${scanPendingTarget.target}`}?
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="confirm-scan-btn"
                  onClick={onConfirmScan}
                  className="px-3 py-0.5 rounded font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--ink-blue)' }}
                >
                  Scan
                </button>
                <button
                  type="button"
                  onClick={onCancelScanPending}
                  className="px-2.5 py-0.5 rounded border cursor-pointer"
                  style={{ borderColor: 'var(--paper-border)', color: 'var(--ink-primary)', backgroundColor: 'var(--paper-card)' }}
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <span>Click a column number or a row letter to scan it. Esc to cancel</span>
              <button
                type="button"
                onClick={onCancelScanMode}
                className="px-2 py-0.5 rounded border cursor-pointer shrink-0"
                style={{ borderColor: 'var(--ink-red)', color: 'var(--ink-red)', backgroundColor: 'var(--paper-card)' }}
              >
                Cancel
              </button>
            </>
          )}
        </div>
      )}

      {/* Persistent Tank Scan result tags (above grid) */}
      {mode === 'rough' && activeScans.length > 0 && (
        <div className="mb-1 flex flex-wrap items-center gap-1.5 shrink-0">
          {activeScans.map((scan) => (
            <div
              key={scan.id}
              data-testid={`scan-overlay-badge-${scan.axis}-${scan.target}`}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-note font-bold"
              style={{
                borderColor: scan.detected ? 'var(--ink-amber)' : 'var(--paper-border)',
                backgroundColor: scan.detected ? 'rgba(180, 83, 9, 0.14)' : 'var(--paper-card-alt)',
                color: scan.detected ? 'var(--ink-amber)' : 'var(--ink-pencil)',
              }}
            >
              <span>
                {scan.axis === 'row' ? `Row ${scan.target}` : `Col ${scan.target}`}:{' '}
                {scan.detected ? 'Something here' : 'Nothing here'}
              </span>
              {onDismissScanResult && (
                <button
                  type="button"
                  onClick={() => onDismissScanResult(scan.id)}
                  aria-label={`Clear ${scan.axis === 'row' ? `Row ${scan.target}` : `Column ${scan.target}`} scan bracket`}
                  className="hover:opacity-70 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Main Board Area — scales inside available flex space without page scroll */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {/* Result stamp floating over this board */}
        {onDismissBoardStamp && (
          <ResultStampOverlay stamp={boardStamp} onDismiss={onDismissBoardStamp} />
        )}

        <div
          className="mx-auto flex flex-col justify-center"
          style={{
            width: maxBoardWidthPx
              ? `min(100%, ${maxBoardWidthPx}px, calc((100dvh - ${heightReservePx}px) * ${visualCols} / ${visualRows}))`
              : `min(100%, calc((100dvh - ${heightReservePx}px) * ${visualCols} / ${visualRows}))`,
          }}
        >
          {/* Top Column Headers */}
          <div
            className="grid items-center mb-0.5"
            style={{
              gridTemplateColumns: `${labelColWidth} repeat(${visualCols}, minmax(0, 1fr))`,
            }}
          >
            <div />
            {(rotated ? ROWS : COLS).map((item) => {
              const axis: 'row' | 'col' = rotated ? 'row' : 'col';
              const isHighlighted =
                (rotated ? activeRow === item : activeCol === item) ||
                (hoverHeader?.axis === axis && hoverHeader.target === item) ||
                (scanHighlight?.axis === axis && scanHighlight.target === item);

              return headersInteractive ? (
                <button
                  key={String(item)}
                  type="button"
                  onMouseEnter={() => {
                    if (isScanMode) setHoverHeader({ axis, target: item });
                  }}
                  onMouseLeave={() => setHoverHeader(null)}
                  onClick={(e) => onHeaderClick?.(axis, item, e.shiftKey)}
                  className={`font-coord text-xs font-bold rounded flex items-center justify-center transition-colors cursor-pointer ${
                    isScanMode ? 'h-7 border border-dashed' : 'h-5 hover:underline'
                  }`}
                  style={{
                    backgroundColor: isHighlighted ? 'var(--highlight-cell)' : isScanMode ? 'var(--paper-card-alt)' : 'transparent',
                    color: isScanMode ? 'var(--ink-blue)' : isHighlighted ? 'var(--ink-blue)' : 'var(--ink-pencil)',
                    borderColor: isScanMode ? 'var(--ink-blue)' : 'transparent',
                  }}
                  title={
                    isScanMode
                      ? `Click to scan ${axis === 'row' ? `Row ${item}` : `Column ${item}`}`
                      : `Shift+click to select entire ${axis === 'row' ? `Row ${item}` : `Column ${item}`}`
                  }
                  aria-label={isScanMode ? `Scan ${axis === 'row' ? 'row' : 'column'} ${item}` : `${axis === 'row' ? 'Row' : 'Column'} ${item}`}
                >
                  {item}
                </button>
              ) : (
                <div
                  key={String(item)}
                  className="font-coord text-xs font-bold text-center py-0.5 rounded"
                  style={{
                    color: isHighlighted ? 'var(--ink-blue)' : 'var(--ink-pencil)',
                    backgroundColor: isHighlighted ? 'var(--highlight-ruler)' : 'transparent',
                  }}
                >
                  {item}
                </div>
              );
            })}
          </div>

          {/* Left Headers + Square Cells Container */}
          <div
            className="grid"
            style={{ gridTemplateColumns: `${labelColWidth} 1fr` }}
          >
            {/* Left Headers */}
            <div
              className="grid"
              style={{ gridTemplateRows: `repeat(${visualRows}, minmax(0, 1fr))` }}
            >
              {(rotated ? COLS : ROWS).map((item) => {
                const axis: 'row' | 'col' = rotated ? 'col' : 'row';
                const isHighlighted =
                  (rotated ? activeCol === item : activeRow === item) ||
                  (hoverHeader?.axis === axis && hoverHeader.target === item) ||
                  (scanHighlight?.axis === axis && scanHighlight.target === item);

                return headersInteractive ? (
                  <button
                    key={String(item)}
                    type="button"
                    onMouseEnter={() => {
                      if (isScanMode) setHoverHeader({ axis, target: item });
                    }}
                    onMouseLeave={() => setHoverHeader(null)}
                    onClick={(e) => onHeaderClick?.(axis, item, e.shiftKey)}
                    className={`font-coord text-xs font-bold flex items-center justify-center rounded transition-colors cursor-pointer mr-0.5 ${
                      isScanMode ? 'border border-dashed' : 'hover:underline'
                    }`}
                    style={{
                      backgroundColor: isHighlighted ? 'var(--highlight-cell)' : isScanMode ? 'var(--paper-card-alt)' : 'transparent',
                      color: isScanMode ? 'var(--ink-blue)' : isHighlighted ? 'var(--ink-blue)' : 'var(--ink-pencil)',
                      borderColor: isScanMode ? 'var(--ink-blue)' : 'transparent',
                    }}
                    title={
                      isScanMode
                        ? `Click to scan ${axis === 'row' ? `Row ${item}` : `Column ${item}`}`
                        : `Shift+click to select entire ${axis === 'row' ? `Row ${item}` : `Column ${item}`}`
                    }
                    aria-label={isScanMode ? `Scan ${axis === 'row' ? 'row' : 'column'} ${item}` : `${axis === 'row' ? 'Row' : 'Column'} ${item}`}
                  >
                    {item}
                  </button>
                ) : (
                  <div
                    key={String(item)}
                    className="font-coord text-xs font-bold flex items-center justify-center pr-1 rounded"
                    style={{
                      color: isHighlighted ? 'var(--ink-blue)' : 'var(--ink-pencil)',
                      backgroundColor: isHighlighted ? 'var(--highlight-ruler)' : 'transparent',
                    }}
                  >
                    {item}
                  </div>
                );
              })}
            </div>

            {/* 12x10 Square Grid Cells + Wobbly Ink Overlay */}
            <div
              className="relative grid aspect-[12/10]"
              style={{
                aspectRatio: `${visualCols} / ${visualRows}`,
                gridTemplateColumns: `repeat(${visualCols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${visualRows}, minmax(0, 1fr))`,
              }}
            >
              <WobblyGridSvg cols={visualCols} rows={visualRows} />

              {Array.from({ length: visualRows }, (_, vr) =>
                Array.from({ length: visualCols }, (_, vc) => {
                  const { cellId, row, col } = getCellAtVisual(vr, vc);
                  const call = calls[cellId];
                  const unit = unitMap.get(cellId);
                  const hasMine = mine && mine.cell === cellId;
                  const hasDecoy = decoy && decoy.cell === cellId;
                  const note = roughNotes[cellId];

                  const isSelected = selectedSet.has(cellId) || (dragPreviewCells?.has(cellId) ?? false);
                  const isValidTarget = highlightedCells ? highlightedCells.has(cellId) : false;
                  const isDimmed = (dimInvalidCells && highlightedCells && !isValidTarget) || (isScanMode && !hoverHeader);
                  const isRulerCross = activeRow === row || activeCol === col;

                  const isHoverScanBand =
                    isScanMode &&
                    ((hoverHeader?.axis === 'row' && hoverHeader.target === row) ||
                      (hoverHeader?.axis === 'col' && hoverHeader.target === col) ||
                      (scanPendingTarget?.axis === 'row' && scanPendingTarget.target === row) ||
                      (scanPendingTarget?.axis === 'col' && scanPendingTarget.target === col));

                  const matchingPersistedScan = activeScans.find(
                    (s) => (s.axis === 'row' && s.target === row) || (s.axis === 'col' && s.target === col)
                  );
                  const isReplayScan =
                    (scanHighlight?.axis === 'row' && scanHighlight.target === row) ||
                    (scanHighlight?.axis === 'col' && scanHighlight.target === col);

                  const isRecent = lastCalledCell === cellId;

                  let bg = 'transparent';
                  if (isHoverScanBand) bg = 'rgba(24, 78, 163, 0.22)';
                  else if (isSelected) bg = 'var(--highlight-cell)';
                  else if (isValidTarget) bg = 'rgba(22, 101, 52, 0.16)';
                  else if (matchingPersistedScan) {
                    bg = matchingPersistedScan.detected
                      ? 'rgba(180, 83, 9, 0.13)'
                      : 'rgba(100, 116, 139, 0.08)';
                  } else if (isReplayScan) bg = 'rgba(180, 83, 9, 0.16)';
                  else if (isRulerCross && !isScanMode) bg = 'var(--highlight-ruler)';

                  const tooltip = buildPlainEnglishTooltip(cellId);

                  return (
                    <button
                      key={cellId}
                      ref={(el) => {
                        cellRefs.current[cellId] = el;
                      }}
                      type="button"
                      data-testid={`cell-${mode}-${cellId}`}
                      data-visual-row={vr}
                      data-visual-col={vc}
                      title={tooltip}
                      aria-label={tooltip}
                      aria-pressed={isSelected}
                      tabIndex={focusedCell === cellId ? 0 : -1}
                      onFocus={() => setFocusedCell(cellId)}
                      onMouseEnter={() => setHoverCell(cellId)}
                      onMouseLeave={() => setHoverCell((prev) => (prev === cellId ? null : prev))}
                      onPointerDown={(e) => {
                        if (mode !== 'rough' || isScanMode || e.button !== 0) return;
                        dragRef.current = { startVr: vr, startVc: vc, moved: false };
                        if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = window.setTimeout(() => {
                          if (dragRef.current && !dragRef.current.moved) {
                            suppressClickRef.current = true;
                            window.setTimeout(() => {
                              suppressClickRef.current = false;
                            }, 80);
                            onOpenNotesForCell?.(cellId);
                          }
                        }, 450);
                      }}
                      onContextMenu={(e) => {
                        if (mode !== 'rough' || isScanMode) return;
                        e.preventDefault();
                        dragRef.current = null;
                        if (longPressTimerRef.current) {
                          window.clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = null;
                        }
                        onOpenNotesForCell?.(cellId);
                      }}
                      onClick={(e) => {
                        setFocusedCell(cellId);
                        if (suppressClickRef.current) {
                          suppressClickRef.current = false;
                          return;
                        }
                        if (mode === 'rough') {
                          if (isScanMode) return;
                          if (e.shiftKey || e.ctrlKey || e.metaKey) {
                            onToggleCellSelection?.(cellId, true);
                          } else {
                            onSelectCells?.([cellId], false);
                          }
                          return;
                        }
                        onCellClick?.(cellId);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          moveFocus(vr - 1, vc);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          moveFocus(vr + 1, vc);
                        } else if (e.key === 'ArrowLeft') {
                          e.preventDefault();
                          moveFocus(vr, vc - 1);
                        } else if (e.key === 'ArrowRight') {
                          e.preventDefault();
                          moveFocus(vr, vc + 1);
                        } else if ((e.key === 'n' || e.key === 'N') && mode === 'rough' && !isScanMode) {
                          e.preventDefault();
                          onOpenNotesForCell?.(cellId);
                        }
                      }}
                      draggable={Boolean(draggableUnits && unit)}
                      onDragStart={(e) => {
                        if (!draggableUnits || !unit) return;
                        const payload = JSON.stringify({ unitType: unit.type, fromCell: cellId });
                        e.dataTransfer.setData('application/json', payload);
                        e.dataTransfer.setData('text/plain', payload);
                        e.dataTransfer.effectAllowed = 'copyMove';
                      }}
                      onDragOver={(e) => {
                        if (!onCellDrop) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect =
                          e.dataTransfer.effectAllowed === 'copy' ? 'copy' : 'move';
                      }}
                      onDrop={(e) => {
                        if (!onCellDrop) return;
                        e.preventDefault();
                        const raw =
                          e.dataTransfer.getData('application/json') ||
                          e.dataTransfer.getData('text/plain');
                        if (!raw) return;
                        try {
                          const parsed = JSON.parse(raw) as {
                            unitType?: UnitType;
                            fromCell?: CellId;
                          };
                          onCellDrop(cellId, parsed);
                        } catch {
                          // ignore invalid drag payload
                        }
                      }}
                      className="relative flex items-center justify-center p-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink-blue)] cursor-pointer select-none min-w-0 min-h-0"
                      style={{
                        backgroundColor: bg,
                        opacity: isDimmed ? 0.45 : 1,
                      }}
                    >
                      {/* Blue dashed selection outline */}
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0.5 rounded border-2 border-dashed z-20"
                          style={{ borderColor: 'var(--ink-blue)' }}
                        />
                      )}

                      {/* Valid tactical destination outline */}
                      {isValidTarget && !isSelected && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0.5 rounded border-2 border-dashed z-20 animate-pulse"
                          style={{ borderColor: 'var(--ink-green)' }}
                        />
                      )}

                      {/* Pulsing ring around the latest called coordinate */}
                      {isRecent && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0.5 rounded-full border-2 animate-pulse z-20"
                          style={{
                            borderColor: 'var(--ink-amber)',
                            boxShadow: '0 0 8px rgba(180, 83, 9, 0.45)',
                          }}
                        />
                      )}

                      {mode === 'rough' && (
                        <RoughCellContent
                          call={call}
                          note={note}
                          latestOppRelocateTurn={latestOppRelocateTurn}
                        />
                      )}

                      {(mode === 'setup' || mode === 'fair' || mode === 'replay') && (
                        <FairOrSetupCellContent
                          unit={unit}
                          mine={hasMine ? mine : null}
                          decoy={hasDecoy ? decoy : null}
                          call={call}
                          compact={isSmallCellVariant}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 5g. Permanent Collapsible Legend Strip (Rough Grid only) */}
      {showLegend && (
        <div className="relative mt-1.5 pt-1 border-t border-[var(--paper-border)] shrink-0">
          <button
            type="button"
            onClick={() => setLegendExpanded((e) => !e)}
            className="w-full flex items-center justify-between gap-2 text-xs font-note cursor-pointer hover:opacity-85"
            style={{ color: 'var(--ink-pencil)' }}
          >
            <span className="font-bold flex items-center gap-2 flex-wrap">
              <span style={{ color: 'var(--ink-primary)' }}>Legend:</span>
              <span className="inline-flex items-center gap-1">
                <X className="w-3 h-3 opacity-60" /> clear
              </span>
              <span className="inline-flex items-center gap-0.5">
                <UnitIcon type="army" className="w-3.5 h-3.5" style={{ color: 'var(--ink-blue)' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-red)]" /> injured nearby
              </span>
              <span className="inline-flex items-center gap-1">
                <HandCircleUnit unitType="tank" color="red" sizeClass="w-4 h-4" iconClass="w-2.5 h-2.5" /> destroyed
              </span>
              <span className="opacity-75">• Grey = your notes</span>
            </span>
            <span className="inline-flex items-center gap-0.5 font-bold shrink-0" style={{ color: 'var(--ink-blue)' }}>
              {legendExpanded ? (
                <>Hide <ChevronDown className="w-3.5 h-3.5" /></>
              ) : (
                <>All symbols <ChevronUp className="w-3.5 h-3.5" /></>
              )}
            </span>
          </button>

          {legendExpanded && (
            <div
              data-testid="legend-expanded"
              className="absolute bottom-full left-0 right-0 mb-1 z-30 notebook-card rounded-xl p-2.5 border-2 shadow-xl grid grid-cols-3 gap-2 text-xs font-note"
              style={{ borderColor: 'var(--paper-border)' }}
            >
              <div>
                <div className="font-bold mb-1" style={{ color: 'var(--ink-primary)' }}>
                  Automatic Results (Bold Ink)
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex flex-col items-center w-6 opacity-70">
                      <X className="w-3 h-3" />
                      <span className="text-[8px] leading-none">clear</span>
                    </span>
                    <span>Clear (nothing here or touching)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-0.5 px-1 rounded border border-[var(--paper-border)] w-6 justify-center">
                      <UnitIcon type="army" className="w-3 h-3" style={{ color: 'var(--ink-blue)' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-red)]" />
                    </span>
                    <span>Injured (matching unit touches cell)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <HandCircleUnit unitType="tank" color="red" sizeClass="w-6 h-6" iconClass="w-3.5 h-3.5" />
                    <span>Destroyed enemy unit</span>
                  </div>
                </div>
              </div>

              <div className="col-span-2">
                <div className="font-bold mb-1" style={{ color: 'var(--ink-pencil)' }}>
                  Manual Pencil Notes (Faded Grey — reminders only)
                </div>
                <div className="grid grid-cols-2 gap-1 opacity-85">
                  {NOTE_OPTIONS.map((opt) => {
                    const unitType = noteKindToUnitType(opt.kind);
                    return (
                      <div key={opt.kind} className="flex items-center gap-1.5">
                        {opt.kind === 'empty' ? (
                          <X className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-pencil)' }} />
                        ) : opt.kind === 'maybe_any' ? (
                          <HelpCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-pencil)' }} />
                        ) : unitType ? (
                          <UnitIcon type={unitType} className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-pencil)' }} />
                        ) : null}
                        <span>{opt.label}</span>
                      </div>
                    );
                  })}
                  <div className="flex items-center gap-1.5 col-span-2">
                    <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-amber)' }} />
                    <span>Empty note with clock = may be outdated after enemy Submarine moved</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function RoughCellContent({
  call,
  note,
  latestOppRelocateTurn,
}: {
  call?: CalledCellRecord;
  note?: ClientCellNote;
  latestOppRelocateTurn: number;
}) {
  if (call) {
    const injuredVisible = getEffectiveInjuredEntries(call);

    if (call.hit === 'unit' && call.destroyedUnitType) {
      return (
        <div className="relative flex flex-col items-center justify-center w-full h-full">
          <HandCircleUnit
            unitType={call.destroyedUnitType}
            color="red"
            animateCircle
            sizeClass="w-[78%] h-[78%]"
            iconClass="w-[62%] h-[62%]"
          />
          {injuredVisible.length > 0 && (
            <div className="absolute -bottom-0.5 right-0 flex items-center gap-0.5 bg-[var(--paper-card)] rounded px-0.5 border border-[var(--paper-border)]">
              {injuredVisible.map(({ type: t, count }) => (
                <span key={t} className="inline-flex items-center gap-0.5">
                  <UnitIcon type={t} className="w-2.5 h-2.5" style={{ color: 'var(--ink-blue)' }} />
                  {count >= 2 && (
                    <span className="font-coord-mono text-[8px] font-bold leading-none text-[var(--ink-blue)]">
                      {count}
                    </span>
                  )}
                  <span className="w-1 h-1 rounded-full bg-[var(--ink-red)]" />
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (call.hit === 'mine') {
      return (
        <div className="relative flex items-center justify-center w-full h-full">
          <HandMineMark triggered sizeClass="w-[68%] h-[68%]" />
          {injuredVisible.length > 0 && (
            <div className="absolute bottom-0 right-0 flex items-center gap-0.5 bg-[var(--paper-card)] rounded px-0.5">
              {injuredVisible.map(({ type: t, count }) => (
                <span key={t} className="inline-flex items-center gap-0.5">
                  <UnitIcon type={t} className="w-2.5 h-2.5" style={{ color: 'var(--ink-blue)' }} />
                  {count >= 2 && (
                    <span className="font-coord-mono text-[8px] font-bold leading-none text-[var(--ink-blue)]">
                      {count}
                    </span>
                  )}
                  <span className="w-1 h-1 rounded-full bg-[var(--ink-red)]" />
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (call.hit === 'decoy') {
      return (
        <div className="relative flex flex-col items-center justify-center w-full h-full leading-none">
          <DecoyMaskIcon className="w-4 h-4" style={{ color: 'var(--ink-amber)' }} />
          <span className="font-note text-[8px] font-bold leading-none" style={{ color: 'var(--ink-amber)' }}>
            decoy
          </span>
          {injuredVisible.length > 0 && (
            <div className="absolute top-0 right-0 flex items-center gap-0.5">
              {injuredVisible.map(({ type: t, count }) => (
                <span key={t} className="inline-flex items-center gap-0.5">
                  <UnitIcon type={t} className="w-2.5 h-2.5" style={{ color: 'var(--ink-blue)' }} />
                  {count >= 2 && (
                    <span className="font-coord-mono text-[8px] font-bold leading-none text-[var(--ink-blue)]">
                      {count}
                    </span>
                  )}
                  <span className="w-1 h-1 rounded-full bg-[var(--ink-red)]" />
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (injuredVisible.length > 0) {
      return (
        <div
          className={`grid ${injuredVisible.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} gap-0.5 items-center justify-items-center w-full px-0.5`}
        >
          {injuredVisible.map(({ type: t, count }) => (
            <span
              key={t}
              className="inline-flex items-center justify-center gap-0.5 px-0.5 py-0.5 rounded bg-[var(--paper-card-alt)] border border-[var(--paper-border)]"
            >
              <UnitIcon
                type={t}
                className={injuredVisible.length > 2 ? 'w-3 h-3' : 'w-3.5 h-3.5'}
                style={{ color: 'var(--ink-blue)' }}
              />
              {count >= 2 && (
                <span className="font-coord-mono text-[9px] font-bold leading-none text-[var(--ink-blue)]">
                  {count}
                </span>
              )}
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-red)] shrink-0" />
            </span>
          ))}
        </div>
      );
    }

    // Nothing (or Submarine-injured clue erased after enemy relocation)
    return (
      <div className="flex flex-col items-center justify-center leading-none opacity-65">
        <HandCrossX color="pencil" sizeClass="w-3.5 h-3.5" />
        <span className="font-note text-[9px] font-bold leading-none" style={{ color: 'var(--ink-pencil)' }}>
          {'clear'}
        </span>
      </div>
    );
  }

  if (!note) return null;

  const noteOpacity = note.outdated ? 'opacity-45' : 'opacity-70';
  const unitType = noteKindToUnitType(note.kind);

  return (
    <div className={`relative flex flex-col items-center justify-center w-full h-full ${noteOpacity}`} style={{ color: 'var(--ink-pencil)' }}>
      {note.kind === 'empty' && (
        <>
          <HandCrossX color="pencil" sizeClass="w-4 h-4" />
          {note.outdated && (
            <Clock
              className="w-2.5 h-2.5 absolute top-0.5 right-0.5"
              style={{ color: 'var(--ink-amber)' }}
              aria-label="May be outdated"
            />
          )}
        </>
      )}

      {note.kind === 'maybe_any' && (
        <span className="font-hand font-bold text-xl leading-none" style={{ color: 'var(--ink-pencil)' }}>
          ?
        </span>
      )}

      {unitType && (
        <div className="relative flex items-center justify-center w-[72%] h-[72%] rounded-full border border-dashed border-[var(--ink-pencil)]">
          <UnitIcon type={unitType} className="w-[70%] h-[70%]" style={{ color: 'var(--ink-pencil)' }} />
          <span className="absolute -top-1 -right-1 font-coord text-[9px] font-bold leading-none">?</span>
        </div>
      )}
    </div>
  );
}

function FairOrSetupCellContent({
  unit,
  mine,
  decoy,
  call,
  compact = false,
}: {
  unit?: BoardUnit;
  mine: MineTrap | null;
  decoy: DecoyTrap | null;
  call?: CalledCellRecord;
  compact?: boolean;
}) {
  const circleSize = compact ? 'w-[84%] h-[84%]' : 'w-[78%] h-[78%]';
  const iconSize = compact ? 'w-[62%] h-[62%]' : 'w-[60%] h-[60%]';

  if (unit) {
    return (
      <HandCircleUnit
        unitType={unit.type}
        color={unit.alive ? 'blue' : 'red'}
        animateCircle={!unit.alive}
        sizeClass={circleSize}
        iconClass={iconSize}
      />
    );
  }

  if (mine) {
    return <HandMineMark triggered={!mine.active} sizeClass="w-[65%] h-[65%]" />;
  }

  if (decoy) {
    return (
      <div className="relative flex items-center justify-center w-full h-full">
        <HandCircleUnit
          unitType={decoy.fakeType}
          color={decoy.active ? 'amber' : 'red'}
          dashed={decoy.active}
          sizeClass={circleSize}
          iconClass={iconSize}
        />
        <span
          className="absolute bottom-0 right-0.5 font-coord text-[9px] font-bold leading-none"
          style={{ color: decoy.active ? 'var(--ink-amber)' : 'var(--ink-red)' }}
        >
          ?
        </span>
      </div>
    );
  }

  if (call) {
    return <HandCrossX color="pencil" sizeClass="w-3.5 h-3.5" opacity={0.6} />;
  }

  return null;
}
