import React from 'react';
import { ClientPlayer } from '../types';

interface Props {
  players: ClientPlayer[];
  allBidsIn: boolean;
  leading?: boolean;
}

const PIRATE_AVATARS = ['🦜', '💀', '🧔', '🐙', '🦈', '🗡️', '⚓', '🍺', '🪝', '👁️'];

function avatarFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PIRATE_AVATARS[h % PIRATE_AVATARS.length];
}

const PlayerStrip: React.FC<Props> = ({ players, allBidsIn, leading }) => (
  <div className="player-strip">
    {players.map(p => (
      <div
        key={p.id}
        className={[
          'player-chip',
          p.isCurrentPlayer ? 'active' : '',
          p.isMe ? 'me' : '',
          p.isDealer ? 'dealer' : '',
          !p.connected ? 'disconnected' : '',
        ].filter(Boolean).join(' ')}
      >
        {leading && p.isCurrentPlayer && (
          <span className="player-lead-tag" aria-hidden="true">🎴 spielt an</span>
        )}
        <span className="player-avatar" aria-hidden="true">{avatarFor(p.id || p.name)}</span>
        <span className="player-chip-name">{p.name}{p.isMe ? ' ★' : ''}</span>
        <span className="player-chip-bid">
          {allBidsIn && p.bid !== null
            ? `Gebot: ${p.bid}`
            : p.bid !== null
            ? '✓ geboten'
            : '…'}
        </span>
        <span
          className={[
            'player-chip-tricks',
            allBidsIn && p.bid !== null
              ? (p.tricksWon === p.bid ? 'on-target' : p.tricksWon > p.bid ? 'over' : 'under')
              : '',
          ].filter(Boolean).join(' ')}
        >
          Stiche: {p.tricksWon}{allBidsIn && p.bid !== null ? `/${p.bid}` : ''}
        </span>
        <span className="player-chip-score">{p.totalScore} Pkt</span>
      </div>
    ))}
  </div>
);

export default PlayerStrip;
