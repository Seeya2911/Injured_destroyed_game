export const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const;
export const COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export type RowLetter = (typeof ROWS)[number];
export type ColNumber = (typeof COLS)[number];
export type CellId = `${RowLetter}${ColNumber}`;

export const UNIT_TYPES = ['submarine', 'tank', 'firefighter', 'army'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const UNIT_ROSTER_COUNTS: Record<UnitType, number> = {
  submarine: 2,
  tank: 2,
  firefighter: 2,
  army: 2,
};

export const TOTAL_UNITS_PER_PLAYER = 8;

export interface UnitMetadata {
  type: UnitType;
  letter: 'S' | 'T' | 'F' | 'A';
  label: string;
  pluralLabel: string;
  injuredStamp: string;
  injuredCode: 'SI' | 'TI' | 'FI' | 'AI';
  abilityName: string | null;
  abilityDescription: string | null;
}

export const UNIT_META: Record<UnitType, UnitMetadata> = {
  submarine: {
    type: 'submarine',
    letter: 'S',
    label: 'Submarine',
    pluralLabel: 'Submarines',
    injuredStamp: 'Submarine injured',
    injuredCode: 'SI',
    abilityName: null,
    abilityDescription: null,
  },
  tank: {
    type: 'tank',
    letter: 'T',
    label: 'Tank',
    pluralLabel: 'Tanks',
    injuredStamp: 'Tank injured',
    injuredCode: 'TI',
    abilityName: 'Tank Scan',
    abilityDescription:
      'Once per game (requires a living Tank): scan any row or column. Returns only "Something here" or "Nothing here" (real living units only; decoys excluded).',
  },
  firefighter: {
    type: 'firefighter',
    letter: 'F',
    label: 'Firefighter',
    pluralLabel: 'Firefighters',
    injuredStamp: 'Firefighter injured',
    injuredCode: 'FI',
    abilityName: null,
    abilityDescription: null,
  },
  army: {
    type: 'army',
    letter: 'A',
    label: 'Army',
    pluralLabel: 'Armies',
    injuredStamp: 'Army injured',
    injuredCode: 'AI',
    abilityName: null,
    abilityDescription: null,
  },
};

export type PlayerIndex = 0 | 1;

export type GamePhase = 'lobby' | 'setup' | 'playing' | 'finished';

export type Ruleset = 'classic' | 'advanced';

export interface RoomLimits {
  mines: number;
  decoys: number;
  scans: number;
}

export interface RoomSettings {
  ruleset: Ruleset;
  limits: RoomLimits;
  turnTimerSeconds: 0 | 30;
}

export const CLASSIC_LIMITS: RoomLimits = {
  mines: 1,
  decoys: 1,
  scans: 1,
};

export const ADVANCED_DEFAULT_LIMITS: RoomLimits = {
  mines: 3,
  decoys: 2,
  scans: 2,
};

export const CLASSIC_ROOM_SETTINGS: RoomSettings = {
  ruleset: 'classic',
  limits: { ...CLASSIC_LIMITS },
  turnTimerSeconds: 0,
};

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  ruleset: 'classic',
  limits: { ...CLASSIC_LIMITS },
  turnTimerSeconds: 0,
};

export interface UnitPlacementInput {
  type: UnitType;
  cell: CellId;
}

export interface BoardUnit {
  id: string;
  type: UnitType;
  cell: CellId;
  alive: boolean;
  destroyedTurn?: number;
}

export interface MineTrap {
  cell: CellId;
  active: boolean;
  placedTurn: number;
  triggeredTurn?: number;
}

export interface DecoyTrap {
  cell: CellId;
  fakeType: UnitType;
  active: boolean;
  placedTurn: number;
  revealedTurn?: number;
}

export type CellHitKind = 'nothing' | 'unit' | 'mine' | 'decoy';

export type InjuredCounts = Partial<Record<UnitType, number>>;

export interface CalledCellRecord {
  cell: CellId;
  turnNumber: number;
  hit: CellHitKind;
  destroyedUnitType?: UnitType;
  injuredCounts: InjuredCounts;
  summaryText: string;
}

export interface PlayerAbilityCounts {
  minesLeft: number;
  decoysLeft: number;
  scansLeft: number;
}

export interface PlayerState {
  index: PlayerIndex;
  connected: boolean;
  ready: boolean;
  wantsRematch: boolean;
  units: BoardUnit[];
  mines: MineTrap[];
  decoys: DecoyTrap[];
  calledOpponentCells: Record<string, CalledCellRecord>;
  abilityCounts: PlayerAbilityCounts;
  pendingMineSkip: boolean;
}

export type LogEntryKind =
  | 'call'
  | 'tank_scan'
  | 'trap_placed'
  | 'turn_skipped'
  | 'turn_timeout'
  | 'game_over';

export interface PublicLogEntry {
  id: string;
  turnNumber: number;
  actor: PlayerIndex;
  kind: LogEntryKind;
  cell?: CellId;
  hit?: CellHitKind;
  destroyedUnitType?: UnitType;
  injuredCounts?: InjuredCounts;
  extraTurn?: boolean;
  scanAxis?: 'row' | 'col';
  scanTarget?: RowLetter | ColNumber;
  scanDetected?: boolean;
  timestamp: number;
}

export interface ReplayBoardSnapshot {
  units: BoardUnit[];
  mines: MineTrap[];
  decoys: DecoyTrap[];
  incomingCalls: Record<string, CalledCellRecord>;
}

export type ReplayFrameKind = LogEntryKind | 'place_mine' | 'place_decoy';

