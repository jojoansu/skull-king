import { Play, TrickRecord } from './types';

/** A Tigress counts as the side it was played as. Mirrors the server logic. */
function effType(play: Play): string {
  if (play.card.type === 'tigress') {
    return play.tigressChoice === 'pirate' ? 'pirate' : 'escape';
  }
  return play.card.type;
}

export interface TrickBonus {
  amount: number;
  reason: string;
  icon: string;
}

/**
 * Capture/card bonuses earned in a single trick, derived from its plays.
 * This mirrors server/src/game/scoring.ts (card bonuses) so we can show the
 * bonuses the moment a trick resolves. NOTE: these are only actually scored if
 * the player meets their bid exactly — the UI flags that separately.
 *
 * The Mermaid-catches-Skull-King (+50) event bonus lives on trick.eventBonuses
 * and is shown by the caller, so it is intentionally not recomputed here.
 */
export function trickBonuses(trick: TrickRecord): TrickBonus[] {
  const out: TrickBonus[] = [];
  const { plays, winnerId } = trick;
  if (!winnerId) return out; // annulled (Kraken / White Whale) → no bonuses

  const winningIdx = plays.findIndex(p => p.playerId === winnerId);
  const winningType = winningIdx >= 0 ? effType(plays[winningIdx]) : null;

  // +20 for the black 14 (Jolly Roger), +10 for every other 14 in the trick.
  let black14 = 0;
  let color14 = 0;
  for (const play of plays) {
    if (play.card.type === 'number' && play.card.value === 14) {
      if (play.card.color === 'black') black14++;
      else color14++;
    }
  }
  if (black14 > 0) {
    out.push({ amount: 20 * black14, reason: black14 > 1 ? `${black14}× Schwarze 14` : 'Schwarze 14', icon: '🏴‍☠️' });
  }
  if (color14 > 0) {
    out.push({ amount: 10 * color14, reason: color14 > 1 ? `${color14}× 14 erbeutet` : '14 erbeutet', icon: '🎯' });
  }

  // Capture bonuses count only for cards played BEFORE the winning card.
  if (winningType === 'skull_king') {
    let pirates = 0;
    for (let i = 0; i < winningIdx; i++) {
      if (effType(plays[i]) === 'pirate') pirates++;
    }
    if (pirates > 0) {
      out.push({ amount: 30 * pirates, reason: `Skull King fängt ${pirates}× Pirat`, icon: '💀' });
    }
  } else if (winningType === 'pirate') {
    let mermaids = 0;
    for (let i = 0; i < winningIdx; i++) {
      if (plays[i].card.type === 'mermaid') mermaids++;
    }
    if (mermaids > 0) {
      out.push({ amount: 20 * mermaids, reason: `Pirat fängt ${mermaids}× Meerjungfrau`, icon: '🗡️' });
    }
  }

  return out;
}
