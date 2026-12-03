import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  COLS,
  ROWS,
  type BoardUnit,
  type CalledCellRecord,
  type CellId,
  type ColNumber,
  type DecoyTrap,
  type MineTrap,
  type RowLetter,
  type UnitType,
} from '@injured-destroyed/shared';
import type { ClientNotesMap } from '../../utils/notes';
import { GridCell } from './GridCell';

export interface GridProps {
  title?: string;
  titleColor?: 'amber' | 'cyan' | 'ink';
  subtitle?: string;
  mode: 'setup' | 'fair' | 'rough' | 'replay';
  activeGlow?: boolean;
  units?: BoardUnit[];
  mine?: MineTrap | null;
  decoy?: DecoyTrap | null;
  mines?: MineTrap[];
  decoys?: DecoyTrap[];
  calls?: Record<string, CalledCellRecord>;
  roughNotes?: ClientNotesMap;
  selectedCells?: CellId[];
  highlightedCells?: Set<CellId>;
  dimInvalidCells?: boolean;
  scanHighlight?: { axis: 'row' | 'col'; target: RowLetter | ColNumber } | null;
  isScanMode?: boolean;
  onHeaderClick?: (axis: 'row' | 'col', target: RowLetter | ColNumber, shiftKey: boolean) => void;
  onCellClick?: (cell: CellId, shiftKey: boolean) => void;
  onCellDoubleClick?: (cell: CellId) => void;
  onCellContextMenu?: (cell: CellId, e: React.MouseEvent) => void;
  onDragSelectCells?: (cells: CellId[]) => void;
  onCellDrop?: (cell: CellId, payload: { unitType?: UnitType; fromCell?: CellId }) => void;
  draggableUnits?: boolean;
  lastCalledCell?: CellId | null;
  enablePinchZoom?: boolean;
  footer?: ReactNode;
  className?: string;
}