export interface ReplayFrame {
  step: number;
  turnNumber: number;
  actor: PlayerIndex;
  kind: ReplayFrameKind;
  cell?: CellId;
  hit?: CellHitKind;
  destroyedUnitType?: UnitType;
  injuredCounts?: InjuredCounts;
  extraTurn?: boolean;
  scanAxis?: 'row' | 'col';
  scanTarget?: RowLetter | ColNumber;
  scanDetected?: boolean;
  decoyFakeType?: UnitType;
  skippedPlayer?: PlayerIndex;
  boards: [ReplayBoardSnapshot, ReplayBoardSnapshot];
}

export interface ReplayData {
  initialBoards: [ReplayBoardSnapshot, ReplayBoardSnapshot];
  frames: ReplayFrame[];
}

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export interface GameState {
  roomCode: string;
  gameNumber: number;
  phase: GamePhase;
  settings: RoomSettings;
  isBotMatch: boolean;
  countsForRecord: boolean;
  botDifficulty: BotDifficulty;
  players: [PlayerState | null, PlayerState | null];
  currentTurn: PlayerIndex;
  startingPlayer: PlayerIndex;
  isExtraTurn: boolean;
  mineBonusTurnFor: PlayerIndex | null;
  turnNumber: number;
  winner: PlayerIndex | null;
  turnDeadline: number | null;
  logs: PublicLogEntry[];
  replayInitialBoards: [ReplayBoardSnapshot, ReplayBoardSnapshot] | null;
  replayFrames: ReplayFrame[];
}

export interface UnitTypeRosterSummary {
  type: UnitType;
  total: number;
  destroyed: number;
  alive: number;
}

export interface ClientAbilityAvailability {
  remaining: number;
  limit: number;
  used: boolean;
  enabledByRoom: boolean;
  canUseNow: boolean;
  reasonIfDisabled?: string;
}

export interface ClientGameView {
  roomCode: string;
  gameNumber: number;
  phase: GamePhase;
  settings: RoomSettings;
  isBotMatch: boolean;
  countsForRecord: boolean;
  botDifficulty: BotDifficulty;
  you: PlayerIndex;
  opponentJoined: boolean;
  opponentConnected: boolean;
  opponentReady: boolean;
  opponentWantsRematch: boolean;
  yourReady: boolean;
  yourWantsRematch: boolean;
  currentTurn: PlayerIndex;
  isExtraTurn: boolean;
  mineBonusTurn: boolean;
  turnNumber: number;
  winner: PlayerIndex | null;
  turnDeadline: number | null;
  serverNow: number;
  fairGrid: {
    units: BoardUnit[];
    mines: MineTrap[];
    decoys: DecoyTrap[];
    incomingCalls: Record<string, CalledCellRecord>;
  };
  roughGrid: {
    calls: Record<string, CalledCellRecord>;
  };
  yourRoster: BoardUnit[];
  opponentRoster: UnitTypeRosterSummary[];
  yourAbilities: {
    tankScan: ClientAbilityAvailability;
    mine: ClientAbilityAvailability;
    decoy: ClientAbilityAvailability;
  };
  abilityCounts: PlayerAbilityCounts;
  pendingMineSkip: {
    you: boolean;
    opponent: boolean;
  };
  logs: PublicLogEntry[];
  replay: ReplayData | null;
}

export type GameIntent =
  | { type: 'call'; cell: CellId }
  | { type: 'tank_scan'; axis: 'row' | 'col'; target: RowLetter | ColNumber }
  | { type: 'place_mine'; cell: CellId }
  | { type: 'place_decoy'; cell: CellId; fakeType: UnitType };

export type RuleResult<T = GameState> =
  | { ok: true; state: T; event?: PublicLogEntry; turnSkippedByMine?: PlayerIndex }
  | { ok: false; error: string };

export type RoughCellMark = 'none' | 'x' | 'plus';

export interface RoughCellNote {
  mark: RoughCellMark;
  suspectedUnit?: UnitType;
  injuredStamps: UnitType[];
}

export interface ClientToServerEvents {
  'room:create': (
    payload: {
      settings?: Partial<RoomSettings>;
      vsBot?: boolean;
      botDifficulty?: BotDifficulty;
    },
    ack: (res: { ok: true; roomCode: string; playerToken: string; you: PlayerIndex } | { ok: false; error: string }) => void
  ) => void;
  'room:join': (
    payload: { roomCode: string },
    ack: (res: { ok: true; roomCode: string; playerToken: string; you: PlayerIndex } | { ok: false; error: string }) => void
  ) => void;
  'room:rejoin': (
    payload: { roomCode: string; playerToken: string },
    ack: (res: { ok: true; roomCode: string; you: PlayerIndex } | { ok: false; error: string }) => void
  ) => void;
  'setup:place': (
    payload: { placements: UnitPlacementInput[] },
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'setup:ready': (
    payload: { ready: boolean },
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'game:intent': (
    payload: GameIntent,
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'game:rematch': (
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'game:rematch:accept': (
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'game:rematch:decline': (
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'game:rematch:cancel': (
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'queue:join': (
    ack?: (res: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  'queue:cancel': (
    ack?: (res: { ok: true }) => void
  ) => void;
}

export interface ServerToClientEvents {
  'game:state': (view: ClientGameView) => void;
  'game:notice': (notice: {
    kind: 'trap_placed' | 'mine_triggered' | 'mine_skipped' | 'turn_timeout' | 'opponent_disconnected' | 'opponent_reconnected';
    message: string;
  }) => void;
  'game:error': (payload: { message: string }) => void;
  'rematch:requested': (payload: { from: PlayerIndex; name: string }) => void;
  'rematch:declined': (payload: { by: PlayerIndex; name: string }) => void;
  'rematch:cancelled': (payload: { by: PlayerIndex }) => void;
  'queue:matched': (payload: { roomCode: string; playerToken: string; you: PlayerIndex }) => void;
}
