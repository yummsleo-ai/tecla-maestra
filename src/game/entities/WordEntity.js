// src/game/entities/WordEntity.js
//
// Migrado desde Word.gd. Es la pieza más grande de la migración porque
// concentra: movimiento hacia el núcleo, progreso de tipeo letra por letra,
// resaltado visual al seleccionarse, parpadeo de peligro cerca del núcleo,
// y el crosshair opcional (Kenney pack) sobre la palabra seleccionada.
//
// Mapeo de conceptos Godot → Phaser:
//   Node2D + Label + Line2D       →  Phaser.GameObjects.Container con
//                                     Text children + Graphics para las barras
//   global_position                →  this.container.x / .y
//   create_tween()                 →  scene.tweens.add({...})
//   queue_free()                   →  this.destroy()
//   is_queued_for_deletion()       →  this.isDestroying (chequeado manualmente)
//   esta_activa()                  →  this.estaActiva()
//   set_typing_progress()          →  this.setTypingProgress()
//   get_completion_ratio()         →  this.getCompletionRatio()
//   mark_targeted() / destroy()    →  this.markTargeted() / this.destroyWithFx()

import { NUCLEUS_POSITION } from '../config/gameConfig';

const DANGER_DISTANCE = 120; // px — igual que el umbral fijo en Word.gd

export default class WordEntity {
  /**
   * @param {Phaser.Scene} scene
   * @param {{x:number,y:number}} spawnPosition
   * @param {string} text
   * @param {string} difficultyDisplay - "Facil" | "Media" | "Dificil"
   * @param {number} accentColor - 0xRRGGBB
   * @param {number} speed - px/s
   * @param {number} points
   */
  constructor(scene, spawnPosition, text, difficultyDisplay, accentColor, speed, points) {
    this.scene = scene;
    this.wordText = text;
    this.difficultyName = difficultyDisplay;
    this.accentColor = accentColor;
    this.speed = speed;
    this.points = points;

    this.targetPosition = { ...NUCLEUS_POSITION };
    this.driftPhase = Math.random() * Math.PI * 2;

    this.isDestroying = false;
    this.isSelected = false;
    this.progressRatio = 0.0;

    this.isDanger = false;
    this.dangerTween = null;
    this.crosshairTween = null;

    this.x = spawnPosition.x;
    this.y = spawnPosition.y;

    this._buildVisuals();
  }

  // ── Construcción visual ───────────────────────────────────────────────────

