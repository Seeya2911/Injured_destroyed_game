import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckSquare, HelpCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  ALL_CELLS,
  COLS,
  ROWS,
  UNIT_META,
  UNIT_TYPES,
  getAdjacentCells,
  getColCells,
  getRowCells,
  type CellId,
  type ClientGameView,
  type ColNumber,
  type GameIntent,
  type RowLetter,
  type UnitType,
} from '@injured-destroyed/shared';
import type { GameNotice } from '../hooks/useGameSocket';
import { loadCallLogCollapsed, loadRoughNotes, saveCallLogCollapsed, saveRoughNotes } from '../utils/storage';
import {
  applyInjuredNeighborsShortcut,
  applyNoteToCells,
  applyNothingNeighborsShortcut,
  applySubmarineRelocationToNotes,
  clearNotesOnCells,
  getLatestOpponentRelocateTurn,
  type ClientNotesMap,
  type ManualNoteKind,
} from '../utils/notes';
import { soundEngine } from '../utils/sound';
import { type PersistentScanOverlay } from './NotebookGrid';
import { NotesPopover } from './NotesPopover';
import { ActionBar, type AbilityMode } from './AbilityBar';
import { CallLogMargin } from './CallLogMargin';
import { UNIT_COLORS, UnitIcon } from './UnitIcons';
import type { StampDisplay } from './ResultStampOverlay';
import { Button, Grid, Panel, Roster, Stamp } from './ui';

interface GamePlayScreenProps {
  view: ClientGameView;
  notice: GameNotice | null;
  onSendIntent: (intent: GameIntent) => Promise<{ ok: boolean; error?: string }>;
  onMineSkippedBanner: (active: boolean) => void;
  onShowToast: (message: string) => void;
}

const DEFAULT_PAGE_TITLE = 'Injured & Destroyed — Tactical Notebook Deduction Game';

