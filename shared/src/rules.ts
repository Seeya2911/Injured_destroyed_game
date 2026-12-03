import {
  ALL_CELLS,
  getAdjacentCells,
  getColCells,
  getRowCells,
  isValidCell,
  isValidColNumber,
  isValidRowLetter,
} from './coords.js';
import {
  ADVANCED_DEFAULT_LIMITS,
  CLASSIC_LIMITS,
  TOTAL_UNITS_PER_PLAYER,
  UNIT_META,
  UNIT_ROSTER_COUNTS,
  UNIT_TYPES,
  type BoardUnit,
  type BotDifficulty,
  type CalledCellRecord,
  type ClientAbilityAvailability,
  type ClientGameView,
  type ColNumber,
  type GameIntent,
  type GameState,
  type InjuredCounts,
  type PlayerIndex,
  type PlayerState,
  type PublicLogEntry,
  type ReplayBoardSnapshot,
  type ReplayFrame,
  type RoomLimits,
  type RoomSettings,
  type RowLetter,
  type RuleResult,
  type UnitPlacementInput,
  type UnitType,
  type UnitTypeRosterSummary,
  type CellId,
} from './types.js';

export function oppositePlayer(index: PlayerIndex): PlayerIndex {
  return index === 0 ? 1 : 0;
}

export function createEmptyPlayerState(
  index: PlayerIndex,
  connected = true,
  limits: RoomLimits = CLASSIC_LIMITS
): PlayerState {
  return {
    index,
    connected,
    ready: false,
    wantsRematch: false,
    units: [],
    mines: [],
    decoys: [],
    calledOpponentCells: {},
    abilityCounts: {
      minesLeft: limits.mines,
      decoysLeft: limits.decoys,
      scansLeft: limits.scans,
    },
    pendingMineSkip: false,
  };
}

export function validateRoomSettings(
  input?: Partial<RoomSettings>
): { ok: true; settings: RoomSettings } | { ok: false; error: string } {
  const ruleset = input?.ruleset === 'advanced' ? 'advanced' : 'classic';
  const turnTimerSeconds: 0 | 30 = input?.turnTimerSeconds === 30 ? 30 : 0;

  if (ruleset === 'classic') {
    return {
      ok: true,
      settings: {
        ruleset: 'classic',
        limits: { ...CLASSIC_LIMITS },
        turnTimerSeconds,
      },
    };
  }

  const rawLimits = input?.limits;
  const mines = rawLimits?.mines ?? ADVANCED_DEFAULT_LIMITS.mines;
  const decoys = rawLimits?.decoys ?? ADVANCED_DEFAULT_LIMITS.decoys;
  const scans = rawLimits?.scans ?? ADVANCED_DEFAULT_LIMITS.scans;

  if (!Number.isInteger(mines) || mines < 0 || mines > 5) {
    return { ok: false, error: 'Mines limit must be an integer between 0 and 5.' };
  }
  if (!Number.isInteger(decoys) || decoys < 0 || decoys > 3) {
    return { ok: false, error: 'Decoys limit must be an integer between 0 and 3.' };
  }
  if (!Number.isInteger(scans) || scans < 0 || scans > 3) {
    return { ok: false, error: 'Tank scans limit must be an integer between 0 and 3.' };
  }

  return {
    ok: true,
    settings: {
      ruleset: 'advanced',
      limits: { mines, decoys, scans },
      turnTimerSeconds,
    },
  };
}

export function sanitizeRoomSettings(input?: Partial<RoomSettings>): RoomSettings {
  const ruleset = input?.ruleset === 'advanced' ? 'advanced' : 'classic';
  const turnTimerSeconds: 0 | 30 = input?.turnTimerSeconds === 30 ? 30 : 0;
  if (ruleset === 'classic') {
    return {
      ruleset: 'classic',
      limits: { ...CLASSIC_LIMITS },
      turnTimerSeconds,
    };
  }
  const clamp = (val: unknown, fallback: number, max: number) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
    return Math.max(0, Math.min(max, n));
  };
  return {
    ruleset: 'advanced',
    limits: {
      mines: clamp(input?.limits?.mines, ADVANCED_DEFAULT_LIMITS.mines, 5),
      decoys: clamp(input?.limits?.decoys, ADVANCED_DEFAULT_LIMITS.decoys, 3),
      scans: clamp(input?.limits?.scans, ADVANCED_DEFAULT_LIMITS.scans, 3),
    },
    turnTimerSeconds,
  };
}

