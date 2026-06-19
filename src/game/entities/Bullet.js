// src/game/entities/Bullet.js
//
// Migrado desde Bullet.gd. En Godot era un Node2D con _process manual.
// En Phaser, lo hacemos como una clase que NO extiende GameObject directamente
// (igual que en Godot, donde el movimiento era manual y no usaba físicas),
// sino que gestiona su propio Graphics para dibujar el trail + punta.
//
// Diferencias clave vs Godot:
//   - signal hit(bullet, target_word)  →  callback onHit pasado en el constructor
//   - queue_free()                      →  this.destroy()
//   - _draw() con draw_line/draw_circle →  this.graphics (Phaser.GameObjects.Graphics)
//   - to_local(point)                   →  no se necesita, dibujamos en coords de mundo
//     directamente sobre un Graphics posicionado en (0,0)

export default class Bullet {
  /**
   * @param {Phaser.Scene} scene
   * @param {{x:number, y:number}} startPosition - posición inicial (NUCLEUS_POSITION)
   * @param {object} targetWord - instancia de WordEntity a perseguir
   * @param {number} colorHex - color de acento (0xRRGGBB), igual que accent_color
   * @param {(bullet, targetWord) => void} onHit - callback equivalente a signal hit
   */
  constructor(scene, startPosition, targetWord, colorHex, onHit) {
    this.scene = scene;
    this.targetWord = targetWord;
    this.accentColor = colorHex;
    this.onHit = onHit;

    this.speed = 760.0;       // px/s, igual que en Bullet.gd
    this.hitDistance = 16.0;
    this.trailPoints = [];
    this.maxTrailPoints = 10;

    this.x = startPosition.x;
    this.y = startPosition.y;
    this.isDestroyed = false;

    // Graphics propio para dibujar trail + punta, posicionado en (0,0)
    // porque dibujamos en coordenadas absolutas de mundo (igual que Godot
    // dibujaba con to_local, pero aquí es más simple usar world-space directo)
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(50); // por encima de palabras, por debajo de UI
  }

  /**
   * Equivalente a _process(delta) en Bullet.gd.
   * Debe llamarse desde el update() de la escena con delta en segundos.
   */
  update(deltaSeconds) {
    if (this.isDestroyed) return;

    // Si la palabra objetivo ya no existe (fue destruida por otra vía),
    // nos autodestruimos — equivalente a is_instance_valid(target_word)
    if (!this.targetWord || this.targetWord.isDestroyed) {
      this.destroy();
      return;
    }

    const targetX = this.targetWord.x;
    const targetY = this.targetWord.y;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= this.hitDistance) {
      if (this.onHit) this.onHit(this, this.targetWord);
      this.destroy();
      return;
    }

    const step = Math.min(this.speed * deltaSeconds, distance);
    const nx = dx / distance;
    const ny = dy / distance;

    this.x += nx * step;
    this.y += ny * step;
    this.rotation = Math.atan2(dy, dx);

    // Trail: push_front + pop_back, igual que en Godot
    this.trailPoints.unshift({ x: this.x, y: this.y });
    if (this.trailPoints.length > this.maxTrailPoints) {
      this.trailPoints.pop();
    }

    this._draw();
  }

  /**
   * Equivalente a _draw() en Bullet.gd.
   */
  _draw() {
    const g = this.graphics;
    g.clear();

    const r = ((this.accentColor >> 16) & 0xff) / 255;
    const gr = ((this.accentColor >> 8) & 0xff) / 255;
    const b = (this.accentColor & 0xff) / 255;

    // Trail con alpha decreciente
    for (let i = 0; i < Math.max(0, this.trailPoints.length - 1); i++) {
      const a = this.trailPoints[i];
      const bPt = this.trailPoints[i + 1];
      const alpha = 0.34 * (1.0 - i / this.maxTrailPoints);

      g.lineStyle(3, this._toHex(r, gr, b), alpha);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(bPt.x, bPt.y);
      g.strokePath();
    }

    // Punta blanca
    g.fillStyle(0xffffff, 0.92);
    g.fillCircle(this.x, this.y, 5);

    // Halo de color
    g.fillStyle(this.accentColor, 0.28);
    g.fillCircle(this.x, this.y, 9);
  }

  _toHex(r, g, b) {
    const ri = Math.round(r * 255);
    const gi = Math.round(g * 255);
    const bi = Math.round(b * 255);
    return (ri << 16) | (gi << 8) | bi;
  }

  /**
   * Equivalente a queue_free() en Bullet.gd.
   */
  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.graphics.destroy();
  }
}
