import {
  ALL_CELLS,
  getAdjacentCells,
  getColCells,
  getRowCells,
  parseCellId,
} from './coords.js';
import { randomizePlacements } from './rules.js';
import {
  COLS,
  ROWS,
  UNIT_TYPES,
  type BotDifficulty,
  type CellId,
  type ClientGameView,
  type ColNumber,
  type GameIntent,
  type RowLetter,
  type UnitPlacementInput,
  type UnitType,
} from './types.js';

/**
 * Pure hidden-information Bot AI.
 * Operates strictly on `ClientGameView` so it never reads opponent secret cells.
 */
export function chooseBotPlacements(
  difficulty: BotDifficulty = 'medium',
  rng: () => number = Math.random
): UnitPlacementInput[] {
  if (difficulty !== 'hard') {
    return randomizePlacements(rng);
  }

  // Hard bot avoids clustering its 8 units
  const pool = [...ALL_CELLS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const chosen: CellId[] = [];
  for (const candidate of pool) {
    if (chosen.length === 8) break;
    const parsed = parseCellId(candidate);
    if (!parsed) continue;
    const { rowIndex, col } = parsed;
    const tooClose = chosen.some((c) => {
      const p = parseCellId(c);
      return p ? Math.abs(p.rowIndex - rowIndex) <= 1 && Math.abs(p.col - col) <= 1 : false;
    });
    if (!tooClose) chosen.push(candidate);
  }

  for (const candidate of pool) {
    if (chosen.length === 8) break;
    if (!chosen.includes(candidate)) chosen.push(candidate);
  }

  const placements: UnitPlacementInput[] = [];
  let cursor = 0;
  for (const unitType of UNIT_TYPES) {
    for (let k = 0; k < 2; k++) {
      placements.push({ type: unitType, cell: chosen[cursor++] });
    }
  }
  return placements;
}

export function chooseBotIntent(
  view: ClientGameView,
  difficulty: BotDifficulty = view.botDifficulty ?? 'medium',
  rng: () => number = Math.random
): GameIntent {
  const uncalled = ALL_CELLS.filter((c) => !view.roughGrid.calls[c]);
  if (uncalled.length === 0) {
    throw new Error('No uncalled cells left for bot.');
  }

  if (difficulty === 'easy') {
    return chooseEasyIntent(view, uncalled, rng);
  }

  if (difficulty === 'medium') {
    return chooseMediumIntent(view, uncalled, rng);
  }

  return chooseHardIntent(view, uncalled, rng);
}

function chooseEasyIntent(
  view: ClientGameView,
  uncalled: CellId[],
  rng: () => number
): GameIntent {
  // Easy: never uses mines, decoys, or scans; follows an injured clue ~20% of the time
  const hotCells: CellId[] = [];
  for (const call of Object.values(view.roughGrid.calls)) {
    if (Object.keys(call.injuredCounts).length > 0) {
      for (const n of getAdjacentCells(call.cell)) {
        if (!view.roughGrid.calls[n]) hotCells.push(n);
      }
    }
  }
  if (hotCells.length > 0 && rng() < 0.2) {
    return { type: 'call', cell: hotCells[Math.floor(rng() * hotCells.length)] };
  }
  return { type: 'call', cell: uncalled[Math.floor(rng() * uncalled.length)] };
}

function chooseMediumIntent(
  view: ClientGameView,
  uncalled: CellId[],
  rng: () => number
): GameIntent {
  // Medium: occasionally uses scans or mines when available
  if (view.turnNumber >= 2) {
    if (view.yourAbilities.tankScan.canUseNow && rng() < 0.18) {
      return chooseRandomTankScan(view, rng);
    }
    if (view.yourAbilities.mine.canUseNow && rng() < 0.18) {
      const mineIntent = maybeChooseMine(view, false, rng);
      if (mineIntent) return mineIntent;
    }
  }

  // After an injured result, call neighbouring uncalled cells until unit is destroyed
  const aliveTypes = new Set<UnitType>(
    view.opponentRoster.filter((r) => r.alive > 0).map((r) => r.type)
  );
  const injuredNeighbors: CellId[] = [];
  for (const call of Object.values(view.roughGrid.calls)) {
    const activeInjured = (Object.keys(call.injuredCounts) as UnitType[]).filter((t) =>
      aliveTypes.has(t)
    );
    if (activeInjured.length === 0) continue;
    for (const n of getAdjacentCells(call.cell)) {
      if (!view.roughGrid.calls[n]) {
        injuredNeighbors.push(n);
      }
    }
  }

  if (injuredNeighbors.length > 0) {
    return {
      type: 'call',
      cell: injuredNeighbors[Math.floor(rng() * injuredNeighbors.length)],
    };
  }

  return { type: 'call', cell: uncalled[Math.floor(rng() * uncalled.length)] };
}

function chooseHardIntent(
  view: ClientGameView,
  uncalled: CellId[],
  rng: () => number
): GameIntent {
  const { scores, eliminated, candidates } = analyzeHardBoard(view, uncalled);

  // Hard uses Tank Scan when it splits remaining candidates well
  if (
    view.yourAbilities.tankScan.canUseNow &&
    candidates.length >= 12 &&
    rng() < 0.45
  ) {
    const scanIntent = chooseSplittingTankScan(view, candidates, rng);
    if (scanIntent) return scanIntent;
  }

  // Hard places mines and decoys with logic early-to-mid game
  if (view.turnNumber >= 2 && view.turnNumber <= 14) {
    if (view.yourAbilities.mine.canUseNow && rng() < 0.25) {
      const mineIntent = maybeChooseMine(view, true, rng);
      if (mineIntent) return mineIntent;
    }
    if (view.yourAbilities.decoy.canUseNow && rng() < 0.2) {
      const decoyIntent = maybeChooseDecoy(view, rng);
      if (decoyIntent) return decoyIntent;
    }
  }

  // Pick uncalled cell with highest probability score
  let bestScore = -Infinity;
  let topCandidates: CellId[] = [];
  const pool = candidates.length > 0 ? candidates : uncalled;

  for (const cell of pool) {
    const s = scores.get(cell) ?? 1;
    if (s > bestScore + 0.05) {
      bestScore = s;
      topCandidates = [cell];
    } else if (Math.abs(s - bestScore) <= 0.05) {
      topCandidates.push(cell);
    }
  }

  // If pool had only eliminated cells, fallback to all uncalled
  if (topCandidates.length === 0) {
    for (const cell of uncalled) {
      if (!eliminated.has(cell)) topCandidates.push(cell);
    }
  }
  if (topCandidates.length === 0) topCandidates = uncalled;

  return {
    type: 'call',
    cell: topCandidates[Math.floor(rng() * topCandidates.length)],
  };
}

function analyzeHardBoard(
  view: ClientGameView,
  uncalled: CellId[]
): {
  scores: Map<CellId, number>;
  eliminated: Set<CellId>;
  candidates: CellId[];
} {
  const eliminated = new Set<CellId>();
  const scores = new Map<CellId, number>();
  for (const c of uncalled) scores.set(c, 1);

  const aliveTypes = new Set<UnitType>(
    view.opponentRoster.filter((r) => r.alive > 0).map((r) => r.type)
  );

  // 1. Eliminate neighbors of "Nothing" / zero-injured calls (never real unit there)
  for (const call of Object.values(view.roughGrid.calls)) {
    if (Object.keys(call.injuredCounts).length === 0) {
      for (const n of getAdjacentCells(call.cell)) {
        eliminated.add(n);
      }
    }
  }

  // 2. Apply Tank Scan results (Nothing here eliminates entire row/col)
  for (const log of view.logs) {
    if (
      log.kind === 'tank_scan' &&
      log.actor === view.you &&
      log.scanAxis &&
      log.scanTarget !== undefined
    ) {
      const line =
        log.scanAxis === 'row'
          ? getRowCells(log.scanTarget as RowLetter)
          : getColCells(log.scanTarget as ColNumber);
      if (!log.scanDetected) {
        for (const cell of line) eliminated.add(cell);
      } else {
        const lineCandidates = line.filter((c) => scores.has(c) && !eliminated.has(c));
        const boost = lineCandidates.length > 0 ? 30 / lineCandidates.length : 0;
        for (const c of lineCandidates) {
          scores.set(c, (scores.get(c) ?? 1) + boost);
        }
      }
    }
  }

  // 3. Apply injured clues using remaining non-eliminated uncalled neighbors
  for (const call of Object.values(view.roughGrid.calls)) {
    let totalRelevant = 0;
    for (const [t, count] of Object.entries(call.injuredCounts) as [UnitType, number][]) {
      if (aliveTypes.has(t) && count > 0) totalRelevant += count;
    }
    if (totalRelevant === 0) continue;

    const possibleNeighbors = getAdjacentCells(call.cell).filter(
      (n) => !view.roughGrid.calls[n] && !eliminated.has(n)
    );
    if (possibleNeighbors.length === 0) continue;

    const perNeighborProb = (100 * totalRelevant) / possibleNeighbors.length;
    for (const n of possibleNeighbors) {
      scores.set(n, (scores.get(n) ?? 1) + perNeighborProb);
    }
  }

  // 4. For cells with no injured boost yet, prefer cells further from cleared areas
  //    (spread out search to maximize information gain)
  for (const c of uncalled) {
    if (eliminated.has(c)) {
      scores.set(c, 0);
      continue;
    }
    const base = scores.get(c) ?? 1;
    if (base <= 1.5) {
      const adjUncalled = getAdjacentCells(c).filter(
        (n) => !view.roughGrid.calls[n] && !eliminated.has(n)
      ).length;
      scores.set(c, 1 + adjUncalled * 0.35);
    }
  }

  const candidates = uncalled.filter((c) => !eliminated.has(c));
  return { scores, eliminated, candidates };
}

function chooseSplittingTankScan(
  view: ClientGameView,
  candidates: CellId[],
  rng: () => number
): GameIntent | null {
  const candidateSet = new Set(candidates);
  const scannedRows = new Set<RowLetter>();
  const scannedCols = new Set<ColNumber>();
  for (const log of view.logs) {
    if (log.kind === 'tank_scan' && log.actor === view.you && log.scanTarget !== undefined) {
      if (log.scanAxis === 'row') scannedRows.add(log.scanTarget as RowLetter);
      else if (log.scanAxis === 'col') scannedCols.add(log.scanTarget as ColNumber);
    }
  }

  const targetCount = candidates.length * 0.45;
  let bestScore = Infinity;
  let bestOptions: { axis: 'row' | 'col'; target: RowLetter | ColNumber }[] = [];

  for (const r of ROWS) {
    if (scannedRows.has(r)) continue;
    const inLine = getRowCells(r).filter((c) => candidateSet.has(c)).length;
    if (inLine === 0) continue;
    const diff = Math.abs(inLine - targetCount);
    if (diff < bestScore - 0.5) {
      bestScore = diff;
      bestOptions = [{ axis: 'row', target: r }];
    } else if (Math.abs(diff - bestScore) <= 0.5) {
      bestOptions.push({ axis: 'row', target: r });
    }
  }
  for (const c of COLS) {
    if (scannedCols.has(c)) continue;
    const inLine = getColCells(c).filter((cell) => candidateSet.has(cell)).length;
    if (inLine === 0) continue;
    const diff = Math.abs(inLine - targetCount);
    if (diff < bestScore - 0.5) {
      bestScore = diff;
      bestOptions = [{ axis: 'col', target: c }];
    } else if (Math.abs(diff - bestScore) <= 0.5) {
      bestOptions.push({ axis: 'col', target: c });
    }
  }

  if (bestOptions.length === 0) return null;
  const pick = bestOptions[Math.floor(rng() * bestOptions.length)];
  return { type: 'tank_scan', axis: pick.axis, target: pick.target };
}

function chooseRandomTankScan(view: ClientGameView, rng: () => number): GameIntent {
  const scannedRows = new Set<RowLetter>();
  const scannedCols = new Set<ColNumber>();
  for (const log of view.logs) {
    if (log.kind === 'tank_scan' && log.actor === view.you && log.scanTarget !== undefined) {
      if (log.scanAxis === 'row') scannedRows.add(log.scanTarget as RowLetter);
      else if (log.scanAxis === 'col') scannedCols.add(log.scanTarget as ColNumber);
    }
  }
  const options: { axis: 'row' | 'col'; target: RowLetter | ColNumber }[] = [];
  for (const r of ROWS) if (!scannedRows.has(r)) options.push({ axis: 'row', target: r });
  for (const c of COLS) if (!scannedCols.has(c)) options.push({ axis: 'col', target: c });
  const pick = options[Math.floor(rng() * options.length)] ?? {
    axis: 'row' as const,
    target: 'E' as RowLetter,
  };
  return { type: 'tank_scan', axis: pick.axis, target: pick.target };
}

function maybeChooseMine(
  view: ClientGameView,
  smart: boolean,
  rng: () => number
): GameIntent | null {
  const occupied = new Set<string>();
  for (const u of view.fairGrid.units) occupied.add(u.cell);
  for (const m of view.fairGrid.mines) if (m.active) occupied.add(m.cell);
  for (const d of view.fairGrid.decoys) if (d.active) occupied.add(d.cell);

  const valid = ALL_CELLS.filter((c) => !occupied.has(c) && !view.fairGrid.incomingCalls[c]);
  if (valid.length === 0) return null;

  if (smart) {
    // Hard prefers central cells or cells adjacent to opponent's injured probes
    const hot = valid.filter((c) => {
      const parsed = parseCellId(c);
      if (!parsed) return false;
      const { rowIndex, col } = parsed;
      const central = rowIndex >= 2 && rowIndex <= 7 && col >= 3 && col <= 10;
      const nearProbe = getAdjacentCells(c).some(
        (n) => Object.keys(view.fairGrid.incomingCalls[n]?.injuredCounts ?? {}).length > 0
      );
      return nearProbe || central;
    });
    const pool = hot.length > 0 ? hot : valid;
    return { type: 'place_mine', cell: pool[Math.floor(rng() * pool.length)] };
  }

  return { type: 'place_mine', cell: valid[Math.floor(rng() * valid.length)] };
}

function maybeChooseDecoy(view: ClientGameView, rng: () => number): GameIntent | null {
  const occupied = new Set<string>();
  for (const u of view.fairGrid.units) occupied.add(u.cell);
  for (const m of view.fairGrid.mines) if (m.active) occupied.add(m.cell);
  for (const d of view.fairGrid.decoys) if (d.active) occupied.add(d.cell);

  const valid = ALL_CELLS.filter((c) => {
    if (occupied.has(c) || view.fairGrid.incomingCalls[c]) return false;
    return getAdjacentCells(c).every((n) => !view.fairGrid.incomingCalls[n]);
  });
  if (valid.length === 0) return null;

  // Prefer placing decoy away from own real units so it draws fire to empty area
  const awayFromUnits = valid.filter((c) =>
    getAdjacentCells(c).every((n) => !view.fairGrid.units.some((u) => u.cell === n))
  );
  const pool = awayFromUnits.length > 0 ? awayFromUnits : valid;

  const aliveOwnTypes = UNIT_TYPES.filter((t) =>
    view.yourRoster.some((u) => u.type === t && u.alive)
  );
  const fakePool = aliveOwnTypes.length > 0 ? aliveOwnTypes : [...UNIT_TYPES];
  const fakeType = fakePool[Math.floor(rng() * fakePool.length)];
  const cell = pool[Math.floor(rng() * pool.length)];
  return { type: 'place_decoy', cell, fakeType };
}
