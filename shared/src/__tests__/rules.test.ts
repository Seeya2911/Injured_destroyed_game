import { describe, expect, it } from 'vitest';
import {
  ALL_CELLS,
  CLASSIC_ROOM_SETTINGS,
  applyCallCell,
  applyPlaceDecoy,
  applyPlaceMine,
  applyTankScan,
  applyTurnTimeout,
  areAdjacent,
  cancelRematch,
  canPlaceDecoyAt,
  createInitialGameState,
  declineRematch,
  getAdjacentCells,
  isValidCell,
  joinSecondPlayer,
  placeUnits,
  projectStateForPlayer,
  randomizePlacements,
  requestRematch,
  setPlayerReady,
  validateRoomSettings,
  type CellId,
  type GameState,
  type RoomSettings,
  type UnitPlacementInput,
} from '../index.js';

const P0_DEFAULT: UnitPlacementInput[] = [
  { type: 'submarine', cell: 'A1' },
  { type: 'submarine', cell: 'A3' },
  { type: 'tank', cell: 'C5' },
  { type: 'tank', cell: 'C6' },
  { type: 'firefighter', cell: 'E8' },
  { type: 'firefighter', cell: 'F8' },
  { type: 'army', cell: 'I1' },
  { type: 'army', cell: 'I2' },
];

const P1_DEFAULT: UnitPlacementInput[] = [
  { type: 'submarine', cell: 'J1' },
  { type: 'submarine', cell: 'B11' },
  { type: 'tank', cell: 'D4' },
  { type: 'tank', cell: 'E5' },
  { type: 'firefighter', cell: 'G9' },
  { type: 'firefighter', cell: 'H10' },
  { type: 'army', cell: 'I1' },
  { type: 'army', cell: 'I2' },
];

function startPlayingGame(
  p0Units: UnitPlacementInput[] = P0_DEFAULT,
  p1Units: UnitPlacementInput[] = P1_DEFAULT,
  settings?: Partial<RoomSettings>
): GameState {
  let state = createInitialGameState('ABCDE', settings, 0);
  state = joinSecondPlayer(state);

  const p0Place = placeUnits(state, 0, p0Units);
  if (!p0Place.ok) throw new Error(p0Place.error);
  state = p0Place.state;

  const p1Place = placeUnits(state, 1, p1Units);
  if (!p1Place.ok) throw new Error(p1Place.error);
  state = p1Place.state;

  const r0 = setPlayerReady(state, 0, true, 1000);
  if (!r0.ok) throw new Error(r0.error);
  state = r0.state;

  const r1 = setPlayerReady(state, 1, true, 1000);
  if (!r1.ok) throw new Error(r1.error);
  return r1.state;
}

describe('Coordinates & 8-Directional Adjacency', () => {
  it('validates 12x10 board coordinates A1-J12', () => {
    expect(ALL_CELLS).toHaveLength(120);
    expect(isValidCell('A1')).toBe(true);
    expect(isValidCell('J2')).toBe(true);
    expect(isValidCell('J12')).toBe(true);
    expect(isValidCell('A0')).toBe(false);
    expect(isValidCell('A13')).toBe(false);
    expect(isValidCell('K1')).toBe(false);
    expect(isValidCell('J02')).toBe(false);
  });

  it('computes 8-directional adjacency including diagonals (J2 example from spec)', () => {
    expect(getAdjacentCells('J2')).toEqual(['I1', 'I2', 'I3', 'J1', 'J3']);
    expect(getAdjacentCells('A1')).toEqual(['A2', 'B1', 'B2']);
    expect(getAdjacentCells('E6')).toEqual(['D5', 'D6', 'D7', 'E5', 'E7', 'F5', 'F6', 'F7']);
    expect(areAdjacent('D4', 'E5')).toBe(true);
    expect(areAdjacent('D4', 'D6')).toBe(false);
    expect(areAdjacent('D4', 'D4')).toBe(false);
  });
});

