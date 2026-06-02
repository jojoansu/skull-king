import React from 'react';
import { CardColor } from '../types';

/**
 * Inline-SVG card artwork. Everything draws in `currentColor`, so each card's
 * themed text color drives the art — keeping the set visually cohesive and
 * crisp on every device (unlike emoji, which render differently per OS).
 *
 * Suits are solid "pips" (clear at small sizes, colour-blind-safe because each
 * is a distinct silhouette). Special cards share one stroked, engraved style.
 */

const VB = '0 0 64 64';
const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};
const dot = { fill: 'currentColor' };
const hole = { fill: 'rgba(0,0,0,0.7)' };

/* ---------------------------- Suit pips ---------------------------- */

export const SuitGlyph: React.FC<{ color: CardColor; className?: string }> = ({ color, className }) => {
  const svg = (children: React.ReactNode) => (
    <svg viewBox={VB} className={className} aria-hidden="true">{children}</svg>
  );

  switch (color) {
    case 'yellow': // Star (treasure)
      return svg(
        <path fill="currentColor" d="M32 6 L37.9 23.9 L56.7 24 L41.5 35.1 L47.3 53 L32 42 L16.7 53 L22.5 35.1 L7.3 24 L26.1 23.9 Z" />
      );
    case 'purple': // Gem
      return svg(
        <>
          <path fill="currentColor" d="M32 8 L52 26 L32 57 L12 26 Z" />
          <path fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="2" strokeLinejoin="round"
            d="M12 26 H52 M32 8 L24 26 L32 57 M32 8 L40 26" />
        </>
      );
    case 'blue': // Anchor
      return svg(
        <g {...line} strokeWidth={4}>
          <circle cx="32" cy="12" r="6" />
          <line x1="32" y1="18" x2="32" y2="52" />
          <line x1="20" y1="26" x2="44" y2="26" />
          <path d="M14 40 Q14 54 32 54 Q50 54 50 40" />
          <path d="M14 40 L9 35 M14 40 L21 43 M50 40 L55 35 M50 40 L43 43" />
        </g>
      );
    case 'black': // Skull (Jolly Roger / trump)
    default:
      return svg(
        <>
          <path fill="currentColor" d="M16 28 Q16 12 32 12 Q48 12 48 28 Q48 36 43 40 L43 47 Q43 50 39 50 L25 50 Q21 50 21 47 L21 40 Q16 36 16 28 Z" />
          <circle cx="25" cy="30" r="4.5" {...hole} />
          <circle cx="39" cy="30" r="4.5" {...hole} />
          <path {...hole} d="M32 36 l-3 6 h6 z" />
        </>
      );
  }
};

/* ------------------------- Special card art ------------------------- */

export const SpecialArt: React.FC<{ type: string; className?: string }> = ({ type, className }) => {
  const svg = (children: React.ReactNode) => (
    <svg viewBox={VB} className={className} aria-hidden="true"><g {...line}>{children}</g></svg>
  );

  switch (type) {
    case 'escape': // White flag of surrender
      return svg(
        <>
          <line x1="16" y1="9" x2="16" y2="57" />
          <path d="M16 12 H46 L39 20 L46 28 H16" />
        </>
      );

    case 'pirate': // Tricorn hat
      return svg(
        <>
          <path d="M8 42 Q14 30 24 33 Q32 16 40 33 Q50 30 56 42 Q50 47 32 47 Q14 47 8 42 Z" />
          <path d="M16 44 H48" />
        </>
      );

    case 'tigress': // Striped cat face
      return svg(
        <>
          <circle cx="32" cy="37" r="16" />
          <path d="M20 25 L24 14 L31 25 M44 25 L40 14 L33 25" />
          <circle cx="26" cy="35" r="1.8" {...dot} />
          <circle cx="38" cy="35" r="1.8" {...dot} />
          <path d="M30 41 L34 41 L32 44 Z" {...dot} />
          <path d="M15 32 L22 34 M49 32 L42 34 M32 21 L32 27" />
        </>
      );

    case 'mermaid': // Head + tail with split fluke
      return svg(
        <>
          <circle cx="32" cy="13" r="6" />
          <path d="M28 19 Q22 34 28 44 Q22 52 16 55 Q26 57 32 50 Q38 57 48 55 Q42 52 36 44 Q42 34 36 19" />
        </>
      );

    case 'skull_king': // Crowned skull
      return svg(
        <>
          <path d="M19 18 L18 7 L26 13 L32 5 L38 13 L46 7 L45 18" />
          <path d="M19 22 Q19 12 32 12 Q45 12 45 22 Q45 34 40 38 L40 46 Q40 49 36 49 L28 49 Q24 49 24 46 L24 38 Q19 34 19 22 Z" />
          <circle cx="27" cy="27" r="3" {...dot} />
          <circle cx="37" cy="27" r="3" {...dot} />
          <path d="M28 49 V41 M32 49 V41 M36 49 V41" />
        </>
      );

    case 'jack_sparrow': // Bottle of rum
      return svg(
        <>
          <path d="M24 24 Q24 22 26 20 L26 12 Q26 10 28 10 L36 10 Q38 10 38 12 L38 20 Q40 22 40 24 L40 52 Q40 56 36 56 L28 56 Q24 56 24 52 Z" />
          <path d="M27 5 H37 V11 H27 Z" />
          <path d="M26 35 H38 M30 39 H34 M32 35 V43" />
        </>
      );

    case 'kraken': // Octopus
      return svg(
        <>
          <path d="M20 16 Q32 8 44 16 Q48 24 44 32 L20 32 Q16 24 20 16 Z" />
          <circle cx="27" cy="22" r="2.4" {...dot} />
          <circle cx="37" cy="22" r="2.4" {...dot} />
          <path d="M22 32 Q14 42 20 51 Q22 56 18 58" />
          <path d="M29 33 Q25 44 29 53 Q30 58 27 59" />
          <path d="M35 33 Q39 44 35 53 Q34 58 37 59" />
          <path d="M42 32 Q50 42 44 51 Q42 56 46 58" />
        </>
      );

    case 'white_whale': // Whale
      return svg(
        <>
          <path d="M10 34 Q22 22 40 26 Q50 28 54 34 Q50 40 42 40 L18 40 Q11 40 10 34 Z" />
          <path d="M52 30 L62 24 L59 34 L62 44 L52 38" />
          <circle cx="22" cy="32" r="2" {...dot} />
          <path d="M14 37 H26" />
          <path d="M20 22 L17 14 M24 22 L24 12 M28 22 L31 15" />
        </>
      );

    default:
      return null;
  }
};
