// src/game/scenes/GameScene.js
//
// Migración completa de main.gd. Es el archivo más grande del proyecto
// porque condensa toda la mecánica que en Godot vivía en una sola escena:
// spawn de palabras, sistema de niveles, combo, vida del núcleo, HUD,
// disparo de balas y feedback visual (flash, partículas, texto flotante).
//
// La UI de Menú y Game Over NO vive aquí — se renderiza en React y se
// comunica con esta escena vía EventBus (ver src/game/EventBus.js).
// Esto es la diferencia estructural más grande vs Godot: allá el
// CanvasLayer de menú vivía en el mismo árbol; aquí está completamente
// separado por diseño de la consigna (Vue/React + Phaser).

import Phaser from 'phaser';
import {
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  NUCLEUS_POSITION,
  NUCLEUS_RADIUS,
  MAX_LEVEL,
  DIFFICULTIES,
  pickDifficulty,
  comboMultiplierFor,
  levelSpeedMultiplier,
} from '../config/gameConfig';
import WordEntity from '../entities/WordEntity';
import Bullet from '../entities/Bullet';
import { EventBus } from '../EventBus';
import AudioManager from '../audio/AudioManager';
import NebulaBackground from '../visuals/NebulaBackground';

// Crosshair Kenney pack — tilesheet 64x64, margen 5px, 20 cols x 10 filas
const CROSSHAIR_PATH = '/assets/crosshairs_tilesheet.png';
const CROSSHAIR_TILE = 64;
const CROSSHAIR_MARGIN = 5;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  preload() {
    this.audioManager = new AudioManager(this);
    this.audioManager.preload();

    this.load.image('crosshairs', CROSSHAIR_PATH);
    this.load.on('loaderror', (file) => {
      if (file.key === 'crosshairs') {
        console.warn('GameScene: crosshairs_tilesheet.png no encontrado en /public/assets/');
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  INICIALIZACIÓN
  // ═══════════════════════════════════════════════════════════════════════

  create() {
    this._resetState();
    this.audioManager.create();
    this._buildCrosshairFrames();
    this._buildBackground();
    this._buildHud();
    this._buildKeyboardInput();
    this._buildEventBusListeners();

    this.isRunning = false;
  }

  _buildCrosshairFrames() {
    // Recorta 2 frames del tilesheet de Kenney como texturas independientes:
    // uno para el crosshair sobre la palabra seleccionada, otro para el núcleo
    if (!this.textures.exists('crosshairs')) {
      this.hasCrosshairs = false;
      return;
    }
    this.hasCrosshairs = true;

    this._addCrosshairFrame('crosshair-select', 8, 0);  // mira clásica
    this._addCrosshairFrame('crosshair-nucleus', 7, 2);  // circular grande
  }

  _addCrosshairFrame(key, col, row) {
    const step = CROSSHAIR_TILE + CROSSHAIR_MARGIN;
    const x = col * step + CROSSHAIR_MARGIN;
    const y = row * step + CROSSHAIR_MARGIN;
    this.textures.get('crosshairs').add(key, 0, x, y, CROSSHAIR_TILE, CROSSHAIR_TILE);
  }

  _resetState() {
    this.score = 0;
    this.life = 100;
    this.level = 1;
    this.elapsedTime = 0;
    this.spawnTimer = 0;
    this.pulseTime = 0;
    this.typedText = '';
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.wordsDestroyed = 0;
    this.selectedWord = null;

    this.words = [];
    this.bullets = [];
  }

  _buildBackground() {
    this.cameras.main.setBackgroundColor(0x05060a);

    this.nebula = new NebulaBackground(this);

    this.nucleusGraphics = this.add.graphics();
    this.nucleusGraphics.setDepth(1);

    if (this.hasCrosshairs) {
      this.nucleusCrosshair = this.add
        .image(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, 'crosshair-nucleus')
        .setAlpha(0.55)
        .setScale(0.85)
        .setDepth(1);
    }

    // Flash de pantalla — equivalente a flash_rect en main.gd
    this.flashRect = this.add
      .rectangle(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, SCREEN_WIDTH, SCREEN_HEIGHT, 0xffffff, 0)
      .setDepth(100);
  }

  _buildHud() {
    const textStyle = {
      fontFamily: 'monospace',
      fontSize: '15px',
      color: '#c8dceb',
    };

    this.scoreText = this.add.text(24, 12, '', textStyle).setDepth(20).setVisible(false);
    this.typedTextDisplay = this.add
      .text(24, SCREEN_HEIGHT - 32, '', textStyle)
      .setDepth(20)
      .setVisible(false);

    this.comboText = this.add
      .text(820, 14, '', { ...textStyle, fontSize: '15px', color: '#f5dc73' })
      .setDepth(20)
      .setVisible(false);

    this.levelText = this.add
      .text(820, 38, '', { ...textStyle, fontSize: '15px', color: '#b3c7ff' })
      .setDepth(20)
      .setVisible(false);

    this.targetText = this.add
      .text(24, 566, '', { ...textStyle, fontSize: '13px', color: '#9aebd6' })
      .setDepth(20)
      .setVisible(false);

    this.feedbackText = this.add
      .text(SCREEN_WIDTH / 2, 270, '', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffe07a',
      })
      .setOrigin(0.5)
      .setDepth(25)
      .setAlpha(0);

    // Barra de vida
    const barX = 24;
    const barY = 62;
    const barW = 180;
    const barH = 10;

    this.lifeBarBack = this.add
      .rectangle(barX, barY, barW, barH, 0x1f2938, 0.8)
      .setOrigin(0, 0)
      .setDepth(20)
      .setVisible(false);

    this.lifeBarFront = this.add
      .rectangle(barX, barY, barW, barH, 0x59eb9e)
      .setOrigin(0, 0)
      .setDepth(21)
      .setVisible(false);

    this.lifeBarLabel = this.add
      .text(barX, barY - 20, '', { ...textStyle, fontSize: '11px', color: '#a6c8e0' })
      .setDepth(20)
      .setVisible(false);

    this.lifeBarWidth = barW;
  }

  _buildKeyboardInput() {
    this.input.keyboard.on('keydown', (event) => {
      if (!this.isRunning) return;

      if (event.key === 'Backspace') {
        this.typedText = this.typedText.slice(0, -1);
      } else if (event.key === 'Escape') {
        this.typedText = '';
      } else if (event.key === 'Enter') {
        this._tryCompleteWord(true);
      } else if (event.key.length === 1) {
        this.typedText += event.key.toLowerCase();
        if (this._findBestMatch()) {
          this.audioManager.play('typeKey', { pitchVariation: 0.08, volume: 0.4 });
        }
      }

      this._updateCurrentTarget();
      this._tryCompleteWord(false);
      this._updateHud();
    });
  }

  _buildEventBusListeners() {
    EventBus.on('ui:start-game', this._startGame, this);
    EventBus.on('ui:restart-game', this._startGame, this);

    // Limpieza si la escena se destruye (hot-reload, cambio de escena, etc.)
    this.events.once('shutdown', () => {
      EventBus.off('ui:start-game', this._startGame, this);
      EventBus.off('ui:restart-game', this._startGame, this);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  INICIO DE PARTIDA — equivalente a _start_game() en main.gd
  // ═══════════════════════════════════════════════════════════════════════

  _startGame() {
    this._resetState();

    for (const w of this.words) w.destroy();
    for (const b of this.bullets) b.destroy();
    this.words = [];
    this.bullets = [];

    for (const el of [
      this.scoreText,
      this.typedTextDisplay,
      this.comboText,
      this.levelText,
      this.targetText,
      this.lifeBarBack,
      this.lifeBarFront,
      this.lifeBarLabel,
    ]) {
      el.setVisible(true);
    }

    this._updateHud();
    this._updateLifeBar();

    this.isRunning = true;
    this.spawnTimer = 1.8; // delay inicial, igual que en main.gd

    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 320, () => {
        if (this.isRunning) this._spawnWord();
      });
    }

    EventBus.emit('game:started');
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  SPAWN Y DIFICULTAD — equivalente a _spawn_word, _pick_difficulty, etc.
  // ═══════════════════════════════════════════════════════════════════════

  _spawnWord() {
    const diffKey = pickDifficulty(this.level);
    const data = DIFFICULTIES[diffKey];
    const text = data.words[Math.floor(Math.random() * data.words.length)];
    const pos = this._randomEdgePosition();
    const speed = data.speed * levelSpeedMultiplier(this.level, this.elapsedTime);

    const word = new WordEntity(this, pos, text, data.display, data.color, speed, data.points);

    if (this.hasCrosshairs) {
      word.setCrosshairTexture('crosshair-select');
    }

    this.words.push(word);
  }

  _randomEdgePosition() {
    const margin = 90;
    const side = Phaser.Math.Between(0, 3);
    switch (side) {
      case 0:
        return { x: Phaser.Math.FloatBetween(0, SCREEN_WIDTH), y: -margin };
      case 1:
        return { x: Phaser.Math.FloatBetween(0, SCREEN_WIDTH), y: SCREEN_HEIGHT + margin };
      case 2:
        return { x: -margin, y: Phaser.Math.FloatBetween(0, SCREEN_HEIGHT) };
      default:
        return { x: SCREEN_WIDTH + margin, y: Phaser.Math.FloatBetween(0, SCREEN_HEIGHT) };
    }
  }

  _updateSpawning(deltaSeconds) {
    this.spawnTimer -= deltaSeconds;

    const activeWords = this.words.filter((w) => w.estaActiva()).length;
    const maxWords = 5 + this.level * 3;
    const interval = Math.max(0.55, 1.65 - this.level * 0.28 - this.elapsedTime * 0.004);

    if (this.spawnTimer <= 0 && activeWords < maxWords) {
      this._spawnWord();
      this.spawnTimer = interval;
    }
  }

  _updateLevel() {
    const nextLevel = Phaser.Math.Clamp(1 + Math.floor(this.elapsedTime / 35), 1, MAX_LEVEL);
    if (nextLevel !== this.level) {
      this.level = nextLevel;
      this._showFeedback(`NIVEL ${this.level}`, '#b3c7ff');
      this._flash(0x6f94ff, 0.18);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  MATCHING DE TEXTO — equivalente a _find_best_match, _update_current_target
  // ═══════════════════════════════════════════════════════════════════════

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

  _updateCurrentTarget() {
    this.selectedWord = this._findBestMatch();

    for (const word of this.words) {
      if (word.isDestroying) continue;
      word.setTypingProgress(this.typedText, word === this.selectedWord);
    }

    if (this.selectedWord) {
      const progress = this.selectedWord.getCompletionRatio(this.typedText);
      this.targetText.setText(
        `${this.selectedWord.wordText}  ${Math.round(progress * 100)}%`
      );
    } else if (this.typedText.length > 0) {
      this.targetText.setText('Sin coincidencia');
    } else {
      this.targetText.setText('');
    }
  }

  _tryCompleteWord(fromEnter) {
    const clean = this.typedText.trim().toLowerCase();
    if (clean.length === 0) return;

    if (!this.selectedWord || this.selectedWord.isDestroying) {
      if (fromEnter) {
        this._resetCombo();
        this._showFeedback('Fallo', '#ff5959');
      }
      return;
    }

    if (this.selectedWord.wordText.toLowerCase() !== clean) return;

    this._completeWord(this.selectedWord);
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  COMPLETAR PALABRA / COMBO — equivalente a _complete_word, _combo_multiplier_for
  // ═══════════════════════════════════════════════════════════════════════

  _completeWord(word) {
    if (!word.estaActiva()) return;

    this.comboCount += 1;
    this.comboMultiplier = comboMultiplierFor(this.comboCount);
    this.wordsDestroyed += 1;

    const gained = word.points * this.comboMultiplier * this.level;
    this.score += gained;

    word.markTargeted();
    this.typedText = '';
    this.selectedWord = null;

    this._updateHud();

    if (this.comboCount === 10) {
      this._showFeedback('¡COMBO MÁXIMO! x10', '#ffe233');
      this._flash(0xffd91a, 0.38);
      this._createBurst(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, 0xffe033, 55);
      this.audioManager.play('comboMax');
    } else if (this.comboMultiplier === 10) {
      this._showFeedback(`+${gained}  x10`, '#ffe033');
      this._flash(0xffd91a, 0.22);
      this.audioManager.play('wordOk', { pitchVariation: 0.04 });
    } else {
      this._showFeedback(`+${gained}`, this._hexToCss(word.accentColor));
      this._flash(word.accentColor, 0.12);
      this.audioManager.play('wordOk', { pitchVariation: 0.06 });
    }

    this._fireBullet(word);
  }

  _resetCombo() {
    if (this.comboCount > 1) {
      this._showFeedback('Combo perdido', '#ff6b48');
    }
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this._updateHud();
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  BALAS Y DAÑO AL NÚCLEO
  // ═══════════════════════════════════════════════════════════════════════

  _fireBullet(word) {
    const bullet = new Bullet(this, NUCLEUS_POSITION, word, word.accentColor, (_b, targetWord) => {
      this._createBurst(targetWord.x, targetWord.y, targetWord.accentColor, 42);
      targetWord.destroyWithFx(() => {
        this.words = this.words.filter((w) => w !== targetWord);
      });
    });
    this.bullets.push(bullet);
  }

  _checkWordPressure() {
    for (const word of this.words) {
      if (!word.estaActiva()) continue;
      if (word.distanceToNucleus() <= NUCLEUS_RADIUS) {
        this._damageNucleus(word);
      }
    }
  }

  _damageNucleus(word) {
    this._createBurst(word.x, word.y, 0xff4a3d, 30);
    this.audioManager.play('wordHit');
    word.destroy();
    this.words = this.words.filter((w) => w !== word);

    this.life = Math.max(0, this.life - 10);
    this._resetCombo();
    this._flash(0xff1f1f, 0.18);
    this._updateHud();
    this._updateLifeBar();

    if (this.life <= 0) {
      this._endGame();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  FEEDBACK VISUAL — flash, partículas, texto flotante
  // ═══════════════════════════════════════════════════════════════════════

  _flash(colorHex, alpha) {
    this.flashRect.setFillStyle(colorHex, alpha);
    this.flashRect.alpha = 1;
    this.tweens.add({
      targets: this.flashRect,
      alpha: 0,
      duration: 280,
    });
  }

  _showFeedback(text, cssColor) {
    this.feedbackText.setText(text);
    this.feedbackText.setColor(cssColor);
    this.feedbackText.setScale(0.85);
    this.feedbackText.setAlpha(1);

    this.tweens.add({
      targets: this.feedbackText,
      scaleX: 1.45,
      scaleY: 1.45,
      duration: 160,
    });
    this.tweens.add({
      targets: this.feedbackText,
      alpha: 0,
      duration: 550,
      onComplete: () => this.feedbackText.setText(''),
    });
  }

  _createBurst(x, y, colorHex, amount = 28) {
    // Equivalente a CPUParticles2D — Phaser usa un ParticleEmitter sobre
    // una textura. Generamos una textura de 1 punto en runtime la primera
    // vez (no necesitamos asset externo).
    if (!this.textures.exists('particle-dot')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture('particle-dot', 8, 8);
      g.destroy();
    }

    const emitter = this.add.particles(x, y, 'particle-dot', {
      lifespan: 550,
      speed: { min: 80, max: 230 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.0, end: 0.2 },
      tint: colorHex,
      quantity: amount,
      emitting: false,
    });
    emitter.setDepth(30);
    emitter.explode(amount, x, y);

    this.time.delayedCall(800, () => emitter.destroy());
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  HUD
  // ═══════════════════════════════════════════════════════════════════════

  _updateHud() {
    this.scoreText.setText(`PUNTOS  ${this.score}`);
    this.typedTextDisplay.setText(`> ${this.typedText}`);
    this.levelText.setText(`NIVEL ${this.level}`);

    this.comboText.setText(
      this.comboMultiplier > 1
        ? `COMBO  x${this.comboMultiplier}   (${this.comboCount})`
        : ''
    );
  }

  _updateLifeBar() {
    const ratio = this.life / 100;
    this.lifeBarFront.width = this.lifeBarWidth * ratio;

    let r, g, b;
    if (ratio > 0.5) {
      const t = (1 - ratio) * 2; // 0 en ratio=1.0, 1 en ratio=0.5
      r = Math.round(89 + (250 - 89) * t);
      g = Math.round(235 + (224 - 235) * t);
      b = Math.round(158 + (51 - 158) * t);
    } else {
      const t = (0.5 - ratio) * 2; // 0 en ratio=0.5, 1 en ratio=0.0
      r = Math.round(250 + (255 - 250) * t);
      g = Math.round(224 + (56 - 224) * t);
      b = Math.round(51 + (56 - 51) * t);
    }
    this.lifeBarFront.setFillStyle((r << 16) | (g << 8) | b);
    this.lifeBarLabel.setText(`INTEGRIDAD  ${this.life}%`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  FIN DE PARTIDA — equivalente a _end_game()
  // ═══════════════════════════════════════════════════════════════════════

  _endGame() {
    this.isRunning = false;
    this.typedText = '';

    this.comboText.setText('');
    this.targetText.setText('');
    this.typedTextDisplay.setText('');

    this.audioManager.play('gameOver');
    this._flash(0xff0000, 0.28);

    this.time.delayedCall(350, () => {
      EventBus.emit('game:over', {
        score: this.score,
        level: this.level,
        wordsDestroyed: this.wordsDestroyed,
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  LOOP PRINCIPAL — equivalente a _process(delta)
  // ═══════════════════════════════════════════════════════════════════════

  update(_time, delta) {
    const deltaSeconds = delta / 1000;
    this.pulseTime += deltaSeconds;
    this.nebula.update(deltaSeconds);
    this._drawNucleus();

    if (!this.isRunning) return;

    this.elapsedTime += deltaSeconds;

    this._updateLevel();
    this._updateSpawning(deltaSeconds);

    for (const word of this.words) {
      word.update(deltaSeconds, this.time.now);
    }
    this._checkWordPressure();
    this._updateCurrentTarget();

    this.bullets = this.bullets.filter((b) => !b.isDestroyed);
    for (const bullet of this.bullets) {
      bullet.update(deltaSeconds);
    }
  }

  _drawNucleus() {
    const pulse = 0.5 + Math.sin(this.pulseTime * 5.0) * 0.5;
    const g = this.nucleusGraphics;
    g.clear();

    g.fillStyle(0x3d8cb3, 0.07 + pulse * 0.04);
    g.fillCircle(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, NUCLEUS_RADIUS + pulse * 6);

    if (!this.hasCrosshairs) {
      g.lineStyle(2, 0x8ee0f2, 0.55);
      g.strokeCircle(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, NUCLEUS_RADIUS);
    } else {
      this.nucleusCrosshair.setScale(0.78 + pulse * 0.08);
      this.nucleusCrosshair.rotation += 0.0035;
    }

    g.fillStyle(0xc7f5ff, 0.92);
    g.fillCircle(NUCLEUS_POSITION.x, NUCLEUS_POSITION.y, 6 + pulse * 3);
  }

  // ── Utilidad ───────────────────────────────────────────────────────────

  _hexToCss(hex) {
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return `rgb(${r}, ${g}, ${b})`;
  }
}
