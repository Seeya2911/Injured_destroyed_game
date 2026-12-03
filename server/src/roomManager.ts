import crypto from 'node:crypto';
import {
  CLASSIC_ROOM_SETTINGS,
  chooseBotPlacements,
  createInitialGameState,
  joinSecondPlayer,
  oppositePlayer,
  placeUnits,
  setPlayerReady,
  validateRoomSettings,
  type BotDifficulty,
  type GameState,
  type PlayerIndex,
  type RoomSettings,
} from '@injured-destroyed/shared';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 5;

export interface RoomRecord {
  code: string;
  state: GameState;
  tokens: [string | null, string | null];
  socketIds: [string | null, string | null];
  botSlot: PlayerIndex | null;
  botDifficulty: BotDifficulty;
  turnTimerHandle: NodeJS.Timeout | null;
  botTimerHandle: NodeJS.Timeout | null;
  lastActivityAt: number;
}

export interface SocketBinding {
  roomCode: string;
  playerIndex: PlayerIndex;
}

export interface QueueEntry {
  socketId: string;
  joinedAt: number;
}

export class RoomManager {
  private rooms = new Map<string, RoomRecord>();
  private socketToBinding = new Map<string, SocketBinding>();
  private queue: QueueEntry[] = [];

  get size(): number {
    return this.rooms.size;
  }

  get queueSize(): number {
    return this.queue.length;
  }

  joinQueue(
    socketId: string,
    now = Date.now()
  ):
    | { status: 'queued' }
    | {
        status: 'matched';
        room: RoomRecord;
        p0SocketId: string;
        p1SocketId: string;
        tokens: [string, string];
      } {
    this.cleanupExpiredQueue(10 * 60_000, now);

    // Prevent duplicate entry or self-matching
    if (this.queue.some((q) => q.socketId === socketId)) {
      return { status: 'queued' };
    }

    // Find first waiting opponent (FIFO) that is not the same socket
    const oppIdx = this.queue.findIndex((q) => q.socketId !== socketId);
    if (oppIdx !== -1) {
      const [opp] = this.queue.splice(oppIdx, 1);
      const created = this.createRoom(opp.socketId, CLASSIC_ROOM_SETTINGS);
      const joined = this.joinRoom(created.room.code, socketId);
      if (joined.ok) {
        return {
          status: 'matched',
          room: joined.room,
          p0SocketId: opp.socketId,
          p1SocketId: socketId,
          tokens: [created.playerToken, joined.playerToken],
        };
      }
      // Fallback if join somehow failed: re-queue current player
      this.queue.push({ socketId, joinedAt: now });
      return { status: 'queued' };
    }

    this.queue.push({ socketId, joinedAt: now });
    return { status: 'queued' };
  }

  cancelQueue(socketId: string): boolean {
    const before = this.queue.length;
    this.queue = this.queue.filter((q) => q.socketId !== socketId);
    return this.queue.length !== before;
  }

  cleanupExpiredQueue(maxAgeMs = 10 * 60_000, now = Date.now()): number {
    const before = this.queue.length;
    this.queue = this.queue.filter((q) => now - q.joinedAt <= maxAgeMs);
    return before - this.queue.length;
  }

  getRoom(roomCode: string): RoomRecord | undefined {
    return this.rooms.get(roomCode.trim().toUpperCase());
  }