  _buildVisuals() {
    const scene = this.scene;

    // Container raíz — equivalente al Node2D principal de Word.tscn
    this.container = scene.add.container(this.x, this.y);
    this.container.setDepth(10);

    // Label principal (texto completo en gris, igual que $Label en Word.tscn)
    this.label = scene.add
      .text(0, 0, this.wordText, {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: this._rgba(0.70, 0.76, 0.82, 0.72),
      })
      .setOrigin(0, 0.5)
      .setShadow(1, 2, 'rgba(0,0,0,0.9)', 0, false, true);

    // Letras completadas (se dibuja encima del label, mismo color que accent)
    this.completedLabel = scene.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: this._colorToCss(this.accentColor),
      })
      .setOrigin(0, 0.5)
      .setShadow(1, 2, 'rgba(0,0,0,0.9)', 0, false, true);

    // Porcentaje de completitud, arriba de la palabra
    this.percentLabel = scene.add
      .text(0, -22, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: this._colorToCss(this.accentColor),
      })
      .setOrigin(0.5)
      .setShadow(1, 1, 'rgba(0,0,0,0.8)', 0, false, true);
    this.percentLabel.setVisible(false);

    // Etiqueta de dificultad + puntos, debajo de la palabra
    this.difficultyLabel = scene.add
      .text(0, 22, `${this.difficultyName}  +${this.points}`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: this._colorToCss(this.accentColor, 0.6),
      })
      .setOrigin(0.5)
      .setShadow(1, 1, 'rgba(0,0,0,0.8)', 0, false, true);

    // Barra de progreso: fondo + relleno (equivalente a progress_back/front)
    this.progressBack = scene.add.graphics();
    this.progressFront = scene.add.graphics();

    // Crosshair opcional (se inyecta después vía setCrosshairTexture)
    this.crosshairSprite = null;

    this.container.add([
      this.label,
      this.completedLabel,
      this.percentLabel,
      this.difficultyLabel,
      this.progressBack,
      this.progressFront,
    ]);

    this._updateProgressLines();
  }

  /**
   * Inyecta un sprite de crosshair (Kenney pack) sobre la palabra.
   * Equivalente a set_crosshair_texture() en Word.gd.
   * @param {string} textureKey - key de la textura cargada en preload
   * @param {object} frameConfig - {frameName} o índice de frame del atlas
   */
  setCrosshairTexture(textureKey, frame = undefined) {
    if (this.crosshairSprite) return; // ya inicializado

    this.crosshairSprite = this.scene.add
      .image(0, -32, textureKey, frame)
      .setScale(0.55)
      .setAlpha(0)
      .setDepth(5);

    this.container.add(this.crosshairSprite);
  }

  // ── Movimiento (equivalente a _process en Word.gd) ───────────────────────

  /**
   * @param {number} deltaSeconds
   * @param {number} elapsedMs - tiempo total en ms, para el drift senoidal
   */
  update(deltaSeconds, elapsedMs) {
    if (this.isDestroying) return;

    const dx = this.targetPosition.x - this.x;
    const dy = this.targetPosition.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;

    // Tangente perpendicular para el drift lateral (igual que en Godot)
    const tangentX = -dirY;
    const tangentY = dirX;
    const driftAmount = Math.sin(elapsedMs * 0.002 + this.driftPhase) * 4.0;

    this.x += (dirX * this.speed + tangentX * driftAmount) * deltaSeconds;
    this.y += (dirY * this.speed + tangentY * driftAmount) * deltaSeconds;

    this.container.setPosition(this.x, this.y);

    // Actualizar estado de peligro según distancia al núcleo
    this._updateDanger(dist < DANGER_DISTANCE);
  }

  // ── Estado y utilidades públicas ──────────────────────────────────────────

  estaActiva() {
    return !this.isDestroying;
  }

  distanceToNucleus() {
    return Math.hypot(
      this.targetPosition.x - this.x,
      this.targetPosition.y - this.y
    );
  }

  /**
   * Equivalente a set_typing_progress(typed_text, selected) en Word.gd.
   */
  setTypingProgress(typedText, selected) {
    if (this.isDestroying) return;

    const previousRatio = this.progressRatio;
    const previousSelected = this.isSelected;
    this.isSelected = selected;

    const clean = typedText.trim().toLowerCase();
    const wordLower = this.wordText.toLowerCase();

    if (clean.length > 0 && wordLower.startsWith(clean)) {
      this.progressRatio = Math.min(1, clean.length / wordLower.length);
      this.completedLabel.setText(this.wordText.substring(0, clean.length));
      this.percentLabel.setText(`${Math.round(this.progressRatio * 100)}%`);
    } else {
      this.progressRatio = 0.0;
      this.completedLabel.setText('');
      this.percentLabel.setText('');
    }

    this._updateProgressLines();

    if (
      Math.abs(previousRatio - this.progressRatio) > 1e-4 ||
      previousSelected !== this.isSelected
    ) {
      this._updateHighlight();
    }
  }

  /**
   * Equivalente a get_completion_ratio(typed_text) en Word.gd.
   */
  getCompletionRatio(typedText) {
    const clean = typedText.trim().toLowerCase();
    const wordLower = this.wordText.toLowerCase();
    if (clean.length === 0 || !wordLower.startsWith(clean)) return 0.0;
    return Math.min(1, clean.length / wordLower.length);
  }

  /**
   * Equivalente a mark_targeted() — se llama cuando la palabra fue completada
   * correctamente y está a punto de ser destruida por una bala.
   */
  markTargeted() {
    this.isDestroying = true;
    this.isSelected = true;
    this.progressRatio = 1.0;
    this.completedLabel.setText(this.wordText);
    this.percentLabel.setText('100%');
    this._updateProgressLines();

    // Ocultar crosshair inmediatamente
    if (this.crosshairSprite) {
      if (this.crosshairTween) this.crosshairTween.stop();
      this.crosshairSprite.setAlpha(0);
    }

    // Detener parpadeo de peligro si estaba activo
    if (this.dangerTween) {
      this.dangerTween.stop();
      this.container.setAlpha(1);
    }

    this.scene.tweens.add({
      targets: this.container,
      scaleX: 1.22,
      scaleY: 1.22,
      duration: 100,
      ease: 'Back.Out',
    });
  }

  /**
   * Equivalente a destroy() en Word.gd — animación de explosión + queue_free.
   * Se llama típicamente cuando la bala impacta (on_bullet_hit).
   */
  destroyWithFx(onComplete) {
    this.scene.tweens.add({
      targets: this.container,
      scaleX: 1.9,
      scaleY: 1.9,
      alpha: 0,
      duration: 180,
      ease: 'Back.Out',
      onComplete: () => {
        this.destroy();
        if (onComplete) onComplete();
      },
    });
  }

  /**
   * Limpieza final — equivalente a queue_free() directo (sin animación),
   * usado por ejemplo cuando la palabra golpea el núcleo (_damage_nucleus).
   */
  destroy() {
    if (this.dangerTween) this.dangerTween.stop();
    if (this.crosshairTween) this.crosshairTween.stop();
    this.container.destroy();
  }

  // ── Internals privados ────────────────────────────────────────────────────

  _updateHighlight() {
    let baseAlpha = 0.72;
    let targetScale = 1.0;

    if (this.progressRatio > 0.0) {
      baseAlpha = 0.40;
      targetScale = 1.04;
    }
    if (this.isSelected) {
      baseAlpha = 0.25;
      targetScale = 1.16;
    }

    this.label.setColor(this._rgba(0.70, 0.76, 0.82, baseAlpha));

    const frontAlpha = this.isSelected ? 0.95 : 0.70;
    this.completedLabel.setColor(this._colorToCss(this.accentColor, frontAlpha));
    this.percentLabel.setVisible(this.isSelected);

    // Tween de escala suave hacia el target
    this.scene.tweens.add({
      targets: this.container,
      scaleX: targetScale,
      scaleY: targetScale,
      duration: 120,
      ease: 'Sine.Out',
    });

    // Mostrar/ocultar crosshair en sincronía con la selección
    if (this.crosshairSprite) {
      if (this.crosshairTween) this.crosshairTween.stop();

      if (this.isSelected) {
        this.crosshairSprite.setScale(0.55);
        this.crosshairTween = this.scene.tweens.add({
          targets: this.crosshairSprite,
          alpha: 0.9,
          scaleX: 0.60,
          scaleY: 0.60,
          duration: 140,
          ease: 'Back.Out',
        });
      } else {
        this.crosshairTween = this.scene.tweens.add({
          targets: this.crosshairSprite,
          alpha: 0,
          duration: 120,
        });
      }
    }
  }

  /**
   * Equivalente al parpadeo rojo de peligro (feature añadida en la versión
   * Godot, migrada aquí 1:1). Solo actúa cuando cambia el estado, igual
   * que el guard `if in_danger == is_danger: return` original.
   */
  _updateDanger(inDanger) {
    if (this.isDestroying) return;
    if (inDanger === this.isDanger) return;

    this.isDanger = inDanger;

    if (this.dangerTween) {
      this.dangerTween.stop();
      this.dangerTween = null;
    }

    if (this.isDanger) {
      // Parpadeo continuo: alterna tint entre rojo y blanco
      this.dangerTween = this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 200,
        yoyo: true,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue();
          const r = 255;
          const g = Math.round(255 - t * (255 - 56));
          const b = Math.round(255 - t * (255 - 56));
          const tint = (r << 16) | (g << 8) | b;
          this.label.setTint(tint);
          this.completedLabel.setTint(tint);
        },
      });
    } else {
      // Restaurar color normal suavemente
      this.label.clearTint();
      this.completedLabel.clearTint();
    }
  }

  _updateProgressLines() {
    const width = Math.max(42, this.wordText.length * 9);

    this.progressBack.clear();
    this.progressBack.lineStyle(2, this._toHex(0.18, 0.24, 0.32), 0.80);
    this.progressBack.beginPath();
    this.progressBack.moveTo(0, 20);
    this.progressBack.lineTo(width, 20);
    this.progressBack.strokePath();

    this.progressFront.clear();
    this.progressFront.lineStyle(3, this.accentColor, 1);
    this.progressFront.beginPath();
    this.progressFront.moveTo(0, 20);
    this.progressFront.lineTo(width * this.progressRatio, 20);
    this.progressFront.strokePath();
  }

  _rgba(r, g, b, a) {
    return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(
      b * 255
    )}, ${a})`;
  }

  _colorToCss(hex, alpha = 1) {
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  _toHex(r, g, b) {
    return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
  }
}