describe('Setup & Unit Placement Validation', () => {
  it('requires exact 8 units (2S, 2T, 2F, 2A) and allows adjacent placement', () => {
    let state = joinSecondPlayer(createInitialGameState('ROOM1'));
    const adjacentUnits: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A2' },
      { type: 'tank', cell: 'B1' },
      { type: 'tank', cell: 'B2' },
      { type: 'firefighter', cell: 'A3' },
      { type: 'firefighter', cell: 'B3' },
      { type: 'army', cell: 'C1' },
      { type: 'army', cell: 'C2' },
    ];
    expect(placeUnits(state, 0, adjacentUnits).ok).toBe(true);

    // Duplicate cell rejected
    const dup = [...adjacentUnits];
    dup[7] = { type: 'army', cell: 'C1' };
    expect(placeUnits(state, 0, dup).ok).toBe(false);

    // Wrong roster count rejected
    const wrongCount = [...adjacentUnits];
    wrongCount[7] = { type: 'tank', cell: 'D1' };
    expect(placeUnits(state, 0, wrongCount).ok).toBe(false);

    // Randomize produces valid 8-unit placements
    const rand = randomizePlacements();
    expect(placeUnits(state, 0, rand).ok).toBe(true);
  });
});

describe('Calling Cells, Injured Counts, Destroyed Units Going Silent, Extra Turn', () => {
  it('reports injured counts per type when multiple units touch a cell', () => {
    // P1 has two armies at I1 and I2, plus submarine at J1
    const state = startPlayingGame();
    // P0 calls J2 -> touches I1 (army), I2 (army), I3 (empty), J1 (submarine), J3 (empty)
    const res = applyCallCell(state, 0, 'J2');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const record = res.state.players[0]!.calledOpponentCells['J2'];
    expect(record.hit).toBe('nothing');
    expect(record.injuredCounts).toEqual({ submarine: 1, army: 2 });
    expect(record.summaryText).toBe('Submarine injured, 2 Armies injured');
    // Turn passes to P1 because J2 was empty
    expect(res.state.currentTurn).toBe(1);
    expect(res.state.isExtraTurn).toBe(false);
  });

  it('grants an extra turn on destroy and excludes both the just-destroyed and previously destroyed units', () => {
    // Place two P1 tanks adjacent to each other at D4 and E5, plus army at D5
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'D4' },
      { type: 'tank', cell: 'E5' },
      { type: 'firefighter', cell: 'G1' },
      { type: 'firefighter', cell: 'G12' },
      { type: 'army', cell: 'D5' },
      { type: 'army', cell: 'J12' },
    ];
    let state = startPlayingGame(P0_DEFAULT, p1);

    // P0 calls D4: destroys Tank at D4, grants extra turn, and checks neighbors:
    // E5 has ANOTHER live Tank and D5 has live Army => Tank injured, Army injured
    const r1 = applyCallCell(state, 0, 'D4');
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;
    expect(state.currentTurn).toBe(0);
    expect(state.isExtraTurn).toBe(true);
    expect(state.players[0]!.calledOpponentCells['D4'].hit).toBe('unit');
    expect(state.players[0]!.calledOpponentCells['D4'].destroyedUnitType).toBe('tank');
    expect(state.players[0]!.calledOpponentCells['D4'].injuredCounts).toEqual({ tank: 1, army: 1 });

    // P0 uses extra turn to call E5: destroys second Tank, D5 Army is adjacent,
    // D4 Tank is already destroyed so it does NOT trigger Tank injured!
    const r2 = applyCallCell(state, 0, 'E5');
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;
    expect(state.currentTurn).toBe(0);
    expect(state.isExtraTurn).toBe(true);
    expect(state.players[0]!.calledOpponentCells['E5'].injuredCounts).toEqual({ army: 1 });

    // P0 uses extra turn to call D5: destroys Army; both adjacent Tanks (D4, E5) are destroyed => silent!
    const r3 = applyCallCell(state, 0, 'D5');
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    state = r3.state;
    expect(state.players[0]!.calledOpponentCells['D5'].injuredCounts).toEqual({});
    expect(state.players[0]!.calledOpponentCells['D5'].summaryText).toBe('Army destroyed!');

    // Calling an already-called cell is rejected
    const dup = applyCallCell(state, 0, 'D4');
    expect(dup.ok).toBe(false);
  });
});

