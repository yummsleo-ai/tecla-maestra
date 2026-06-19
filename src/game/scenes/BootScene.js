// src/game/scenes/BootScene.js
//
// Checkpoint de validación — Fase 2.
// Ya no solo prueba el config; ahora instancia WordEntity y Bullet reales
// para confirmar que la migración del movimiento, sistema de tipeo y
// colisión bala→palabra funciona antes de armar la GameScene completa.
//
// Controles de prueba:
//   - Escribe cualquier palabra visible para seleccionarla (igual que el juego real)
//   - ENTER dispara una bala si hay coincidencia exacta

import Phaser from 'phaser';
import {
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  NUCLEUS_POSITION,
  NUCLEUS_RADIUS,
  DIFFICULTIES,
} from '../config/gameConfig';
import WordEntity from '../entities/WordEntity';
import Bullet from '../entities/Bullet';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
    this.pulseTime = 0;
    this.words = [];
    this.bullets = [];
    this.typedText = '';
  }

  create() {
    this.cameras.main.setBackgroundColor(0x06080b);

    // Grid de fondo
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x1a212b, 0.18);
    for (let x = 0; x < SCREEN_WIDTH; x += 96) grid.lineBetween(x, 0, x, SCREEN_HEIGHT);
    for (let y = 0; y < SCREEN_HEIGHT; y += 96) grid.lineBetween(0, y, SCREEN_WIDTH, y);

    this.nucleusGraphics = this.add.graphics();

    this.statusText = this.add.text(20, 20, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#b8d2e8',
    });

    this.typedDisplay = this.add.text(20, SCREEN_HEIGHT - 30, '', {
      fontFamily: 'monospace',
      fontSize: '15px',
      color: '#9ce0c0',
    });

    // Spawnear 3 palabras de prueba, una por dificultad, en posiciones
    // distintas del borde — igual que _random_edge_position() en main.gd
    const sampleSetups = [
      { diff: 'facil', pos: { x: 100, y: 100 } },
      { diff: 'media', pos: { x: SCREEN_WIDTH - 100, y: 100 } },
      { diff: 'dificil', pos: { x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT - 80 } },
    ];

    sampleSetups.forEach(({ diff, pos }) => {
      const data = DIFFICULTIES[diff];
      const word = data.words[Math.floor(Math.random() * data.words.length)];
      const entity = new WordEntity(
        this,
        pos,
        word,
        data.display,
        data.color,
        data.speed * 0.5, // más lento para poder observar en la prueba
        data.points
      );
      this.words.push(entity);
    });

    // Input de teclado — réplica mínima de _input() en main.gd
    this.input.keyboard.on('keydown', (event) => {
      if (event.key === 'Backspace') {
        this.typedText = this.typedText.slice(0, -1);
      } else if (event.key === 'Escape') {
        this.typedText = '';
      } else if (event.key === 'Enter') {
        this._tryFireAtBestMatch();
      } else if (event.key.length === 1) {
        this.typedText += event.key.toLowerCase();
      }
      this._updateSelection();
    });

    this.statusText.setText(
      `${this.words.length} palabras activas — escribe para seleccionar, ENTER para disparar`
    );
  }

  _findBestMatch() {
    const clean = this.typedText.trim().toLowerCase();
    if (clean.length === 0) return null;

    let best = null;
    let bestScore = -Infinity;

    for (const word of this.words) {
      if (!word.estaActiva()) continue;
      const wt = word.wordText.toLowerCase();
      if (!wt.startsWith(clean)) continue;

      const exactBonus = wt === clean ? 10000 : 0;
      const pressureBonus = 1000 - word.distanceToNucleus();
      const progressBonus = (clean.length / wt.length) * 500;
      const score = exactBonus + pressureBonus + progressBonus;

      if (score > bestScore) {
        bestScore = score;
        best = word;
      }
    }
    return best;
  }

  _updateSelection() {
    const best = this._findBestMatch();
    for (const word of this.words) {
      if (word.isDestroying) continue;
      word.setTypingProgress(this.typedText, word === best);
    }
    this.typedDisplay.setText(`> ${this.typedText}`);
  }

  _tryFireAtBestMatch() {
    const clean = this.typedText.trim().toLowerCase();
    if (clean.length === 0) return;

    const best = this._findBestMatch();
    if (!best || best.wordText.toLowerCase() !== clean) return;

    best.markTargeted();

    const bullet = new Bullet(
      this,
      NUCLEUS_POSITION,
      best,
      best.accentColor,
      (_bullet, targetWord) => {
        targetWord.destroyWithFx(() => {
          this.words = this.words.filter((w) => w !== targetWord);
        });
      }
    );
    this.bullets.push(bullet);

    this.typedText = '';
    this._updateSelection();
  }

  update(_time, delta) {
    const deltaSeconds = delta / 1000;
    this.pulseTime += deltaSeconds;

    for (const word of this.words) {
      word.update(deltaSeconds, this.time.now);
    }

    this.bullets = this.bullets.filter((b) => !b.isDestroyed);
    for (const bullet of this.bullets) {
      bullet.update(deltaSeconds);
    }

    this._drawNucleus();
  }

  _drawNucleus() {
    const pulse = 0.5 + Math.sin(this.pulseTime * 5.0) * 0.5;
    const g = this.nucleusGraphics;
    g.clear();

    g.fillStyle(0x3d8cb3, 0.08);
    g.fillCircle(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, NUCLEUS_RADIUS + pulse * 5);

    g.lineStyle(2, 0x8ee0f2, 0.55);
    g.strokeCircle(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, NUCLEUS_RADIUS);

    g.fillStyle(0xc7f5ff, 0.9);
    g.fillCircle(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, 8 + pulse * 2);
  }
}
