import { io, Socket } from 'socket.io-client';
import { ClientGameState, TigressChoice } from './types';

export interface ReactionEvent {
  playerId: string;
  playerName: string;
  emoji: string;
}

export interface ServerToClientEvents {
  game_update: (state: ClientGameState) => void;
  error: (msg: string) => void;
  reaction: (data: ReactionEvent) => void;
  kicked: () => void;
}

export interface ClientToServerEvents {
  create_room: (
    playerName: string,
    cb: (res: { roomCode: string; playerId: string } | { error: string }) => void
  ) => void;
  join_room: (
    data: { roomCode: string; playerName: string },
    cb: (res: { playerId: string } | { error: string }) => void
  ) => void;
  start_game: () => void;
  leave_room: () => void;
  kick_player: (targetId: string) => void;
  place_bid: (bid: number) => void;
  play_card: (data: { cardId: string; tigressChoice?: TigressChoice }) => void;
  next_round: () => void;
  new_game: () => void;
  send_reaction: (emoji: string) => void;
}

// Always connect same-origin (no hard-coded localhost). In dev the Vite proxy
// forwards /socket.io to the backend (:3001); in prod the Node server serves
// both the client and Socket.io on one origin. This makes LAN IPs and public
// tunnels (e.g. Cloudflare) work without any per-environment URLs.
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
  autoConnect: false,
});