describe('Mine Rules & No-Stacking Skip Logic', () => {
  it('places a mine on an empty uncalled cell, produces no injured signal, and skips one normal turn', () => {
    let state = startPlayingGame();

    // P0 places mine at H5 (empty, uncalled)
    const m0 = applyPlaceMine(state, 0, 'H5');
    expect(m0.ok).toBe(true);
    if (!m0.ok) return;
    state = m0.state;
    expect(state.currentTurn).toBe(1);
    // Log must only reveal trap_placed (no coordinates or mine/decoy distinction)
    expect(state.logs[0].kind).toBe('trap_placed');
    expect(state.logs[0].cell).toBeUndefined();

    // P1 calls H4 (adjacent to P0's mine at H5, no P0 units near H4): must say Nothing!
    const c1 = applyCallCell(state, 1, 'H4');
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    state = c1.state;
    expect(state.players[1]!.calledOpponentCells['H4'].injuredCounts).toEqual({});
    expect(state.currentTurn).toBe(0);

    // P0 cannot place a mine? Already used! Wait: P0 cannot call H5 because H5 is P0's own board;
    // P0 calls an empty cell B8 on P1's board -> turn goes to P1
    const c2 = applyCallCell(state, 0, 'B8');
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    state = c2.state;
    expect(state.currentTurn).toBe(1);

    // Now P1 calls H5 -> triggers P0's mine!
    const c3 = applyCallCell(state, 1, 'H5');
    expect(c3.ok).toBe(true);
    if (!c3.ok) return;
    state = c3.state;
    expect(state.players[1]!.calledOpponentCells['H5'].hit).toBe('mine');
    expect(state.players[0]!.mines[0]?.active).toBe(false);
    expect(state.players[1]!.pendingMineSkip).toBe(true);
    expect(state.currentTurn).toBe(0);

    // P0 misses at B9 -> P1's next normal turn is skipped -> P0 gets turn immediately!
    const c4 = applyCallCell(state, 0, 'B9');
    expect(c4.ok).toBe(true);
    if (!c4.ok) return;
    state = c4.state;
    expect(c4.turnSkippedByMine).toBe(1);
    expect(state.players[1]!.pendingMineSkip).toBe(false);
    expect(state.currentTurn).toBe(0);
    expect(state.isExtraTurn).toBe(false);
  });

  it('does not allow placing a mine on an occupied or already-called cell, and does not stack skips during an extra turn', () => {
    let state = startPlayingGame();

    // P0 calls J12 (empty on P1) -> passes turn to P1
    state = (applyCallCell(state, 0, 'J12') as { ok: true; state: GameState }).state;

    // P1 tries placing mine on P0's already-called? Wait: J12 was called by P0 on P1's board!
    const badMineCalled = applyPlaceMine(state, 1, 'J12');
    expect(badMineCalled.ok).toBe(false);

    // P1 tries placing mine on P1's own unit D4
    const badMineOccupied = applyPlaceMine(state, 1, 'D4');
    expect(badMineOccupied.ok).toBe(false);

    // P1 places valid mine on A5
    state = (applyPlaceMine(state, 1, 'A5') as { ok: true; state: GameState }).state;
    expect(state.currentTurn).toBe(0);

    // P0 destroys P1's Submarine at J1 -> earns EXTRA TURN
    const hitRes = applyCallCell(state, 0, 'J1');
    expect(hitRes.ok).toBe(true);
    if (!hitRes.ok) return;
    state = hitRes.state;
    expect(state.currentTurn).toBe(0);
    expect(state.isExtraTurn).toBe(true);

    // During P0's EXTRA TURN, P0 hits P1's Mine at A5!
    const mineDuringExtra = applyCallCell(state, 0, 'A5');
    expect(mineDuringExtra.ok).toBe(true);
    if (!mineDuringExtra.ok) return;
    state = mineDuringExtra.state;
    expect(state.currentTurn).toBe(1);
    expect(state.isExtraTurn).toBe(false);
    expect(state.players[0]!.pendingMineSkip).toBe(true);

    // P1 misses at G5 -> P0's ONE normal turn is skipped -> P1 goes again
    const p1Turn1 = applyCallCell(state, 1, 'G5');
    expect(p1Turn1.ok).toBe(true);
    if (!p1Turn1.ok) return;
    state = p1Turn1.state;
    expect(p1Turn1.turnSkippedByMine).toBe(0);
    expect(state.currentTurn).toBe(1);
    expect(state.players[0]!.pendingMineSkip).toBe(false);

    // P1 misses at G6 -> now P0 gets their turn back (only ONE turn skipped, no stacking!)
    const p1Turn2 = applyCallCell(state, 1, 'G6');
    expect(p1Turn2.ok).toBe(true);
    if (!p1Turn2.ok) return;
    expect(p1Turn2.turnSkippedByMine).toBeUndefined();
    expect(p1Turn2.state.currentTurn).toBe(0);
  });
});

