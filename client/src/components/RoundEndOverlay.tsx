import React from 'react';
import { ClientGameState } from '../types';

interface Props {
  state: ClientGameState;
  isHost: boolean;
  onNextRound: () => void;
}

const RoundEndOverlay: React.FC<Props> = ({ state, isHost, onNextRound }) => {
  const isGameEnd = state.phase === 'game_end';
  const sorted = [...state.players].sort((a, b) => b.totalScore - a.totalScore);
  const history = state.scoreHistory;

  // Map for quick lookup: playerId → name (keep original turn order for columns)
  const columnPlayers = state.players;

  return (
    <div className="phase-overlay">
      <div className="phase-box">
        <h2>{isGameEnd ? '⚓ Spiel beendet!' : `Runde ${state.roundNumber} vorbei`}</h2>

        <table className="score-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Spieler</th>
              <th>Gebot</th>
              <th>Stiche</th>
              <th>Runde</th>
              <th>Gesamt</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p, rank) => (
              <tr key={p.id} className={p.isMe ? 'me-row' : ''}>
                <td style={{ textAlign: 'left' }}>
                  {rank === 0 && isGameEnd ? '🏆 ' : ''}{p.name}
                </td>
                <td>{p.bid ?? '—'}</td>
                <td>{p.tricksWon}</td>
                <td className={p.lastRoundScore >= 0 ? 'score-plus' : 'score-minus'}>
                  {p.lastRoundScore >= 0 ? '+' : ''}{p.lastRoundScore}
                </td>
                <td style={{ fontWeight: 700 }}>{p.totalScore}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {history.length > 1 && (
          <div className="history-wrap">
            <p className="history-title">Rundenverlauf</p>
            <div className="history-scroll">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>R</th>
                    {columnPlayers.map(p => (
                      <th key={p.id} className={p.isMe ? 'me-col' : ''}>
                        {p.name}{p.isMe ? ' ★' : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.map(entry => (
                    <tr key={entry.roundNumber}>
                      <td className="history-round-num">{entry.roundNumber}</td>
                      {columnPlayers.map(p => {
                        const r = entry.results.find(x => x.playerId === p.id);
                        const delta = r?.delta ?? 0;
                        return (
                          <td key={p.id} className={delta >= 0 ? 'score-plus' : 'score-minus'}>
                            {delta >= 0 ? '+' : ''}{delta}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="history-round-num">Σ</td>
                    {columnPlayers.map(p => (
                      <td key={p.id} className="history-total">{p.totalScore}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        <div style={{ marginTop: '1.2rem' }}>
          {isGameEnd ? (
            isHost && (
              <button className="btn-primary" onClick={onNextRound}>Neues Spiel</button>
            )
          ) : (
            isHost
              ? <button className="btn-primary" onClick={onNextRound}>Nächste Runde ▶</button>
              : <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Warte auf Host<span className="waiting-dots" /></p>
          )}
        </div>
      </div>
    </div>
  );
};

export default RoundEndOverlay;
