import React, { useEffect, useState } from 'react';
import { ClientGameState } from '../types';
import { socket } from '../socket';
import { saveSession } from '../session';

interface Props {
  state: ClientGameState | null;
  myId: string | null;
  onLeave: () => void;
}

const Lobby: React.FC<Props> = ({ state, onLeave }) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const inRoom = state !== null;
  const isHost = inRoom && (state.players.find(p => p.isMe)?.isHost ?? false);

  // Pre-fill join form from invite link (?room=CODE)
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('room');
    if (code) {
      setTab('join');
      setRoomCode(code.toUpperCase().trim());
    }
  }, []);

  function copyInvite() {
    if (!state) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${state.roomCode}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function createRoom() {
    if (!name.trim()) return setError('Bitte Namen eingeben');
    setLoading(true); setError('');
    socket.connect();
    const playerName = name.trim();
    socket.emit('create_room', playerName, res => {
      setLoading(false);
      if ('error' in res) return setError(res.error);
      // Remember identity so a refresh / drop rejoins this room automatically.
      saveSession({ roomCode: res.roomCode, playerName });
    });
  }

  function joinRoom() {
    if (!name.trim()) return setError('Bitte Namen eingeben');
    if (!roomCode.trim()) return setError('Bitte Raumcode eingeben');
    setLoading(true); setError('');
    socket.connect();
    const playerName = name.trim();
    const code = roomCode.trim().toUpperCase();
    socket.emit('join_room', { roomCode: code, playerName }, res => {
      setLoading(false);
      if ('error' in res) return setError(res.error);
      saveSession({ roomCode: code, playerName });
    });
  }

  function startGame() {
    socket.emit('start_game');
  }

  function kickPlayer(id: string) {
    socket.emit('kick_player', id);
  }

  // In room, waiting
  if (inRoom) {
    return (
      <div className="page-center">
        <div className="panel lobby-wrap">
          <h1 className="lobby-title font-pirate">Skull King</h1>
          <p className="lobby-subtitle">Piraten-Kartenspiel</p>
          <hr className="lobby-divider" />

          <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
            <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', marginBottom: '0.3rem' }}>Raumcode</p>
            <div className="lobby-code">{state.roomCode}</div>
            <button className="btn-ghost copy-invite-btn" onClick={copyInvite}>
              {copied ? '✓ Link kopiert!' : '🔗 Einladungslink kopieren'}
            </button>
            <p className="lobby-code-hint">Teile Code oder Link mit deinen Mitspielern</p>
          </div>

          <div className="lobby-player-list">
            {state.players.map((p, i) => (
              <div key={p.id} className="lobby-player">
                <div className="lobby-player-dot" style={{ background: p.isMe ? 'var(--teal-light)' : 'var(--gold)' }} />
                <span style={{ fontSize: '0.9rem' }}>{p.name}{p.isMe ? ' (Du)' : ''}{i === 0 ? ' — Host' : ''}</span>
                {isHost && !p.isMe && (
                  <button
                    className="btn-ghost lobby-kick-btn"
                    style={{ marginLeft: 'auto' }}
                    title={`${p.name} entfernen`}
                    aria-label={`${p.name} entfernen`}
                    onClick={() => kickPlayer(p.id)}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          {isHost ? (
            <div style={{ marginTop: '1.2rem' }}>
              <button
                className="btn-primary"
                style={{ width: '100%' }}
                disabled={state.players.length < 2}
                onClick={startGame}
              >
                {state.players.length < 2 ? 'Warte auf Mitspieler…' : 'Spiel starten ▶'}
              </button>
              {state.players.length < 2 && (
                <p style={{ color: 'var(--text-dim)', fontSize: '0.78rem', textAlign: 'center', marginTop: '0.4rem' }}>
                  Mindestens 2 Spieler nötig
                </p>
              )}
            </div>
          ) : (
            <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', textAlign: 'center', marginTop: '1rem' }}>
              Warte auf Host<span className="waiting-dots" />
            </p>
          )}

          <button
            className="btn-ghost lobby-leave-btn"
            onClick={onLeave}
          >
            ← Lobby verlassen
          </button>
        </div>
      </div>
    );
  }

  // Not in room yet
  return (
    <div className="page-center">
      <div className="panel lobby-wrap">
        <h1 className="lobby-title font-pirate">Skull King</h1>
        <p className="lobby-subtitle">Das Piraten-Stichkartenspiel</p>
        <hr className="lobby-divider" />

        <div className="lobby-tabs">
          <button className={`lobby-tab${tab === 'create' ? ' active' : ''}`} onClick={() => setTab('create')}>
            Neuer Raum
          </button>
          <button className={`lobby-tab${tab === 'join' ? ' active' : ''}`} onClick={() => setTab('join')}>
            Beitreten
          </button>
        </div>

        <div className="lobby-form">
          <input
            type="text"
            placeholder="Dein Name"
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={20}
            onKeyDown={e => e.key === 'Enter' && (tab === 'create' ? createRoom() : joinRoom())}
          />

          {tab === 'join' && (
            <input
              type="text"
              placeholder="Raumcode (z.B. ABCD)"
              value={roomCode}
              onChange={e => setRoomCode(e.target.value.toUpperCase())}
              maxLength={4}
              onKeyDown={e => e.key === 'Enter' && joinRoom()}
            />
          )}

          {error && <p className="lobby-error">{error}</p>}

          <button
            className="btn-primary"
            onClick={tab === 'create' ? createRoom : joinRoom}
            disabled={loading}
          >
            {loading ? 'Verbinde…' : tab === 'create' ? 'Raum erstellen' : 'Beitreten'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Lobby;
