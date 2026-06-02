// Persists the player's room identity so a page refresh or a dropped connection
// can transparently rejoin the same game instead of dumping them at the menu.

const SESSION_KEY = 'sk_session_v1';

export interface Session {
  roomCode: string;
  playerName: string;
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (s && typeof s.roomCode === 'string' && typeof s.playerName === 'string') return s;
    return null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable (private mode) — reconnect just won't persist */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}
