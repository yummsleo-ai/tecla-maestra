// src/game/EventBus.js
//
// Puente de comunicación entre React y Phaser.
//
// Permite intercambiar eventos entre la interfaz de usuario
// y la lógica del juego.
//
// Phaser notifica cambios del juego y React envía acciones
// como iniciar partida, reiniciar o regresar al menú.

import Phaser from 'phaser';

export const EventBus = new Phaser.Events.EventEmitter();