describe('Decoy Placement Validation & Behaviour', () => {
  it('requires decoy cell AND all 8 neighbors to be uncalled by opponent', () => {
    let state = startPlayingGame();

    // P0 calls F6 (empty on P1) -> turn passes to P1
    state = (applyCallCell(state, 0, 'F6') as { ok: true; state: GameState }).state;

    // P1 cannot place decoy at F6 (called) or any of its 8 neighbors (E5..G7)
    expect(canPlaceDecoyAt(state.players[1]!, state.players[0]!, 'F6').ok).toBe(false);
    for (const n of getAdjacentCells('F6')) {
      const check = applyPlaceDecoy(state, 1, n, 'tank');
      expect(check.ok).toBe(false);
    }

    // P1 places valid decoy at A8 pretending to be 'firefighter'
    const validDecoy = applyPlaceDecoy(state, 1, 'A8', 'firefighter');
    expect(validDecoy.ok).toBe(true);
    if (!validDecoy.ok) return;
    state = validDecoy.state;
    expect(state.currentTurn).toBe(0);

    // P0 calls A7 (adjacent to decoy A8): hears Firefighter injured!
    const nearDecoy = applyCallCell(state, 0, 'A7');
    expect(nearDecoy.ok).toBe(true);
    if (!nearDecoy.ok) return;
    state = nearDecoy.state;
    expect(state.players[0]!.calledOpponentCells['A7'].injuredCounts).toEqual({ firefighter: 1 });

    // P1 passes turn back via call on B12
    state = (applyCallCell(state, 1, 'B12') as { ok: true; state: GameState }).state;

    // P0 calls A8 directly -> revealed as "Decoy!", removed, NO extra turn!
    const hitDecoy = applyCallCell(state, 0, 'A8');
    expect(hitDecoy.ok).toBe(true);
    if (!hitDecoy.ok) return;
    state = hitDecoy.state;
    expect(state.players[0]!.calledOpponentCells['A8'].hit).toBe('decoy');
    expect(state.players[1]!.decoys[0]?.active).toBe(false);
    expect(state.currentTurn).toBe(1);
    expect(state.isExtraTurn).toBe(false);

    // P1 misses at B11 -> P0 calls B8... wait, let's check A9 (next to revealed decoy A8): silent!
    state = (applyCallCell(state, 1, 'B11') as { ok: true; state: GameState }).state;
    const afterReveal = applyCallCell(state, 0, 'A9');
    expect(afterReveal.ok).toBe(true);
    if (!afterReveal.ok) return;
    expect(afterReveal.state.players[0]!.calledOpponentCells['A9'].injuredCounts).toEqual({});
  });
});

