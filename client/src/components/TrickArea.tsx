import React, { useEffect, useRef } from 'react';
import { Play, TrickRecord, GamePhase } from '../types';
import CardFace from './Card';
import { trickBonuses } from '../trickBonus';
import { sfx } from '../sound';

interface Props {
  currentTrick: Play[];
  lastTrick: TrickRecord | null;
  phase: GamePhase;
  myId: string;
  leadPending: boolean;
  leaderName: string;
  leaderIsMe: boolean;
}

const TrickArea: React.FC<Props> = ({ currentTrick, lastTrick, phase, myId, leadPending, leaderName, leaderIsMe }) => {
  const showLast = phase === 'trick_end' && !!lastTrick;
  const plays = showLast ? lastTrick!.plays : currentTrick;
  const winnerId = showLast ? lastTrick!.winnerId : null;

  // Combined bonuses for this resolved trick: capture/card bonuses (derived)
  // plus event bonuses (e.g. Mermaid catches Skull King, +50).
  const bonuses = showLast && lastTrick
    ? [
        ...trickBonuses(lastTrick),
        ...lastTrick.eventBonuses.map(b => ({ amount: b.amount, reason: b.reason, icon: '🧜‍♀️' })),
      ]
    : [];

  // "Coin" sting once per resolved trick that actually earned a bonus.
  const bonusKey = useRef<string | null>(null);
  useEffect(() => {
    if (showLast && bonuses.length > 0) {
      const key = `${lastTrick!.winnerId}:${lastTrick!.plays.length}:${bonuses.reduce((s, b) => s + b.amount, 0)}`;
      if (bonusKey.current !== key) {
        bonusKey.current = key;
        const t = setTimeout(() => sfx.bonus(), 350);
        return () => clearTimeout(t);
      }
    }
    if (!showLast) bonusKey.current = null;
  }, [showLast, bonuses.length]);

  return (
    <div className="trick-area">
      {/* flickering candles on the table rim */}
      <div className="candle candle-left" aria-hidden="true">
        <span className="candle-flame" />
        <span className="candle-body" />
      </div>
      <div className="candle candle-right" aria-hidden="true">
        <span className="candle-flame" />
        <span className="candle-body" />
      </div>

      {plays.length > 0 && (
        <div className={`trick-cards${showLast ? ' resolved' : ''}`}>
          {plays.map(play => {
            const isWinner = showLast && winnerId === play.playerId;
            const isSwept = showLast && !!winnerId && !isWinner;
            return (
              <div
                key={play.playerId}
                className={`trick-play${isWinner ? ' winning' : ''}${isSwept ? ' swept' : ''}`}
              >
                <CardFace card={play.card} inTrick />
                <span className="trick-play-name">
                  {play.playerName}{play.playerId === myId ? ' (Du)' : ''}
                  {play.tigressChoice ? ` [${play.tigressChoice === 'pirate' ? 'Pirat' : 'Flucht'}]` : ''}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {showLast && lastTrick && (
        <div className="trick-result-banner">
          {lastTrick.winnerId ? (
            <>
              <div className="winner">⚔️ {lastTrick.winnerName} gewinnt den Stich!</div>
              {bonuses.length > 0 && (
                <>
                  <div className="trick-bonus-list">
                    {bonuses.map((b, i) => (
                      <div key={i} className="trick-bonus">
                        <span className="trick-bonus-icon" aria-hidden="true">{b.icon}</span>
                        <span className="trick-bonus-amt">+{b.amount}</span>
                        <span className="trick-bonus-reason">{b.reason}</span>
                      </div>
                    ))}
                  </div>
                  <div className="trick-bonus-hint">nur bei erfülltem Gebot</div>
                </>
              )}
            </>
          ) : (
            <div className="winner">🐙 Kraken! Stich annulliert.</div>
          )}
        </div>
      )}

      {plays.length === 0 && phase === 'playing' && (
        leadPending ? (
          <div className={`lead-hint${leaderIsMe ? ' me' : ''}`}>
            <span className="lead-hint-icon" aria-hidden="true">🎴</span>
            <span className="lead-hint-text">
              {leaderIsMe ? 'Du spielst an!' : `${leaderName} spielt an`}
            </span>
            <span className="lead-hint-sub">Neuer Stich — die erste Karte bestimmt die Farbe</span>
          </div>
        ) : (
          <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>Warte auf den ersten Zug…</p>
        )
      )}
    </div>
  );
};

export default TrickArea;