  getBySocket(socketId: string): { room: RoomRecord; playerIndex: PlayerIndex } | null {
    const binding = this.socketToBinding.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.roomCode);
    if (!room) {
      this.socketToBinding.delete(socketId);
      return null;
    }
    return { room, playerIndex: binding.playerIndex };
  }

  createRoom(
    socketId: string,
    settings?: Partial<RoomSettings>,
    options?: { vsBot?: boolean; botDifficulty?: BotDifficulty }
  ): { room: RoomRecord; playerToken: string; playerIndex: PlayerIndex } {
    this.detachSocket(socketId);

    const vsBot = Boolean(options?.vsBot);
    const validated = validateRoomSettings(
      settings ?? (vsBot ? CLASSIC_ROOM_SETTINGS : undefined)
    );
    if (!validated.ok) {
      throw new Error(validated.error);
    }

    const code = this.generateUniqueCode();
    const playerToken = generateToken();
    const startingPlayer: PlayerIndex = Math.random() < 0.5 ? 0 : 1;
    const botDifficulty: BotDifficulty =
      options?.botDifficulty === 'easy'
        ? 'easy'
        : options?.botDifficulty === 'hard'
          ? 'hard'
          : 'medium';
    let state = createInitialGameState(code, validated.settings, startingPlayer, {
      isBotMatch: vsBot,
      botDifficulty,
    });

    if (vsBot) {
      state = joinSecondPlayer(state);
      state = this.prepareBotSetup(state, 1, botDifficulty);
    }

    const room: RoomRecord = {
      code,
      state,
      tokens: [playerToken, null],
      socketIds: [socketId, null],
      botSlot: vsBot ? 1 : null,
      botDifficulty,
      turnTimerHandle: null,
      botTimerHandle: null,
      lastActivityAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToBinding.set(socketId, { roomCode: code, playerIndex: 0 });

    return { room, playerToken, playerIndex: 0 };
  }

  prepareBotSetup(
    state: GameState,
    botSlot: PlayerIndex,
    difficulty: BotDifficulty = state.botDifficulty ?? 'medium'
  ): GameState {
    let next = state;
    const placed = placeUnits(next, botSlot, chooseBotPlacements(difficulty));
    if (placed.ok) next = placed.state;
    const readied = setPlayerReady(next, botSlot, true, Date.now());
    if (readied.ok) next = readied.state;
    return next;
  }

  joinRoom(
    rawRoomCode: string,
    socketId: string
  ):
    | { ok: true; room: RoomRecord; playerToken: string; playerIndex: PlayerIndex }
    | { ok: false; error: string } {
    const code = rawRoomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" was not found.` };
    }
    if (room.state.players[1] !== null) {
      return { ok: false, error: `Room "${code}" already has two players.` };
    }

    this.detachSocket(socketId);

    const playerToken = generateToken();
    room.state = joinSecondPlayer(room.state);
    room.tokens[1] = playerToken;
    room.socketIds[1] = socketId;
    room.lastActivityAt = Date.now();

    this.socketToBinding.set(socketId, { roomCode: code, playerIndex: 1 });

    return { ok: true, room, playerToken, playerIndex: 1 };
  }

  rejoinRoom(
    rawRoomCode: string,
    playerToken: string,
    socketId: string
  ):
    | { ok: true; room: RoomRecord; playerIndex: PlayerIndex; previousSocketId: string | null }
    | { ok: false; error: string } {
    const code = rawRoomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" has expired or does not exist.` };
    }

    let matchedIndex: PlayerIndex | null = null;
    if (room.tokens[0] && timingSafeEqualStrings(room.tokens[0], playerToken)) {
      matchedIndex = 0;
    } else if (room.tokens[1] && timingSafeEqualStrings(room.tokens[1], playerToken)) {
      matchedIndex = 1;
    }

    if (matchedIndex === null || !room.state.players[matchedIndex]) {
      return { ok: false, error: 'Invalid player session token for this room.' };
    }

    const previousSocketId = room.socketIds[matchedIndex];
    if (previousSocketId && previousSocketId !== socketId) {
      this.socketToBinding.delete(previousSocketId);
    }

    this.detachSocket(socketId);
    room.socketIds[matchedIndex] = socketId;
    room.state.players[matchedIndex]!.connected = true;
    room.lastActivityAt = Date.now();
    this.socketToBinding.set(socketId, { roomCode: code, playerIndex: matchedIndex });

    return { ok: true, room, playerIndex: matchedIndex, previousSocketId };
  }

  handleDisconnect(
    socketId: string
  ): { room: RoomRecord; disconnectedPlayer: PlayerIndex; opponentSocketId: string | null } | null {
    const binding = this.socketToBinding.get(socketId);
    if (!binding) return null;

    this.socketToBinding.delete(socketId);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return null;

    if (room.socketIds[binding.playerIndex] !== socketId) {
      return null;
    }

    room.socketIds[binding.playerIndex] = null;
    if (room.state.players[binding.playerIndex]) {
      room.state.players[binding.playerIndex]!.connected = false;
    }
    room.lastActivityAt = Date.now();

    const oppIndex = oppositePlayer(binding.playerIndex);
    return {
      room,
      disconnectedPlayer: binding.playerIndex,
      opponentSocketId: room.socketIds[oppIndex],
    };
  }

  clearTurnTimer(room: RoomRecord): void {
    if (room.turnTimerHandle) {
      clearTimeout(room.turnTimerHandle);
      room.turnTimerHandle = null;
    }
  }

  clearBotTimer(room: RoomRecord): void {
    if (room.botTimerHandle) {
      clearTimeout(room.botTimerHandle);
      room.botTimerHandle = null;
    }
  }

  cleanupExpiredRooms(maxIdleMs: number, now = Date.now()): number {
    let removed = 0;
    for (const [code, room] of this.rooms.entries()) {
      const bothDisconnected = !room.socketIds[0] && !room.socketIds[1];
      const maxAge = bothDisconnected ? Math.min(maxIdleMs, 30 * 60_000) : maxIdleMs;
      if (now - room.lastActivityAt > maxAge) {
        this.clearTurnTimer(room);
        this.clearBotTimer(room);
        for (const sid of room.socketIds) {
          if (sid) this.socketToBinding.delete(sid);
        }
        this.rooms.delete(code);
        removed += 1;
      }
    }
    return removed;
  }

  disposeAll(): void {
    for (const room of this.rooms.values()) {
      this.clearTurnTimer(room);
      this.clearBotTimer(room);
    }
    this.rooms.clear();
    this.socketToBinding.clear();
    this.queue = [];
  }

  private detachSocket(socketId: string): void {
    const existing = this.socketToBinding.get(socketId);
    if (!existing) return;
    const oldRoom = this.rooms.get(existing.roomCode);
    if (oldRoom && oldRoom.socketIds[existing.playerIndex] === socketId) {
      oldRoom.socketIds[existing.playerIndex] = null;
      if (oldRoom.state.players[existing.playerIndex]) {
        oldRoom.state.players[existing.playerIndex]!.connected = false;
      }
    }
    this.socketToBinding.delete(socketId);
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Unable to generate unique room code.');
  }
}

function generateToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

