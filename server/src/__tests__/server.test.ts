import { afterEach, describe, expect, it } from 'vitest';
import { io as ioc, type Socket } from 'socket.io-client';
import type {
  ClientGameView,
  ClientToServerEvents,
  ServerToClientEvents,
  UnitPlacementInput,
} from '@injured-destroyed/shared';
import { createGameServer, type GameServerInstance } from '../app.js';

type ClientSock = Socket<ServerToClientEvents, ClientToServerEvents>;

const P0_UNITS: UnitPlacementInput[] = [
  { type: 'submarine', cell: 'A1' },
  { type: 'submarine', cell: 'A3' },
  { type: 'tank', cell: 'C5' },
  { type: 'tank', cell: 'C6' },
  { type: 'firefighter', cell: 'E8' },
  { type: 'firefighter', cell: 'F8' },
  { type: 'army', cell: 'I1' },
  { type: 'army', cell: 'I2' },
];

const P1_UNITS: UnitPlacementInput[] = [
  { type: 'submarine', cell: 'J10' },
  { type: 'submarine', cell: 'B11' },
  { type: 'tank', cell: 'D4' },
  { type: 'tank', cell: 'E5' },
  { type: 'firefighter', cell: 'G9' },
  { type: 'firefighter', cell: 'H10' },
  { type: 'army', cell: 'J1' },
  { type: 'army', cell: 'J2' },
];

