import { Player, TrickRecord, Play } from '../types';

/** A Tigress counts as the side it was played as. */
function effType(play: Play): string {
  if (play.card.type === 'tigress') {
    return play.tigressChoice === 'pirate' ? 'pirate' : 'escape';
  }
  return play.card.type;
}

export interface RoundResult {
  playerId: string;
  bid: number;
  tricksWon: number;
  baseScore: number;
  bonusScore: number;
  totalDelta: number;
}

export function calculateRoundScores(
  players: Player[],
  trickHistory: TrickRecord[],
  roundNumber: number
): RoundResult[] {
  return players.map(player => {
    const bid = player.bid ?? 0;
    const won = player.tricksWon;

    // Base score
    let baseScore: number;
    if (bid === won) {
      baseScore = bid === 0 ? 10 * roundNumber : 20 * bid;
    } else {
      baseScore = bid === 0 ? -(10 * roundNumber) : -(10 * Math.abs(bid - won));
    }

    // ALL bonuses (event + card) are only awarded when the bid is hit exactly.
    let eventBonus = 0;
    let cardBonus = 0;
    if (bid === won) {
      // Event bonuses (Mermaid catches Skull King, etc.)
      eventBonus = trickHistory.flatMap(t => t.eventBonuses)
        .filter(b => b.playerId === player.id)
        .reduce((sum, b) => sum + b.amount, 0);

      // Card bonuses (capturing high cards in won tricks)
      const myWonTricks = trickHistory.filter(t => t.winnerId === player.id);
      for (const trick of myWonTricks) {
        // Which card won this trick, and at what position in play order?
        const winningIdx = trick.plays.findIndex(p => p.playerId === trick.winnerId);
        const winningType = winningIdx >= 0 ? effType(trick.plays[winningIdx]) : null;

        for (const play of trick.plays) {
          // +20 for the black 14 (Jolly Roger), +10 for every other 14
          if (play.card.type === 'number' && play.card.value === 14) {
            cardBonus += play.card.color === 'black' ? 20 : 10;
          }
        }

        // Capture bonuses are only earned for cards played BEFORE the winning
        // card — you must play your card ON TOP to "catch" them.
        if (winningType === 'skull_king') {
          // Skull King captures each Pirate (incl. Tigress-as-pirate): +30
          for (let i = 0; i < winningIdx; i++) {
            if (effType(trick.plays[i]) === 'pirate') cardBonus += 30;
          }
        } else if (winningType === 'pirate') {
          // A Pirate captures each Mermaid: +20
          for (let i = 0; i < winningIdx; i++) {
            if (trick.plays[i].card.type === 'mermaid') cardBonus += 20;
          }
        }
      }
    }

    const bonusScore = eventBonus + cardBonus;
    const totalDelta = baseScore + bonusScore;

    return { playerId: player.id, bid, tricksWon: won, baseScore, bonusScore, totalDelta };
  });
}