export function Grid({
  title,
  titleColor = 'amber',
  subtitle,
  mode,
  activeGlow = false,
  units = [],
  mine = null,
  decoy = null,
  mines = [],
  decoys = [],
  calls = {},
  roughNotes = {},
  selectedCells = [],
  highlightedCells,
  dimInvalidCells = false,
  scanHighlight = null,
  isScanMode = false,
  onHeaderClick,
  onCellClick,
  onCellDoubleClick,
  onCellContextMenu,
  onDragSelectCells,
  onCellDrop,
  draggableUnits = false,
  lastCalledCell = null,
  enablePinchZoom = false,
  footer,
  className = '',
}: GridProps) {
  const [zoom, setZoom] = useState(1);
  const [maxGridWidth, setMaxGridWidth] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const dragRef = useRef<{ active: boolean; moved: boolean; cells: Set<CellId> }>({
    active: false,
    moved: false,
    cells: new Set(),
  });
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    const onPointerUp = () => {
      if (dragRef.current.active && dragRef.current.moved) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);
      }
      dragRef.current.active = false;
      dragRef.current.moved = false;
    };
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const { height } = el.getBoundingClientRect();
      if (height > 60) {
        // 12 cols + left label (~22px) vs 10 rows + top header (~22px)
        const availForCellsH = height - 26;
        const maxW = Math.floor(availForCellsH * 1.18 + 24);
        setMaxGridWidth(maxW > 180 ? maxW : null);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const selectedSet = new Set(selectedCells);
  const unitByCell = new Map<CellId, BoardUnit>();
  for (const u of units) unitByCell.set(u.cell, u);
  const mineByCell = new Map<CellId, MineTrap>();
  if (mine) mineByCell.set(mine.cell, mine);
  for (const m of mines) mineByCell.set(m.cell, m);
  const decoyByCell = new Map<CellId, DecoyTrap>();
  if (decoy) decoyByCell.set(decoy.cell, decoy);
  for (const d of decoys) decoyByCell.set(d.cell, d);

  const titleClass =
    titleColor === 'cyan'
      ? 'text-[#4CC9F0]'
      : titleColor === 'ink'
        ? 'text-[#E8F1F5]'
        : 'text-[#FFB547]';

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2) {
      dragRef.current.active = false;
      dragRef.current.moved = false;
      if (!enablePinchZoom) return;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 1 && dragRef.current.active && onDragSelectCells && !isScanMode) {
      const el = document.elementFromPoint(e.touches[0].clientX, e.touches[0].clientY);
      const cellAttr = el?.closest('[data-cell-id]')?.getAttribute('data-cell-id') as CellId | null;
      if (cellAttr && !dragRef.current.cells.has(cellAttr)) {
        dragRef.current.moved = true;
        dragRef.current.cells.add(cellAttr);
        onDragSelectCells(Array.from(dragRef.current.cells));
      }
      return;
    }
    if (!enablePinchZoom || e.touches.length !== 2 || pinchStartDistRef.current === null) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    const next = Math.max(1, Math.min(2.4, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
    setZoom(Number(next.toFixed(2)));
  }

  function handleTouchEnd() {
    pinchStartDistRef.current = null;
  }

  return (
    <section
      className={`bg-[#112230]/95 rounded-2xl border p-3 sm:p-3.5 flex flex-col transition-all ${
        activeGlow
          ? 'border-[#3DF2A6] shadow-[0_0_24px_rgba(61,242,166,0.2)]'
          : 'border-[#25475A]'
      } ${className}`}
    >
      {(title || subtitle) && (
        <div className="flex items-baseline justify-between gap-2 mb-2 shrink-0">
          {title && (
            <h2 className={`font-display text-xl sm:text-2xl tracking-[0.06em] leading-none ${titleClass}`}>
              {title}
            </h2>
          )}
          <div className="flex items-center gap-2 ml-auto">
            {enablePinchZoom && zoom > 1.05 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="font-coord-mono text-[10px] px-2 py-0.5 rounded bg-[#17303F] border border-[#3DF2A6]/50 text-[#3DF2A6]"
              >
                {Math.round(zoom * 100)}% · Reset
              </button>
            )}
            {subtitle && (
              <span className="font-ui text-xs font-medium text-[#7F9BAA]">
                {subtitle}
              </span>
            )}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className={`relative flex-1 min-h-0 flex items-center justify-center select-none ${
          zoom > 1.02 ? 'overflow-auto' : 'overflow-hidden'
        } ${onDragSelectCells && zoom <= 1.02 ? 'touch-none' : ''}`}
        onPointerMove={(e) => {
          if (!dragRef.current.active || !onDragSelectCells || isScanMode) return;
          const el = document.elementFromPoint(e.clientX, e.clientY);
          const cellAttr = el?.closest('[data-cell-id]')?.getAttribute('data-cell-id') as CellId | null;
          if (cellAttr && !dragRef.current.cells.has(cellAttr)) {
            dragRef.current.moved = true;
            dragRef.current.cells.add(cellAttr);
            onDragSelectCells(Array.from(dragRef.current.cells));
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="w-full"
          style={
            enablePinchZoom && zoom > 1.02
              ? { width: `${zoom * 100}%`, transformOrigin: 'top left' }
              : maxGridWidth
                ? { maxWidth: `${maxGridWidth}px` }
                : undefined
          }
        >
          {/* Column headers 1..12 */}
          <div className="grid grid-cols-[18px_repeat(12,minmax(0,1fr))] sm:grid-cols-[22px_repeat(12,minmax(0,1fr))] gap-[2px] sm:gap-[3px] mb-1">
            <div />
            {COLS.map((col) => (
              <button
                key={col}
                type="button"
                disabled={!isScanMode && !onHeaderClick}
                onClick={(e) => onHeaderClick?.('col', col, e.shiftKey)}
                className={`font-coord-mono text-[10px] sm:text-xs text-center leading-none py-0.5 rounded ${
                  isScanMode
                    ? 'text-[#B8E04A] hover:bg-[#B8E04A]/20 cursor-pointer font-bold'
                    : 'text-[#7F9BAA] cursor-default'
                }`}
              >
                {col}
              </button>
            ))}
          </div>

          {/* Rows A..J */}
          <div className="flex flex-col gap-[2px] sm:gap-[3px]">
            {ROWS.map((row) => (
              <div
                key={row}
                className="grid grid-cols-[18px_repeat(12,minmax(0,1fr))] sm:grid-cols-[22px_repeat(12,minmax(0,1fr))] gap-[2px] sm:gap-[3px] items-center"
              >
                <button
                  type="button"
                  disabled={!isScanMode && !onHeaderClick}
                  onClick={(e) => onHeaderClick?.('row', row, e.shiftKey)}
                  className={`font-coord-mono text-[10px] sm:text-xs text-center leading-none py-0.5 rounded ${
                    isScanMode
                      ? 'text-[#B8E04A] hover:bg-[#B8E04A]/20 cursor-pointer font-bold'
                      : 'text-[#7F9BAA] cursor-default'
                  }`}
                >
                  {row}
                </button>
                {COLS.map((col) => {
                  const cellId = `${row}${col}` as CellId;
                  const unit = unitByCell.get(cellId);
                  const call = calls[cellId];
                  const note = roughNotes[cellId];
                  const isSelected = selectedSet.has(cellId);
                  const isHighlighted = highlightedCells?.has(cellId) ?? false;
                  const isDimmed = Boolean(
                    dimInvalidCells && highlightedCells && !isHighlighted && !isSelected
                  );
                  const isScanHi = Boolean(
                    scanHighlight &&
                      ((scanHighlight.axis === 'row' && scanHighlight.target === row) ||
                        (scanHighlight.axis === 'col' && scanHighlight.target === col))
                  );

                  return (
                    <GridCell
                      key={cellId}
                      cellId={cellId}
                      mode={mode}
                      call={call}
                      note={note}
                      unit={unit}
                      mine={mineByCell.get(cellId) ?? null}
                      decoy={decoyByCell.get(cellId) ?? null}
                      selected={isSelected}
                      lastCalled={lastCalledCell === cellId}
                      highlighted={isHighlighted}
                      dimmed={isDimmed}
                      scanHighlighted={isScanHi}
                      onCellClick={(cell, shiftKey) => {
                        if (suppressNextClickRef.current) {
                          suppressNextClickRef.current = false;
                          return;
                        }
                        onCellClick?.(cell, shiftKey);
                      }}
                      onCellDoubleClick={onCellDoubleClick}
                      onCellContextMenu={onCellContextMenu}
                      onCellPointerDown={(cell, e) => {
                        if (!onDragSelectCells || isScanMode || e.button !== 0) return;
                        dragRef.current = {
                          active: true,
                          moved: false,
                          cells: new Set([cell]),
                        };
                      }}
                      onCellPointerEnter={(cell) => {
                        if (!dragRef.current.active || !onDragSelectCells || isScanMode) return;
                        if (!dragRef.current.cells.has(cell)) {
                          dragRef.current.moved = true;
                          dragRef.current.cells.add(cell);
                          onDragSelectCells(Array.from(dragRef.current.cells));
                        }
                      }}
                      draggableUnit={Boolean(draggableUnits && unit)}
                      onUnitDragStart={(e) => {
                        if (!unit) return;
                        e.dataTransfer.setData(
                          'application/json',
                          JSON.stringify({ fromCell: cellId })
                        );
                      }}
                      onCellDragOver={(e) => {
                        if (onCellDrop) e.preventDefault();
                      }}
                      onCellDrop={(e) => {
                        if (!onCellDrop) return;
                        e.preventDefault();
                        try {
                          const raw = e.dataTransfer.getData('application/json');
                          if (raw) onCellDrop(cellId, JSON.parse(raw));
                        } catch {
                          // ignore invalid drop payload
                        }
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {footer && <div className="mt-2 pt-2 border-t border-[#25475A]/80 shrink-0">{footer}</div>}
    </section>
  );
}
