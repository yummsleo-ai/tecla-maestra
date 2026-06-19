// src/components/GameOverScreen.jsx
//
// Ahora con ranking global vía Supabase. Flujo:
//   1. Al morir, se muestra un input para que el jugador ponga su nombre
//   2. Al confirmar (ENTER o botón), se sube el score a Supabase
//   3. Se muestra el Top 10 global
//
// El highscore LOCAL (localStorage) se mantiene como feedback instantáneo
// sin esperar la respuesta de red.

import { useEffect, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { submitScore, fetchTopScores } from '../lib/scoresApi';
import { isSupabaseConfigured } from '../lib/supabaseClient';

const HIGHSCORE_KEY = 'tecla-maestra-highscore';

function loadLocalHighscore() {
  const raw = localStorage.getItem(HIGHSCORE_KEY);
  return raw ? parseInt(raw, 10) : 0;
}

function saveLocalHighscore(value) {
  localStorage.setItem(HIGHSCORE_KEY, String(value));
}

const PHASE = {
  ENTER_NAME: 'enter_name',
  SUBMITTING: 'submitting',
  SHOWING_RANK: 'showing_rank',
};

export default function GameOverScreen({ result, onRestart, onReturnToMenu }) {
  const [visible, setVisible] = useState(false);
  const [isNewLocalRecord, setIsNewLocalRecord] = useState(false);
  const [localHighscore, setLocalHighscore] = useState(0);

  const [phase, setPhase] = useState(
    isSupabaseConfigured ? PHASE.ENTER_NAME : PHASE.SHOWING_RANK
  );
  const [playerName, setPlayerName] = useState('');
  const [topScores, setTopScores] = useState([]);
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    const stored = loadLocalHighscore();
    const newRecord = result.score > stored;
    if (newRecord) saveLocalHighscore(result.score);
    setLocalHighscore(newRecord ? result.score : stored);
    setIsNewLocalRecord(newRecord);

    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, [result.score]);

  const handleSubmitName = async (e) => {
    e.preventDefault();
    if (phase !== PHASE.ENTER_NAME) return;

    setPhase(PHASE.SUBMITTING);
    const res = await submitScore({
      nombre: playerName || 'Anónimo',
      puntos: result.score,
      nivel: result.level,
      palabrasDestruidas: result.wordsDestroyed,
    });

    if (!res.ok) setSubmitError(res.error);

    const ranking = await fetchTopScores(10);
    if (ranking.ok) setTopScores(ranking.data);

    setPhase(PHASE.SHOWING_RANK);
  };

  const handleSkip = async () => {
    if (phase !== PHASE.ENTER_NAME) return;
    const ranking = await fetchTopScores(10);
    if (ranking.ok) setTopScores(ranking.data);
    setPhase(PHASE.SHOWING_RANK);
  };

  useEffect(() => {
    const handleKeydown = (e) => {
      if (phase !== PHASE.SHOWING_RANK) return;
      if (e.key === 'Enter') {
        EventBus.emit('ui:restart-game');
        onRestart();
      } else if (e.key === 'Escape') {
        onReturnToMenu();
      }
    };
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [phase, onRestart, onReturnToMenu]);

  return (
    <div style={{ ...styles.overlay, opacity: visible ? 0.97 : 0 }}>
      <h1 style={{ ...styles.title, opacity: visible ? 1 : 0 }}>GAME OVER</h1>

      <div style={{ ...styles.statBlock, opacity: visible ? 1 : 0 }}>
        <StatRow label="Puntos finales" value={result.score} color="#f5dc73" />
        <StatRow label="Nivel alcanzado" value={result.level} color="#b3c7ff" />
        <StatRow label="Palabras destruidas" value={result.wordsDestroyed} color="#8cf2db" />
      </div>

      <p
        style={{
          ...styles.localRecord,
          opacity: visible ? 1 : 0,
          color: isNewLocalRecord ? '#ffd933' : '#a08a4f',
        }}
      >
        {isNewLocalRecord
          ? `★  NUEVO RÉCORD PERSONAL  ★   ${localHighscore}`
          : `Récord personal:  ${localHighscore}`}
      </p>

      <div style={styles.separator} />

      {phase === PHASE.ENTER_NAME && (
        <form onSubmit={handleSubmitName} style={styles.nameForm}>
          <p style={styles.rankPrompt}>Ingresa tu nombre para el ranking global:</p>
          <input
            autoFocus
            maxLength={24}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Tu nombre"
            style={styles.nameInput}
          />
          <div style={styles.nameButtons}>
            <button type="submit" style={styles.btnPrimary}>Enviar</button>
            <button type="button" onClick={handleSkip} style={styles.btnSecondary}>Omitir</button>
          </div>
        </form>
      )}

      {phase === PHASE.SUBMITTING && (
        <p style={styles.loading}>Subiendo puntaje...</p>
      )}

      {phase === PHASE.SHOWING_RANK && (
        <div style={styles.rankBlock}>
          {submitError && (
            <p style={styles.errorText}>No se pudo guardar el puntaje ({submitError})</p>
          )}
          {!isSupabaseConfigured && (
            <p style={styles.errorText}>Ranking global no disponible (Supabase sin configurar)</p>
          )}
          {topScores.length > 0 && (
            <>
              <p style={styles.rankTitle}>RANKING GLOBAL — TOP 10</p>
              <div style={styles.rankTable}>
                {topScores.map((row, i) => (
                  <div key={`${row.nombre}-${i}`} style={styles.rankRow}>
                    <span style={styles.rankPos}>{i + 1}.</span>
                    <span style={styles.rankName}>{row.nombre}</span>
                    <span style={styles.rankPoints}>{row.puntos}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <p style={styles.hint}>ENTER → reintentar &nbsp;&nbsp;&nbsp; ESC → menú</p>
        </div>
      )}
    </div>
  );
}

function StatRow({ label, value, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', width: 260, marginBottom: 6 }}>
      <span style={{ color: '#7e94a6', fontSize: 14 }}>{label}:</span>
      <span style={{ color, fontSize: 16, fontWeight: 'bold' }}>{value}</span>
    </div>
  );
}

const styles = {
  overlay: {
    position: 'absolute', inset: 0, background: 'rgba(0, 0, 0, 0.97)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    fontFamily: 'monospace', transition: 'opacity 0.45s ease', zIndex: 10,
    overflowY: 'auto', padding: '20px 0',
  },
  title: { fontSize: 38, color: '#ff4747', margin: 0, transition: 'opacity 0.35s ease' },
  statBlock: { marginTop: 20, transition: 'opacity 0.30s ease' },
  localRecord: { fontSize: 14, marginTop: 12, transition: 'opacity 0.30s ease, color 0.3s' },
  separator: { width: 340, height: 1, background: 'rgba(60, 50, 50, 0.5)', margin: '18px 0' },
  nameForm: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 },
  rankPrompt: { fontSize: 13, color: '#9ab', margin: 0 },
  nameInput: {
    background: '#10161d', border: '1px solid #2e4256', color: '#dff',
    fontFamily: 'monospace', fontSize: 15, padding: '8px 12px', borderRadius: 4,
    width: 220, textAlign: 'center', outline: 'none',
  },
  nameButtons: { display: 'flex', gap: 10, marginTop: 4 },
  btnPrimary: {
    background: '#2a6b52', color: '#d6ffe8', border: 'none', padding: '8px 18px',
    borderRadius: 4, fontFamily: 'monospace', fontSize: 13, cursor: 'pointer',
  },
  btnSecondary: {
    background: 'transparent', color: '#7e94a6', border: '1px solid #3a4a58',
    padding: '8px 18px', borderRadius: 4, fontFamily: 'monospace', fontSize: 13, cursor: 'pointer',
  },
  loading: { color: '#9ab', fontSize: 14 },
  rankBlock: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' },
  rankTitle: { fontSize: 14, color: '#ffd933', marginBottom: 10 },
  rankTable: { width: 280, marginBottom: 22 },
  rankRow: { display: 'flex', justifyContent: 'space-between', padding: '4px 8px', fontSize: 13, color: '#c8dceb' },
  rankPos: { width: 24, color: '#5a6b78' },
  rankName: { flex: 1, textAlign: 'left', color: '#9aebd6' },
  rankPoints: { color: '#f5dc73', fontWeight: 'bold' },
  errorText: { fontSize: 12, color: '#ff8a6b', marginBottom: 10 },
  hint: { fontSize: 15, color: '#c8e0f4' },
};
