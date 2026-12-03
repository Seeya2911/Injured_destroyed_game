import { Eraser, HelpCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  UNIT_META,
  getAdjacentCells,
  type CalledCellRecord,
  type CellId,
  type UnitType,
} from '@injured-destroyed/shared';
import {
  NOTE_OPTIONS,
  getEffectiveInjuredEntries,
  type ClientNotesMap,
  type ManualNoteKind,
} from '../utils/notes';
import { UNIT_COLORS, UnitIcon } from './UnitIcons';

interface NotesPopoverProps {
  open: boolean;
  selectedCells: CellId[];
  calls: Record<string, CalledCellRecord>;
  notes: ClientNotesMap;
  canUndo: boolean;
  onApplyNote: (kind: ManualNoteKind) => void;
  onClearNotes: () => void;
  onUndo: () => void;
  onShortcutNothing: (cell: CellId) => void;
  onShortcutInjured: (cell: CellId, unitType: UnitType) => void;
  onClose: () => void;
}

export function NotesPopover({
  open,
  selectedCells,
  calls,
  notes,
  canUndo,
  onApplyNote,
  onClearNotes,
  onUndo,
  onShortcutNothing,
  onShortcutInjured,
  onClose,
}: NotesPopoverProps) {
  if (!open || selectedCells.length === 0) return null;

  const isMulti = selectedCells.length > 1;
  const singleCell = selectedCells.length === 1 ? selectedCells[0] : null;
  const singleCall = singleCell ? calls[singleCell] : undefined;
  const singleNote = singleCell ? notes[singleCell] : undefined;

  const effectiveInjured = singleCall
    ? getEffectiveInjuredEntries(singleCall)
    : [];

  const uncalledNeighborsCount = singleCell
    ? getAdjacentCells(singleCell).filter((n) => !calls[n]).length
    : 0;
  const unmarkedUncalledNeighborsCount = singleCell
    ? getAdjacentCells(singleCell).filter((n) => !calls[n] && !notes[n]).length
    : 0;

  return (
    <div
      data-testid="notes-popover"
      role="region"
      aria-label="Rough Grid notes panel"
      className="bg-[#112230]/98 border border-[#3DF2A6]/60 rounded-2xl p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.6)] w-[285px] space-y-2.5 backdrop-blur-md"
    >
      {/* Header + Selection Count */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#25475A]">
        <div className="min-w-0">
          <div className="font-display text-xl tracking-[0.06em] text-[#3DF2A6] leading-none">
            PENCIL NOTES
          </div>
          <div
            data-testid="selection-counter"
            className="font-coord-mono text-[11px] text-[#7F9BAA] mt-0.5"
          >
            {isMulti ? `${selectedCells.length} cells selected` : `${singleCell} selected`}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo the last note action (Ctrl/Cmd+Z)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#25475A] bg-[#17303F] font-ui text-xs font-bold text-[#E8F1F5] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:border-[#3DF2A6]/50"
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes panel"
            title="Close notes panel (Esc or N)"
            className="p-1.5 rounded-lg border border-[#25475A] bg-[#17303F] text-[#7F9BAA] hover:text-[#E8F1F5] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Manual Note Options */}
      <div className="space-y-1.5">
        <div className="text-xs font-ui text-[#7F9BAA] leading-snug">
          {singleCall
            ? 'Cell already called. Pick uncalled cells for notes, or use a shortcut below:'
            : isMulti
              ? 'Apply a reminder to all selected uncalled cells:'
              : 'Pick a reminder (notes never affect game rules):'}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {NOTE_OPTIONS.map((opt) => {
            const active = !isMulti && singleNote?.kind === opt.kind;
            const disabled = Boolean(singleCall);

            return (
              <button
                key={opt.kind}
                type="button"
                disabled={disabled}
                onClick={() => onApplyNote(opt.kind)}
                title={opt.tooltip}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-left font-ui text-xs font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  active
                    ? 'border-[#3DF2A6] bg-[#3DF2A6]/15 text-[#E8F1F5]'
                    : 'border-[#25475A] bg-[#17303F]/75 text-[#E8F1F5] hover:border-[#3DF2A6]/50'
                }`}
              >
                {opt.kind === 'empty' ? (
                  <X className="w-3.5 h-3.5 shrink-0 text-[#7F9BAA]" />
                ) : opt.kind === 'maybe_any' ? (
                  <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#7F9BAA]" />
                ) : opt.unitType ? (
                  <UnitIcon
                    type={opt.unitType}
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: UNIT_COLORS[opt.unitType] }}
                  />
                ) : null}
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={Boolean(singleCall)}
          onClick={onClearNotes}
          title="Remove pencil notes from the selected cells."
          className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#25475A] bg-[#17303F]/60 font-ui text-xs font-bold text-[#FF4D5E] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:border-[#FF4D5E]/50"
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear note
        </button>
      </div>

      {/* Smart Neighbour Shortcuts */}
      {singleCell &&
        singleCall &&
        ((singleCall.hit === 'nothing' && effectiveInjured.length === 0) ||
          effectiveInjured.length > 0) && (
          <div className="pt-2 border-t border-[#25475A] space-y-1.5">
            <div className="flex items-center gap-1 font-ui text-xs font-bold text-[#FFB547]">
              <Sparkles className="w-3.5 h-3.5" />
              Smart Neighbour Shortcuts
            </div>

            {singleCall.hit === 'nothing' && effectiveInjured.length === 0 && (
              <button
                type="button"
                data-testid="shortcut-mark-empty"
                disabled={uncalledNeighborsCount === 0}
                onClick={() => onShortcutNothing(singleCell)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#25475A] bg-[#17303F] font-ui text-xs font-bold text-[#E8F1F5] text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-40 hover:border-[#3DF2A6]/50"
              >
                <span>Mark neighbours: empty</span>
                <span className="font-coord-mono text-[10px] text-[#7F9BAA]">
                  {uncalledNeighborsCount} cells
                </span>
              </button>
            )}

            {effectiveInjured.map(({ type: unitType, count }) => {
              const meta = UNIT_META[unitType];
              const label = meta.label;
              const shortcutTooltip =
                count === 1
                  ? `${meta.label} injured means at least one ${meta.label} touches this cell`
                  : `${count} ${meta.pluralLabel} touch this cell`;
              return (
                <button
                  key={unitType}
                  type="button"
                  data-testid={`shortcut-mark-${unitType}`}
                  title={shortcutTooltip}
                  disabled={unmarkedUncalledNeighborsCount === 0}
                  onClick={() => onShortcutInjured(singleCell, unitType)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#FFB547]/50 bg-[#FFB547]/12 font-ui text-xs font-bold text-[#FFB547] text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-40 hover:bg-[#FFB547]/20"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <UnitIcon
                      type={unitType}
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: UNIT_COLORS[unitType] }}
                    />
                    Mark neighbours: maybe {label}
                  </span>
                  <span className="font-coord-mono text-[10px] shrink-0">
                    {unmarkedUncalledNeighborsCount} free
                  </span>
                </button>
              );
            })}
          </div>
        )}
    </div>
  );
}
