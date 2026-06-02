import React, { useEffect, useState } from 'react';
import { ClientPlayer } from '../types';
import { sfx } from '../sound';

interface Props {
  players: ClientPlayer[];
}

const PIRATE_AVATARS = ['🦜', '💀', '🧔', '🐙', '🦈', '🗡️', '⚓', '🍺', '🪝', '👁️'];

function avatarFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PIRATE_AVATARS[h % PIRATE_AVATARS.length];
}

// Shown for everyone simultaneously while the game is in the 'chant' phase:
// each player pumps a fist three times ("1-2-3") to a gruff "Yo Ho Ho", then
// every player's hand opens to reveal how many tricks they bid.
const ChantOverlay: React.FC<Props> = ({ players }) => {
  const [count, setCount] = useState(1);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    sfx.yoHoHo();
    const t2 = setTimeout(() => setCount(2), 600);
    const t3 = setTimeout(() => setCount(3), 1200);
    const tReveal = setTimeout(() => { setRevealed(true); sfx.reveal(); }, 1950);
    return () => { clearTimeout(t2); clearTimeout(t3); clearTimeout(tReveal); };
  }, []);

  return (
    <div className="chant-overlay">
      <div className="chant-title font-pirate">{revealed ? 'Ansagen!' : 'Yo Ho Ho!'}</div>

      <div className="chant-players">
        {players.map(p => (
          <div key={p.id} className={`chant-player${revealed ? ' revealed' : ''}`}>
            {revealed ? (
              <span className="chant-bid" aria-label={`${p.bid ?? 0} Stiche`}>{p.bid ?? 0}</span>
            ) : (
              <span className="chant-fist" aria-hidden="true">👊</span>
            )}
            <span className="chant-avatar" aria-hidden="true">{avatarFor(p.id || p.name)}</span>
            <span className="chant-name">{p.name}</span>
            {revealed && <span className="chant-bid-label">Stiche</span>}
          </div>
        ))}
      </div>

      {!revealed && <div key={count} className="chant-count">{count}</div>}
    </div>
  );
};

export default ChantOverlay;
