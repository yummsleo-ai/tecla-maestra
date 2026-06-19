// src/game/audio/AudioManager.js
//
// Carga y reproduce los efectos de sonido del juego usando el sistema
// de audio nativo de Phaser. Tolerante a archivos faltantes: si un sonido
// no existe en /public/sounds/, simplemente no se reproduce (no crashea).
//
// Archivos esperados en public/sounds/:
//   type_key.mp3   word_ok.mp3   word_hit.mp3   combo_max.mp3   game_over.mp3

const SOUND_FILES = {
  typeKey: 'type_key',
  wordOk: 'word_ok',
  wordHit: 'word_hit',
  comboMax: 'combo_max',
  gameOver: 'game_over',
};

export default class AudioManager {
  constructor(scene) {
    this.scene = scene;
    this.sounds = {};
    this.loaded = false;
  }

  /** Llamar dentro de preload() de la escena */
  preload() {
    for (const key of Object.values(SOUND_FILES)) {
      this.scene.load.audio(key, [`/sounds/${key}.mp3`]);
    }
    // Si algún archivo no existe, Phaser dispara loaderror; lo silenciamos
    this.scene.load.on('loaderror', (file) => {
      console.warn(`AudioManager: no se encontró ${file.key} en /public/sounds/`);
    });
  }

  /** Llamar dentro de create() de la escena, después de preload */
  create() {
    for (const [name, key] of Object.entries(SOUND_FILES)) {
      if (this.scene.cache.audio.exists(key)) {
        this.sounds[name] = this.scene.sound.add(key);
      }
    }
    this.loaded = true;
  }

  play(name, { pitchVariation = 0, volume = 1 } = {}) {
    const sound = this.sounds[name];
    if (!sound) return; // archivo no cargado, no hace nada

    const config = { volume };
    if (pitchVariation > 0) {
      config.rate = 1 + (Math.random() * 2 - 1) * pitchVariation;
    }
    sound.play(config);
  }
}
