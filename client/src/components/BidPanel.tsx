import React from 'react';

interface Props {
  roundNumber: number;
  onBid: (bid: number) => void;
  myBid: number | null;
  allBidsIn: boolean;
}

const BidPanel: React.FC<Props> = ({ roundNumber, onBid, myBid, allBidsIn }) => {
  if (allBidsIn) return null;

  if (myBid !== null) {
    return (
      <div className="bid-panel">
        <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>
          Dein Gebot: <strong style={{ color: 'var(--gold)' }}>{myBid}</strong>
          {' '}— warte auf andere<span className="waiting-dots" />
        </p>
      </div>
    );
  }

  return (
    <div className="bid-panel">
      <h3>Wie viele Stiche gewinnst du?</h3>
      <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>Runde {roundNumber} — max. {roundNumber} Stiche</p>
      <div className="bid-grid">
        {Array.from({ length: roundNumber + 1 }, (_, i) => (
          <button key={i} className="bid-btn" onClick={() => onBid(i)}>
            {i}
          </button>
        ))}
      </div>
    </div>
  );
};

export default BidPanel;
