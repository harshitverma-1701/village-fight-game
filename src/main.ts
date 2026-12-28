import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { FightScene } from './scenes/FightScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#2b1e14',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  render: {
    antialias: true,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
  },
  scene: [BootScene, FightScene],
};

const game = new Phaser.Game(config);

window.addEventListener('webglcontextlost', (ev) => {
  ev.preventDefault();
});

window.addEventListener('webglcontextrestored', () => {
  if (game.isBooted) {
    game.scale.refresh();
  }
});
