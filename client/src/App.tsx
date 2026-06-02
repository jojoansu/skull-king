import React, { useEffect, useState } from 'react';
import { socket } from './socket';
import { ClientGameState } from './types';
import { initAudio } from './sound';
import { loadSession, clearSession } from './session';
import Lobby from './components/Lobby';
import GameBoard from './components/GameBoard';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string>('');
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    initAudio();

    // Tracks whether we've connected at least once this session. The FIRST
    // 'connect' is handled by the explicit create/join flow (or the resume
    // below); every subsequent 'connect' is a reconnect after a drop, where we
    // must re-attach to the room by re-emitting join with our saved identity.
    let everConnected = false;

    socket.on('connect', () => {
      setReconnecting(false);
      if (everConnected) {
        const s = loadSession();
        if (s) {
          socket.emit('join_room', { roomCode: s.roomCode, playerName: s.playerName }, (res) => {
            if ('error' in res) clearSession();
          });
        }
      }
      everConnected = true;
    });

    socket.on('disconnect', () => {
      // Only surface the banner if we were actually in a room.
      if (loadSession()) setReconnecting(true);
    });

    socket.on('game_update', (state) => {
      setGameState(state);
      setMyId(state.myId);
    });

    socket.on('error', (msg) => {
      setServerError(msg);
      setTimeout(() => setServerError(''), 4000);
    });

    socket.on('kicked', () => {
      clearSession();
      socket.disconnect();
      setGameState(null);
      setMyId(null);
      setServerError('Du wurdest vom Host aus dem Raum entfernt');
      setTimeout(() => setServerError(''), 4000);
      if (window.location.search) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    });

    // Auto-resume on a fresh page load: if we have a saved session, reconnect
    // straight into the room instead of dropping the player back to the menu.
    const saved = loadSession();
    if (saved) {
      setReconnecting(true);
      socket.connect();
      socket.emit('join_room', { roomCode: saved.roomCode, playerName: saved.playerName }, (res) => {
        if ('error' in res) {
          clearSession();
          setReconnecting(false);
        }
      });
    }

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('game_update');
      socket.off('error');
      socket.off('kicked');
    };
  }, []);

  function leaveRoom() {
    clearSession();
    socket.emit('leave_room');
    socket.disconnect();
    setGameState(null);
    setMyId(null);
    // Clear any ?room= invite param so we land on a clean start menu
    if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }

  const inGame = gameState !== null && gameState.phase !== 'lobby';
  const inLobby = gameState !== null && gameState.phase === 'lobby';

  return (
    <>
      {serverError && (
        <div style={{
          position: 'fixed', top: '1rem', left: '50%', transform: 'translateX(-50%)',
          background: '#6b1010', border: '1px solid #c03030', borderRadius: '8px',
          padding: '0.6rem 1.2rem', color: '#f8d0c0', zIndex: 999,
          fontSize: '0.9rem', boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        }}>
          ⚠ {serverError}
        </div>
      )}

      {reconnecting && (
        <div style={{
          position: 'fixed', top: '1rem', left: '50%', transform: 'translateX(-50%)',
          background: '#3a2a08', border: '1px solid var(--gold)', borderRadius: '8px',
          padding: '0.6rem 1.2rem', color: '#f3dca0', zIndex: 998,
          fontSize: '0.9rem', boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        }}>
          ⚓ Verbinde neu<span className="waiting-dots" />
        </div>
      )}

      {inGame
        ? <GameBoard state={gameState!} />
        : <Lobby state={inLobby ? gameState : null} myId={myId} onLeave={leaveRoom} />
      }
    </>
  );
};

export default App;
