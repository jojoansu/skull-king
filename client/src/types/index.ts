export type CardColor = 'yellow' | 'purple' | 'blue' | 'black';
export type CardType =
  | 'number' | 'escape' | 'pirate' | 'tigress' | 'mermaid'
  | 'skull_king' | 'jack_sparrow' | 'kraken' | 'white_whale';
export type TigressChoice = 'escape' | 'pirate';
export type GamePhase = 'lobby' | 'bidding' | 'chant' | 'playing' | 'trick_end' | 'round_end' | 'game_end';

export interface Card {
  id: string;
  type: CardType;
  color?: CardColor;
  value?: number;
}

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
  eventBonuses: Bonus[];
}

export interface RoundScoreEntry {
  roundNumber: number;
  results: { playerId: string; bid: number; tricksWon: number; delta: number }[];
}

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
