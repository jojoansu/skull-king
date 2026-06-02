import React, { useState } from 'react';
import { Card as CardType, CardColor } from '../types';
import { SuitGlyph, SpecialArt } from './CardArt';

interface Props {
  card: CardType;
  playable?: boolean;
  onClick?: () => void;
  inTrick?: boolean;
  notPlayableReason?: string;
}

const LABELS: Record<string, string> = {
  escape:       'FLUCHT',
  pirate:       'PIRAT',
  tigress:      'TIGRESS',
  mermaid:      'MEERJUNGFRAU',
  skull_king:   'SKULL KING',
  jack_sparrow: 'JACK SPARROW',
  kraken:       'KRAKEN',
  white_whale:  'WEISSER WAL',
};

function cardClass(card: CardType): string {
  if (card.type === 'number') return `card-${card.color}`;
  if (card.type === 'skull_king') return 'card-skull-king';
  if (card.type === 'jack_sparrow') return 'card-jack-sparrow';
  if (card.type === 'white_whale') return 'card-white-whale';
  return `card-${card.type.replace('_', '-')}`;
}

// In dev, a per-session token forces a fresh fetch on every page reload so that
// regenerated/overwritten art is never served stale from the browser cache.
// In production the URL stays stable so the assets cache normally.
const ART_BUST = import.meta.env.DEV ? `?t=${Date.now()}` : '';

/** Painted background image path; falls back to the CSS gradient + SVG art if missing. */
function bgUrl(card: CardType): string {
  const file = card.type === 'number'
    ? `suit-${card.color}`
    : `special-${card.type}`;
  return `/cards/${file}.jpg${ART_BUST}`;
}

const CardFace: React.FC<Props> = ({ card, playable, onClick, inTrick, notPlayableReason }) => {
  const [bgOk, setBgOk] = useState(true);

  const classes = [
    'card',
    cardClass(card),
    card.type === 'number' ? 'card-number' : 'card-special',
    playable === true  ? 'playable' : '',
    playable === false ? 'not-playable' : '',
    inTrick            ? 'in-trick' : '',
  ].filter(Boolean).join(' ');

  const titleText = notPlayableReason
    ?? (card.type === 'number' ? `${card.color} ${card.value}` : LABELS[card.type]);

  return (
    <div className={classes} onClick={playable !== false ? onClick : undefined} title={titleText}>
      <img
        className="card-bg"
        src={bgUrl(card)}
        alt=""
        aria-hidden="true"
        onError={() => setBgOk(false)}
        style={{ display: bgOk ? 'block' : 'none' }}
      />

      {card.type === 'number' ? (
        <>
          <span className="card-coin tl">{card.value}</span>

          <span className="card-center">
            {!bgOk && <SuitGlyph color={card.color as CardColor} className="card-watermark" />}
            <span className={`card-rank${card.value === 14 ? ' big' : ''}`}>{card.value}</span>
          </span>

          <span className="card-coin br">{card.value}</span>
        </>
      ) : (
        <>
          {!bgOk && (
            <div className="card-art">
              <SpecialArt type={card.type} className="card-art-svg" />
            </div>
          )}
          <div className="card-name-strip">
            <span className="card-label">{LABELS[card.type]}</span>
          </div>
        </>
      )}

      <div className="card-frame" />
    </div>
  );
};

export default CardFace;
