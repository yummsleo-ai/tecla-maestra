// src/components/GameCanvas.jsx
//
// Monta el juego Phaser dentro de un contenedor React.
// A partir de la Fase 3, usa GameScene (la mecánica completa) en vez
// de BootScene (que queda como archivo de referencia/prueba).

import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import GameScene from '../game/scenes/GameScene';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../game/config/gameConfig';

export default function GameCanvas() {
  const containerRef = useRef(null);
  const gameRef = useRef(null);

  useEffect(() => {
    if (gameRef.current) return;

    const config = {
      type: Phaser.AUTO,
      width: SCREEN_WIDTH,
      height: SCREEN_HEIGHT,
      parent: containerRef.current,
      backgroundColor: '#06080b',
      scene: [GameScene],
    };

    gameRef.current = new Phaser.Game(config);

    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
      }}
    />
  );
}