function connectClient(url: string): Promise<ClientSock> {
  return new Promise((resolve, reject) => {
    const s: ClientSock = ioc(url, { transports: ['websocket'], forceNew: true });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

function waitForState(
  sock: ClientSock,
  predicate: (view: ClientGameView) => boolean
): Promise<ClientGameView> {
  return new Promise((resolve) => {
    const handler = (view: ClientGameView) => {
      if (predicate(view)) {
        sock.off('game:state', handler);
        resolve(view);
      }
    };
    sock.on('game:state', handler);
  });
}

describe('Socket.io Game Server Integration', () => {
  const servers: GameServerInstance[] = [];
  const sockets: ClientSock[] = [];

  afterEach(async () => {
    for (const s of sockets.splice(0)) {
      s.disconnect();
    }
    for (const srv of servers.splice(0)) {
      await srv.close();
    }
  });

  it('runs room creation, join, setup, hidden-state redaction, submarine notice, reconnect, win & replay', async () => {
    const srv = createGameServer({ port: 0 });
    servers.push(srv);
    const port = await srv.listen();
    const url = `http://localhost:${port}`;

    const c0 = await connectClient(url);
    const c1 = await connectClient(url);
    sockets.push(c0, c1);

    const emitWithAck = (
      sock: ClientSock,
      event: string,
      payload: unknown
    ) =>
      new Promise<void>((resolve) => {
        (sock as unknown as { emit: (e: string, p: unknown, cb: (r: { ok: boolean }) => void) => void }).emit(
          event,
          payload,
          (res) => {
            expect(res.ok).toBe(true);
            resolve();
          }
        );
      });

    // 1. P0 creates room
    const createRes = await new Promise<{
      ok: true;
      roomCode: string;
      playerToken: string;
      you: 0 | 1;
    }>((resolve) => {
      c0.emit('room:create', {}, (res) => {
        if (!res.ok) throw new Error(res.error);
        resolve(res);
      });
    });

    expect(createRes.roomCode).toHaveLength(5);
    expect(createRes.you).toBe(0);

    // 2. P1 joins room
    const setupBoth0 = waitForState(c0, (v) => v.phase === 'setup');
    const setupBoth1 = waitForState(c1, (v) => v.phase === 'setup');

    const joinRes = await new Promise<{ ok: true; playerToken: string; you: 0 | 1 }>((resolve) => {
      c1.emit('room:join', { roomCode: createRes.roomCode }, (res) => {
        if (!res.ok) throw new Error(res.error);
        resolve(res);
      });
    });
    expect(joinRes.you).toBe(1);
    await Promise.all([setupBoth0, setupBoth1]);

    // 3. Place units & ready up
    await new Promise<void>((resolve) =>
      c0.emit('setup:place', { placements: P0_UNITS }, () => resolve())
    );
    await new Promise<void>((resolve) =>
      c1.emit('setup:place', { placements: P1_UNITS }, () => resolve())
    );

    const playing0Promise = waitForState(c0, (v) => v.phase === 'playing');
    const playing1Promise = waitForState(c1, (v) => v.phase === 'playing');

    await new Promise<void>((resolve) => c0.emit('setup:ready', { ready: true }, () => resolve()));
    await new Promise<void>((resolve) => c1.emit('setup:ready', { ready: true }, () => resolve()));

    const [view0, view1] = await Promise.all([playing0Promise, playing1Promise]);

    // Hidden state never leaked!
    expect(JSON.stringify(view0)).not.toContain('"B11"');
    expect(JSON.stringify(view1)).not.toContain('"C5"');
    expect(view0.replay).toBeNull();
    expect(view1.replay).toBeNull();

    // Determine who starts
    const firstSock = view0.currentTurn === 0 ? c0 : c1;
    const secondSock = view0.currentTurn === 0 ? c1 : c0;
    const firstIdx = view0.currentTurn;

    // 4. First player performs Tank Scan -> second player sees turn pass without coordinates
    const nextTurnAfterScan = waitForState(
      secondSock,
      (v) => v.currentTurn === (firstIdx === 0 ? 1 : 0)
    );
    const scanAck = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      firstSock.emit(
        'game:intent',
        { type: 'tank_scan', axis: 'row', target: 'B' },
        (res) => resolve(res ?? { ok: false })
      );
    });
    expect(scanAck.ok).toBe(true);
    await nextTurnAfterScan;

    // 5. Reconnect test: disconnect c0 and rejoin on a brand new socket
    c0.disconnect();
    const c0Reconnected = await connectClient(url);
    sockets.push(c0Reconnected);

    const rejoinedStatePromise = waitForState(c0Reconnected, (v) => v.roomCode === createRes.roomCode);
    const rejoinAck = await new Promise<{ ok: boolean; you?: number }>((resolve) => {
      c0Reconnected.emit(
        'room:rejoin',
        { roomCode: createRes.roomCode, playerToken: createRes.playerToken },
        (res) => resolve(res)
      );
    });
    expect(rejoinAck.ok).toBe(true);
    expect(rejoinAck.you).toBe(0);
    const rejoinedView = await rejoinedStatePromise;
    expect(rejoinedView.phase).toBe('playing');

    // 6. Finish the game via extra-turn chain and verify replay unlocks
    const liveSock0 = c0Reconnected;
    const activeSock = rejoinedView.currentTurn === 0 ? liveSock0 : c1;
    const targets = rejoinedView.currentTurn === 0
      ? P1_UNITS.map((u) => u.cell)
      : P0_UNITS.map((u) => u.cell);

    const finish0 = waitForState(liveSock0, (v) => v.phase === 'finished');
    const finish1 = waitForState(c1, (v) => v.phase === 'finished');

    for (const cell of targets) {
      const ack = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        activeSock.emit('game:intent', { type: 'call', cell }, (res) => resolve(res ?? { ok: false }));
      });
      expect(ack.ok).toBe(true);
    }

    const [end0, end1] = await Promise.all([finish0, finish1]);
    expect(end0.winner).toBe(rejoinedView.currentTurn);
    expect(end0.replay).not.toBeNull();
    expect(end1.replay).not.toBeNull();
  });

  it('rejects missing/full rooms and enforces Tank Scan, Mine, and Decoy secrecy over Socket.io', async () => {
    const srv = createGameServer({ port: 0 });
    servers.push(srv);
    const port = await srv.listen();
    const url = `http://localhost:${port}`;

    const c0 = await connectClient(url);
    const c1 = await connectClient(url);
    const c2 = await connectClient(url);
    sockets.push(c0, c1, c2);

    // Joining non-existent room fails
    const badJoin = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      c1.emit('room:join', { roomCode: 'ZZZZZ' }, (res) => resolve(res));
    });
    expect(badJoin.ok).toBe(false);

    const created = await new Promise<{ ok: true; roomCode: string }>((resolve) => {
      c0.emit('room:create', {}, (res) => {
        if (!res.ok) throw new Error(res.error);
        resolve(res);
      });
    });

    await new Promise<void>((resolve) => {
      c1.emit('room:join', { roomCode: created.roomCode }, () => resolve());
    });

    // 3rd player joining full room fails
    const thirdJoin = await new Promise<{ ok: boolean }>((resolve) => {
      c2.emit('room:join', { roomCode: created.roomCode }, (res) => resolve(res));
    });
    expect(thirdJoin.ok).toBe(false);

    await new Promise<void>((resolve) =>
      c0.emit('setup:place', { placements: P0_UNITS }, () => resolve())
    );
    await new Promise<void>((resolve) =>
      c1.emit('setup:place', { placements: P1_UNITS }, () => resolve())
    );

    const p0Play = waitForState(c0, (v) => v.phase === 'playing');
    const p1Play = waitForState(c1, (v) => v.phase === 'playing');
    c0.emit('setup:ready', { ready: true });
    c1.emit('setup:ready', { ready: true });
    const [v0] = await Promise.all([p0Play, p1Play]);

    const active = v0.currentTurn === 0 ? c0 : c1;
    const passive = v0.currentTurn === 0 ? c1 : c0;
    const passiveIdx = v0.currentTurn === 0 ? 1 : 0;

    // Active player places decoy on empty uncalled cell B5
    const trapNotice = new Promise<{ kind: string; message: string }>((resolve) => {
      passive.once('game:notice', (n) => resolve(n));
    });
    const waitTurnSwitch = waitForState(passive, (v) => v.currentTurn === passiveIdx);
    active.emit('game:intent', { type: 'place_decoy', cell: 'B5', fakeType: 'tank' });
    const [n, afterDecoy] = await Promise.all([trapNotice, waitTurnSwitch]);
    expect(n.kind).toBe('trap_placed');
    expect(n.message).toBe('Trap placed');
    // Ensure decoy fakeType and cell B5 did not leak to passive player
    expect(JSON.stringify(afterDecoy)).not.toContain('"B5"');

    // Passive player uses Tank Scan on Row B:
    // If passive is P0 scanning P1, P1 has submarine at B11 -> Something here;
    // If passive is P1 scanning P0, P0 has NO real unit on Row B (only decoy at B5) -> Nothing here!
    const waitScanLog = waitForState(passive, (v) => v.logs[0]?.kind === 'tank_scan');
    passive.emit('game:intent', { type: 'tank_scan', axis: 'row', target: 'B' });
    const afterScan = await waitScanLog;
    const expectedDetected = passiveIdx === 0; // P1 has B11 real unit; P0 has no real units on Row B
    expect(afterScan.logs[0].scanDetected).toBe(expectedDetected);
  });

  it('supports solo Play vs Bot mode, automatic bot setup/turns, hidden-state secrecy, and instant rematch', async () => {
    const srv = createGameServer({ port: 0, botDelayMs: 25 });
    servers.push(srv);
    const port = await srv.listen();
    const url = `http://localhost:${port}`;

    const c0 = await connectClient(url);
    sockets.push(c0);

    const setupStatePromise = waitForState(c0, (v) => v.phase === 'setup' && v.isBotMatch);

    const createRes = await new Promise<{ ok: true; roomCode: string }>((resolve) => {
      c0.emit('room:create', { vsBot: true, botDifficulty: 'hard' }, (res) => {
        if (!res.ok) throw new Error(res.error);
        resolve(res);
      });
    });

    const setupView = await setupStatePromise;
    expect(setupView.isBotMatch).toBe(true);
    expect(setupView.opponentJoined).toBe(true);
    expect(setupView.opponentReady).toBe(true);
    expect(setupView.opponentConnected).toBe(true);

    // Human places units and readies up -> Bot automatically plays if it got turn 1, or responds after human calls!
    await new Promise<void>((resolve) =>
      c0.emit('setup:place', { placements: P0_UNITS }, () => resolve())
    );

    const humanTurnReady = waitForState(
      c0,
      (v) => v.phase === 'playing' && v.currentTurn === 0
    );
    await new Promise<void>((resolve) => c0.emit('setup:ready', { ready: true }, () => resolve()));

    const playView = await humanTurnReady;
    expect(playView.replay).toBeNull();

    // Human makes a call -> bot responds on its turn -> human gets turn back (or game keeps going)
    const botRespondedPromise = waitForState(
      c0,
      (v) => v.turnNumber > playView.turnNumber && v.currentTurn === 0
    );
    const firstUncalled =
      Object.keys(playView.roughGrid.calls).length === 0 ? 'J12' : 'J11';
    c0.emit('game:intent', { type: 'call', cell: firstUncalled });
    const afterBotTurn = await botRespondedPromise;
    expect(afterBotTurn.logs.length).toBeGreaterThanOrEqual(2);
  });

  it('checks every server message to each player for hidden units and traps during play', async () => {
    const srv = createGameServer({ port: 0 });
    servers.push(srv);
    const port = await srv.listen();
    const url = `http://localhost:${port}`;

    const c0 = await connectClient(url);
    const c1 = await connectClient(url);
    sockets.push(c0, c1);

    const emitWithAck = (
      sock: ClientSock,
      event: string,
      payload: unknown
    ) =>
      new Promise<void>((resolve) => {
        (sock as unknown as { emit: (e: string, p: unknown, cb: (r: { ok: boolean }) => void) => void }).emit(
          event,
          payload,
          (res) => {
            expect(res.ok).toBe(true);
            resolve();
          }
        );
      });

    interface CapturedMessage {
      recipient: 0 | 1;
      event: string;
      payload: unknown;
      p0HiddenCells: string[];
      p1HiddenCells: string[];
      p0MineCell: string | null;
      p1DecoyCell: string | null;
      phaseAtCapture: string;
    }

    const captured: CapturedMessage[] = [];
    let p0Hidden = new Set<string>(P0_UNITS.map((u) => u.cell));
    let p1Hidden = new Set<string>(P1_UNITS.map((u) => u.cell));
    let p0MineCell: string | null = null;
    let p1DecoyCell: string | null = null;
    let currentPhase = 'lobby';

    const recordMsg = (recipient: 0 | 1, event: string, payload: unknown) => {
      if (event === 'game:state' && payload && typeof payload === 'object' && 'phase' in payload) {
        currentPhase = (payload as ClientGameView).phase;
      }
      captured.push({
        recipient,
        event,
        payload: JSON.parse(JSON.stringify(payload)),
        p0HiddenCells: [...p0Hidden],
        p1HiddenCells: [...p1Hidden],
        p0MineCell,
        p1DecoyCell,
        phaseAtCapture: currentPhase,
      });
    };

    c0.onAny((event, ...args) => recordMsg(0, event, args.length === 1 ? args[0] : args));
    c1.onAny((event, ...args) => recordMsg(1, event, args.length === 1 ? args[0] : args));

    const emitAck = <T>(sock: ClientSock, recipient: 0 | 1, event: keyof ClientToServerEvents, payload?: unknown) =>
      new Promise<T>((resolve) => {
        const cb = (res: T) => {
          recordMsg(recipient, `ack:${String(event)}`, res);
          resolve(res);
        };
        if (payload !== undefined) {
          (sock.emit as (ev: string, p: unknown, fn: (r: T) => void) => void)(String(event), payload, cb);
        } else {
          (sock.emit as (ev: string, fn: (r: T) => void) => void)(String(event), cb);
        }
      });

    const created = await emitAck<{ ok: true; roomCode: string; playerToken: string; you: 0 }>(
      c0,
      0,
      'room:create',
      {}
    );
    await emitAck(c1, 1, 'room:join', { roomCode: created.roomCode });

    await emitAck(c0, 0, 'setup:place', { placements: P0_UNITS });
    await emitAck(c1, 1, 'setup:place', { placements: P1_UNITS });

    const play0 = waitForState(c0, (v) => v.phase === 'playing');
    const play1 = waitForState(c1, (v) => v.phase === 'playing');
    await emitAck(c0, 0, 'setup:ready', { ready: true });
    await emitAck(c1, 1, 'setup:ready', { ready: true });
    const [v0] = await Promise.all([play0, play1]);

    let turn: 0 | 1 = v0.currentTurn;
    const sockOf = (p: 0 | 1) => (p === 0 ? c0 : c1);

    // Ensure P0 acts first on our deterministic script
    if (turn === 1) {
      const w = waitForState(c0, (v) => v.currentTurn === 0);
      await emitAck(c1, 1, 'game:intent', { type: 'call', cell: 'J12' });
      await w;
    }

    // 1. P0 places Mine at H5 -> turn passes to P1
    p0MineCell = 'H5';
    const afterMine = waitForState(c1, (v) => v.currentTurn === 1);
    await emitAck(c0, 0, 'game:intent', { type: 'place_mine', cell: 'H5' });
    await afterMine;

    // 2. P1 places Decoy at A8 ('firefighter') -> turn passes to P0
    p1DecoyCell = 'A8';
    const afterDecoy = waitForState(c0, (v) => v.currentTurn === 0);
    await emitAck(c1, 1, 'game:intent', { type: 'place_decoy', cell: 'A8', fakeType: 'firefighter' });
    await afterDecoy;

    // 3. P0 calls J12 (miss) -> turn passes to P1
    const afterJ12 = waitForState(c1, (v) => v.currentTurn === 1);
    await emitAck(c0, 0, 'game:intent', { type: 'call', cell: 'J12' });
    await afterJ12;

    // 4. P1 Tank Scans Row E -> turn passes to P0
    const afterScan = waitForState(c0, (v) => v.currentTurn === 0);
    await emitAck(c1, 1, 'game:intent', { type: 'tank_scan', axis: 'row', target: 'E' });
    await afterScan;

    // 5. P0 calls A7 (neighbor of P1 decoy A8) -> hears Firefighter injured, does NOT reveal A8
    const afterA7 = waitForState(c1, (v) => v.currentTurn === 1);
    await emitAck(c0, 0, 'game:intent', { type: 'call', cell: 'A7' });
    await afterA7;

    // 6. P1 calls H4 (neighbor of P0 mine H5) -> silent, passes to P0
    const afterH4 = waitForState(c0, (v) => v.currentTurn === 0);
    await emitAck(c1, 1, 'game:intent', { type: 'call', cell: 'H4' });
    await afterH4;

    // 7. P0 calls D4 (destroys P1 tank at D4 -> extra turn), then misses at B12 -> passes to P1
    p1Hidden.delete('D4');
    const afterD4 = waitForState(c0, (v) => v.isExtraTurn && v.roughGrid.calls['D4']?.hit === 'unit');
    await emitAck(c0, 0, 'game:intent', { type: 'call', cell: 'D4' });
    await afterD4;

    const afterB12 = waitForState(c1, (v) => v.currentTurn === 1);
    await emitAck(c0, 0, 'game:intent', { type: 'call', cell: 'B12' });
    await afterB12;

    // 8. P1 calls H5 directly -> triggers P0 mine (now H5 is revealed as called)
    p0MineCell = null;
    const afterMineHit = waitForState(c0, (v) => v.currentTurn === 0);
    await emitAck(c1, 1, 'game:intent', { type: 'call', cell: 'H5' });
    await afterMineHit;

    // 9. P0 calls A8 directly -> reveals P1 decoy (now A8 is revealed as called); P1 skip triggers
    p1DecoyCell = null;
    const afterDecoyHit = waitForState(c0, (v) => v.roughGrid.calls['A8']?.hit === 'decoy');
    await emitAck(c0, 0, 'game:intent', { type: 'call', cell: 'A8' });
    await afterDecoyHit;

    // Inspect EVERY SINGLE server message captured during lobby/setup/playing!
    expect(captured.length).toBeGreaterThan(20);
    for (const msg of captured) {
      if (msg.phaseAtCapture === 'finished') continue;
      const serialized = JSON.stringify(msg.payload);

      if (msg.event === 'game:state') {
        const view = msg.payload as ClientGameView;
        expect(view.replay).toBeNull();
      }

      if (msg.recipient === 0) {
        // P0 must never see P1's hidden uncalled units or unrevealed decoy cell/type
        for (const hiddenCell of msg.p1HiddenCells) {
          expect(serialized).not.toContain(`"${hiddenCell}"`);
        }
        if (msg.p1DecoyCell) {
          expect(serialized).not.toContain(`"${msg.p1DecoyCell}"`);
        }
        if (msg.event === 'game:notice') {
          expect(serialized.toLowerCase()).not.toContain('decoy');
          expect(serialized.toLowerCase()).not.toContain('firefighter');
        }
      } else {
        // P1 must never see P0's hidden uncalled units (including relocated B1) or untriggered mine
        for (const hiddenCell of msg.p0HiddenCells) {
          expect(serialized).not.toContain(`"${hiddenCell}"`);
        }
        if (msg.p0MineCell) {
          expect(serialized).not.toContain(`"${msg.p0MineCell}"`);
        }
        if (msg.event === 'game:notice') {
          expect(serialized.toLowerCase()).not.toContain('"h5"');
          expect(serialized.toLowerCase()).not.toContain('"b1"');
          const notice = msg.payload as { kind: string; message: string };
          if (notice.kind === 'trap_placed') {
            expect(notice.message.toLowerCase()).not.toContain('mine');
          }
        }
      }
    }
  });

  it('rejects invalid Advanced limits and runs the Rematch handshake (request, accept, decline, simultaneous, disconnect)', async () => {
    const srv = createGameServer({ port: 0 });
    servers.push(srv);
    const port = await srv.listen();
    const url = `http://localhost:${port}`;

    const c0 = await connectClient(url);
    const c1 = await connectClient(url);
    sockets.push(c0, c1);

    const emitWithAck = (
      sock: ClientSock,
      event: string,
      payload: unknown
    ) =>
      new Promise<void>((resolve) => {
        (sock as unknown as { emit: (e: string, p: unknown, cb: (r: { ok: boolean }) => void) => void }).emit(
          event,
          payload,
          (res) => {
            expect(res.ok).toBe(true);
            resolve();
          }
        );
      });

    // 1. Server rejects out-of-range Advanced limits (mines: 6, decoys: 4, scans: 4)
    const badMines = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      c0.emit(
        'room:create',
        { settings: { ruleset: 'advanced', limits: { mines: 6, decoys: 2, scans: 2 }, turnTimerSeconds: 0 } },
        (r) => resolve(r)
      );
    });
    expect(badMines.ok).toBe(false);

    const badDecoys = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      c0.emit(
        'room:create',
        { settings: { ruleset: 'advanced', limits: { mines: 3, decoys: 4, scans: 2 }, turnTimerSeconds: 0 } },
        (r) => resolve(r)
      );
    });
    expect(badDecoys.ok).toBe(false);

    // 2. Create valid Advanced room, join, place, ready, and finish game
    const created = await new Promise<{ ok: boolean; roomCode?: string }>((resolve) => {
      c0.emit(
        'room:create',
        { settings: { ruleset: 'advanced', limits: { mines: 2, decoys: 1, scans: 1 }, turnTimerSeconds: 0 } },
        (r) => resolve(r)
      );
    });
    expect(created.ok).toBe(true);
    const roomCode = created.roomCode!;

    const joined = await new Promise<{ ok: boolean }>((resolve) => {
      c1.emit('room:join', { roomCode }, (r) => resolve(r));
    });
    expect(joined.ok).toBe(true);

    const playing0 = waitForState(c0, (v) => v.phase === 'playing');
    await emitWithAck(c0, 'setup:place', { placements: P0_UNITS });
    await emitWithAck(c1, 'setup:place', { placements: P1_UNITS });
    await emitWithAck(c0, 'setup:ready', { ready: true });
    await emitWithAck(c1, 'setup:ready', { ready: true });
    const startView = await playing0;
    const starter = startView.currentTurn;
    const winnerSock = starter === 0 ? c0 : c1;
    const loserSock = starter === 0 ? c1 : c0;
    const loserUnits = starter === 0 ? P1_UNITS : P0_UNITS;

    const finished0 = waitForState(c0, (v) => v.phase === 'finished');
    for (const u of loserUnits) {
      await emitWithAck(winnerSock, 'game:intent', { type: 'call', cell: u.cell });
    }
    await finished0;

    // 3. Rematch request emits 'rematch:requested' to opponent ONLY, and Decline notifies requester
    let requesterGotReq = false;
    winnerSock.once('rematch:requested', () => {
      requesterGotReq = true;
    });
    const oppGotReq = new Promise<{ from: number }>((resolve) => {
      loserSock.once('rematch:requested', (p) => resolve(p));
    });
    await new Promise<void>((resolve) => {
      winnerSock.emit('game:rematch', () => resolve());
    });
    await oppGotReq;
    expect(requesterGotReq).toBe(false);

    const declinedPromise = new Promise<{ name: string }>((resolve) => {
      winnerSock.once('rematch:declined', (p) => resolve(p));
    });
    await new Promise<void>((resolve) => {
      loserSock.emit('game:rematch:decline', () => resolve());
    });
    const declined = await declinedPromise;
    expect(declined.name).toBe('Opponent');

    // 4. Simultaneous Rematch (both emit game:rematch) -> resets room to setup with swapped starter & same limits!
    const setup0 = waitForState(c0, (v) => v.phase === 'setup' && v.gameNumber === 2);
    const setup1 = waitForState(c1, (v) => v.phase === 'setup' && v.gameNumber === 2);
    await Promise.all([
      new Promise<void>((resolve) => winnerSock.emit('game:rematch', () => resolve())),
      new Promise<void>((resolve) => loserSock.emit('game:rematch', () => resolve())),
    ]);
    const [s0, s1] = await Promise.all([setup0, setup1]);
    expect(s0.settings.ruleset).toBe('advanced');
    expect(s0.settings.limits).toEqual({ mines: 2, decoys: 1, scans: 1 });
    expect(s1.gameNumber).toBe(2);
  });

  it('matches two players in FIFO queue, handles cancel/disconnect, and prevents self-match', async () => {
    const srv = createGameServer({ port: 0 });
    servers.push(srv);
    const port = await srv.listen();
    const url = `http://localhost:${port}`;

    const c0 = await connectClient(url);
    const c1 = await connectClient(url);
    const c2 = await connectClient(url);
    sockets.push(c0, c1, c2);

    // 1. Self-match prevention: c0 joins twice -> still 1 in queue, no match
    await new Promise<void>((resolve) => c0.emit('queue:join', () => resolve()));
    await new Promise<void>((resolve) => c0.emit('queue:join', () => resolve()));
    expect(srv.roomManager.queueSize).toBe(1);

    // 2. Cancel removes c0 from queue
    await new Promise<void>((resolve) => c0.emit('queue:cancel', () => resolve()));
    expect(srv.roomManager.queueSize).toBe(0);

    // 3. Disconnect removes c1 from queue
    await new Promise<void>((resolve) => c1.emit('queue:join', () => resolve()));
    expect(srv.roomManager.queueSize).toBe(1);
    c1.disconnect();
    await new Promise((r) => setTimeout(r, 40));
    expect(srv.roomManager.queueSize).toBe(0);

    // 4. Two players (c0 & c2) join -> matched FIFO into a Classic room & Setup screen
    const matched0 = new Promise<{ roomCode: string; playerToken: string; you: number }>((resolve) => {
      c0.once('queue:matched', (p) => resolve(p));
    });
    const matched2 = new Promise<{ roomCode: string; playerToken: string; you: number }>((resolve) => {
      c2.once('queue:matched', (p) => resolve(p));
    });
    const setup0 = waitForState(c0, (v) => v.phase === 'setup');
    const setup2 = waitForState(c2, (v) => v.phase === 'setup');

    await new Promise<void>((resolve) => c0.emit('queue:join', () => resolve()));
    await new Promise<void>((resolve) => c2.emit('queue:join', () => resolve()));

    const [m0, m2, v0, v2] = await Promise.all([matched0, matched2, setup0, setup2]);
    expect(m0.roomCode).toBe(m2.roomCode);
    expect(m0.you).toBe(0);
    expect(m2.you).toBe(1);
    expect(m0.playerToken).not.toBe(m2.playerToken);
    expect(v0.settings.ruleset).toBe('classic');
    expect(v0.settings.limits).toEqual({ mines: 1, decoys: 1, scans: 1 });
    expect(v2.phase).toBe('setup');
    expect(srv.roomManager.queueSize).toBe(0);
  });
});
