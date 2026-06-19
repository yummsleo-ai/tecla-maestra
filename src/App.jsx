// src/App.jsx
//
// Orquestador de la app — equivalente al enum GameState y a las llamadas
// _show_menu() / _show_gameover() que tenías en main.gd. Aquí el estado
// vive en React (useState) en vez de en la escena de Phaser, porque
// el menú y game over son overlays del DOM, no del canvas.

import { useState, useCallback, useEffect } from 'react';
import GameCanvas from './components/GameCanvas';
import MainMenu from './components/MainMenu';
import GameOverScreen from './components/GameOverScreen';
import { EventBus } from './game/EventBus';
import './App.css';

const SCREEN = {
  MENU: 'menu',
  PLAYING: 'playing',
  GAME_OVER: 'game_over',
};

function App() {
  const [screen, setScreen] = useState(SCREEN.MENU);
  const [lastResult, setLastResult] = useState(null);

  // Escucha 'game:over' emitido por GameScene — equivalente a cuando
  // main.gd llamaba _show_gameover() directamente
  const handleGameOver = useCallback((result) => {
    setLastResult(result);
    setScreen(SCREEN.GAME_OVER);
  }, []);

  useEffect(() => {
    EventBus.on('game:over', handleGameOver);
    return () => EventBus.off('game:over', handleGameOver);
  }, [handleGameOver]);

  return (
    <div className="app-root">
      <div className="game-stage">
        <GameCanvas />

        {screen === SCREEN.MENU && (
          <MainMenu onStart={() => setScreen(SCREEN.PLAYING)} />
        )}

        {screen === SCREEN.GAME_OVER && lastResult && (
          <GameOverScreen
            result={lastResult}
            onRestart={() => setScreen(SCREEN.PLAYING)}
            onReturnToMenu={() => setScreen(SCREEN.MENU)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
