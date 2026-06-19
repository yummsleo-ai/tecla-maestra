// src/game/config/gameConfig.js
//
// Migrado desde main.gd — mantiene exactamente la misma estructura de datos
// que tenías en Godot: difficulties como diccionario con display, color,
// speed, points y words.
//
// En Godot los colores eran Color(r, g, b) en rango 0-1.
// En Phaser usamos hex strings (0xRRGGBB) que es el formato nativo.

export const SCREEN_WIDTH = 1152;
export const SCREEN_HEIGHT = 648;

export const NUCLEUS_POSITION = { x: 576, y: 324 };
export const NUCLEUS_RADIUS = 42;
export const MAX_LEVEL = 3;

// Conversión de Color(0.55, 0.95, 0.86) → 0x8CF2DB, etc.
// (r*255, g*255, b*255 redondeado a hex)
export const DIFFICULTIES = {
  facil: {
    display: 'Facil',
    color: 0x8cf2db,       // Color(0.55, 0.95, 0.86)
    colorCss: '#8cf2db',
    speed: 20.0,
    points: 10,
    words: [
      'tecla', 'dato', 'pixel', 'red', 'nodo', 'codigo',
      'linea', 'vector', 'byte', 'base', 'disco', 'cable',
      'mouse', 'virus', 'clave', 'menu', 'icono', 'macro',
      'api', 'rama', 'lazo', 'error', 'debug', 'token',
      'hilo', 'pila', 'cola', 'nube', 'blog', 'copia',
    ],
  },
  media: {
    display: 'Media',
    color: 0xadc7ff,        // Color(0.68, 0.78, 1.0)
    colorCss: '#adc7ff',
    speed: 29.0,
    points: 20,
    words: [
      'programa', 'ciencia', 'robotica', 'sistema', 'teclado',
      'memoria', 'algoritmo', 'variable', 'funcion', 'proceso',
      'entrada', 'salida', 'bucle', 'objeto', 'metodo',
      'servidor', 'cliente', 'modulo', 'paquete', 'interfaz',
      'lenguaje', 'dominio', 'recurso', 'archivo', 'carpeta',
      'pantalla', 'consola', 'gestor', 'agente', 'contrato',
    ],
  },
  dificil: {
    display: 'Dificil',
    color: 0xffb78c,        // Color(1.0, 0.72, 0.55)
    colorCss: '#ffb78c',
    speed: 39.0,
    points: 35,
    words: [
      'programacion', 'ingenieria', 'investigacion', 'matematica',
      'electronica', 'universidad', 'arquitectura', 'compilador',
      'inteligencia', 'microprocesador', 'ciberseguridad',
      'infraestructura', 'documentacion', 'configuracion',
      'autenticacion', 'paralelismo', 'optimizacion',
      'encriptacion', 'virtualizacion', 'administrador',
      'interoperabilidad', 'sincronizacion', 'multitarea',
      'refactorizacion', 'retroalimentacion', 'accesibilidad',
      'implementacion', 'especificacion', 'procedimiento',
      'descentralizado',
    ],
  },
};

// ─── Selección de dificultad por nivel ───────────────────────────────────────
// Migrado 1:1 desde _pick_difficulty() en main.gd
export function pickDifficulty(level, roll = Math.random()) {
  if (level === 1) {
    if (roll < 0.72) return 'facil';
    if (roll < 0.95) return 'media';
    return 'dificil';
  }
  if (level === 2) {
    if (roll < 0.38) return 'facil';
    if (roll < 0.82) return 'media';
    return 'dificil';
  }
  // level 3
  if (roll < 0.18) return 'facil';
  if (roll < 0.58) return 'media';
  return 'dificil';
}

// ─── Multiplicador de combo ───────────────────────────────────────────────────
// Migrado 1:1 desde _combo_multiplier_for() en main.gd
export function comboMultiplierFor(count) {
  if (count >= 10) return 10;
  if (count >= 5) return 5;
  if (count >= 2) return 2;
  return 1;
}

// ─── Multiplicador de velocidad por nivel ────────────────────────────────────
// Migrado desde _level_speed_multiplier() en main.gd
export function levelSpeedMultiplier(level, elapsedTime) {
  return 1.0 + (level - 1) * 0.22 + elapsedTime * 0.002;
}
