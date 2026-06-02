import React, { useEffect, useRef, useState } from 'react';
import { ClientGameState } from '../types';
import PlayerStrip from './PlayerStrip';
import TrickArea from './TrickArea';
import BidPanel from './BidPanel';
import Hand from './Hand';
import RoundEndOverlay from './RoundEndOverlay';
import ChantOverlay from './ChantOverlay';
import { socket, ReactionEvent } from '../socket';
import { sfx, isMuted, setMuted, startMusic, stopMusic, isMusicEnabled, setMusicEnabled } from '../sound';

interface Props {
  state: ClientGameState;
}

const REACTIONS = ['👍', '😱', '💀', '🏴‍☠️', '😂', '🦜'];

interface FloatingReaction {
  id: number;
  emoji: string;
  name: string;
  left: number;
}

const GameBoard: React.FC<Props> = ({ state }) => {
  const me = state.players.find(p => p.isMe)!;
  const currentPlayer = state.players.find(p => p.isCurrentPlayer);
  const isMyTurn = currentPlayer?.isMe ?? false;
  const isHost = me?.isHost ?? false;
  // A new trick is being led when it's the playing phase and no card is down yet.
  const leadPending = state.phase === 'playing' && state.currentTrick.length === 0;
  // The first-trick leader (left of dealer) is already fixed during bidding, so
  // surface "spielt an" on the chip from the Stichansage onward.
  const leaderKnown = leadPending || state.phase === 'bidding';

  const [showTurnBanner, setShowTurnBanner] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [musicOn, setMusicOnState] = useState(isMusicEnabled());
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const prevIsMyTurn = useRef(false);
  const prevTrickLen = useRef(state.currentTrick.length);
  const prevPhase = useRef(state.phase);

  // "Your turn" banner + sound
  useEffect(() => {
    if (state.phase !== 'playing') {
      prevIsMyTurn.current = false;
      return;
    }
    if (isMyTurn && !prevIsMyTurn.current) {
      setShowTurnBanner(true);
      sfx.yourTurn();
      const t = setTimeout(() => setShowTurnBanner(false), 2500);
      prevIsMyTurn.current = true;
      return () => clearTimeout(t);
    }
    if (!isMyTurn) prevIsMyTurn.current = false;
  }, [isMyTurn, state.phase]);

  // Card-play sound when a card joins the trick
  useEffect(() => {
    const len = state.currentTrick.length;
    if (len > prevTrickLen.current && len > 0) sfx.playCard();
    prevTrickLen.current = len;
  }, [state.currentTrick.length]);

  // Phase-transition sounds (trick win / round end)
  useEffect(() => {
    if (state.phase !== prevPhase.current) {
      if (state.phase === 'trick_end' && state.lastTrick?.winnerId) sfx.trickWin();
      if (state.phase === 'round_end' || state.phase === 'game_end') sfx.roundEnd();
      prevPhase.current = state.phase;
    }
  }, [state.phase, state.lastTrick]);

  // Incoming emoji reactions
  useEffect(() => {
    const handler = (data: ReactionEvent) => {
      const id = Date.now() + Math.random();
      const left = 12 + Math.random() * 72;
      setReactions(rs => [...rs, { id, emoji: data.emoji, name: data.playerName, left }]);
      sfx.reaction();
      setTimeout(() => setReactions(rs => rs.filter(r => r.id !== id)), 2800);
    };
    socket.on('reaction', handler);
    return () => { socket.off('reaction', handler); };
  }, []);

  // Background music: play while the game board is mounted, stop on leave.
  useEffect(() => {
    startMusic();
    return () => stopMusic();
  }, []);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  }

  function toggleMusic() {
    const next = !musicOn;
    setMusicEnabled(next);
    setMusicOnState(next);
  }

  function handleBid(bid: number) {
    socket.emit('place_bid', bid);
  }

  function handlePlayCard(cardId: string, tigressChoice?: import('../types').TigressChoice) {
    socket.emit('play_card', { cardId, tigressChoice });
  }

  function handleNextRound() {
    if (state.phase === 'game_end') {
      socket.emit('new_game');
    } else {
      socket.emit('next_round');
    }
  }

  const showRoundEnd = state.phase === 'round_end' || state.phase === 'game_end';

  // trickNumber only increments once a trick resolves, so while a trick is in
  // progress show the trick being played (1-indexed, capped at the round size).
  const trickDisplay = state.phase === 'playing' || state.phase === 'trick_end'
    ? Math.min(state.trickNumber + 1, state.roundNumber)
    : state.trickNumber;

  // "Bid vs tricks won" progress badge for me during play.
  const inPlay = (state.phase === 'playing' || state.phase === 'trick_end') && state.allBidsIn;
  const myBid = me?.bid ?? null;
  const myWon = me?.tricksWon ?? 0;
  let bidStatus: 'met' | 'over' | 'under' = 'under';
  let bidMsg = '';
  if (myBid !== null) {
    if (myWon === myBid) { bidStatus = 'met'; bidMsg = '✓ erfüllt — so halten!'; }
    else if (myWon > myBid) { bidStatus = 'over'; bidMsg = `✗ ${myWon - myBid} zu viel`; }
    else { bidStatus = 'under'; bidMsg = `noch ${myBid - myWon}`; }
  }

  return (
    <div className="board" style={{ position: 'relative' }}>
      {showTurnBanner && (
        <div className="your-turn-banner">⚔ Du bist dran!</div>
      )}

      {/* Floating emoji reactions */}
      <div className="reaction-layer">
        {reactions.map(r => (
          <div key={r.id} className="floating-reaction" style={{ left: `${r.left}%` }}>
            <span className="floating-reaction-emoji">{r.emoji}</span>
            <span className="floating-reaction-name">{r.name}</span>
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="header">
        <span className="header-title font-pirate">Skull King</span>
        <span className="header-round">Runde {state.roundNumber}/10 · Stich {trickDisplay}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
          <button
            className="mute-toggle"
            onClick={toggleMusic}
            title={musicOn ? 'Musik ausschalten' : 'Musik einschalten'}
            style={{ opacity: musicOn ? 1 : 0.4 }}
          >
            🎵
          </button>
          <button
            className="mute-toggle"
            onClick={toggleMute}
            title={muted ? 'Ton einschalten' : 'Ton ausschalten'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <span className="header-info">Raum: <strong>{state.roomCode}</strong></span>
        </div>
      </header>

      {/* Player strip */}
      <PlayerStrip players={state.players} allBidsIn={state.allBidsIn} leading={leaderKnown} />

      {/* Main play area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <TrickArea
          currentTrick={state.currentTrick}
          lastTrick={state.lastTrick}
          phase={state.phase}
          myId={state.myId}
          leadPending={leadPending}
          leaderName={currentPlayer?.name ?? ''}
          leaderIsMe={isMyTurn}
        />
      </div>

      {/* Bid panel — floating overlay over the (empty) table so it stays
          visible regardless of table sizing, while the hand stays in view */}
      {state.phase === 'bidding' && (
        <div className="bid-overlay">
          <BidPanel
            roundNumber={state.roundNumber}
            onBid={handleBid}
            myBid={me?.bid ?? null}
            allBidsIn={state.allBidsIn}
          />
        </div>
      )}

      {/* Reaction bar */}
      <div className="reaction-bar">
        {REACTIONS.map(emoji => (
          <button
            key={emoji}
            className="reaction-btn"
            onClick={() => socket.emit('send_reaction', emoji)}
            title="Reaktion senden"
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* My bid-progress badge */}
      {inPlay && myBid !== null && (
        <div className={`bid-progress ${bidStatus}`}>
          <span className="bid-progress-cap">Dein Gebot</span>
          <span className="bid-progress-val">{myWon}<span className="bid-progress-slash">/</span>{myBid}</span>
          <span className="bid-progress-msg">{bidMsg}</span>
        </div>
      )}

      {/* Hand */}
      <Hand
        cards={state.myHand}
        playableCardIds={state.playableCardIds}
        phase={state.phase}
        isMyTurn={isMyTurn}
        currentTrick={state.currentTrick}
        onPlayCard={handlePlayCard}
      />

      {/* "Yo Ho Ho" chant overlay between bidding and play */}
      {state.phase === 'chant' && <ChantOverlay players={state.players} />}

      {/* Round/Game end overlay */}
      {showRoundEnd && (
        <RoundEndOverlay
          state={state}
          isHost={isHost}
          onNextRound={handleNextRound}
        />
      )}
    </div>
  );
};

export default GameBoard;