export function normalizeBotDifficulty(raw?: string): BotDifficulty {
  if (raw === 'easy' || raw === 'casual') return 'easy';
  if (raw === 'hard' || raw === 'tactical') return 'hard';
  return 'medium';
}

export function createInitialGameState(
  roomCode: string,
  settings?: Partial<RoomSettings>,
  startingPlayer: PlayerIndex = 0,
  options?: { isBotMatch?: boolean; botDifficulty?: BotDifficulty }
): GameState {
  const sanitized = sanitizeRoomSettings(settings);
  const isBotMatch = Boolean(options?.isBotMatch);
  return {
    roomCode,
    gameNumber: 1,
    phase: 'lobby',
    settings: sanitized,
    isBotMatch,
    countsForRecord: !isBotMatch,
    botDifficulty: normalizeBotDifficulty(options?.botDifficulty),
    players: [createEmptyPlayerState(0, true, sanitized.limits), null],
    currentTurn: startingPlayer,
    startingPlayer,
    isExtraTurn: false,
    mineBonusTurnFor: null,
    turnNumber: 1,
    winner: null,
    turnDeadline: null,
    logs: [],
    replayInitialBoards: null,
    replayFrames: [],
  };
}

export function joinSecondPlayer(state: GameState): GameState {
  if (state.players[1] !== null) return state;
  const next = cloneState(state);
  next.players[1] = createEmptyPlayerState(1, true, next.settings.limits);
  next.phase = 'setup';
  return next;
}

export function validatePlacements(
  placements: UnitPlacementInput[]
): { ok: true; units: BoardUnit[] } | { ok: false; error: string } {
  if (!Array.isArray(placements) || placements.length !== TOTAL_UNITS_PER_PLAYER) {
    return { ok: false, error: `You must place exactly ${TOTAL_UNITS_PER_PLAYER} units.` };
  }

  const seenCells = new Set<string>();
  const counts: Record<UnitType, number> = {
    submarine: 0,
    tank: 0,
    firefighter: 0,
    army: 0,
  };
  const units: BoardUnit[] = [];

  for (const item of placements) {
    if (!item || !UNIT_TYPES.includes(item.type)) {
      return { ok: false, error: 'Invalid unit type in placement.' };
    }
    if (typeof item.cell !== 'string' || !isValidCell(item.cell)) {
      return { ok: false, error: `Invalid cell coordinate: ${String(item?.cell)}.` };
    }
    if (seenCells.has(item.cell)) {
      return { ok: false, error: `Duplicate placement at cell ${item.cell}.` };
    }
    seenCells.add(item.cell);
    counts[item.type] += 1;
    units.push({
      id: `${item.type}-${counts[item.type]}`,
      type: item.type,
      cell: item.cell,
      alive: true,
    });
  }

  for (const unitType of UNIT_TYPES) {
    if (counts[unitType] !== UNIT_ROSTER_COUNTS[unitType]) {
      return {
        ok: false,
        error: `Expected ${UNIT_ROSTER_COUNTS[unitType]} ${UNIT_META[unitType].pluralLabel}, got ${counts[unitType]}.`,
      };
    }
  }

  return { ok: true, units };
}