describe('Tank Scan Validation', () => {
  it('scans a row or column for real living units only (decoys and destroyed units excluded)', () => {
    let state = startPlayingGame();

    // P0 misses F12 -> P1 places a decoy at A6 (Row A currently has NO real P1 units)
    state = (applyCallCell(state, 0, 'F12') as { ok: true; state: GameState }).state;
    state = (applyPlaceDecoy(state, 1, 'A6', 'tank') as { ok: true; state: GameState }).state;

    // P0 scans Row A -> must be false ("Nothing here") despite P1's decoy at A6!
    const scanRowA = applyTankScan(state, 0, 'row', 'A');
    expect(scanRowA.ok).toBe(true);
    if (!scanRowA.ok) return;
    state = scanRowA.state;
    expect(state.logs[0].kind).toBe('tank_scan');
    expect(state.logs[0].scanDetected).toBe(false);
    expect(state.currentTurn).toBe(1);

    // P1 scans Col 5 on P0 (P0 has tank at C5) -> true ("Something here")
    const scanCol5 = applyTankScan(state, 1, 'col', 5);
    expect(scanCol5.ok).toBe(true);
    if (!scanCol5.ok) return;
    expect(scanCol5.state.logs[0].scanDetected).toBe(true);
  });

  it('requires a living tank to perform Tank Scan', () => {
    let state = startPlayingGame();
    state = (applyCallCell(state, 0, 'J12') as { ok: true; state: GameState }).state;
    // P1 destroys both P0 tanks at C5 and C6
    state = (applyCallCell(state, 1, 'C5') as { ok: true; state: GameState }).state;
    state = (applyCallCell(state, 1, 'C6') as { ok: true; state: GameState }).state;
    state = (applyCallCell(state, 1, 'J12') as { ok: true; state: GameState }).state;

    expect(applyTankScan(state, 0, 'row', 'D').ok).toBe(false);
  });
});

describe('Room Toggles (Classic Mode), Win Condition, Hidden-State Projection & Rematch', () => {
  it('enforces zero-limit room settings when optional features are switched off', () => {
    const state = startPlayingGame(P0_DEFAULT, P1_DEFAULT, {
      ruleset: 'advanced',
      limits: { mines: 0, decoys: 0, scans: 0 },
      turnTimerSeconds: 0,
    });
    expect(applyTankScan(state, 0, 'row', 'D').ok).toBe(false);
    expect(applyPlaceMine(state, 0, 'H5').ok).toBe(false);
    expect(applyPlaceDecoy(state, 0, 'H5', 'army').ok).toBe(false);
  });

  it('never leaks opponent hidden state before finish, reveals replay on win, and supports rematch', () => {
    let state = startPlayingGame();
    // Also have P1 place a decoy so we confirm decoy does not count toward winning
    state = (applyCallCell(state, 0, 'J12') as { ok: true; state: GameState }).state;
    state = (applyPlaceDecoy(state, 1, 'A6', 'army') as { ok: true; state: GameState }).state;

    const midView = projectStateForPlayer(state, 0);
    expect(midView.replay).toBeNull();
    // Ensure opponent's cell coordinates do not appear in serialized P0 projection
    const serializedMid = JSON.stringify(midView);
    expect(serializedMid).not.toContain('"B11"');
    expect(serializedMid).not.toContain('"A6"');

    // P0 destroys all 8 of P1's real units in one extra-turn chain!
    const targets: CellId[] = P1_DEFAULT.map((u) => u.cell);
    for (let i = 0; i < targets.length; i++) {
      const res = applyCallCell(state, 0, targets[i]);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      state = res.state;
      if (i < targets.length - 1) {
        expect(state.phase).toBe('playing');
      }
    }

    expect(state.phase).toBe('finished');
    expect(state.winner).toBe(0);

    const endView = projectStateForPlayer(state, 0);
    expect(endView.replay).not.toBeNull();
    expect(endView.replay?.initialBoards[1].units).toHaveLength(8);
    expect(endView.replay?.frames.length).toBeGreaterThanOrEqual(8);

    // Rematch requires both players
    const rm0 = requestRematch(state, 0);
    expect(rm0.ok).toBe(true);
    if (!rm0.ok) return;
    expect(rm0.state.phase).toBe('finished');

    const rm1 = requestRematch(rm0.state, 1);
    expect(rm1.ok).toBe(true);
    if (!rm1.ok) return;
    expect(rm1.state.phase).toBe('setup');
    expect(rm1.state.gameNumber).toBe(2);
    expect(rm1.state.startingPlayer).toBe(1);
  });

  it('handles turn timeout cleanly, including when opponent has a pending mine skip', () => {
    let state = startPlayingGame(P0_DEFAULT, P1_DEFAULT, { turnTimerSeconds: 30 });
    const res = applyTurnTimeout(state, 35_000);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.currentTurn).toBe(1);
    expect(res.state.logs[0].kind).toBe('turn_timeout');

    // Now test timeout while opponent has pendingMineSkip = true:
    // P0 places Mine at H5 -> P1 triggers H5 -> P1.pendingMineSkip = true -> P0's turn times out -> P1's normal turn is skipped so P0 gets turn back!
    let s2 = startPlayingGame(P0_DEFAULT, P1_DEFAULT, { turnTimerSeconds: 30 });
    s2 = (applyPlaceMine(s2, 0, 'H5') as { ok: true; state: GameState }).state;
    s2 = (applyCallCell(s2, 1, 'H5') as { ok: true; state: GameState }).state;
    expect(s2.players[1]!.pendingMineSkip).toBe(true);
    expect(s2.currentTurn).toBe(0);

    const timedOutWithSkip = applyTurnTimeout(s2, 40_000);
    expect(timedOutWithSkip.ok).toBe(true);
    if (!timedOutWithSkip.ok) return;
    expect(timedOutWithSkip.turnSkippedByMine).toBe(1);
    expect(timedOutWithSkip.state.players[1]!.pendingMineSkip).toBe(false);
    expect(timedOutWithSkip.state.currentTurn).toBe(0);
    expect(timedOutWithSkip.state.logs[0].kind).toBe('turn_skipped');
    expect(timedOutWithSkip.state.logs[1].kind).toBe('turn_timeout');
  });
});

