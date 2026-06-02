import { Card, CardColor } from '../types';

const COLORS: CardColor[] = ['yellow', 'purple', 'blue', 'black'];

export function buildDeck(): Card[] {
  const cards: Card[] = [];

  // 56 number cards (4 colors × 14)
  for (const color of COLORS) {
    for (let v = 1; v <= 14; v++) {
      cards.push({ id: `num_${color}_${v}`, type: 'number', color, value: v });
    }
  }

  // 5 escape cards
  for (let i = 1; i <= 5; i++) {
    cards.push({ id: `escape_${i}`, type: 'escape' });
  }

  // 5 pirate cards
  for (let i = 1; i <= 5; i++) {
    cards.push({ id: `pirate_${i}`, type: 'pirate' });
  }

  // 1 tigress
  cards.push({ id: 'tigress', type: 'tigress' });

  // 2 mermaids
  cards.push({ id: 'mermaid_1', type: 'mermaid' });
  cards.push({ id: 'mermaid_2', type: 'mermaid' });

  // 1 skull king
  cards.push({ id: 'skull_king', type: 'skull_king' });

  // Expansion
  cards.push({ id: 'kraken', type: 'kraken' });
  cards.push({ id: 'white_whale', type: 'white_whale' });

  // Custom: Jack Sparrow
  cards.push({ id: 'jack_sparrow', type: 'jack_sparrow' });

  return cards;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function dealRound(roundNumber: number, playerCount: number): Card[][] {
  const deck = shuffle(buildDeck());
  const hands: Card[][] = Array.from({ length: playerCount }, () => []);
  const cardsPerPlayer = roundNumber;
  const total = cardsPerPlayer * playerCount;

  for (let i = 0; i < total; i++) {
    hands[i % playerCount].push(deck[i]);
  }

  return hands;
}
