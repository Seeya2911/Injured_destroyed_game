import type { ClientNotesMap } from './notes';

const SESSION_KEY = 'injured_destroyed_session_v1';
const THEME_KEY = 'injured_destroyed_theme_v1';
const MUTE_KEY = 'injured_destroyed_muted_v1';
const NOTES_PREFIX = 'injured_destroyed_notes_v2';
const TUTORIAL_SEEN_KEY = 'injured_destroyed_tutorial_seen_v1';
const CALL_LOG_COLLAPSED_KEY = 'injured_destroyed_call_log_collapsed_v1';

export interface StoredSession {
  roomCode: string;
  playerToken: string;
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.roomCode === 'string' && typeof parsed.playerToken === 'string') {
      return { roomCode: parsed.roomCode, playerToken: parsed.playerToken };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function loadTutorialSeen(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveTutorialSeen(seen: boolean): void {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, seen ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function loadCallLogCollapsed(): boolean {
  try {
    return localStorage.getItem(CALL_LOG_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveCallLogCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(CALL_LOG_COLLAPSED_KEY, collapsed ? 'true' : 'false');
  } catch {
    // ignore
  }
}

function notesStorageKey(roomCode: string, gameNumber: number): string {
  return `${NOTES_PREFIX}:${roomCode}:${gameNumber}`;
}

export function loadRoughNotes(roomCode: string, gameNumber: number): ClientNotesMap {
  try {
    const raw = localStorage.getItem(notesStorageKey(roomCode, gameNumber));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: ClientNotesMap = {};
    for (const [cell, val] of Object.entries(parsed)) {
      if (val && typeof val === 'object' && 'kind' in val && typeof (val as { kind: unknown }).kind === 'string') {
        clean[cell] = val as ClientNotesMap[string];
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveRoughNotes(roomCode: string, gameNumber: number, notes: ClientNotesMap): void {
  try {
    localStorage.setItem(notesStorageKey(roomCode, gameNumber), JSON.stringify(notes));
  } catch {
    // ignore
  }
}