describe('Rulesets, Limits, Counters & Mine A-A-B Sequence', () => {
  it('defaults Classic to fixed 1/1/1 limits and rejects out-of-range Advanced limits', () => {
    const classic = validateRoomSettings({ ruleset: 'classic', limits: { mines: 5, decoys: 3, scans: 3 } });
    expect(classic.ok).toBe(true);
    if (classic.ok) {
      expect(classic.settings.limits).toEqual({ mines: 1, decoys: 1, scans: 1 });
    }

    expect(validateRoomSettings({ ruleset: 'advanced', limits: { mines: 6, decoys: 2, scans: 2 } }).ok).toBe(false);
    expect(validateRoomSettings({ ruleset: 'advanced', limits: { mines: 3, decoys: 4, scans: 2 } }).ok).toBe(false);
    expect(validateRoomSettings({ ruleset: 'advanced', limits: { mines: 3, decoys: 2, scans: 4 } }).ok).toBe(false);
    expect(validateRoomSettings({ ruleset: 'advanced', limits: { mines: -1, decoys: 0, scans: 0 } }).ok).toBe(false);
  });

  it('costs the whole turn for each action and disables buttons when counters reach 0', () => {
    let state = startPlayingGame(P0_DEFAULT, P1_DEFAULT, CLASSIC_ROOM_SETTINGS);

    const mRes = applyPlaceMine(state, 0, 'H5');
    expect(mRes.ok).toBe(true);
    if (!mRes.ok) return;
    state = mRes.state;
    expect(state.currentTurn).toBe(1);
    expect(state.players[0]!.abilityCounts.minesLeft).toBe(0);

    const dRes = applyPlaceDecoy(state, 1, 'A6', 'army');
    expect(dRes.ok).toBe(true);
    if (!dRes.ok) return;
    state = dRes.state;
    expect(state.currentTurn).toBe(0);
    expect(state.players[1]!.abilityCounts.decoysLeft).toBe(0);

    const sRes = applyTankScan(state, 0, 'row', 'E');
    expect(sRes.ok).toBe(true);
    if (!sRes.ok) return;
    state = sRes.state;
    expect(state.currentTurn).toBe(1);
    expect(state.players[0]!.abilityCounts.scansLeft).toBe(0);

    state = (applyCallCell(state, 1, 'J12') as { ok: true; state: GameState }).state;
    const view0 = projectStateForPlayer(state, 0);
    expect(view0.yourAbilities.mine.canUseNow).toBe(false);
    expect(view0.yourAbilities.mine.reasonIfDisabled).toBe('No mines left');
    expect(view0.yourAbilities.tankScan.canUseNow).toBe(false);
    expect(view0.yourAbilities.tankScan.reasonIfDisabled).toBe('No scans left');
    expect(applyPlaceMine(state, 0, 'H6').ok).toBe(false);
    expect(applyTankScan(state, 0, 'row', 'A').ok).toBe(false);
  });

  it('enforces exact Mine sequence: A places mine, B calls mined cell -> turn order is A, A, B', () => {
    let state = startPlayingGame(P0_DEFAULT, P1_DEFAULT, CLASSIC_ROOM_SETTINGS);
    const turnHistory: number[] = [];

    state = (applyPlaceMine(state, 0, 'H5') as { ok: true; state: GameState }).state;
    expect(state.currentTurn).toBe(1);

    const hitMine = applyCallCell(state, 1, 'H5');
    expect(hitMine.ok).toBe(true);
    if (!hitMine.ok) return;
    state = hitMine.state;
    expect(state.players[1]!.calledOpponentCells['H5'].hit).toBe('mine');
    expect(state.players[0]!.mines[0]?.active).toBe(false);

    turnHistory.push(state.currentTurn); // A (0)
    state = (applyCallCell(state, 0, 'J12') as { ok: true; state: GameState }).state;
    expect(state.mineBonusTurnFor).toBe(0);
    turnHistory.push(state.currentTurn); // A (0)
    state = (applyCallCell(state, 0, 'J11') as { ok: true; state: GameState }).state;
    expect(state.mineBonusTurnFor).toBeNull();
    turnHistory.push(state.currentTurn); // B (1)

    expect(turnHistory).toEqual([0, 0, 1]);
  });

  it('supports multiple mines in Advanced ruleset and stops at limit', () => {
    let state = startPlayingGame(P0_DEFAULT, P1_DEFAULT, {
      ruleset: 'advanced',
      limits: { mines: 3, decoys: 2, scans: 2 },
      turnTimerSeconds: 0,
    });

    state = (applyPlaceMine(state, 0, 'H1') as { ok: true; state: GameState }).state;
    state = (applyCallCell(state, 1, 'J12') as { ok: true; state: GameState }).state;
    state = (applyPlaceMine(state, 0, 'H2') as { ok: true; state: GameState }).state;
    state = (applyCallCell(state, 1, 'J11') as { ok: true; state: GameState }).state;
    state = (applyPlaceMine(state, 0, 'H3') as { ok: true; state: GameState }).state;
    state = (applyCallCell(state, 1, 'J10') as { ok: true; state: GameState }).state;

    expect(state.players[0]!.mines).toHaveLength(3);
    expect(state.players[0]!.abilityCounts.minesLeft).toBe(0);
    expect(applyPlaceMine(state, 0, 'H4').ok).toBe(false);
  });

  it('handles rematch cancel and decline cleanly', () => {
    let state = startPlayingGame();
    for (const u of P1_DEFAULT) {
      state = (applyCallCell(state, 0, u.cell) as { ok: true; state: GameState }).state;
    }
    expect(state.phase).toBe('finished');

    state = (requestRematch(state, 0) as { ok: true; state: GameState }).state;
    expect(state.players[0]!.wantsRematch).toBe(true);

    state = (cancelRematch(state, 0) as { ok: true; state: GameState }).state;
    expect(state.players[0]!.wantsRematch).toBe(false);

    state = (requestRematch(state, 0) as { ok: true; state: GameState }).state;
    state = (declineRematch(state, 1) as { ok: true; state: GameState }).state;
    expect(state.players[0]!.wantsRematch).toBe(false);
    expect(state.players[1]!.wantsRematch).toBe(false);
    expect(state.phase).toBe('finished');
  });
});

