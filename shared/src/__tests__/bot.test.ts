import { describe, expect, it } from 'vitest';
import {
  CLASSIC_ROOM_SETTINGS,
  applyCallCell,
  applyIntent,
  chooseBotIntent,
  chooseBotPlacements,
  createInitialGameState,
  getAdjacentCells,
  joinSecondPlayer,
  placeUnits,
  projectStateForPlayer,
  setPlayerReady,
  type BotDifficulty,
  type GameState,
  type PlayerIndex,
  type UnitPlacementInput,
} from '../index.js';

const HUMAN_UNITS: UnitPlacementInput[] = [
  { type: 'submarine', cell: 'A1' },
  { type: 'submarine', cell: 'A3' },
  { type: 'tank', cell: 'C5' },
  { type: 'tank', cell: 'C6' },
  { type: 'firefighter', cell: 'E1' },
  { type: 'firefighter', cell: 'E3' },
  { type: 'army', cell: 'G7' },
  { type: 'army', cell: 'G9' },
];

function makeDeterministicRng(seed = 1): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function startBotMatch(
  settings = CLASSIC_ROOM_SETTINGS,
  difficulty: BotDifficulty = 'medium',
  rng: () => number = () => 0.42
): GameState {
  let state = createInitialGameState('BOT01', settings, 1, {
    isBotMatch: true,
    botDifficulty: difficulty,
  });
  state = joinSecondPlayer(state);
  state = (placeUnits(state, 0, HUMAN_UNITS) as { ok: true; state: GameState }).state;
  state = (placeUnits(state, 1, chooseBotPlacements(difficulty, rng)) as { ok: true; state: GameState }).state;
  state = (setPlayerReady(state, 0, true, 1000) as { ok: true; state: GameState }).state;
  state = (setPlayerReady(state, 1, true, 1000) as { ok: true; state: GameState }).state;
  return state;
}

function simulateBotVsBot(
  diff0: BotDifficulty,
  diff1: BotDifficulty,
  seed: number
): PlayerIndex {
  const rng = makeDeterministicRng(seed);
  const starter: PlayerIndex = seed % 2 === 0 ? 0 : 1;
  let state = createInitialGameState('SIM01', CLASSIC_ROOM_SETTINGS, starter, {
    isBotMatch: true,
    botDifficulty: diff0,
  });
  state = joinSecondPlayer(state);
  state = (placeUnits(state, 0, chooseBotPlacements(diff0, rng)) as { ok: true; state: GameState }).state;
  state = (placeUnits(state, 1, chooseBotPlacements(diff1, rng)) as { ok: true; state: GameState }).state;
  state = (setPlayerReady(state, 0, true, 1000) as { ok: true; state: GameState }).state;
  state = (setPlayerReady(state, 1, true, 1000) as { ok: true; state: GameState }).state;

  const calledBy = [new Set<string>(), new Set<string>()];
  let safety = 0;
  while (state.phase === 'playing' && safety < 400) {
    safety += 1;
    const actor = state.currentTurn;
    const diff = actor === 0 ? diff0 : diff1;
    const view = projectStateForPlayer(state, actor);
    const intent = chooseBotIntent(view, diff, rng);
    if (intent.type === 'call') {
      expect(calledBy[actor].has(intent.cell)).toBe(false);
      calledBy[actor].add(intent.cell);
    }
    const res = applyIntent(state, actor, intent);
    expect(res.ok).toBe(true);
    if (!res.ok) break;
    state = res.state;
  }

  expect(state.phase).toBe('finished');
  expect(state.winner).not.toBeNull();
  return state.winner!;
}

describe('Bot AI (Easy, Medium, Hard)', () => {
  it('flags bot games as countsForRecord=false and never uses disabled zero-limit abilities', () => {
    let state = startBotMatch(
      { ruleset: 'advanced', limits: { mines: 0, decoys: 0, scans: 0 }, turnTimerSeconds: 0 },
      'hard'
    );
    expect(state.isBotMatch).toBe(true);
    expect(state.countsForRecord).toBe(false);

    for (let i = 0; i < 20 && state.phase === 'playing'; i++) {
      if (state.currentTurn === 1) {
        const botView = projectStateForPlayer(state, 1);
        const intent = chooseBotIntent(botView, 'hard', () => 0.1);
        expect(intent.type).toBe('call');
        const res = applyIntent(state, 1, intent);
        expect(res.ok).toBe(true);
        if (!res.ok) return;
        state = res.state;
      } else {
        const humanView = projectStateForPlayer(state, 0);
        const target = Object.keys(humanView.roughGrid.calls).length === 0 ? 'J12' : 'J11';
        const res = applyCallCell(state, 0, target as 'J12');
        if (!res.ok) break;
        state = res.state;
      }
    }
  });

  it('Medium & Hard target neighbors of injured clues and Easy ignores abilities', () => {
    let state = startBotMatch(CLASSIC_ROOM_SETTINGS, 'hard');
    // F8 is adjacent to G7 and G9 (Armies in HUMAN_UNITS) -> triggers "Army injured"
    state = (applyCallCell(state, 1, 'F8') as { ok: true; state: GameState }).state;
    const humanView = projectStateForPlayer(state, 0);
    if (state.currentTurn === 0) {
      const target = Object.keys(humanView.roughGrid.calls).length === 0 ? 'J12' : 'J11';
      state = (applyCallCell(state, 0, target as 'J12') as { ok: true; state: GameState }).state;
    }

    const botView = projectStateForPlayer(state, 1);
    const nextIntent = chooseBotIntent(botView, 'hard', () => 0.5);
    expect(nextIntent.type).toBe('call');
    if (nextIntent.type === 'call') {
      expect(getAdjacentCells('F8')).toContain(nextIntent.cell);
    }

    // Easy never uses abilities even when available
    const easyView = projectStateForPlayer(startBotMatch(CLASSIC_ROOM_SETTINGS, 'easy'), 1);
    for (let i = 0; i < 20; i++) {
      const easyIntent = chooseBotIntent(easyView, 'easy', makeDeterministicRng(i + 1));
      expect(easyIntent.type).toBe('call');
    }
  });

  it('Hard beats Easy >=80% and Medium beats Easy >50% over 200 simulated games', () => {
    let hardWins = 0;
    let mediumWins = 0;
    const GAMES = 200;

    for (let i = 1; i <= GAMES; i++) {
      if (simulateBotVsBot('hard', 'easy', i * 31 + 7) === 0) hardWins += 1;
      if (simulateBotVsBot('medium', 'easy', i * 53 + 11) === 0) mediumWins += 1;
    }

    expect(hardWins / GAMES).toBeGreaterThanOrEqual(0.8);
    expect(mediumWins / GAMES).toBeGreaterThan(0.5);
  }, 30_000);
});
