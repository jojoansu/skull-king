import React, { useState } from 'react';
import { Card, Play, TigressChoice, GamePhase, CardColor } from '../types';
import CardFace from './Card';

interface Props {
  cards: Card[];
  playableCardIds: string[];
  phase: GamePhase;
  isMyTurn: boolean;
  currentTrick: Play[];
  onPlayCard: (cardId: string, tigressChoice?: TigressChoice) => void;
}

const COLOR_NAMES: Record<CardColor, string> = {
  yellow: 'Gelb',
  purple: 'Lila',
  blue:   'Blau',
  black:  'Schwarz',
};

const Hand: React.FC<Props> = ({ cards, playableCardIds, phase, isMyTurn, currentTrick, onPlayCard }) => {
  const [pendingTigress, setPendingTigress] = useState(false);

  const canPlay = phase === 'playing' && isMyTurn;

  // Determine whether there is a color obligation this trick
  const ledNumberPlay = currentTrick.find(p => p.card.type === 'number');
  const obligedColor = ledNumberPlay?.card.color as CardColor | undefined;
  const hasObligation = obligedColor !== undefined
    && cards.some(c => c.type === 'number' && c.color === obligedColor);

  function notPlayableReason(card: Card): string | undefined {
    if (!canPlay || playableCardIds.includes(card.id)) return undefined;
    if (hasObligation && obligedColor) {
      return `Farbzwang: du musst ${COLOR_NAMES[obligedColor]} spielen`;
    }
    return 'Darf jetzt nicht gespielt werden';
  }

  function handleClick(card: Card) {
    if (!canPlay) return;
    if (!playableCardIds.includes(card.id)) return;
    if (card.type === 'tigress') {
      setPendingTigress(true);
      return;
    }
    onPlayCard(card.id);
  }

  function chooseTigress(choice: TigressChoice) {
    setPendingTigress(false);
    onPlayCard('tigress', choice);
  }

  return (
    <>
      {canPlay && hasObligation && obligedColor && (
        <div className="obligation-bar">
          Farbzwang — du musst <strong>{COLOR_NAMES[obligedColor]}</strong> spielen
          (oder eine Sonderkarte)
        </div>
      )}

      <div className="hand-wrap">
        <p className="hand-label">
          {canPlay ? '▶ Deine Karte spielen' : 'Deine Hand'}
        </p>
        <div className="hand-cards">
          {cards.map(card => (
            <CardFace
              key={card.id}
              card={card}
              playable={canPlay ? playableCardIds.includes(card.id) : undefined}
              notPlayableReason={notPlayableReason(card)}
              onClick={() => handleClick(card)}
            />
          ))}
          {cards.length === 0 && (
            <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Keine Karten mehr</p>
          )}
        </div>
      </div>

      {pendingTigress && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3>Tigress wählen</h3>
            <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>
              Spiele die Tigress als Flucht oder als Piratin?
            </p>
            <div className="modal-choices">
              <button className="modal-choice" onClick={() => chooseTigress('escape')}>⚓ Flucht</button>
              <button className="modal-choice" onClick={() => chooseTigress('pirate')}>☠ Piratin</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Hand;
