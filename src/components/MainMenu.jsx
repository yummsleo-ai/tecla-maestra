// src/components/MainMenu.jsx
//
// Equivalente al menu_layer (CanvasLayer) que construías por código en
// _setup_menu() dentro de main.gd. Aquí es un componente React normal,
// superpuesto sobre el canvas de Phaser con position:absolute.
//
// La diferencia de fondo: en Godot el menú vivía DENTRO del árbol de
// Phaser/Godot. Aquí vive en el DOM, encima del <canvas>, y se comunica
// con la GameScene emitiendo 'ui:start-game' por el EventBus.

import { useEffect, useState } from 'react';
import { EventBus } from '../game/EventBus';

const DIFFICULTY_BADGES = [
  { label: '● FACIL', color: '#8cf2db' },
  { label: '● MEDIA', color: '#adc7ff' },
  { label: '● DIFICIL', color: '#ffb78c' },
];

export default function MainMenu({ onStart }) {
  const [blink, setBlink] = useState(true);

  // Parpadeo del hint "ENTER para comenzar" — equivalente a _start_blink()
  useEffect(() => {
    const id = setInterval(() => setBlink((b) => !b), 550);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const handleKeydown = (e) => {
      if (e.key === 'Enter') {
        EventBus.emit('ui:start-game');
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [onStart]);

  return (
    <div style={styles.overlay}>
      <h1 style={styles.title}>TECLA MAESTRA</h1>
      <p style={styles.subtitle}>Defiende el Núcleo del Conocimiento</p>
      <p style={styles.educational}>
        Entrena tu velocidad y precisión de escritura
      </p>

      <div style={styles.separator} />

      <div style={styles.instructions}>
        <InstructionRow keyLabel="ESCRIBE" desc="la palabra para apuntar" />
        <InstructionRow keyLabel="ENTER" desc="confirma si hay coincidencia exacta" />
        <InstructionRow keyLabel="ESC" desc="borra el texto actual" />
      </div>

      <p style={styles.diffTitle}>Dificultades:</p>
      <div style={styles.diffRow}>
        {DIFFICULTY_BADGES.map((d) => (
          <span key={d.label} style={{ color: d.color, fontSize: 12 }}>
            {d.label}
          </span>
        ))}
      </div>
      <p style={styles.diffNote}>
        Las palabras escalan en velocidad con cada nivel.
      </p>

      <p
        style={{
          ...styles.hint,
          opacity: blink ? 1 : 0.15,
        }}
      >
        PRESIONA ENTER PARA COMENZAR
      </p>
    </div>
  );
}

function InstructionRow({ keyLabel, desc }) {
  return (
    <div style={{ display: 'flex', gap: 12, marginBottom: 6 }}>
      <span style={{ color: '#9aebd6', fontSize: 13, minWidth: 70 }}>{keyLabel}</span>
      <span style={{ color: '#7e94a6', fontSize: 13 }}>{desc}</span>
    </div>
  );
}

const styles = {
  overlay: {
    position: 'absolute',
    inset: 0,
    background: 'rgba(2, 4, 6, 0.96)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'monospace',
    color: '#b8d2e8',
    textAlign: 'center',
    zIndex: 10,
  },
  title: {
    fontSize: 48,
    color: '#b8ebff',
    margin: 0,
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: 16,
    color: '#8cb3d1',
    marginTop: 12,
  },
  educational: {
    fontSize: 13,
    color: '#5a8c7e',
    marginTop: 4,
  },
  separator: {
    width: 380,
    height: 1,
    background: 'rgba(60, 90, 110, 0.4)',
    margin: '20px 0',
  },
  instructions: {
    marginBottom: 18,
  },
  diffTitle: {
    fontSize: 13,
    color: '#b8d2e8',
    margin: '4px 0',
  },
  diffRow: {
    display: 'flex',
    gap: 18,
    marginBottom: 6,
  },
  diffNote: {
    fontSize: 11,
    color: '#465a68',
    marginBottom: 28,
  },
  hint: {
    fontSize: 18,
    color: '#e6f4ff',
    transition: 'opacity 0.15s linear',
  },
};
