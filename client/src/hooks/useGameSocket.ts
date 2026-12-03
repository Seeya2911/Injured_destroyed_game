import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  BotDifficulty,
  ClientGameView,
  ClientToServerEvents,
  GameIntent,
  RoomSettings,
  ServerToClientEvents,
  UnitPlacementInput,
} from '@injured-destroyed/shared';
import { clearSession, loadSession, saveSession } from '../utils/storage';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface GameNotice {
  id: number;
  kind:
    | 'trap_placed'
    | 'mine_triggered'
    | 'mine_skipped'
    | 'turn_timeout'
    | 'opponent_disconnected'
    | 'opponent_reconnected';
  message: string;
}

function createSocketConnection(): GameSocket {
  const opts = {
    transports: ['websocket', 'polling'] as ('websocket' | 'polling')[],
    autoConnect: true,
  };
  const env = (
    import.meta as unknown as { env?: { PROD?: boolean; VITE_SERVER_URL?: string } }
  ).env;
  if (env?.PROD) {
    return io(opts);
  }
  const devUrl = env?.VITE_SERVER_URL?.trim() || 'http://localhost:3001';
  return io(devUrl, opts);
}

export function useGameSocket() {
  const socketRef = useRef<GameSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [view, setView] = useState<ClientGameView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<GameNotice | null>(null);
  const [rematchDeclinedBy, setRematchDeclinedBy] = useState<string | null>(null);
  const noticeCounter = useRef(0);

  useEffect(() => {
    const socket: GameSocket = createSocketConnection();
    socketRef.current = socket;

    const urlRoom = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase();
    const stored = loadSession();

    socket.on('connect', () => {
      setConnected(true);
      const currentStored = loadSession();
      // Rejoin automatically if we have a session (unless URL explicitly points to a different invite room while not yet in a view)
      if (currentStored && (!urlRoom || urlRoom === currentStored.roomCode)) {
        setReconnecting(true);
        socket.emit('room:rejoin', currentStored, (res) => {
          setReconnecting(false);
          if (!res.ok) {
            clearSession();
            setView(null);
            setError(
              `Game lost: room ${currentStored.roomCode} is no longer active (the server restarted or the room expired).`
            );
          }
        });
      } else if (stored && urlRoom && urlRoom !== stored.roomCode) {
        // User opened a different room invite link: stay on Lobby prefilled with urlRoom
        setReconnecting(false);
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('game:state', (nextView) => {
      setView(nextView);
      setError(null);
      if (nextView.phase !== 'finished') {
        setRematchDeclinedBy(null);
      }
    });

    socket.on('rematch:requested', () => {
      setRematchDeclinedBy(null);
    });

    socket.on('rematch:declined', (payload) => {
      setRematchDeclinedBy(payload.name || 'Opponent');
    });

    socket.on('rematch:cancelled', () => {
      setRematchDeclinedBy(null);
    });

    socket.on('queue:matched', (payload) => {
      saveSession({ roomCode: payload.roomCode, playerToken: payload.playerToken });
      const nextUrl = new URL(window.location.href);
      nextUrl.pathname = '/';
      nextUrl.searchParams.set('room', payload.roomCode);
      window.history.replaceState({}, '', nextUrl.toString());
    });

    socket.on('game:notice', (incoming) => {
      noticeCounter.current += 1;
      setNotice({
        id: noticeCounter.current,
        ...incoming,
      });
    });

    socket.on('game:error', (payload) => {
      setError(payload.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const createRoom = useCallback(
    (
      settings: Partial<RoomSettings>,
      options?: { vsBot?: boolean; botDifficulty?: BotDifficulty }
    ): Promise<{ ok: true; roomCode: string } | { ok: false; error: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) {
          resolve({ ok: false, error: 'Not connected to game server.' });
          return;
        }
        socket.emit(
          'room:create',
          {
            settings,
            ...(options?.vsBot ? { vsBot: true, botDifficulty: options.botDifficulty } : {}),
          },
          (res) => {
            if (res.ok) {
              saveSession({ roomCode: res.roomCode, playerToken: res.playerToken });
              const url = new URL(window.location.href);
              url.searchParams.set('room', res.roomCode);
              window.history.replaceState({}, '', url.toString());
              resolve({ ok: true, roomCode: res.roomCode });
            } else {
              setError(res.error);
              resolve({ ok: false, error: res.error });
            }
          }
        );
      });
    },
    []
  );

  const joinRoom = useCallback(
    (roomCode: string): Promise<{ ok: true; roomCode: string } | { ok: false; error: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) {
          resolve({ ok: false, error: 'Not connected to game server.' });
          return;
        }
        socket.emit('room:join', { roomCode: roomCode.trim().toUpperCase() }, (res) => {
          if (res.ok) {
            saveSession({ roomCode: res.roomCode, playerToken: res.playerToken });
            const url = new URL(window.location.href);
            url.searchParams.set('room', res.roomCode);
            window.history.replaceState({}, '', url.toString());
            resolve({ ok: true, roomCode: res.roomCode });
          } else {
            setError(res.error);
            resolve({ ok: false, error: res.error });
          }
        });
      });
    },
    []
  );

  const leaveRoom = useCallback(() => {
    clearSession();
    setView(null);
    setError(null);
    setNotice(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    // Reconnect a fresh socket so server cleans old socket binding
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current.connect();
    }
  }, []);

  const placeUnits = useCallback(
    (placements: UnitPlacementInput[]): Promise<{ ok: boolean; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          resolve({ ok: false, error: 'Disconnected from server.' });
          return;
        }
        socket.emit('setup:place', { placements }, (res) => {
          if (res && !res.ok) setError(res.error);
          resolve(res ?? { ok: true });
        });
      });
    },
    []
  );

  const setReady = useCallback((ready: boolean): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('setup:ready', { ready }, (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const sendIntent = useCallback((intent: GameIntent): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('game:intent', intent, (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const requestRematch = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    setRematchDeclinedBy(null);
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('game:rematch', (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const acceptRematch = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('game:rematch:accept', (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const declineRematch = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('game:rematch:decline', (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const cancelRematch = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('game:rematch:cancel', (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const joinQueue = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Disconnected from server.' });
        return;
      }
      socket.emit('queue:join', (res) => {
        if (res && !res.ok) setError(res.error);
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  const cancelQueue = useCallback((): Promise<{ ok: boolean }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: true });
        return;
      }
      socket.emit('queue:cancel', (res) => {
        resolve(res ?? { ok: true });
      });
    });
  }, []);

  return {
    connected,
    reconnecting,
    view,
    error,
    notice,
    rematchDeclinedBy,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    createRoom,
    joinRoom,
    leaveRoom,
    placeUnits,
    setReady,
    sendIntent,
    requestRematch,
    acceptRematch,
    declineRematch,
    cancelRematch,
    joinQueue,
    cancelQueue,
  };
}

