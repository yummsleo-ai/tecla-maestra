// src/game/visuals/NebulaBackground.js
//
// Reemplaza el fondo plano (#06080b + grid) por una nebulosa animada:
// gradiente radial multicapa + partículas flotantes lentas + estrellas
// titilantes. Todo generado por código, sin assets externos.

import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../config/gameConfig';

export default class NebulaBackground {
  constructor(scene) {
    this.scene = scene;
    this._buildGradientLayers();
    this._buildStars();
    this._buildFloatingParticles();
  }

  _buildGradientLayers() {
    const g = this.scene.add.graphics();
    g.setDepth(-30);

    // Capa base oscura
    g.fillStyle(0x05060a, 1);
    g.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    // Manchas de nebulosa (círculos grandes muy difuminados, varias capas
    // de alpha bajo simulan el efecto de nube de gas espacial)
    const blobs = [
      { x: 280, y: 180, r: 320, color: 0x2a3a6b, a: 0.18 },
      { x: 820, y: 420, r: 380, color: 0x3d2a5e, a: 0.16 },
      { x: 950, y: 120, r: 260, color: 0x1f5a6b, a: 0.14 },
      { x: 200, y: 500, r: 300, color: 0x2a5a4a, a: 0.12 },
    ];
    for (const b of blobs) {
      g.fillStyle(b.color, b.a);
      g.fillCircle(b.x, b.y, b.r);
    }
    this.gradientGraphics = g;
  }

  _buildStars() {
    // Puntos pequeños fijos con titileo aleatorio — capa "deep space"
    this.stars = [];
    const starGraphics = this.scene.add.graphics();
    starGraphics.setDepth(-25);
    this.starGraphics = starGraphics;

    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: Math.random() * SCREEN_WIDTH,
        y: Math.random() * SCREEN_HEIGHT,
        baseAlpha: 0.15 + Math.random() * 0.55,
        size: Math.random() < 0.85 ? 1 : 2,
        twinkleSpeed: 0.5 + Math.random() * 1.5,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  _buildFloatingParticles() {
    // Partículas grandes semitransparentes que flotan muy lento — dan
    // sensación de profundidad/movimiento sin distraer del gameplay
    if (!this.scene.textures.exists('nebula-dot')) {
      const tg = this.scene.make.graphics({ x: 0, y: 0 }, false);
      tg.fillStyle(0xffffff, 1);
      tg.fillCircle(6, 6, 6);
      tg.generateTexture('nebula-dot', 12, 12);
      tg.destroy();
    }

    this.particleEmitter = this.scene.add.particles(0, 0, 'nebula-dot', {
      x: { min: 0, max: SCREEN_WIDTH },
      y: { min: 0, max: SCREEN_HEIGHT },
      lifespan: 14000,
      speedX: { min: -6, max: 6 },
      speedY: { min: -4, max: -10 },
      scale: { start: 0.15, end: 0.45 },
      alpha: { start: 0, end: 0.10, ease: 'Sine.InOut' },
      tint: [0x6fa8ff, 0x9d7fff, 0x6ff0d9],
      frequency: 380,
      quantity: 1,
    });
    this.particleEmitter.setDepth(-20);
  }

  /** Llamar desde el update() de la escena */
  update(deltaSeconds) {
    this.starGraphics.clear();
    const t = this.scene.time.now * 0.001;

    for (const star of this.stars) {
      const twinkle =
        star.baseAlpha + Math.sin(t * star.twinkleSpeed + star.twinklePhase) * 0.25;
      this.starGraphics.fillStyle(0xdfeeff, Math.max(0, Math.min(1, twinkle)));
      this.starGraphics.fillCircle(star.x, star.y, star.size);
    }
  }

  destroy() {
    this.gradientGraphics.destroy();
    this.starGraphics.destroy();
    this.particleEmitter.destroy();
  }
}
