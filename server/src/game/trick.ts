import { Play, TrickRecord, Bonus, Card } from '../types';

function effectiveType(play: Play): string {
  if (play.card.type === 'tigress') {
    return play.tigressChoice === 'pirate' ? 'pirate' : 'escape';
  }
  return play.card.type;
}

function isPirate(play: Play): boolean {
  return effectiveType(play) === 'pirate';
}

function isEscape(play: Play): boolean {
  return effectiveType(play) === 'escape';
}

export function resolveTrick(plays: Play[]): TrickRecord {
  const eventBonuses: Bonus[] = [];

  const krakenIdx = plays.findIndex(p => effectiveType(p) === 'kraken');
  const whaleIdx = plays.findIndex(p => effectiveType(p) === 'white_whale');

  // Kraken and White Whale both override the trick's normal rules.
  // If both are played in the same trick, the one played LAST takes effect.
  const krakenWins = krakenIdx !== -1 && (whaleIdx === -1 || krakenIdx > whaleIdx);
  const whaleWins = whaleIdx !== -1 && (krakenIdx === -1 || whaleIdx > krakenIdx);

  // Kraken annuls the trick — no one wins.
  if (krakenWins) {
    return { winnerId: null, winnerName: null, plays, eventBonuses };
  }

  // White Whale: ALL cards lose their special abilities. The highest number
  // card wins the trick, regardless of color — Skull King, pirates, mermaids,
  // Tigress and the whale itself cannot win. If no number card was played,
  // no one wins the trick.
  if (whaleWins) {
    const numberPlays = plays
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.card.type === 'number');
    if (numberPlays.length === 0) {
      return { winnerId: null, winnerName: null, plays, eventBonuses };
    }
    const winner = numberPlays.reduce((best, curr) =>
      (curr.p.card.value ?? 0) > (best.p.card.value ?? 0) ? curr : best
    );
    return buildResult(winner.i, plays, eventBonuses);
  }

  // --- Jack Sparrow logic ---
  const jackIdx = plays.findIndex(p => effectiveType(p) === 'jack_sparrow');
  if (jackIdx !== -1) {
    if (jackIdx === 0) {
      // Jack leads: first Pirate / Skull King / Mermaid played after wins
      for (let i = 1; i < plays.length; i++) {
        const t = effectiveType(plays[i]);
        if (t === 'pirate' || t === 'skull_king' || t === 'mermaid') {
          return buildResult(i, plays, eventBonuses);
        }
      }
      // No special card followed → Jack wins
      return buildResult(jackIdx, plays, eventBonuses);
    }
    // Jack played not first → Jack wins
    return buildResult(jackIdx, plays, eventBonuses);
  }

  // --- Standard resolution ---
  const pirateIndices = plays.reduce<number[]>((a, p, i) => (isPirate(p) ? [...a, i] : a), []);
  const skIdx = plays.findIndex(p => effectiveType(p) === 'skull_king');
  const mermaidIdx = plays.findIndex(p => effectiveType(p) === 'mermaid');
  const hasPirates = pirateIndices.length > 0;

  // Pirates + Skull King (SK beats Pirates, but Mermaid beats SK)
  if (hasPirates && skIdx !== -1) {
    if (mermaidIdx !== -1) {
      // Mermaid always wins, but only earns the +50 capture bonus if she was
      // played AFTER the Skull King (i.e. she actively caught him).
      if (mermaidIdx > skIdx) {
        eventBonuses.push({ playerId: plays[mermaidIdx].playerId, amount: 50, reason: 'Meerjungfrau fängt den Skull King' });
      }
      return buildResult(mermaidIdx, plays, eventBonuses);
    }
    // Pirate card bonuses are card-bonuses (bid-dependent), handled in scoring.ts
    return buildResult(skIdx, plays, eventBonuses);
  }

  // Pirates only
  if (hasPirates) return buildResult(pirateIndices[0], plays, eventBonuses);

  // Skull King (no pirates)
  if (skIdx !== -1) {
    if (mermaidIdx !== -1) {
      // Mermaid wins; +50 only if she was played after the Skull King.
      if (mermaidIdx > skIdx) {
        eventBonuses.push({ playerId: plays[mermaidIdx].playerId, amount: 50, reason: 'Meerjungfrau fängt den Skull King' });
      }
      return buildResult(mermaidIdx, plays, eventBonuses);
    }
    return buildResult(skIdx, plays, eventBonuses);
  }

  if (mermaidIdx !== -1) return buildResult(mermaidIdx, plays, eventBonuses);

  // Color cards and escapes
  const numberPlays = plays.map((p, i) => ({ p, i })).filter(({ p }) => p.card.type === 'number');

  if (numberPlays.length === 0) {
    // All escapes → first card played wins
    return buildResult(0, plays, eventBonuses);
  }

  // Led suit = first number card's color
  const ledColor = numberPlays[0].p.card.color!;

  const blackPlays = numberPlays.filter(({ p }) => p.card.color === 'black');
  const candidates = blackPlays.length > 0 ? blackPlays : numberPlays.filter(({ p }) => p.card.color === ledColor);

  const winner = candidates.reduce((best, curr) =>
    (curr.p.card.value ?? 0) > (best.p.card.value ?? 0) ? curr : best
  );

  return buildResult(winner.i, plays, eventBonuses);
}

function buildResult(winnerIndex: number, plays: Play[], eventBonuses: Bonus[]): TrickRecord {
  return {
    winnerId: plays[winnerIndex].playerId,
    winnerName: plays[winnerIndex].playerName,
    plays,
    eventBonuses,
  };
}

// Which cards in the player's hand are legally playable
export function getPlayableCardIds(hand: Card[], currentTrick: Play[]): string[] {
  if (currentTrick.length === 0) return hand.map(c => c.id);

  // Find led suit (first number card in trick)
  const ledPlay = currentTrick.find(p => p.card.type === 'number');
  if (!ledPlay) return hand.map(c => c.id); // special card led → anything goes

  const ledColor = ledPlay.card.color!;
  const hasSuit = hand.some(c => c.type === 'number' && c.color === ledColor);
  if (!hasSuit) return hand.map(c => c.id);

  // Must follow suit, but special cards are always playable
  return hand
    .filter(c => c.type !== 'number' || c.color === ledColor)
    .map(c => c.id);
}
