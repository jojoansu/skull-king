import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import path from 'path';
import {
  Room, GameState, Player, GamePhase, ClientGameState, ClientPlayer, TigressChoice, Card
} from './types';
import { dealRound } from './game/deck';
import { resolveTrick, getPlayableCardIds } from './game/trick';
import { calculateRoundScores } from './game/scoring';
import { loadRooms, scheduleSave } from './persistence';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// Lightweight health check for the host's uptime probe (Render etc.).
// Must be registered BEFORE the catch-all below.
app.get('/healthz', (_req, res) => res.status(200).send('ok'));

// Serve built client
const publicDir = path.join(__dirname, '../public');
app.use(express.static(publicDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// State — restored from the last on-disk snapshot if one exists, so a server
// restart (deploy, crash, dev hot-reload) no longer wipes live games.
const rooms = new Map<string, Room>(loadRooms());
const playerRoom = new Map<string, string>(); // socketId → roomCode (rebuilt on reconnect)

// Duration of the synchronized "Yo Ho Ho" chant shown after all bids are in,
// before the round's first card may be played.
const CHANT_MS = 4000;

// ---- Helpers ----

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function makePlayer(id: string, name: string): Player {
  return { id, name, hand: [], bid: null, tricksWon: 0, totalScore: 0, lastRoundScore: 0, connected: true };
}

function makeInitialGameState(): GameState {
  return {
    phase: 'lobby',
    players: [],
    roundNumber: 0,
    trickNumber: 0,
    currentPlayerIndex: 0,
    dealerIndex: -1, // incremented to 0 on first startRound
    currentTrick: [],
    trickHistory: [],
    lastTrick: null,
    allBidsIn: false,
    scoreHistory: [],
  };
}

function buildClientState(room: Room, forPlayerId: string): ClientGameState {
  const g = room.game;
  const me = g.players.find(p => p.id === forPlayerId)!;

  const players: ClientPlayer[] = g.players.map((p, i) => ({
    id: p.id,
    name: p.name,
    handSize: p.hand.length,
    bid: p.bid,
    bidVisible: g.allBidsIn,
    tricksWon: p.tricksWon,
    totalScore: p.totalScore,
    lastRoundScore: p.lastRoundScore,
    isDealer: i === g.dealerIndex,
    isCurrentPlayer: i === g.currentPlayerIndex,
    isMe: p.id === forPlayerId,
    isHost: p.id === room.hostId,
    connected: p.connected,
  }));

  const playableCardIds =
    g.phase === 'playing' && g.players[g.currentPlayerIndex]?.id === forPlayerId && me
      ? getPlayableCardIds(me.hand, g.currentTrick)
      : [];

  return {
    phase: g.phase,
    myHand: me?.hand ?? [],
    players,
    currentTrick: g.currentTrick,
    roundNumber: g.roundNumber,
    trickNumber: g.trickNumber,
    allBidsIn: g.allBidsIn,
    playableCardIds,
    lastTrick: g.lastTrick,
    scoreHistory: g.scoreHistory,
    myId: forPlayerId,
    roomCode: room.code,
  };
}

function broadcast(room: Room) {
  for (const player of room.game.players) {
    io.to(player.id).emit('game_update', buildClientState(room, player.id));
  }
  // Persist after every state change. The persistence layer debounces writes
  // and only snapshots stable phases, so this is cheap and safe to call here.
  scheduleSave(rooms);
}

// ---- Game flow ----

function startRound(room: Room) {
  const g = room.game;
  const n = g.players.length;

  g.roundNumber++;
  g.trickNumber = 0;
  g.trickHistory = [];
  g.lastTrick = null;
  g.currentTrick = [];
  g.allBidsIn = false;
  g.dealerIndex = (g.dealerIndex + 1) % n; // rotate dealer
  g.currentPlayerIndex = (g.dealerIndex + 1) % n; // bidding starts left of dealer

  const hands = dealRound(g.roundNumber, n);
  g.players.forEach((p, i) => {
    p.hand = hands[i];
    p.bid = null;
    p.tricksWon = 0;
    p.lastRoundScore = 0;
  });

  g.phase = 'bidding';
}

function tryAdvanceBidding(room: Room) {
  const g = room.game;

  // Absent players can't bid — auto-bid 0 for them so the round isn't stuck
  // waiting forever. If they reconnect they keep this bid for the round.
  for (const p of g.players) {
    if (!p.connected && p.bid === null) p.bid = 0;
  }

  const allBid = g.players.every(p => p.bid !== null);
  if (!allBid) return;

  g.allBidsIn = true;
  // Lead player = left of dealer
  g.currentPlayerIndex = (g.dealerIndex + 1) % g.players.length;

  // Brief synchronized "Yo Ho Ho" chant before the round begins. The caller
  // broadcasts this 'chant' state; we flip to 'playing' once the chant ends.
  g.phase = 'chant';
  setTimeout(() => {
    if (g.phase !== 'chant') return; // state was reset/changed in the meantime
    g.phase = 'playing';
    broadcast(room);
    autoPlayIfNeeded(room); // first leader may be disconnected
  }, CHANT_MS);
}

// Pick a legal card for an absent player: an Escape first (safest, almost
// always loses), then the lowest number card, then any legal card.
function pickAutoCard(hand: Card[], playableIds: string[]): string | null {
  const playable = hand.filter(c => playableIds.includes(c.id));
  if (playable.length === 0) return null;
  const escape = playable.find(c => c.type === 'escape');
  if (escape) return escape.id;
  const numbers = playable
    .filter(c => c.type === 'number')
    .sort((a, b) => (a.value ?? 0) - (b.value ?? 0));
  if (numbers.length > 0) return numbers[0].id;
  return playable[0].id;
}

// If it's a disconnected player's turn, play a card for them automatically so
// the game never stalls. Chains through consecutive absent players.
function autoPlayIfNeeded(room: Room) {
  const g = room.game;
  if (g.phase !== 'playing' || g.players.length === 0) return;
  const cur = g.players[g.currentPlayerIndex];
  if (!cur || cur.connected || cur.hand.length === 0) return;

  const playableIds = getPlayableCardIds(cur.hand, g.currentTrick);
  const cardId = pickAutoCard(cur.hand, playableIds);
  if (!cardId) return;
  const card = cur.hand.find(c => c.id === cardId)!;
  // Tigress auto-plays as an Escape (safe).
  const tigressChoice: TigressChoice | undefined = card.type === 'tigress' ? 'escape' : undefined;
  applyCardPlay(room, cur, card, tigressChoice);
}

// Apply a single card play (from a real player or the auto-player), then either
// advance to the next player or resolve the completed trick.
function applyCardPlay(room: Room, player: Player, card: Card, tigressChoice?: TigressChoice) {
  const g = room.game;
  const idx = player.hand.findIndex(c => c.id === card.id);
  if (idx !== -1) player.hand.splice(idx, 1);

  g.currentTrick.push({
    playerId: player.id,
    playerName: player.name,
    card,
    tigressChoice,
  });

  if (g.currentTrick.length < g.players.length) {
    g.currentPlayerIndex = (g.currentPlayerIndex + 1) % g.players.length;
    broadcast(room);
    autoPlayIfNeeded(room); // next player may be disconnected
  } else {
    g.phase = 'trick_end';
    broadcast(room);
    setTimeout(() => advanceTrick(room), 100);
  }
}

function advanceTrick(room: Room) {
  const g = room.game;
  const result = resolveTrick(g.currentTrick);

  g.trickHistory.push(result);
  g.lastTrick = result;
  g.trickNumber++;

  if (result.winnerId) {
    const winner = g.players.find(p => p.id === result.winnerId);
    if (winner) winner.tricksWon++;
  }

  // Apply event bonuses immediately to totalScore running tally (we'll finalize at round end)
  // (already stored in trickHistory for scoring)

  const tricksInRound = g.roundNumber;
  if (g.trickNumber >= tricksInRound) {
    // Round over
    endRound(room);
  } else {
    // Next trick — winner leads (or same player if Kraken/null)
    g.phase = 'trick_end';
    broadcast(room);

    setTimeout(() => {
      g.currentTrick = [];
      g.phase = 'playing';
      if (result.winnerId) {
        // Normal trick: the winner leads next.
        const idx = g.players.findIndex(p => p.id === result.winnerId);
        if (idx !== -1) g.currentPlayerIndex = idx;
      } else if (result.plays.length > 0) {
        // Annulled trick (Kraken / White Whale, no winner): the player to the
        // LEFT of whoever led the annulled trick starts the next one.
        const leaderIdx = g.players.findIndex(p => p.id === result.plays[0].playerId);
        if (leaderIdx !== -1) g.currentPlayerIndex = (leaderIdx + 1) % g.players.length;
      }
      broadcast(room);
      autoPlayIfNeeded(room); // next leader may be disconnected
    }, 3000);
  }
}

// A player just went absent (disconnect or leave). Keep the game moving:
// finish bidding if they were the last holdout, or auto-play if it's their turn.
function unstickAfterAbsence(room: Room) {
  const g = room.game;
  if (g.phase === 'bidding') {
    tryAdvanceBidding(room);
    broadcast(room);
  } else if (g.phase === 'playing') {
    autoPlayIfNeeded(room);
  }
}

function endRound(room: Room) {
  const g = room.game;
  const results = calculateRoundScores(g.players, g.trickHistory, g.roundNumber);

  for (const r of results) {
    const player = g.players.find(p => p.id === r.playerId)!;
    player.lastRoundScore = r.totalDelta;
    player.totalScore += r.totalDelta;
  }

  g.scoreHistory.push({
    roundNumber: g.roundNumber,
    results: results.map(r => ({
      playerId: r.playerId,
      bid: r.bid,
      tricksWon: r.tricksWon,
      delta: r.totalDelta,
    })),
  });

  g.phase = g.roundNumber >= 10 ? 'game_end' : 'round_end';
  broadcast(room);
}

// ---- Socket events ----

io.on('connection', (socket: Socket) => {
  socket.on('create_room', (playerName: string, cb: (res: { roomCode: string; playerId: string } | { error: string }) => void) => {
    if (!playerName?.trim()) return cb({ error: 'Name fehlt' });

    const code = generateCode();
    const player = makePlayer(socket.id, playerName.trim());
    const game = makeInitialGameState();
    game.players.push(player);

    const room: Room = { code, hostId: socket.id, game };
    rooms.set(code, room);
    playerRoom.set(socket.id, code);
    socket.join(code);

    cb({ roomCode: code, playerId: socket.id });
    broadcast(room);
  });

  socket.on('join_room', (data: { roomCode: string; playerName: string }, cb: (res: { playerId: string } | { error: string }) => void) => {
    const code = data.roomCode?.toUpperCase().trim();
    const name = data.playerName?.trim();

    if (!code || !name) return cb({ error: 'Ungültige Daten' });

    const room = rooms.get(code);
    if (!room) return cb({ error: 'Raum nicht gefunden' });

    // Reconnect / resume by name — works in EVERY phase (lobby included) and is
    // idempotent, so the client can safely re-emit join on every (re)connect.
    const existing = room.game.players.find(p => p.name === name);
    if (existing) {
      // Only a *different*, genuinely-live socket holding this name is a clash.
      if (existing.id !== socket.id && existing.connected && io.sockets.sockets.has(existing.id)) {
        return cb({ error: 'Name bereits vergeben' });
      }
      const oldId = existing.id;
      if (oldId !== socket.id) playerRoom.delete(oldId);
      existing.id = socket.id;
      existing.connected = true;
      // Keep the host role with this player if they were the host.
      if (room.hostId === oldId) room.hostId = socket.id;
      playerRoom.set(socket.id, code);
      socket.join(code);
      cb({ playerId: socket.id });
      broadcast(room);
      return;
    }

    // New player joining — only allowed before the game has started.
    if (room.game.phase !== 'lobby') return cb({ error: 'Spiel läuft bereits' });
    if (room.game.players.length >= 6) return cb({ error: 'Raum voll (max. 6 Spieler)' });

    const player = makePlayer(socket.id, name);
    room.game.players.push(player);
    playerRoom.set(socket.id, code);
    socket.join(code);

    cb({ playerId: socket.id });
    broadcast(room);
  });

  socket.on('start_game', () => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    if (room.game.phase !== 'lobby') return;
    if (room.game.players.length < 2) {
      io.to(socket.id).emit('error', 'Mindestens 2 Spieler nötig');
      return;
    }

    startRound(room);
    broadcast(room);
  });

  socket.on('place_bid', (bid: number) => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.game.phase !== 'bidding') return;

    const g = room.game;
    const player = g.players.find(p => p.id === socket.id);
    if (!player || player.bid !== null) return;

    const maxBid = g.roundNumber;
    if (typeof bid !== 'number' || bid < 0 || bid > maxBid) return;

    player.bid = bid;
    // Bidding is free-for-all; tryAdvanceBidding checks if all are done
    tryAdvanceBidding(room);
    broadcast(room);
  });

  socket.on('play_card', (data: { cardId: string; tigressChoice?: TigressChoice }) => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.game.phase !== 'playing') return;

    const g = room.game;
    if (g.players[g.currentPlayerIndex]?.id !== socket.id) return;

    const player = g.players[g.currentPlayerIndex];
    const cardIdx = player.hand.findIndex(c => c.id === data.cardId);
    if (cardIdx === -1) return;

    const card = player.hand[cardIdx];

    // Validate Tigress choice
    if (card.type === 'tigress' && !data.tigressChoice) {
      io.to(socket.id).emit('error', 'Bitte wähle: Flucht oder Pirat');
      return;
    }

    // Validate playability
    const playable = getPlayableCardIds(player.hand, g.currentTrick);
    if (!playable.includes(card.id)) {
      io.to(socket.id).emit('error', 'Diese Karte darf jetzt nicht gespielt werden');
      return;
    }

    applyCardPlay(room, player, card, data.tigressChoice);
  });

  socket.on('next_round', () => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id || room.game.phase !== 'round_end') return;

    startRound(room);
    broadcast(room);
  });

  socket.on('new_game', () => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id || room.game.phase !== 'game_end') return;

    const playerInfo = room.game.players.map(p => ({ id: p.id, name: p.name }));
    const freshGame = makeInitialGameState();
    freshGame.players = playerInfo.map(({ id, name }) => makePlayer(id, name));
    room.game = freshGame;
    broadcast(room);
  });

  socket.on('send_reaction', (emoji: string) => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    const player = room.game.players.find(p => p.id === socket.id);
    if (!player) return;

    const ALLOWED = ['👍', '😱', '💀', '🏴‍☠️', '😂', '🦜'];
    if (!ALLOWED.includes(emoji)) return;

    io.to(code).emit('reaction', { playerId: socket.id, playerName: player.name, emoji });
  });

  socket.on('kick_player', (targetId: string) => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return; // host only
    if (room.game.phase !== 'lobby') return; // only in the waiting room
    if (targetId === socket.id) return; // host can't kick themselves

    const idx = room.game.players.findIndex(p => p.id === targetId);
    if (idx === -1) return;

    room.game.players.splice(idx, 1);
    playerRoom.delete(targetId);

    io.to(targetId).emit('kicked');
    io.sockets.sockets.get(targetId)?.leave(code);

    broadcast(room);
  });

  socket.on('leave_room', () => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (room) {
      if (room.game.phase === 'lobby') {
        // Waiting room: remove the player entirely.
        const idx = room.game.players.findIndex(p => p.id === socket.id);
        if (idx !== -1) room.game.players.splice(idx, 1);
        // If the host left, hand the host role to the next player so the new
        // first player can actually kick / start the game.
        if (room.hostId === socket.id && room.game.players[0]) {
          room.hostId = room.game.players[0].id;
        }
      } else {
        // Mid-game: keep the seat but mark as gone (mirrors disconnect).
        const player = room.game.players.find(p => p.id === socket.id);
        if (player) player.connected = false;
      }
      if (room.game.players.length === 0) {
        rooms.delete(code);
        scheduleSave(rooms);
      } else {
        broadcast(room);
        unstickAfterAbsence(room); // no-op outside bidding/playing
      }
    }
    playerRoom.delete(socket.id);
  });

  socket.on('disconnect', () => {
    const code = playerRoom.get(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (room) {
      const player = room.game.players.find(p => p.id === socket.id);
      if (player) player.connected = false;
      broadcast(room);
      unstickAfterAbsence(room);

      // Clean up empty rooms after 5 min
      setTimeout(() => {
        if (room.game.players.every(p => !p.connected)) {
          rooms.delete(code);
          scheduleSave(rooms);
        }
      }, 5 * 60 * 1000);
    }
    playerRoom.delete(socket.id);
  });
});

const PORT = process.env.PORT ?? 3001;
httpServer.listen(PORT, () => {
  console.log(`Skull King server running on port ${PORT}`);
});
