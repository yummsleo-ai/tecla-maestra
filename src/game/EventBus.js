// src/game/EventBus.js
//
// En Godot, main.gd llamaba directamente a métodos de sus propias capas
// de UI (menu_layer, gameover_layer) porque vivían en el mismo árbol de
// nodos. En React + Phaser son dos mundos separados: Phaser dibuja en el
// canvas, React maneja el DOM alrededor. Este EventBus es el puente.
//
// Patrón estándar para integraciones Phaser+React: un solo emitter
// compartido por toda la app.
//
// Eventos que la GameScene emite (React los escucha):
//   'game:started'      → ocultar menú
//   'game:over'          { score, level, wordsDestroyed, isNewRecord, highscore }
//   'hud:update'         { score, life, level, combo, comboCount, typedText }
//
// Eventos que React emite (la GameScene los escucha):
//   'ui:start-game'      → arrancar partida (equivalente a tu ENTER en menú)
//   'ui:restart-game'    → reintentar desde game over
//   'ui:return-to-menu'  → volver al menú desde game over

import Phaser from 'phaser';

export const EventBus = new Phaser.Events.EventEmitter();