describe('Injured Counts', () => {
  it('counts two armies touching one cell as { army: 2 } and formats "2 Armies injured"', () => {
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'C1' },
      { type: 'tank', cell: 'C12' },
      { type: 'firefighter', cell: 'E1' },
      { type: 'firefighter', cell: 'E12' },
      { type: 'army', cell: 'F7' },
      { type: 'army', cell: 'F9' },
    ];
    const state = startPlayingGame(P0_DEFAULT, p1);
    const res = applyCallCell(state, 0, 'F8');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const record = res.state.players[0]!.calledOpponentCells['F8'];
    expect(record.injuredCounts).toEqual({ army: 2 });
    expect(record.summaryText).toBe('2 Armies injured');
  });

  it('counts 1 Army + 1 Tank touching one cell', () => {
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'E7' },
      { type: 'tank', cell: 'C12' },
      { type: 'firefighter', cell: 'C1' },
      { type: 'firefighter', cell: 'E12' },
      { type: 'army', cell: 'F9' },
      { type: 'army', cell: 'J12' },
    ];
    const state = startPlayingGame(P0_DEFAULT, p1);
    const res = applyCallCell(state, 0, 'F8');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const record = res.state.players[0]!.calledOpponentCells['F8'];
    expect(record.injuredCounts).toEqual({ tank: 1, army: 1 });
    expect(record.summaryText).toBe('Tank injured, Army injured');
  });

  it('includes an active decoy in the injured count for its disguised unit type', () => {
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'C1' },
      { type: 'tank', cell: 'C12' },
      { type: 'firefighter', cell: 'E1' },
      { type: 'firefighter', cell: 'E12' },
      { type: 'army', cell: 'F7' },
      { type: 'army', cell: 'J12' },
    ];
    let state = startPlayingGame(P0_DEFAULT, p1);
    // P0 misses at J1, then P1 places an Army decoy at F9
    state = (applyCallCell(state, 0, 'J1') as { ok: true; state: GameState }).state;
    state = (applyPlaceDecoy(state, 1, 'F9', 'army') as { ok: true; state: GameState }).state;

    const res = applyCallCell(state, 0, 'F8');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players[0]!.calledOpponentCells['F8'].injuredCounts).toEqual({ army: 2 });
    expect(res.state.players[0]!.calledOpponentCells['F8'].summaryText).toBe('2 Armies injured');
  });

  it('excludes previously destroyed units from the injured count', () => {
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'C1' },
      { type: 'tank', cell: 'C12' },
      { type: 'firefighter', cell: 'E1' },
      { type: 'firefighter', cell: 'E12' },
      { type: 'army', cell: 'F7' },
      { type: 'army', cell: 'F9' },
    ];
    let state = startPlayingGame(P0_DEFAULT, p1);
    // Destroy F7 first (grants extra turn to P0)
    state = (applyCallCell(state, 0, 'F7') as { ok: true; state: GameState }).state;
    const res = applyCallCell(state, 0, 'F8');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players[0]!.calledOpponentCells['F8'].injuredCounts).toEqual({ army: 1 });
    expect(res.state.players[0]!.calledOpponentCells['F8'].summaryText).toBe('Army injured');
  });

  it('excludes the unit destroyed by this very call from the injured count', () => {
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'C1' },
      { type: 'tank', cell: 'C12' },
      { type: 'firefighter', cell: 'E1' },
      { type: 'firefighter', cell: 'E12' },
      { type: 'army', cell: 'F7' },
      { type: 'army', cell: 'F8' },
    ];
    const state = startPlayingGame(P0_DEFAULT, p1);
    const res = applyCallCell(state, 0, 'F7');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players[0]!.calledOpponentCells['F7'].injuredCounts).toEqual({ army: 1 });
  });

  it('excludes mines from the injured count', () => {
    let state = startPlayingGame();
    state = (applyCallCell(state, 0, 'A5') as { ok: true; state: GameState }).state;
    state = (applyPlaceMine(state, 1, 'F8') as { ok: true; state: GameState }).state;
    const res = applyCallCell(state, 0, 'F7');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players[0]!.calledOpponentCells['F7'].injuredCounts).toEqual({});
    expect(res.state.players[0]!.calledOpponentCells['F7'].summaryText).toBe('Nothing');
  });

  it('excludes non-adjacent cells from the injured count', () => {
    const p1: UnitPlacementInput[] = [
      { type: 'submarine', cell: 'A1' },
      { type: 'submarine', cell: 'A12' },
      { type: 'tank', cell: 'C1' },
      { type: 'tank', cell: 'C12' },
      { type: 'firefighter', cell: 'E1' },
      { type: 'firefighter', cell: 'E12' },
      { type: 'army', cell: 'F6' },
      { type: 'army', cell: 'F10' },
    ];
    const state = startPlayingGame(P0_DEFAULT, p1);
    const res = applyCallCell(state, 0, 'F8');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.players[0]!.calledOpponentCells['F8'].injuredCounts).toEqual({});
    expect(res.state.players[0]!.calledOpponentCells['F8'].summaryText).toBe('Nothing');
  });
});

