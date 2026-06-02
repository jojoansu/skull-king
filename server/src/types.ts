export type CardColor = 'yellow' | 'purple' | 'blue' | 'black';

export type CardType =
  | 'number'
  | 'escape'
  | 'pirate'
  | 'tigress'
  | 'mermaid'
  | 'skull_king'
  | 'jack_sparrow'
  | 'kraken'
  | 'white_whale';

export interface Card {
  id: string;
  type: CardType;
  color?: CardColor;
  value?: number;
}

export type TigressChoice = 'escape' | 'pirate';

export interface Play {
  playerId: string;
  playerName: string;
  card: Card;
  tigressChoice?: TigressChoice;
}

export interface Bonus {
  playerId: string;
  amount: number;
  reason: string;
}

export interface TrickRecord {
  winnerId: string | null;
  winnerName: string | null;
  plays: Play[];
  eventBonuses: Bonus[]; // SK/Mermaid, WW bonuses — always awarded
}

export type GamePhase =
  | 'lobby'
  | 'bidding'
  | 'chant'
  | 'playing'
  | 'trick_end'
  | 'round_end'
  | 'game_end';

export interface RoundScoreEntry {
  roundNumber: number;
  results: { playerId: string; bid: number; tricksWon: number; delta: number }[];
}

export interface Player {
  id: string;
  name: string;
  hand: Card[];
  bid: number | null;
  tricksWon: number;
  totalScore: number;
  lastRoundScore: number;
  connected: boolean;
}

export interface GameState {
  phase: GamePhase;
  players: Player[];
  roundNumber: number;
  trickNumber: number;
  currentPlayerIndex: number;
  dealerIndex: number;
  currentTrick: Play[];
  trickHistory: TrickRecord[];
  lastTrick: TrickRecord | null;
  allBidsIn: boolean;
  scoreHistory: RoundScoreEntry[];
}

export interface Room {
  code: string;
  hostId: string;
  game: GameState;
}

// ---- What each client receives ----

export interface ClientPlayer {
  id: string;
  name: string;
  handSize: number;
  bid: number | null;
  bidVisible: boolean;
  tricksWon: number;
  totalScore: number;
  lastRoundScore: number;
  isDealer: boolean;
  isCurrentPlayer: boolean;
  isMe: boolean;
  isHost: boolean;
  connected: boolean;
}

export interface ClientGameState {
  phase: GamePhase;
  myHand: Card[];
  players: ClientPlayer[];
  currentTrick: Play[];
  roundNumber: number;
  trickNumber: number;
  allBidsIn: boolean;
  playableCardIds: string[];
  lastTrick: TrickRecord | null;
  scoreHistory: RoundScoreEntry[];
  myId: string;
  roomCode: string;
}