export function randomizePlacements(rng: () => number = Math.random): UnitPlacementInput[] {
  const pool = [...ALL_CELLS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const placements: UnitPlacementInput[] = [];
  let cursor = 0;
  for (const unitType of UNIT_TYPES) {
    for (let k = 0; k < UNIT_ROSTER_COUNTS[unitType]; k++) {
      placements.push({ type: unitType, cell: pool[cursor++] });
    }
  }
  return placements;
}

export function placeUnits(
  state: GameState,
  playerIndex: PlayerIndex,
  placements: UnitPlacementInput[]
): RuleResult {
  if (state.phase !== 'lobby' && state.phase !== 'setup') {
    return { ok: false, error: 'Units can only be placed during setup.' };
  }
  const player = state.players[playerIndex];
  if (!player) {
    return { ok: false, error: 'Player slot is empty.' };
  }
  if (player.ready) {
    return { ok: false, error: 'Unready first before changing unit positions.' };
  }

  const validated = validatePlacements(placements);
  if (!validated.ok) return validated;

  const next = cloneState(state);
  next.players[playerIndex]!.units = validated.units;
  return { ok: true, state: next };
}

export function setPlayerReady(
  state: GameState,
  playerIndex: PlayerIndex,
  ready: boolean,
  now = Date.now()
): RuleResult {
  if (state.phase !== 'lobby' && state.phase !== 'setup') {
    return { ok: false, error: 'Ready state can only be changed during setup.' };
  }
  const player = state.players[playerIndex];
  if (!player) {
    return { ok: false, error: 'Player slot is empty.' };
  }
  if (ready && player.units.length !== TOTAL_UNITS_PER_PLAYER) {
    return { ok: false, error: 'Place all 8 units before readying up.' };
  }

  const next = cloneState(state);
  next.players[playerIndex]!.ready = ready;

  const p0 = next.players[0];
  const p1 = next.players[1];
  if (p0 && p1 && p0.ready && p1.ready) {
    next.phase = 'playing';
    next.currentTurn = next.startingPlayer;
    next.isExtraTurn = false;
    next.turnNumber = 1;
    next.turnDeadline = next.settings.turnTimerSeconds > 0 ? now + next.settings.turnTimerSeconds * 1000 : null;
    next.replayInitialBoards = [snapshotBoard(p0, {}), snapshotBoard(p1, {})];
    next.replayFrames = [];
  }

  return { ok: true, state: next };
}

export function isCellOccupiedByPlayer(player: PlayerState, cell: CellId): boolean {
  if (player.units.some((u) => u.cell === cell)) return true;
  if (player.mines.some((m) => m.active && m.cell === cell)) return true;
  if (player.decoys.some((d) => d.active && d.cell === cell)) return true;
  return false;
}

export function canPlaceMineAt(
  player: PlayerState,
  opponent: PlayerState,
  cell: CellId
): { ok: true } | { ok: false; error: string } {
  if (!isValidCell(cell)) {
    return { ok: false, error: 'Invalid target cell.' };
  }
  if (opponent.calledOpponentCells[cell]) {
    return { ok: false, error: 'Mine must be placed on a cell the opponent has not called yet.' };
  }
  if (isCellOccupiedByPlayer(player, cell)) {
    return { ok: false, error: 'Mine must be placed on an empty cell with no unit or trap.' };
  }
  return { ok: true };
}

export function canPlaceDecoyAt(
  player: PlayerState,
  opponent: PlayerState,
  cell: CellId
): { ok: true } | { ok: false; error: string } {
  if (!isValidCell(cell)) {
    return { ok: false, error: 'Invalid target cell.' };
  }
  if (isCellOccupiedByPlayer(player, cell)) {
    return { ok: false, error: 'Decoy must be placed on an empty cell with no unit or trap.' };
  }
  if (opponent.calledOpponentCells[cell]) {
    return { ok: false, error: 'Decoy cell must not have been called by your opponent.' };
  }
  for (const neighbor of getAdjacentCells(cell)) {
    if (opponent.calledOpponentCells[neighbor]) {
      return {
        ok: false,
        error: `Decoy cannot be placed next to already-called cell ${neighbor}.`,
      };
    }
  }
  return { ok: true };
}

export function applyIntent(
  state: GameState,
  playerIndex: PlayerIndex,
  intent: GameIntent,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;

  switch (intent.type) {
    case 'call':
      return applyCallCell(state, playerIndex, intent.cell, now);
    case 'tank_scan':
      return applyTankScan(state, playerIndex, intent.axis, intent.target, now);
    case 'place_mine':
      return applyPlaceMine(state, playerIndex, intent.cell, now);
    case 'place_decoy':
      return applyPlaceDecoy(state, playerIndex, intent.cell, intent.fakeType, now);
    default:
      return { ok: false, error: 'Unknown intent.' };
  }
}

export function applyCallCell(
  state: GameState,
  playerIndex: PlayerIndex,
  cell: CellId,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (!isValidCell(cell)) {
    return { ok: false, error: `Invalid cell coordinate: ${cell}` };
  }

  const next = cloneState(state);
  const attacker = next.players[playerIndex]!;
  const defenderIndex = oppositePlayer(playerIndex);
  const defender = next.players[defenderIndex]!;

  if (attacker.calledOpponentCells[cell]) {
    return { ok: false, error: `Cell ${cell} has already been called.` };
  }

  const currentTurnNumber = next.turnNumber;
  let hit: CalledCellRecord['hit'] = 'nothing';
  let destroyedUnitType: UnitType | undefined;
  let extraTurn = false;
  let decoyFakeType: UnitType | undefined;

  // 1. Check live real unit at cell
  const hitUnit = defender.units.find((u) => u.cell === cell && u.alive);
  const hitMine = !hitUnit
    ? defender.mines.find((m) => m.active && m.cell === cell)
    : undefined;
  const hitDecoy = !hitUnit && !hitMine
    ? defender.decoys.find((d) => d.active && d.cell === cell)
    : undefined;

  if (hitUnit) {
    hitUnit.alive = false;
    hitUnit.destroyedTurn = currentTurnNumber;
    hit = 'unit';
    destroyedUnitType = hitUnit.type;
    extraTurn = true;
  } else if (hitMine) {
    // 2. Check active Mine
    hitMine.active = false;
    hitMine.triggeredTurn = currentTurnNumber;
    hit = 'mine';
    // Mine triggers skip of next normal turn (boolean flag => no stacking even during extra turn)
    attacker.pendingMineSkip = true;
    extraTurn = false;
  } else if (hitDecoy) {
    // 3. Check active Decoy
    hitDecoy.active = false;
    hitDecoy.revealedTurn = currentTurnNumber;
    decoyFakeType = hitDecoy.fakeType;
    hit = 'decoy';
    extraTurn = false;
  }

  // 4. Count live units + active decoys in the 8 surrounding cells (destroyed units & mines excluded)
  const rawCounts: Record<UnitType, number> = {
    submarine: 0,
    tank: 0,
    firefighter: 0,
    army: 0,
  };
  for (const neighbor of getAdjacentCells(cell)) {
    const neighborUnit = defender.units.find((u) => u.cell === neighbor && u.alive);
    if (neighborUnit) {
      rawCounts[neighborUnit.type] += 1;
    }
    for (const d of defender.decoys) {
      if (d.active && d.cell === neighbor) {
        rawCounts[d.fakeType] += 1;
      }
    }
  }
  const injuredCounts: InjuredCounts = {};
  for (const t of UNIT_TYPES) {
    if (rawCounts[t] > 0) {
      injuredCounts[t] = rawCounts[t];
    }
  }

  const summaryText = formatCallSummary(hit, destroyedUnitType, injuredCounts);

  const callRecord: CalledCellRecord = {
    cell,
    turnNumber: currentTurnNumber,
    hit,
    ...(destroyedUnitType ? { destroyedUnitType } : {}),
    injuredCounts,
    summaryText,
  };
  attacker.calledOpponentCells[cell] = callRecord;

  // Check win condition: all 8 real units of defender destroyed
  const defenderAliveCount = defender.units.filter((u) => u.alive).length;
  if (defenderAliveCount === 0) {
    next.phase = 'finished';
    next.winner = playerIndex;
    next.isExtraTurn = false;
    next.turnDeadline = null;
  }

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'call',
    cell,
    hit,
    ...(destroyedUnitType ? { destroyedUnitType } : {}),
    injuredCounts,
    extraTurn: next.phase === 'playing' ? extraTurn : false,
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const replayFrame: ReplayFrame = {
    step: next.replayFrames.length + 1,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'call',
    cell,
    hit,
    ...(destroyedUnitType ? { destroyedUnitType } : {}),
    injuredCounts,
    extraTurn: next.phase === 'playing' ? extraTurn : false,
    ...(decoyFakeType ? { decoyFakeType } : {}),
    boards: captureReplayBoards(next),
  };
  next.replayFrames.push(replayFrame);

  if (next.phase === 'finished') {
    const winLog: PublicLogEntry = {
      id: `log-${currentTurnNumber}-win`,
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'game_over',
      timestamp: now,
    };
    next.logs.unshift(winLog);
    return { ok: true, state: next, event: logEntry };
  }

  const skipped = advanceTurn(next, playerIndex, extraTurn, now);
  if (skipped !== undefined) {
    next.replayFrames.push({
      step: next.replayFrames.length + 1,
      turnNumber: currentTurnNumber,
      actor: skipped,
      kind: 'turn_skipped',
      skippedPlayer: skipped,
      boards: captureReplayBoards(next),
    });
  }
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyTankScan(
  state: GameState,
  playerIndex: PlayerIndex,
  axis: 'row' | 'col',
  target: RowLetter | ColNumber,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (state.settings.limits.scans <= 0) {
    return { ok: false, error: 'Tank Scan is disabled in this room.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.abilityCounts.scansLeft <= 0) {
    return { ok: false, error: 'No scans left.' };
  }
  if (!player.units.some((u) => u.type === 'tank' && u.alive)) {
    return { ok: false, error: 'No living tank.' };
  }

  let lineCells: CellId[];
  if (axis === 'row') {
    if (!isValidRowLetter(target)) {
      return { ok: false, error: `Invalid row target: ${String(target)}` };
    }
    lineCells = getRowCells(target);
  } else if (axis === 'col') {
    if (!isValidColNumber(target)) {
      return { ok: false, error: `Invalid column target: ${String(target)}` };
    }
    lineCells = getColCells(target);
  } else {
    return { ok: false, error: 'Scan axis must be "row" or "col".' };
  }

  const lineSet = new Set<string>(lineCells);
  // Real living units only; decoys and mines excluded!
  const detected = opponent.units.some((u) => u.alive && lineSet.has(u.cell));
  player.abilityCounts.scansLeft -= 1;

  const currentTurnNumber = next.turnNumber;
  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'tank_scan',
    scanAxis: axis,
    scanTarget: target,
    scanDetected: detected,
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'tank_scan',
      scanAxis: axis,
      scanTarget: target,
      scanDetected: detected,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyPlaceMine(
  state: GameState,
  playerIndex: PlayerIndex,
  cell: CellId,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (state.settings.limits.mines <= 0) {
    return { ok: false, error: 'Mines are disabled in this room.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.abilityCounts.minesLeft <= 0) {
    return { ok: false, error: 'No mines left.' };
  }

  const valid = canPlaceMineAt(player, opponent, cell);
  if (!valid.ok) return valid;

  const currentTurnNumber = next.turnNumber;
  player.mines.push({
    cell,
    active: true,
    placedTurn: currentTurnNumber,
  });
  player.abilityCounts.minesLeft -= 1;

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'trap_placed',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'place_mine',
      cell,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyPlaceDecoy(
  state: GameState,
  playerIndex: PlayerIndex,
  cell: CellId,
  fakeType: UnitType,
  now = Date.now()
): RuleResult {
  const precheck = assertActiveTurn(state, playerIndex);
  if (!precheck.ok) return precheck;
  if (state.settings.limits.decoys <= 0) {
    return { ok: false, error: 'Decoys are disabled in this room.' };
  }
  if (!UNIT_TYPES.includes(fakeType)) {
    return { ok: false, error: 'Invalid decoy unit type.' };
  }

  const next = cloneState(state);
  const player = next.players[playerIndex]!;
  const opponent = next.players[oppositePlayer(playerIndex)]!;

  if (player.abilityCounts.decoysLeft <= 0) {
    return { ok: false, error: 'No decoys left.' };
  }

  const valid = canPlaceDecoyAt(player, opponent, cell);
  if (!valid.ok) return valid;

  const currentTurnNumber = next.turnNumber;
  player.decoys.push({
    cell,
    fakeType,
    active: true,
    placedTurn: currentTurnNumber,
  });
  player.abilityCounts.decoysLeft -= 1;

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor: playerIndex,
    kind: 'trap_placed',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, playerIndex, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor: playerIndex,
      kind: 'place_decoy',
      cell,
      decoyFakeType: fakeType,
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function applyTurnTimeout(state: GameState, now = Date.now()): RuleResult {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Game is not in progress.' };
  }
  const next = cloneState(state);
  const actor = next.currentTurn;
  const currentTurnNumber = next.turnNumber;

  const logEntry: PublicLogEntry = {
    id: `log-${currentTurnNumber}-${next.logs.length + 1}`,
    turnNumber: currentTurnNumber,
    actor,
    kind: 'turn_timeout',
    timestamp: now,
  };
  next.logs.unshift(logEntry);

  const skipped = advanceTurn(next, actor, false, now);
  pushAbilityReplayFrame(
    next,
    {
      turnNumber: currentTurnNumber,
      actor,
      kind: 'turn_timeout',
      boards: captureReplayBoards(next),
    },
    skipped
  );
  return { ok: true, state: next, event: logEntry, turnSkippedByMine: skipped };
}

export function requestRematch(state: GameState, playerIndex: PlayerIndex): RuleResult {
  if (state.phase !== 'finished') {
    return { ok: false, error: 'Rematch is only available after the game finishes.' };
  }
  const player = state.players[playerIndex];
  if (!player) return { ok: false, error: 'Player slot is empty.' };

  const next = cloneState(state);
  next.players[playerIndex]!.wantsRematch = true;

  const p0 = next.players[0];
  const p1 = next.players[1];
  if (p0 && p1 && p0.wantsRematch && p1.wantsRematch) {
    const nextStarter = oppositePlayer(next.startingPlayer);
    next.gameNumber += 1;
    next.phase = 'setup';
    next.startingPlayer = nextStarter;
    next.currentTurn = nextStarter;
    next.isExtraTurn = false;
    next.mineBonusTurnFor = null;
    next.turnNumber = 1;
    next.winner = null;
    next.turnDeadline = null;
    next.logs = [];
    next.replayInitialBoards = null;
    next.replayFrames = [];
    next.players = [
      createEmptyPlayerState(0, p0.connected, next.settings.limits),
      createEmptyPlayerState(1, p1.connected, next.settings.limits),
    ];
  }

  return { ok: true, state: next };
}

export function cancelRematch(state: GameState, playerIndex: PlayerIndex): RuleResult {
  if (state.phase !== 'finished') {
    return { ok: false, error: 'Game is not finished.' };
  }
  const player = state.players[playerIndex];
  if (!player) return { ok: false, error: 'Player slot is empty.' };
  const next = cloneState(state);
  next.players[playerIndex]!.wantsRematch = false;
  return { ok: true, state: next };
}

export function declineRematch(state: GameState, playerIndex: PlayerIndex): RuleResult {
  if (state.phase !== 'finished') {
    return { ok: false, error: 'Game is not finished.' };
  }
  const player = state.players[playerIndex];
  if (!player) return { ok: false, error: 'Player slot is empty.' };
  const next = cloneState(state);
  if (next.players[0]) next.players[0].wantsRematch = false;
  if (next.players[1]) next.players[1].wantsRematch = false;
  return { ok: true, state: next };
}

export function projectStateForPlayer(
  state: GameState,
  playerIndex: PlayerIndex,
  now = Date.now()
): ClientGameView {
  const me = state.players[playerIndex];
  if (!me) {
    throw new Error(`Player ${playerIndex} does not exist in room ${state.roomCode}`);
  }
  const oppIndex = oppositePlayer(playerIndex);
  const opponent = state.players[oppIndex];

  const hasLivingTank = me.units.some((u) => u.type === 'tank' && u.alive);
  const isMyTurn = state.phase === 'playing' && state.currentTurn === playerIndex;

  const opponentRoster: UnitTypeRosterSummary[] = UNIT_TYPES.map((type) => {
    const total = UNIT_ROSTER_COUNTS[type];
    const destroyed = opponent
      ? opponent.units.filter((u) => u.type === type && !u.alive).length
      : 0;
    return {
      type,
      total,
      destroyed,
      alive: total - destroyed,
    };
  });

  const buildAbility = (
    limit: number,
    remaining: number,
    emptyReason: string,
    extraReason?: string
  ): ClientAbilityAvailability => {
    const enabledByRoom = limit > 0;
    const used = remaining <= 0;
    let reasonIfDisabled: string | undefined;
    if (!enabledByRoom) {
      reasonIfDisabled =
        state.settings.ruleset === 'classic' ? 'Turned off in Classic' : 'Disabled in room';
    } else if (used) {
      reasonIfDisabled = emptyReason;
    } else if (state.phase !== 'playing') {
      reasonIfDisabled = 'Available once the game starts';
    } else if (!isMyTurn) {
      reasonIfDisabled = 'Wait for your turn';
    } else if (extraReason) {
      reasonIfDisabled = extraReason;
    }

    return {
      remaining,
      limit,
      used,
      enabledByRoom,
      canUseNow: !reasonIfDisabled,
      ...(reasonIfDisabled ? { reasonIfDisabled } : {}),
    };
  };

  return {
    roomCode: state.roomCode,
    gameNumber: state.gameNumber,
    phase: state.phase,
    settings: {
      ruleset: state.settings.ruleset,
      limits: { ...state.settings.limits },
      turnTimerSeconds: state.settings.turnTimerSeconds,
    },
    isBotMatch: state.isBotMatch,
    countsForRecord: state.countsForRecord,
    botDifficulty: state.botDifficulty,
    you: playerIndex,
    opponentJoined: opponent !== null,
    opponentConnected: opponent?.connected ?? false,
    opponentReady: opponent?.ready ?? false,
    opponentWantsRematch: opponent?.wantsRematch ?? false,
    yourReady: me.ready,
    yourWantsRematch: me.wantsRematch,
    currentTurn: state.currentTurn,
    isExtraTurn: state.isExtraTurn,
    mineBonusTurn: state.mineBonusTurnFor === playerIndex,
    turnNumber: state.turnNumber,
    winner: state.winner,
    turnDeadline: state.turnDeadline,
    serverNow: now,
    fairGrid: {
      units: me.units.map((u) => ({ ...u })),
      mines: me.mines.map((m) => ({ ...m })),
      decoys: me.decoys.map((d) => ({ ...d })),
      incomingCalls: opponent ? cloneCallMap(opponent.calledOpponentCells) : {},
    },
    roughGrid: {
      calls: cloneCallMap(me.calledOpponentCells),
    },
    yourRoster: me.units.map((u) => ({ ...u })),
    opponentRoster,
    yourAbilities: {
      tankScan: buildAbility(
        state.settings.limits.scans,
        me.abilityCounts.scansLeft,
        'No scans left',
        hasLivingTank ? undefined : 'No living tank'
      ),
      mine: buildAbility(
        state.settings.limits.mines,
        me.abilityCounts.minesLeft,
        'No mines left'
      ),
      decoy: buildAbility(
        state.settings.limits.decoys,
        me.abilityCounts.decoysLeft,
        'No decoys left'
      ),
    },
    abilityCounts: { ...me.abilityCounts },
    pendingMineSkip: {
      you: me.pendingMineSkip,
      opponent: opponent?.pendingMineSkip ?? false,
    },
    logs: state.logs.map((l) => ({
      ...l,
      ...(l.injuredCounts ? { injuredCounts: { ...l.injuredCounts } } : {}),
    })),
    replay:
      state.phase === 'finished' && state.replayInitialBoards
        ? {
            initialBoards: [
              cloneSnapshot(state.replayInitialBoards[0]),
              cloneSnapshot(state.replayInitialBoards[1]),
            ],
            frames: state.replayFrames.map((f) => ({
              ...f,
              ...(f.injuredCounts ? { injuredCounts: { ...f.injuredCounts } } : {}),
              boards: [cloneSnapshot(f.boards[0]), cloneSnapshot(f.boards[1])],
            })),
          }
        : null,
  };
}

export function formatInjuredCountsPhrase(injuredCounts?: InjuredCounts): string {
  if (!injuredCounts) return '';
  const parts: string[] = [];
  for (const t of UNIT_TYPES) {
    const count = injuredCounts[t] ?? 0;
    if (count === 1) {
      parts.push(`${UNIT_META[t].label} injured`);
    } else if (count >= 2) {
      parts.push(`${count} ${UNIT_META[t].pluralLabel} injured`);
    }
  }
  return parts.join(', ');
}

export function formatCallSummary(
  hit: CalledCellRecord['hit'],
  destroyedUnitType: UnitType | undefined,
  injuredCounts: InjuredCounts
): string {
  const injuredPhrase = formatInjuredCountsPhrase(injuredCounts);

  if (hit === 'unit' && destroyedUnitType) {
    const base = `${UNIT_META[destroyedUnitType].label} destroyed`;
    return injuredPhrase ? `${base}! ${injuredPhrase}` : `${base}!`;
  }
  if (hit === 'mine') {
    return injuredPhrase ? `Mine! ${injuredPhrase}` : 'Mine!';
  }
  if (hit === 'decoy') {
    return injuredPhrase ? `Decoy! ${injuredPhrase}` : 'Decoy!';
  }
  return injuredPhrase || 'Nothing';
}

function assertActiveTurn(
  state: GameState,
  playerIndex: PlayerIndex
): { ok: true } | { ok: false; error: string } {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Game is not currently in play.' };
  }
  if (!state.players[0] || !state.players[1]) {
    return { ok: false, error: 'Both players must be in the room.' };
  }
  if (state.currentTurn !== playerIndex) {
    return { ok: false, error: 'It is not your turn.' };
  }
  return { ok: true };
}

function advanceTurn(
  state: GameState,
  actor: PlayerIndex,
  extraTurn: boolean,
  now: number
): PlayerIndex | undefined {
  let skippedPlayer: PlayerIndex | undefined;

  if (extraTurn) {
    state.currentTurn = actor;
    state.isExtraTurn = true;
    state.mineBonusTurnFor = null;
    state.turnNumber += 1;
  } else {
    const nextPlayer = oppositePlayer(actor);
    const nextState = state.players[nextPlayer]!;
    if (nextState.pendingMineSkip) {
      nextState.pendingMineSkip = false;
      skippedPlayer = nextPlayer;
      const skipTurnNum = state.turnNumber;
      state.logs.unshift({
        id: `log-${skipTurnNum}-skip-${state.logs.length + 1}`,
        turnNumber: skipTurnNum,
        actor: nextPlayer,
        kind: 'turn_skipped',
        timestamp: now,
      });
      state.currentTurn = actor;
      state.isExtraTurn = false;
      state.mineBonusTurnFor = actor;
      state.turnNumber += 1;
    } else {
      state.currentTurn = nextPlayer;
      state.isExtraTurn = false;
      state.mineBonusTurnFor = null;
      state.turnNumber += 1;
    }
  }

  state.turnDeadline =
    state.settings.turnTimerSeconds > 0 ? now + state.settings.turnTimerSeconds * 1000 : null;
  return skippedPlayer;
}

function pushAbilityReplayFrame(
  next: GameState,
  frameWithoutStep: Omit<ReplayFrame, 'step'>,
  skipped: PlayerIndex | undefined
) {
  next.replayFrames.push({
    ...frameWithoutStep,
    step: next.replayFrames.length + 1,
  });
  if (skipped !== undefined) {
    next.replayFrames.push({
      step: next.replayFrames.length + 1,
      turnNumber: frameWithoutStep.turnNumber,
      actor: skipped,
      kind: 'turn_skipped',
      skippedPlayer: skipped,
      boards: captureReplayBoards(next),
    });
  }
}
function snapshotBoard(
  player: PlayerState,
  incomingCalls: Record<string, CalledCellRecord>
): ReplayBoardSnapshot {
  return {
    units: player.units.map((u) => ({ ...u })),
    mines: player.mines.map((m) => ({ ...m })),
    decoys: player.decoys.map((d) => ({ ...d })),
    incomingCalls: cloneCallMap(incomingCalls),
  };
}

function captureReplayBoards(state: GameState): [ReplayBoardSnapshot, ReplayBoardSnapshot] {
  const p0 = state.players[0]!;
  const p1 = state.players[1]!;
  return [
    snapshotBoard(p0, p1.calledOpponentCells),
    snapshotBoard(p1, p0.calledOpponentCells),
  ];
}

function cloneCallMap(map: Record<string, CalledCellRecord>): Record<string, CalledCellRecord> {
  const out: Record<string, CalledCellRecord> = {};
  for (const [k, v] of Object.entries(map)) {
    out[k] = {
      ...v,
      injuredCounts: { ...v.injuredCounts },
    };
  }
  return out;
}

function cloneSnapshot(snap: ReplayBoardSnapshot): ReplayBoardSnapshot {
  return {
    units: snap.units.map((u) => ({ ...u })),
    mines: snap.mines.map((m) => ({ ...m })),
    decoys: snap.decoys.map((d) => ({ ...d })),
    incomingCalls: cloneCallMap(snap.incomingCalls),
  };
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    settings: {
      ruleset: state.settings.ruleset,
      limits: { ...state.settings.limits },
      turnTimerSeconds: state.settings.turnTimerSeconds,
    },
    players: [
      state.players[0] ? clonePlayer(state.players[0]) : null,
      state.players[1] ? clonePlayer(state.players[1]) : null,
    ],
    logs: state.logs.map((l) => ({
      ...l,
      ...(l.injuredCounts ? { injuredCounts: { ...l.injuredCounts } } : {}),
    })),
    replayInitialBoards: state.replayInitialBoards
      ? [cloneSnapshot(state.replayInitialBoards[0]), cloneSnapshot(state.replayInitialBoards[1])]
      : null,
    replayFrames: state.replayFrames.map((f) => ({
      ...f,
      ...(f.injuredCounts ? { injuredCounts: { ...f.injuredCounts } } : {}),
      boards: [cloneSnapshot(f.boards[0]), cloneSnapshot(f.boards[1])],
    })),
  };
}

function clonePlayer(p: PlayerState): PlayerState {
  return {
    ...p,
    units: p.units.map((u) => ({ ...u })),
    mines: p.mines.map((m) => ({ ...m })),
    decoys: p.decoys.map((d) => ({ ...d })),
    calledOpponentCells: cloneCallMap(p.calledOpponentCells),
    abilityCounts: { ...p.abilityCounts },
  };
}
