import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  ALL_CELLS,
  applyIntent,
  applyTurnTimeout,
  cancelRematch,
  chooseBotIntent,
  declineRematch,
  oppositePlayer,
  placeUnits,
  projectStateForPlayer,
  requestRematch,
  setPlayerReady,
  type ClientToServerEvents,
  type GameIntent,
  type PlayerIndex,
  type ServerToClientEvents,
} from '@injured-destroyed/shared';
import { RoomManager, type RoomRecord } from './roomManager.js';

export interface GameServerOptions {
  port?: number;
  clientOrigin?: string | string[];
  serveClientDist?: boolean;
  botDelayMs?: number;
}

export interface GameServerInstance {
  app: express.Express;
  httpServer: http.Server;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  roomManager: RoomManager;
  listen: () => Promise<number>;
  close: () => Promise<void>;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createGameServer(options: GameServerOptions = {}): GameServerInstance {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const rawCorsOrigin = process.env.CORS_ORIGIN ?? process.env.CLIENT_ORIGIN;
  const origin: boolean | string | string[] =
    options.clientOrigin ??
    (rawCorsOrigin && rawCorsOrigin.trim().length > 0
      ? rawCorsOrigin.split(',').map((s) => s.trim())
      : isProd
        ? false
        : '*');

  app.use(cors({ origin }));
  app.use(express.json());

  const roomManager = new RoomManager();

  app.get('/health', (_req, res) => {
    res.status(200).send('ok');
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomManager.size });
  });

  // Serve built Vite frontend in production monolithic deploys
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  const shouldServeClient =
    options.serveClientDist ??
    (isProd && fs.existsSync(clientDistPath));

  if (shouldServeClient && fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin, methods: ['GET', 'POST'] },
    transports: ['websocket', 'polling'],
  });

  const sweepInterval = setInterval(() => {
    roomManager.cleanupExpiredRooms(30 * 60_000);
    roomManager.cleanupExpiredQueue(10 * 60_000);
  }, 5 * 60_000);
  sweepInterval.unref();

  function emitStateToRoom(room: RoomRecord): void {
    const now = Date.now();
    for (const slot of [0, 1] as const) {
      const socketId = room.socketIds[slot];
      const player = room.state.players[slot];
      if (!socketId || !player) continue;
      io.to(socketId).emit('game:state', projectStateForPlayer(room.state, slot, now));
    }
  }

  function scheduleTurnTimer(room: RoomRecord): void {
    roomManager.clearTurnTimer(room);
    if (
      room.state.phase !== 'playing' ||
      room.state.settings.turnTimerSeconds <= 0 ||
      room.state.turnDeadline === null
    ) {
      return;
    }

    const delayMs = Math.max(50, room.state.turnDeadline - Date.now());
    room.turnTimerHandle = setTimeout(() => {
      room.turnTimerHandle = null;
      if (room.state.phase !== 'playing') return;
      const timedOutPlayer = room.state.currentTurn;
      const res = applyTurnTimeout(room.state, Date.now());
      if (!res.ok) return;
      room.state = res.state;
      room.lastActivityAt = Date.now();
      emitStateToRoom(room);

      for (const slot of [0, 1] as const) {
        const sid = room.socketIds[slot];
        if (!sid) continue;
        io.to(sid).emit('game:notice', {
          kind: 'turn_timeout',
          message:
            slot === timedOutPlayer
              ? 'Time expired — your turn passed.'
              : 'Opponent ran out of time — your turn!',
        });
      }

      scheduleTurnTimer(room);
      scheduleBotTurnIfNeeded(room);
    }, delayMs);
    room.turnTimerHandle.unref();
  }

  function emitPostIntentNotices(
    room: RoomRecord,
    actor: PlayerIndex,
    intent: GameIntent,
    turnSkippedByMine: PlayerIndex | undefined,
    hitKind?: string
  ): void {
    const oppIndex = oppositePlayer(actor);
    const oppSocketId = room.socketIds[oppIndex];

    if ((intent.type === 'place_mine' || intent.type === 'place_decoy') && oppSocketId) {
      io.to(oppSocketId).emit('game:notice', {
        kind: 'trap_placed',
        message: 'Trap placed',
      });
    } else if (intent.type === 'call' && hitKind === 'mine' && oppSocketId) {
      io.to(oppSocketId).emit('game:notice', {
        kind: 'mine_triggered',
        message: 'Your mine was triggered, you get an extra turn',
      });
    }

    if (turnSkippedByMine !== undefined) {
      for (const slot of [0, 1] as const) {
        const sid = room.socketIds[slot];
        if (!sid) continue;
        io.to(sid).emit('game:notice', {
          kind: 'mine_skipped',
          message:
            slot === turnSkippedByMine
              ? 'TURN SKIPPED: you hit a mine'
              : 'EXTRA TURN: Opponent hit your mine',
        });
      }
    }
  }

  function scheduleBotTurnIfNeeded(room: RoomRecord): void {
    roomManager.clearBotTimer(room);
    if (
      room.botSlot === null ||
      room.state.phase !== 'playing' ||
      room.state.currentTurn !== room.botSlot
    ) {
      return;
    }

    const botSlot = room.botSlot;
    const delayMs = options.botDelayMs ?? (800 + Math.floor(Math.random() * 700));
    room.botTimerHandle = setTimeout(() => {
      room.botTimerHandle = null;
      if (room.state.phase !== 'playing' || room.state.currentTurn !== botSlot) return;

      const botView = projectStateForPlayer(room.state, botSlot, Date.now());
      let intent = chooseBotIntent(botView, room.botDifficulty);
      let res = applyIntent(room.state, botSlot, intent, Date.now());

      if (!res.ok) {
        const fallbackCell = ALL_CELLS.find((c) => !botView.roughGrid.calls[c]);
        if (!fallbackCell) return;
        intent = { type: 'call', cell: fallbackCell };
        res = applyIntent(room.state, botSlot, intent, Date.now());
        if (!res.ok) return;
      }

      room.state = res.state;
      room.lastActivityAt = Date.now();
      emitStateToRoom(room);
      emitPostIntentNotices(room, botSlot, intent, res.turnSkippedByMine, res.event?.hit);

      if (room.state.phase === 'playing') {
        scheduleTurnTimer(room);
        scheduleBotTurnIfNeeded(room);
      } else {
        roomManager.clearTurnTimer(room);
      }
    }, delayMs);
    room.botTimerHandle.unref();
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      try {
        const { room, playerToken, playerIndex } = roomManager.createRoom(
          socket.id,
          payload?.settings,
          { vsBot: payload?.vsBot, botDifficulty: payload?.botDifficulty }
        );
        socket.join(`room:${room.code}`);
        ack({ ok: true, roomCode: room.code, playerToken, you: playerIndex });
        emitStateToRoom(room);
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Failed to create room.' });
      }
    });

    socket.on('room:join', (payload, ack) => {
      const code = payload?.roomCode ?? '';
      const joined = roomManager.joinRoom(code, socket.id);
      if (!joined.ok) {
        ack({ ok: false, error: joined.error });
        return;
      }
      socket.join(`room:${joined.room.code}`);
      ack({
        ok: true,
        roomCode: joined.room.code,
        playerToken: joined.playerToken,
        you: joined.playerIndex,
      });
      emitStateToRoom(joined.room);
    });

    socket.on('room:rejoin', (payload, ack) => {
      const res = roomManager.rejoinRoom(
        payload?.roomCode ?? '',
        payload?.playerToken ?? '',
        socket.id
      );
      if (!res.ok) {
        ack({ ok: false, error: res.error });
        return;
      }
      socket.join(`room:${res.room.code}`);
      ack({ ok: true, roomCode: res.room.code, you: res.playerIndex });
      emitStateToRoom(res.room);

      const oppSocketId = res.room.socketIds[oppositePlayer(res.playerIndex)];
      if (oppSocketId) {
        io.to(oppSocketId).emit('game:notice', {
          kind: 'opponent_reconnected',
          message: 'Opponent reconnected.',
        });
      }
    });

    socket.on('setup:place', (payload, ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }
      const res = placeUnits(ctx.room.state, ctx.playerIndex, payload?.placements ?? []);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      ctx.room.lastActivityAt = Date.now();
      ack?.({ ok: true });
      emitStateToRoom(ctx.room);
    });

    socket.on('setup:ready', (payload, ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }
      const prevPhase = ctx.room.state.phase;
      const res = setPlayerReady(ctx.room.state, ctx.playerIndex, Boolean(payload?.ready));
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      ctx.room.lastActivityAt = Date.now();
      ack?.({ ok: true });
      emitStateToRoom(ctx.room);

      if (prevPhase !== 'playing' && ctx.room.state.phase === 'playing') {
        scheduleTurnTimer(ctx.room);
        scheduleBotTurnIfNeeded(ctx.room);
      }
    });

    socket.on('game:intent', (intent, ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }

      const res = applyIntent(ctx.room.state, ctx.playerIndex, intent, Date.now());
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        socket.emit('game:error', { message: res.error });
        return;
      }

      ctx.room.state = res.state;
      ctx.room.lastActivityAt = Date.now();
      ack?.({ ok: true });

      emitStateToRoom(ctx.room);
      emitPostIntentNotices(ctx.room, ctx.playerIndex, intent, res.turnSkippedByMine, res.event?.hit);

      if (ctx.room.state.phase === 'playing') {
        scheduleTurnTimer(ctx.room);
        scheduleBotTurnIfNeeded(ctx.room);
      } else {
        roomManager.clearTurnTimer(ctx.room);
        roomManager.clearBotTimer(ctx.room);
      }
    });

    socket.on('game:rematch', (ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }

      const oppIndex = oppositePlayer(ctx.playerIndex);
      const oppSocketId = ctx.room.socketIds[oppIndex];
      const oppWasWaiting = Boolean(ctx.room.state.players[oppIndex]?.wantsRematch);

      let res = requestRematch(ctx.room.state, ctx.playerIndex);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;

      if (ctx.room.botSlot !== null) {
        const botRematch = requestRematch(ctx.room.state, ctx.room.botSlot);
        if (botRematch.ok) {
          ctx.room.state = roomManager.prepareBotSetup(botRematch.state, ctx.room.botSlot);
        }
      }

      ctx.room.lastActivityAt = Date.now();
      roomManager.clearTurnTimer(ctx.room);
      roomManager.clearBotTimer(ctx.room);
      ack?.({ ok: true });
      emitStateToRoom(ctx.room);

      if (
        ctx.room.botSlot === null &&
        ctx.room.state.phase === 'finished' &&
        !oppWasWaiting &&
        oppSocketId
      ) {
        io.to(oppSocketId).emit('rematch:requested', {
          from: ctx.playerIndex,
          name: 'Opponent',
        });
      }
    });

    socket.on('game:rematch:accept', (ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }
      const res = requestRematch(ctx.room.state, ctx.playerIndex);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      ctx.room.lastActivityAt = Date.now();
      roomManager.clearTurnTimer(ctx.room);
      roomManager.clearBotTimer(ctx.room);
      ack?.({ ok: true });
      emitStateToRoom(ctx.room);
    });

    socket.on('game:rematch:decline', (ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }
      const oppIndex = oppositePlayer(ctx.playerIndex);
      const oppSocketId = ctx.room.socketIds[oppIndex];
      const res = declineRematch(ctx.room.state, ctx.playerIndex);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      ctx.room.lastActivityAt = Date.now();
      ack?.({ ok: true });
      emitStateToRoom(ctx.room);
      if (oppSocketId) {
        io.to(oppSocketId).emit('rematch:declined', {
          by: ctx.playerIndex,
          name: 'Opponent',
        });
      }
    });

    socket.on('game:rematch:cancel', (ack) => {
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        ack?.({ ok: false, error: 'You are not in an active room.' });
        return;
      }
      const oppIndex = oppositePlayer(ctx.playerIndex);
      const oppSocketId = ctx.room.socketIds[oppIndex];
      const res = cancelRematch(ctx.room.state, ctx.playerIndex);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ctx.room.state = res.state;
      ctx.room.lastActivityAt = Date.now();
      ack?.({ ok: true });
      emitStateToRoom(ctx.room);
      if (oppSocketId) {
        io.to(oppSocketId).emit('rematch:cancelled', {
          by: ctx.playerIndex,
        });
      }
    });

    socket.on('queue:join', (ack) => {
      try {
        const result = roomManager.joinQueue(socket.id);
        if (result.status === 'matched') {
          const s0 = io.sockets.sockets.get(result.p0SocketId);
          const s1 = io.sockets.sockets.get(result.p1SocketId);
          s0?.join(`room:${result.room.code}`);
          s1?.join(`room:${result.room.code}`);
          ack?.({ ok: true });
          io.to(result.p0SocketId).emit('queue:matched', {
            roomCode: result.room.code,
            playerToken: result.tokens[0],
            you: 0,
          });
          io.to(result.p1SocketId).emit('queue:matched', {
            roomCode: result.room.code,
            playerToken: result.tokens[1],
            you: 1,
          });
          emitStateToRoom(result.room);
          return;
        }
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to join matchmaking queue.',
        });
      }
    });

    socket.on('queue:cancel', (ack) => {
      roomManager.cancelQueue(socket.id);
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      roomManager.cancelQueue(socket.id);
      const result = roomManager.handleDisconnect(socket.id);
      if (!result) return;
      emitStateToRoom(result.room);
      if (result.opponentSocketId) {
        io.to(result.opponentSocketId).emit('game:notice', {
          kind: 'opponent_disconnected',
          message: 'Opponent disconnected — waiting for them to reconnect.',
        });
      }
    });
  });

  return {
    app,
    httpServer,
    io,
    roomManager,
    listen: () =>
      new Promise<number>((resolve) => {
        const targetPort = options.port ?? Number(process.env.PORT ?? 3001);
        httpServer.listen(targetPort, '0.0.0.0', () => {
          const addr = httpServer.address();
          resolve(typeof addr === 'object' && addr ? addr.port : targetPort);
        });
      }),
    close: async () => {
      clearInterval(sweepInterval);
      roomManager.disposeAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
      if (httpServer.listening) {
        await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      }
    },
  };
}