export function GamePlayScreen({
  view,
  notice,
  onSendIntent,
  onMineSkippedBanner,
  onShowToast,
}: GamePlayScreenProps) {
  const isMyTurn = view.phase === 'playing' && view.currentTurn === view.you;

  const [selectedCells, setSelectedCells] = useState<CellId[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [abilityMode, setAbilityMode] = useState<AbilityMode>({ kind: 'none' });
  const [scanPendingTarget, setScanPendingTarget] = useState<{
    axis: 'row' | 'col';
    target: RowLetter | ColNumber;
  } | null>(null);
  const [activeScans, setActiveScans] = useState<PersistentScanOverlay[]>([]);

  const [roughNotes, setRoughNotes] = useState<ClientNotesMap>(() =>
    loadRoughNotes(view.roomCode, view.gameNumber)
  );
  const [undoStack, setUndoStack] = useState<ClientNotesMap[]>([]);

  const [roughStamp, setRoughStamp] = useState<StampDisplay | null>(null);
  const [fairStamp, setFairStamp] = useState<StampDisplay | null>(null);
  const [yourTurnFlash, setYourTurnFlash] = useState(false);
  const [shakeScreen, setShakeScreen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actedThisTurn, setActedThisTurn] = useState(false);
  const [callLogCollapsed, setCallLogCollapsed] = useState<boolean>(() => loadCallLogCollapsed());
  const [mobileTab, setMobileTab] = useState<'enemy' | 'fleet'>('enemy');
  const [multiSelectMode, setMultiSelectMode] = useState(false);

  const handleToggleCallLog = useCallback(() => {
    setCallLogCollapsed((prev) => {
      const next = !prev;
      saveCallLogCollapsed(next);
      return next;
    });
  }, []);

  const seenLogIdsRef = useRef<Set<string>>(new Set(view.logs.map((l) => l.id)));
  const prevIsMyTurnRef = useRef<boolean>(isMyTurn);

  // Reload notes & transient overlays if room or rematch gameNumber changes
  useEffect(() => {
    setRoughNotes(loadRoughNotes(view.roomCode, view.gameNumber));
    setUndoStack([]);
    seenLogIdsRef.current = new Set(view.logs.map((l) => l.id));
    setSelectedCells([]);
    setNotesOpen(false);
    setAbilityMode({ kind: 'none' });
    setScanPendingTarget(null);
    setActiveScans([]);
    setRoughStamp(null);
    setFairStamp(null);
    onMineSkippedBanner(false);
  }, [view.roomCode, view.gameNumber, onMineSkippedBanner]);

  // Persist rough notes
  useEffect(() => {
    saveRoughNotes(view.roomCode, view.gameNumber, roughNotes);
  }, [view.roomCode, view.gameNumber, roughNotes]);

  // Turn transition indicator: chime + brief center flash + browser tab title
  useEffect(() => {
    const prev = prevIsMyTurnRef.current;
    prevIsMyTurnRef.current = isMyTurn;

    if (!prev && isMyTurn && view.phase === 'playing') {
      setActedThisTurn(false);
      soundEngine.playChime();
      setYourTurnFlash(true);
      const t = window.setTimeout(() => setYourTurnFlash(false), 1250);
      return () => window.clearTimeout(t);
    }
    if (!isMyTurn) {
      setActedThisTurn(false);
      setAbilityMode({ kind: 'none' });
      setScanPendingTarget(null);
    }
  }, [isMyTurn, view.phase]);

  // Update browser tab title while waiting on me to act
  useEffect(() => {
    if (view.phase === 'playing' && isMyTurn && !actedThisTurn) {
      document.title = 'Your turn! - Injured & Destroyed';
    } else {
      document.title = DEFAULT_PAGE_TITLE;
    }
    return () => {
      document.title = DEFAULT_PAGE_TITLE;
    };
  }, [isMyTurn, actedThisTurn, view.phase]);

  // Reset pending scan confirmation when leaving scan mode
  useEffect(() => {
    if (abilityMode.kind !== 'tank_scan') {
      setScanPendingTarget(null);
    }
  }, [abilityMode.kind]);

  const latestOppRelocateTurn = useMemo(
    () => getLatestOpponentRelocateTurn(view.logs, view.you),
    [view.logs, view.you]
  );

  // React to incoming server log events (stamps, sounds, mine skip, relocate clue wipe, tank scan brackets)
  useEffect(() => {
    const newEntries = view.logs.filter((l) => !seenLogIdsRef.current.has(l.id));
    if (newEntries.length === 0) return;

    for (const entry of newEntries) {
      seenLogIdsRef.current.add(entry.id);
    }

    // 1. Check for mine skip affecting ME
    if (newEntries.some((e) => e.kind === 'turn_skipped' && e.actor === view.you)) {
      onMineSkippedBanner(true);
      const t = window.setTimeout(() => onMineSkippedBanner(false), 4500);
      return () => window.clearTimeout(t);
    }

    // 2. Check if opponent relocated a Submarine
    const oppRelocated = newEntries.some(
      (e) => e.kind === 'submarine_relocate' && e.actor !== view.you
    );
    if (oppRelocated) {
      soundEngine.playSonarPing();
      setRoughNotes((prev) => applySubmarineRelocationToNotes(prev).next);
      onShowToast(
        "Opponent's submarine moved: submarine clues erased, some 'Empty' notes may be outdated."
      );
    }

    // 3. Check newest call or my tank_scan for prominent over-board result stamp
    const latestEvent = newEntries.find((e) => e.kind === 'call' || e.kind === 'tank_scan');
    if (!latestEvent) return;

    if (latestEvent.kind === 'call') {
      const isMine = latestEvent.actor === view.you;
      const actorPhrase = isMine ? 'You called' : 'Opponent called';
      const injuredLabels = (latestEvent.injuredTypes ?? []).map((t) => UNIT_META[t].label);
      const injuredHeadline = (latestEvent.injuredTypes ?? [])
        .map((t) => UNIT_META[t].injuredStamp.toUpperCase())
        .join(', ');

      let nextStamp: StampDisplay;
      if (latestEvent.hit === 'unit' && latestEvent.destroyedUnitType) {
        soundEngine.playStampThud(true);
        const uLabel = UNIT_META[latestEvent.destroyedUnitType].label;
        nextStamp = {
          id: latestEvent.id,
          headline: `${uLabel.toUpperCase()} DESTROYED!`,
          subline: isMine
            ? `${actorPhrase} ${latestEvent.cell}: enemy ${uLabel} destroyed!${latestEvent.extraTurn ? ' Go again.' : ''}`
            : `${actorPhrase} ${latestEvent.cell}: your ${uLabel} was destroyed.`,
          variant: 'destroyed',
          extraTurn: latestEvent.extraTurn,
        };
      } else if (latestEvent.hit === 'mine') {
        soundEngine.playExplosion();
        setShakeScreen(true);
        window.setTimeout(() => setShakeScreen(false), 450);
        nextStamp = {
          id: latestEvent.id,
          headline: 'MINE!',
          subline: isMine
            ? `${actorPhrase} ${latestEvent.cell}: you hit a hidden Mine — your next normal turn is skipped.`
            : `${actorPhrase} ${latestEvent.cell}: opponent triggered your hidden Mine!`,
          variant: 'mine',
        };
      } else if (latestEvent.hit === 'decoy') {
        soundEngine.playStampThud(false);
        nextStamp = {
          id: latestEvent.id,
          headline: 'DECOY!',
          subline: isMine
            ? `${actorPhrase} ${latestEvent.cell}: fake Decoy exposed — not a real unit.`
            : `${actorPhrase} ${latestEvent.cell}: opponent hit your Decoy!`,
          variant: 'decoy',
        };
      } else if (injuredLabels.length > 0) {
        soundEngine.playStampThud(false);
        const firstType = latestEvent.injuredTypes![0];
        const firstLabel = UNIT_META[firstType].label;
        const multiSuffix =
          injuredLabels.length > 1
            ? `${injuredLabels.join(', ')} are next to it.`
            : isMine
              ? `an enemy ${firstLabel} is next to it.`
              : `one of your ${UNIT_META[firstType].pluralLabel} is next to it.`;
        nextStamp = {
          id: latestEvent.id,
          headline: injuredHeadline,
          subline: `${actorPhrase} ${latestEvent.cell}: ${multiSuffix}`,
          variant: 'injured',
        };
      } else {
        soundEngine.playPenScribble();
        nextStamp = {
          id: latestEvent.id,
          headline: 'NOTHING',
          subline: `${actorPhrase} ${latestEvent.cell}: nothing on this cell or touching it.`,
          variant: 'nothing',
        };
      }

      if (isMine) {
        setRoughStamp(nextStamp);
      } else {
        setFairStamp(nextStamp);
      }
    } else if (latestEvent.kind === 'tank_scan' && latestEvent.actor === view.you) {
      soundEngine.playSonarPing();
      if (latestEvent.scanAxis && latestEvent.scanTarget !== undefined) {
        const axis = latestEvent.scanAxis;
        const target = latestEvent.scanTarget;
        const detected = Boolean(latestEvent.scanDetected);
        setActiveScans((prev) => [
          ...prev,
          { id: latestEvent.id, axis, target, detected },
        ]);
        const targetText = axis === 'row' ? `Row ${target}` : `Column ${target}`;
        setRoughStamp({
          id: latestEvent.id,
          headline: detected ? 'SOMETHING HERE' : 'NOTHING HERE',
          subline: `Tank Scan on ${targetText}: ${
            detected ? 'at least one living enemy unit is here.' : 'no living real units here.'
          }`,
          variant: 'scan',
        });
      }
    }
  }, [view.logs, view.you, onMineSkippedBanner, onShowToast]);

  // Notice fallback if relocate notice arrives before/without log check
  useEffect(() => {
    if (notice?.clearSubmarineNotes) {
      setRoughNotes((prev) => applySubmarineRelocationToNotes(prev).next);
    }
  }, [notice]);

  // Auto-dismiss over-board stamps after ~2 seconds
  useEffect(() => {
    if (!roughStamp) return;
    const t = window.setTimeout(() => setRoughStamp(null), 2200);
    return () => window.clearTimeout(t);
  }, [roughStamp]);

  useEffect(() => {
    if (!fairStamp) return;
    const t = window.setTimeout(() => setFairStamp(null), 2200);
    return () => window.clearTimeout(t);
  }, [fairStamp]);

  // Note mutation with Undo snapshot recording
  const mutateNotesWithUndo = useCallback((computeNext: (prev: ClientNotesMap) => ClientNotesMap) => {
    setRoughNotes((prev) => {
      const next = computeNext(prev);
      if (next === prev) return prev;
      setUndoStack((stack) => [...stack.slice(-39), prev]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setRoughNotes(previous);
      soundEngine.playPenScribble();
      return stack.slice(0, -1);
    });
  }, []);

  // Global keyboard shortcuts: Esc (cancel/clear), Ctrl/Cmd+Z (undo notes), N (toggle notes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key === 'Escape') {
        if (notesOpen) {
          setNotesOpen(false);
          return;
        }
        if (scanPendingTarget) {
          setScanPendingTarget(null);
          return;
        }
        if (abilityMode.kind !== 'none') {
          setAbilityMode({ kind: 'none' });
          return;
        }
        if (selectedCells.length > 0) {
          setSelectedCells([]);
        }
        return;
      }

      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (selectedCells.length === 0) {
          setSelectedCells(['A1']);
          setNotesOpen(true);
        } else {
          setNotesOpen((o) => !o);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, notesOpen, scanPendingTarget, abilityMode.kind, selectedCells.length]);

  // Valid highlighted cells on Fair Grid during Fair-Grid abilities
  const fairHighlightedCells = useMemo(() => {
    const occupied = new Set<string>();
    for (const u of view.fairGrid.units) occupied.add(u.cell);
    if (view.fairGrid.mine?.active) occupied.add(view.fairGrid.mine.cell);
    if (view.fairGrid.decoy?.active) occupied.add(view.fairGrid.decoy.cell);

    const calledByOpp = view.fairGrid.incomingCalls;

    if (abilityMode.kind === 'submarine_relocate') {
      if (!abilityMode.selectedSubCell) {
        return new Set<CellId>(
          view.fairGrid.units
            .filter((u) => u.type === 'submarine' && u.alive)
            .map((u) => u.cell)
        );
      }
      return new Set<CellId>(
        getAdjacentCells(abilityMode.selectedSubCell).filter(
          (cell) => !occupied.has(cell) && !calledByOpp[cell]
        )
      );
    }

    if (abilityMode.kind === 'place_mine') {
      return new Set<CellId>(
        ALL_CELLS.filter((cell) => !occupied.has(cell) && !calledByOpp[cell])
      );
    }

    if (abilityMode.kind === 'place_decoy') {
      return new Set<CellId>(
        ALL_CELLS.filter((cell) => {
          if (occupied.has(cell) || calledByOpp[cell]) return false;
          return getAdjacentCells(cell).every((n) => !calledByOpp[n]);
        })
      );
    }

    return undefined;
  }, [abilityMode, view.fairGrid]);

  // Dispatch intents cleanly and clear tab attention indicator
  const dispatchGameIntent = async (intent: GameIntent) => {
    setSubmitting(true);
    setActedThisTurn(true);
    try {
      const res = await onSendIntent(intent);
      if (!res.ok) setActedThisTurn(false);
      return res;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCallSelected = async () => {
    if (
      !isMyTurn ||
      abilityMode.kind !== 'none' ||
      selectedCells.length !== 1 ||
      submitting
    ) {
      return;
    }
    const cell = selectedCells[0];
    if (view.roughGrid.calls[cell]) return;
    onMineSkippedBanner(false);
    const res = await dispatchGameIntent({ type: 'call', cell });
    if (res.ok) {
      setSelectedCells([]);
      setNotesOpen(false);
    }
  };

  const handleFairGridClick = async (cell: CellId) => {
    if (!isMyTurn || submitting) return;

    if (abilityMode.kind === 'submarine_relocate') {
      const livingSub = view.fairGrid.units.find(
        (u) => u.cell === cell && u.type === 'submarine' && u.alive
      );
      if (livingSub && !abilityMode.selectedSubCell) {
        setAbilityMode({ kind: 'submarine_relocate', selectedSubCell: cell });
        soundEngine.playPenScribble();
        return;
      }
      if (abilityMode.selectedSubCell === cell) {
        setAbilityMode({ kind: 'submarine_relocate', selectedSubCell: null });
        return;
      }
      if (abilityMode.selectedSubCell && fairHighlightedCells?.has(cell)) {
        const res = await dispatchGameIntent({
          type: 'submarine_relocate',
          fromCell: abilityMode.selectedSubCell,
          toCell: cell,
        });
        if (res.ok) setAbilityMode({ kind: 'none' });
      }
      return;
    }

    if (abilityMode.kind === 'place_mine' && fairHighlightedCells?.has(cell)) {
      const res = await dispatchGameIntent({ type: 'place_mine', cell });
      if (res.ok) {
        soundEngine.playPenScribble();
        setAbilityMode({ kind: 'none' });
      }
      return;
    }

    if (abilityMode.kind === 'place_decoy' && fairHighlightedCells?.has(cell)) {
      setAbilityMode({ kind: 'place_decoy', pendingCell: cell });
      soundEngine.playPenScribble();
    }
  };

  const handleConfirmDecoyType = async (fakeType: UnitType) => {
    if (abilityMode.kind !== 'place_decoy' || !abilityMode.pendingCell || submitting) return;
    const res = await dispatchGameIntent({
      type: 'place_decoy',
      cell: abilityMode.pendingCell,
      fakeType,
    });
    if (res.ok) {
      soundEngine.playPenScribble();
      setAbilityMode({ kind: 'none' });
    }
  };

  const handleConfirmScan = async () => {
    if (!isMyTurn || abilityMode.kind !== 'tank_scan' || !scanPendingTarget || submitting) return;
    const res = await dispatchGameIntent({
      type: 'tank_scan',
      axis: scanPendingTarget.axis,
      target: scanPendingTarget.target,
    });
    if (res.ok) {
      setScanPendingTarget(null);
      setAbilityMode({ kind: 'none' });
    }
  };

  // Context-sensitive instruction hint above Bottom Bar
  const contextHint = useMemo(() => {
    if (abilityMode.kind === 'tank_scan') {
      return scanPendingTarget
        ? `Confirm Tank Scan for ${
            scanPendingTarget.axis === 'row' ? `Row ${scanPendingTarget.target}` : `Column ${scanPendingTarget.target}`
          } or press Esc to cancel.`
        : 'Click a column number or a row letter to scan it. Esc to cancel.';
    }
    if (abilityMode.kind === 'submarine_relocate') {
      return abilityMode.selectedSubCell
        ? `Submarine at ${abilityMode.selectedSubCell} chosen — click a glowing green neighbour on Fair Grid (Esc to cancel).`
        : 'Click one of your living Submarines on the Fair Grid to see safe moves (Esc to cancel).';
    }
    if (abilityMode.kind === 'place_mine') {
      return 'Click any glowing green empty, uncalled cell on the Fair Grid to hide your Mine (Esc to cancel).';
    }
    if (abilityMode.kind === 'place_decoy') {
      return abilityMode.pendingCell
        ? `Pick which unit your Decoy at ${abilityMode.pendingCell} pretends to be.`
        : 'Click any glowing green cell (where it and all 8 neighbours are uncalled) on the Fair Grid (Esc to cancel).';
    }
    if (selectedCells.length > 1) {
      return `${selectedCells.length} cells selected — apply a pencil note, or click one cell to attack (Esc clears).`;
    }
    if (!isMyTurn) {
      return view.pendingMineSkip.you
        ? 'Waiting for opponent — remember your next normal turn will be skipped by a Mine.'
        : 'Waiting for the opponent — you can still click, drag, or right-click Rough Grid cells to jot notes.';
    }
    if (view.pendingMineSkip.you) {
      return 'Mine skip pending: pick an uncalled cell on the Rough Grid to attack before your skip triggers.';
    }
    const latestMyCall = view.logs.find((l) => l.kind === 'call' && l.actor === view.you);
    if (
      latestMyCall?.cell &&
      latestMyCall.injuredTypes &&
      latestMyCall.injuredTypes.length > 0 &&
      latestMyCall.turnNumber >= latestOppRelocateTurn
    ) {
      const firstLabel = UNIT_META[latestMyCall.injuredTypes[0]].label;
      return `${firstLabel} injured at ${latestMyCall.cell}! A ${firstLabel} is touching it — try its neighbours or press N for shortcuts.`;
    }
    return 'Pick any cell on the Rough Grid to attack (Shift/drag selects multiple cells for notes, right-click or N opens notes).';
  }, [abilityMode, scanPendingTarget, selectedCells.length, isMyTurn, view.pendingMineSkip.you, view.logs, view.you, latestOppRelocateTurn]);

  const latestCallEntry = view.logs.find((l) => l.kind === 'call');
  const latestCalledRough =
    latestCallEntry && latestCallEntry.actor === view.you ? latestCallEntry.cell ?? null : null;
  const latestCalledFair =
    latestCallEntry && latestCallEntry.actor !== view.you ? latestCallEntry.cell ?? null : null;

  // Derive "WHAT JUST HAPPENED" card content from latest call or active stamp
  const whatJustHappened = useMemo(() => {
    const active = roughStamp ?? fairStamp;
    if (active) {
      const tone: 'amber' | 'red' | 'cyan' =
        active.variant === 'destroyed' || active.variant === 'mine'
          ? 'red'
          : active.variant === 'scan'
            ? 'cyan'
            : 'amber';
      return { headline: active.headline.toUpperCase(), subline: active.subline, tone };
    }
    if (!latestCallEntry || !latestCallEntry.cell) return null;
    const isMe = latestCallEntry.actor === view.you;
    const cell = latestCallEntry.cell;
    if (latestCallEntry.hit === 'unit' && latestCallEntry.destroyedUnitType) {
      const label = UNIT_META[latestCallEntry.destroyedUnitType].label.toUpperCase();
      return {
        headline: `${label} DESTROYED!`,
        subline: isMe
          ? `Direct hit at ${cell}! You earned an extra turn.`
          : `Opponent destroyed your ${UNIT_META[latestCallEntry.destroyedUnitType].label} at ${cell}.`,
        tone: 'red' as const,
      };
    }
    if (latestCallEntry.hit === 'mine') {
      return {
        headline: 'MINE TRIGGERED!',
        subline: isMe ? `You hit a Mine at ${cell}. Turn skipped.` : `Opponent hit your Mine at ${cell}!`,
        tone: 'red' as const,
      };
    }
    if (latestCallEntry.hit === 'decoy') {
      return {
        headline: 'DECOY HIT!',
        subline: isMe ? `${cell} was a Decoy emitting false clues.` : `Opponent fell for your Decoy at ${cell}.`,
        tone: 'amber' as const,
      };
    }
    if (latestCallEntry.injuredTypes && latestCallEntry.injuredTypes.length > 0) {
      const first = UNIT_META[latestCallEntry.injuredTypes[0]].label;
      return {
        headline: `${first.toUpperCase()} INJURED`,
        subline: isMe
          ? `A ${first} is touching ${cell}. Try the cells around it.`
          : `Opponent called ${cell}. Your ${first} is next to it.`,
        tone: 'amber' as const,
      };
    }
    return {
      headline: 'NOTHING NEARBY',
      subline: isMe ? `${cell} is clear — no enemy units touch it.` : `Opponent called ${cell} and missed.`,
      tone: 'cyan' as const,
    };
  }, [roughStamp, fairStamp, latestCallEntry, view.you]);

  const handleRoughCellClick = (cell: CellId, shiftKey: boolean) => {
    if (abilityMode.kind === 'tank_scan') return;
    if (shiftKey || multiSelectMode) {
      setSelectedCells((prev) =>
        prev.includes(cell) ? prev.filter((c) => c !== cell) : [...prev, cell]
      );
      if (shiftKey && !multiSelectMode) setNotesOpen(true);
      return;
    }
    setSelectedCells([cell]);
    setNotesOpen(false);
  };

  const handleRoughDoubleClick = (cell: CellId) => {
    if (abilityMode.kind !== 'none') return;
    setSelectedCells([cell]);
    if (isMyTurn && !view.roughGrid.calls[cell] && !submitting) {
      void dispatchGameIntent({ type: 'call', cell });
    }
  };

  const handleRoughContextMenu = (cell: CellId, e: React.MouseEvent) => {
    e.preventDefault();
    setSelectedCells((prev) => (prev.includes(cell) ? prev : [cell]));
    setNotesOpen(true);
  };

  const uncalledSelected = selectedCells.filter((c) => !view.roughGrid.calls[c]);
  const uncalledSelectedCount = uncalledSelected.length;
  const singleSelectedCell = selectedCells.length === 1 ? selectedCells[0] : null;
  const singleSelectedNote = singleSelectedCell ? roughNotes[singleSelectedCell] : undefined;

  const toggleQuickNote = (kind: ManualNoteKind) => {
    if (uncalledSelectedCount === 0) return;
    const allHaveKind = uncalledSelected.every((c) => roughNotes[c]?.kind === kind);
    mutateNotesWithUndo((prev) =>
      allHaveKind
        ? clearNotesOnCells(prev, uncalledSelected)
        : applyNoteToCells(prev, uncalledSelected, kind, view.roughGrid.calls)
    );
    soundEngine.playPenScribble();
  };

  const quickMarkBar = (
    <div
      data-testid="quick-mark-bar"
      className="flex items-center justify-between gap-1.5 flex-wrap pb-1.5 mb-1.5 border-b border-[#25475A]/70"
    >
      <div className="flex items-center gap-1 flex-wrap">
        <button
          type="button"
          data-testid="multi-select-toggle"
          onClick={() => setMultiSelectMode((m) => !m)}
          title="Toggle multi-select mode to tap multiple cells and mark × at once"
          className={`h-7 px-2 rounded-md border inline-flex items-center gap-1 font-ui text-[11px] font-bold cursor-pointer transition-colors ${
            multiSelectMode
              ? 'border-[#3DF2A6] bg-[#3DF2A6]/20 text-[#3DF2A6]'
              : 'border-[#25475A] bg-[#17303F] text-[#7F9BAA] hover:text-[#E8F1F5]'
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Multi</span>
        </button>

        <span className="font-coord-mono text-[11px] font-bold px-2 py-1 rounded-md bg-[#0A1520] border border-[#25475A] text-[#3DF2A6] min-w-[44px] text-center">
          {selectedCells.length === 0
            ? 'MARK'
            : selectedCells.length === 1
              ? `${selectedCells[0]}:`
              : `${selectedCells.length}×:`}
        </span>

        <button
          type="button"
          data-testid="quick-mark-empty"
          disabled={uncalledSelectedCount === 0}
          title="Toggle × mark on selected uncalled cell(s)"
          onClick={() => toggleQuickNote('empty')}
          className={`h-7 px-2 rounded-md border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors ${
            singleSelectedNote?.kind === 'empty'
              ? 'border-[#3DF2A6] bg-[#3DF2A6]/15 text-[#E8F1F5]'
              : 'border-[#25475A] bg-[#17303F] text-[#E8F1F5] hover:border-[#3DF2A6]/60'
          }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          data-testid="quick-mark-maybe"
          disabled={uncalledSelectedCount === 0}
          title="Toggle ? mark on selected uncalled cell(s)"
          onClick={() => toggleQuickNote('maybe_any')}
          className={`h-7 px-2 rounded-md border font-coord-mono text-xs font-bold flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors ${
            singleSelectedNote?.kind === 'maybe_any'
              ? 'border-[#3DF2A6] bg-[#3DF2A6]/15 text-[#E8F1F5]'
              : 'border-[#25475A] bg-[#17303F] text-[#E8F1F5] hover:border-[#3DF2A6]/60'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-[1px] bg-[#25475A] mx-0.5" />

        {UNIT_TYPES.map((t) => {
          const kind = `maybe_${t}` as ManualNoteKind;
          const active = singleSelectedNote?.kind === kind;
          return (
            <button
              key={t}
              type="button"
              data-testid={`quick-mark-${t}`}
              disabled={uncalledSelectedCount === 0}
              title={`Toggle maybe ${UNIT_META[t].label}`}
              onClick={() => toggleQuickNote(kind)}
              className={`h-7 px-1.5 rounded-md border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors ${
                active
                  ? 'border-[#3DF2A6] bg-[#3DF2A6]/15'
                  : 'border-[#25475A] bg-[#17303F] hover:border-[#3DF2A6]/60'
              }`}
            >
              <UnitIcon
                type={t}
                className="w-3.5 h-3.5"
                style={{ color: UNIT_COLORS[t] }}
              />
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1">
        {undoStack.length > 0 && (
          <button
            type="button"
            onClick={handleUndo}
            title="Undo last note (Ctrl/Cmd+Z)"
            className="h-7 px-2 rounded-md border border-[#25475A] bg-[#17303F] text-[#E8F1F5] hover:border-[#3DF2A6]/60 inline-flex items-center gap-1 font-ui text-[11px] font-bold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (selectedCells.length === 0) setSelectedCells(['A1']);
            setNotesOpen((o) => !o);
          }}
          title="Open full notes & neighbor shortcuts (N)"
          className="h-7 px-2 rounded-md border border-[#25475A] bg-[#17303F] text-[#FFB547] hover:border-[#FFB547]/60 inline-flex items-center gap-1 font-ui text-[11px] font-bold cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          <span className="hidden sm:inline">Shortcuts</span>
        </button>
      </div>
    </div>
  );

  const enemyLegendFooter = (
    <div>
      {quickMarkBar}
      <div className="hidden md:flex items-center justify-between gap-3 flex-wrap text-xs font-ui text-[#7F9BAA]">
        <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
          <span className="font-coord-mono text-[10px] uppercase tracking-[0.14em] text-[#7F9BAA]">
            LEGEND
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#17303F] border border-[#25475A] inline-flex items-center justify-center text-[10px] font-bold">
              ×
            </span>
            Nothing nearby
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#17303F] border border-[#25475A] relative inline-flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#F5C84C]" />
              <span className="w-1 h-1 rounded-full bg-[#FF4D5E] absolute top-0.5 right-0.5" />
            </span>
            Unit type is next to it
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#FF4D5E]/15 border border-[#FF4D5E] inline-flex items-center justify-center">
              <span className="w-2 h-2 rounded-full border border-[#FF4D5E]" />
            </span>
            Destroyed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#17303F] border border-dashed border-[#7F9BAA]/60 inline-flex items-center justify-center font-coord-mono text-[10px]">
              ?
            </span>
            Your note
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      animate={shakeScreen ? { x: [0, -7, 7, -5, 5, -2, 2, 0] } : { x: 0 }}
      transition={{ duration: 0.4 }}
      className="relative h-full min-h-0 flex flex-col overflow-hidden tactical-bg"
    >
      {/* Brief center-screen "Your turn!" flash toast */}
      <AnimatePresence>
        {yourTurnFlash && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
          >
            <div className="px-7 py-3 rounded-2xl border-2 border-[#3DF2A6] bg-[#112230]/95 shadow-[0_0_32px_rgba(61,242,166,0.4)] font-display text-4xl tracking-[0.08em] text-[#3DF2A6]">
              YOUR TURN
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE (<768px): Compact Roster + Enemy Waters / Your Fleet Tabs */}
      <div className="md:hidden px-3 pt-2 pb-1 space-y-2 shrink-0">
        <div className="flex items-center justify-center overflow-x-auto">
          <Roster
            yourRoster={view.yourRoster}
            opponentRoster={view.opponentRoster}
            layout="compact"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#112230] border border-[#25475A]">
          <button
            type="button"
            onClick={() => setMobileTab('enemy')}
            className={`py-1.5 rounded-lg font-ui text-xs font-bold uppercase tracking-[0.12em] transition-all cursor-pointer ${
              mobileTab === 'enemy'
                ? 'bg-[#FFB547]/15 border border-[#FFB547] text-[#FFB547]'
                : 'text-[#7F9BAA] border border-transparent'
            }`}
          >
            ENEMY WATERS
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('fleet')}
            className={`py-1.5 rounded-lg font-ui text-xs font-bold uppercase tracking-[0.12em] transition-all cursor-pointer ${
              mobileTab === 'fleet'
                ? 'bg-[#4CC9F0]/15 border border-[#4CC9F0] text-[#4CC9F0]'
                : 'text-[#7F9BAA] border border-transparent'
            }`}
          >
            YOUR FLEET
          </button>
        </div>
      </div>

      {/* MAIN AREA: Desktop 3-column (4a / 4b) OR Mobile active tab + bottom Call Log bar */}
      <div className="flex-1 min-h-0 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-1.5 flex flex-col md:flex-row gap-2 md:gap-3 items-stretch overflow-hidden">
        {/* ENEMY WATERS (Desktop always visible; Mobile when mobileTab === 'enemy') */}
        <div
          className={`relative min-w-0 min-h-0 flex-col ${
            mobileTab === 'enemy' ? 'flex flex-1' : 'hidden md:flex'
          } ${callLogCollapsed ? 'md:flex-[1.35]' : 'md:flex-[1.2]'}`}
        >
          {/* Tank Scan confirmation & active scan badges */}
          {(abilityMode.kind === 'tank_scan' || activeScans.length > 0) && (
            <div className="mb-1.5 flex items-center gap-2 flex-wrap shrink-0">
              {abilityMode.kind === 'tank_scan' && (
                <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#B8E04A]/15 border border-[#B8E04A] text-xs font-ui">
                  <span className="font-bold text-[#B8E04A]">
                    {scanPendingTarget
                      ? `Scan ${scanPendingTarget.axis === 'row' ? `Row ${scanPendingTarget.target}` : `Col ${scanPendingTarget.target}`}?`
                      : 'Click a row letter (A–J) or column number (1–12) to scan'}
                  </span>
                  {scanPendingTarget && (
                    <Button size="sm" variant="primary" onClick={handleConfirmScan}>
                      Confirm Scan
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setScanPendingTarget(null);
                      setAbilityMode({ kind: 'none' });
                    }}
                    className="text-[#7F9BAA] hover:text-[#E8F1F5] font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {activeScans.map((sc) => (
                <span
                  key={sc.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#112230] border border-[#B8E04A]/60 text-xs font-ui text-[#E8F1F5]"
                >
                  <span>
                    {sc.axis === 'row' ? `Row ${sc.target}` : `Col ${sc.target}`}:{' '}
                    <strong className={sc.detected ? 'text-[#FFB547]' : 'text-[#7F9BAA]'}>
                      {sc.detected ? 'Something here' : 'Nothing'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveScans((prev) => prev.filter((item) => item.id !== sc.id))
                    }
                    className="text-[#7F9BAA] hover:text-[#E8F1F5] cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <Grid
            title="ENEMY WATERS"
            titleColor="amber"
            subtitle="Where you attack"
            mode="rough"
            activeGlow={isMyTurn}
            calls={view.roughGrid.calls}
            roughNotes={roughNotes}
            latestOppRelocateTurn={latestOppRelocateTurn}
            selectedCells={selectedCells}
            scanHighlight={scanPendingTarget}
            isScanMode={abilityMode.kind === 'tank_scan'}
            onHeaderClick={(axis, target, shiftKey) => {
              if (abilityMode.kind === 'tank_scan') {
                setScanPendingTarget({ axis, target });
                return;
              }
              if (shiftKey) {
                const cells =
                  axis === 'row'
                    ? getRowCells(target as RowLetter)
                    : getColCells(target as ColNumber);
                setSelectedCells(cells);
                setNotesOpen(true);
              }
            }}
            onCellClick={handleRoughCellClick}
            onCellDoubleClick={handleRoughDoubleClick}
            onCellContextMenu={handleRoughContextMenu}
            onDragSelectCells={(cells) => {
              if (abilityMode.kind === 'tank_scan') return;
              setSelectedCells(cells);
            }}
            lastCalledCell={latestCalledRough}
            enablePinchZoom
            footer={enemyLegendFooter}
            className="flex-1 min-h-0"
          />

          {/* Floating Notes Popover */}
          <div className="absolute top-12 right-3 z-30">
            <NotesPopover
              open={notesOpen && abilityMode.kind !== 'tank_scan'}
              selectedCells={selectedCells}
              calls={view.roughGrid.calls}
              notes={roughNotes}
              latestOppRelocateTurn={latestOppRelocateTurn}
              canUndo={undoStack.length > 0}
              onApplyNote={(kind: ManualNoteKind) => {
                mutateNotesWithUndo((prev) =>
                  applyNoteToCells(prev, selectedCells, kind, view.roughGrid.calls)
                );
                soundEngine.playPenScribble();
              }}
              onClearNotes={() => {
                mutateNotesWithUndo((prev) => clearNotesOnCells(prev, selectedCells));
                soundEngine.playPenScribble();
              }}
              onUndo={handleUndo}
              onShortcutNothing={(centerCell) => {
                mutateNotesWithUndo(
                  (prev) => applyNothingNeighborsShortcut(prev, centerCell, view.roughGrid.calls).next
                );
                soundEngine.playPenScribble();
              }}
              onShortcutInjured={(centerCell, unitType) => {
                mutateNotesWithUndo(
                  (prev) =>
                    applyInjuredNeighborsShortcut(prev, centerCell, unitType, view.roughGrid.calls).next
                );
                soundEngine.playPenScribble();
              }}
              onClose={() => setNotesOpen(false)}
            />
          </div>
        </div>

        {/* MIDDLE COLUMN: YOUR FLEET + WHAT JUST HAPPENED (Desktop always; Mobile when mobileTab === 'fleet') */}
        <div
          className={`relative min-w-0 min-h-0 flex-col gap-2.5 ${
            mobileTab === 'fleet' ? 'flex flex-1' : 'hidden md:flex'
          } ${callLogCollapsed ? 'md:flex-[0.95]' : 'md:flex-[0.88]'}`}
        >
          <Grid
            title="YOUR FLEET"
            titleColor="cyan"
            subtitle="Where they attack"
            mode="fair"
            activeGlow={!isMyTurn}
            units={view.fairGrid.units}
            mine={view.fairGrid.mine}
            decoy={view.fairGrid.decoy}
            calls={view.fairGrid.incomingCalls}
            selectedCells={
              abilityMode.kind === 'submarine_relocate' && abilityMode.selectedSubCell
                ? [abilityMode.selectedSubCell]
                : abilityMode.kind === 'place_decoy' && abilityMode.pendingCell
                  ? [abilityMode.pendingCell]
                  : []
            }
            highlightedCells={fairHighlightedCells}
            dimInvalidCells={
              abilityMode.kind === 'submarine_relocate' ||
              abilityMode.kind === 'place_mine' ||
              abilityMode.kind === 'place_decoy'
            }
            onCellClick={(cell) => handleFairGridClick(cell)}
            lastCalledCell={latestCalledFair}
            enablePinchZoom
            className="flex-1 min-h-0"
          />

          {/* WHAT JUST HAPPENED */}
          <Panel className="p-3 sm:p-3.5 shrink-0 space-y-2">
            <div className="font-ui text-[11px] font-bold uppercase tracking-[0.16em] text-[#7F9BAA]">
              WHAT JUST HAPPENED
            </div>
            {whatJustHappened ? (
              <div className="space-y-1.5">
                <div>
                  <Stamp
                    text={whatJustHappened.headline}
                    tone={whatJustHappened.tone}
                    size="sm"
                  />
                </div>
                <p className="font-ui text-xs sm:text-sm font-medium text-[#E8F1F5]/90 leading-snug">
                  {whatJustHappened.subline}
                </p>
              </div>
            ) : (
              <p className="font-ui text-xs text-[#7F9BAA]">
                Match started. Pick a cell on Enemy Waters to make the first call.
              </p>
            )}
          </Panel>

          {/* Decoy Unit-Type Popover */}
          {abilityMode.kind === 'place_decoy' && abilityMode.pendingCell && (
            <div
              data-testid="decoy-popover"
              role="dialog"
              aria-label="Choose decoy disguise"
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 rounded-2xl p-4 backdrop-blur-[2px]"
            >
              <Panel glow="amber" className="p-4 max-w-xs w-full space-y-3">
                <div className="space-y-0.5">
                  <div className="font-display text-2xl tracking-wider text-[#FFB547] leading-none">
                    DECOY AT {abilityMode.pendingCell}
                  </div>
                  <p className="font-ui text-xs text-[#7F9BAA]">
                    Which unit type should this Decoy pretend to be?
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {UNIT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      data-testid={`decoy-choose-${t}`}
                      disabled={submitting}
                      onClick={() => handleConfirmDecoyType(t)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#25475A] bg-[#17303F] font-ui text-sm font-bold text-[#E8F1F5] cursor-pointer hover:border-[#FFB547]"
                    >
                      <UnitIcon
                        type={t}
                        className="w-4 h-4 shrink-0"
                        style={{ color: UNIT_COLORS[t] }}
                      />
                      <span>{UNIT_META[t].label}</span>
                    </button>
                  ))}
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => setAbilityMode({ kind: 'place_decoy', pendingCell: null })}
                >
                  Pick a different cell
                </Button>
              </Panel>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (Desktop) / BOTTOM BAR (Mobile): Collapsible Call Log */}
        <CallLogMargin
          logs={view.logs}
          you={view.you}
          collapsed={callLogCollapsed}
          onToggleCollapse={handleToggleCallLog}
        />
      </div>

      {/* BOTTOM ACTION BAR */}
      <ActionBar
        view={view}
        isMyTurn={isMyTurn}
        selectedCells={selectedCells}
        notesOpen={notesOpen}
        abilityMode={abilityMode}
        submitting={submitting}
        contextHint={contextHint}
        onCallSelected={handleCallSelected}
        onToggleNotes={() => {
          if (selectedCells.length === 0) {
            setSelectedCells(['A1']);
            setNotesOpen(true);
          } else {
            setNotesOpen((o) => !o);
          }
        }}
        onChangeAbilityMode={setAbilityMode}
      />
    </motion.div>
  );
}
