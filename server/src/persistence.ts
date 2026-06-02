import fs from 'fs';
import path from 'path';
import { Room, GamePhase } from './types';

// Where the snapshot lives. Override with STATE_FILE in production if you ever
// mount a persistent disk; by default it sits next to the server build.
const STATE_FILE =
  process.env.STATE_FILE ?? path.join(__dirname, '..', '.state', 'games.json');

// Debounce window for disk writes — broadcasts happen in bursts, so we coalesce.
const SAVE_DEBOUNCE_MS = 800;

// Drop rooms whose snapshot is older than this on boot (stale leftovers).
const STALE_MS = 12 * 60 * 60 * 1000; // 12h

// Phases that are safe to snapshot. We deliberately SKIP the two transient
// phases (`chant`, `trick_end`) because those are mid-transition states driven
// by setTimeout — a restart can't re-arm those timers, and a half-resolved
// trick would corrupt scoring. By only ever persisting stable phases, the disk
// snapshot is always a clean, resumable state.
const STABLE_PHASES: ReadonlySet<GamePhase> = new Set<GamePhase>([
  'lobby',
  'bidding',
  'playing',
  'round_end',
  'game_end',
]);

interface Snapshot {
  savedAt: number;
  rooms: Room[];
}

// Per-room cache of the last STABLE serialized form. When a room is mid-
// transition we keep its previous stable version instead of writing garbage.
const lastStable = new Map<string, Room>();

let saveTimer: NodeJS.Timeout | null = null;

function ensureDir() {
  const dir = path.dirname(STATE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// Strip the in-flight per-round data we don't want to resurrect, and deep-copy
// so later mutations to the live room can't mutate our cached snapshot.
function snapshotRoom(room: Room): Room {
  return JSON.parse(JSON.stringify(room)) as Room;
}

function writeNow() {
  try {
    ensureDir();
    const snapshot: Snapshot = {
      savedAt: Date.now(),
      rooms: Array.from(lastStable.values()),
    };
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(snapshot));
    fs.renameSync(tmp, STATE_FILE); // atomic-ish replace
  } catch (err) {
    console.error('[persistence] save failed:', err);
  }
}

/**
 * Debounced save. Call after any state change (e.g. inside broadcast).
 * Only rooms in a stable phase update their cached snapshot; transient phases
 * keep their last stable version, and deleted rooms are dropped.
 */
export function scheduleSave(rooms: Map<string, Room>) {
  // Drop cache entries for rooms that no longer exist.
  for (const code of lastStable.keys()) {
    if (!rooms.has(code)) lastStable.delete(code);
  }
  // Refresh cache for rooms currently in a stable phase.
  for (const [code, room] of rooms) {
    if (STABLE_PHASES.has(room.game.phase)) {
      lastStable.set(code, snapshotRoom(room));
    }
  }

  if (saveTimer) return; // a write is already queued
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeNow();
  }, SAVE_DEBOUNCE_MS);
}

/**
 * Load persisted rooms on boot. Returns an empty Map if nothing valid is found.
 * All players are marked disconnected (their old socket IDs are dead) and will
 * be revived by reconnect-by-name. game_end rooms and stale rooms are dropped.
 */
export function loadRooms(): Map<string, Room> {
  const rooms = new Map<string, Room>();
  try {
    if (!fs.existsSync(STATE_FILE)) return rooms;
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const snapshot = JSON.parse(raw) as Snapshot;
    const age = Date.now() - (snapshot.savedAt ?? 0);
    if (age > STALE_MS) {
      console.log('[persistence] snapshot too old, starting fresh');
      return rooms;
    }

    for (const room of snapshot.rooms ?? []) {
      if (!room?.code || !room.game) continue;
      if (room.game.phase === 'game_end') continue; // finished — don't resurrect

      // Defensive: a transient phase should never have been written, but if it
      // somehow is, coerce to the nearest safe stable phase.
      if (room.game.phase === 'chant') room.game.phase = 'playing';
      if (room.game.phase === 'trick_end') {
        room.game.phase = 'playing';
        room.game.currentTrick = [];
      }

      // Every persisted socket ID is dead after a restart.
      for (const p of room.game.players) p.connected = false;

      rooms.set(room.code, room);
      lastStable.set(room.code, snapshotRoom(room));
    }
    console.log(`[persistence] restored ${rooms.size} room(s)`);
  } catch (err) {
    console.error('[persistence] load failed, starting fresh:', err);
  }
  return rooms;
}
