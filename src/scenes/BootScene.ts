import Phaser from 'phaser';
import { SoundBank } from '../audio/sfx';

const PRADHAN_POSES = [
  'stance',
  'guard',
  'windup',
  'swing',
  'kick',
  'block',
  'stumble',
  'hurt',
  'ko',
  'victory_body',
] as const;

const BANRAKAS_POSES = [
  'stance',
  'guard',
  'windup',
  'swing',
  'kick',
  'block',
  'tantrum',
  'hurt',
  'ko',
  'victory_body',
] as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    const { width, height } = this.scale;
    const label = this.add
      .text(width / 2, height / 2 - 22, 'LOADING VILLAGE PANCHAYAT...', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '24px',
        color: '#f4c430',
      })
      .setOrigin(0.5);

    const barW = Math.min(360, width * 0.65);
    const barH = 14;
    const barBg = this.add
      .rectangle(width / 2, height / 2 + 16, barW, barH, 0x3b2616)
      .setStrokeStyle(2, 0xf4c430, 0.9);
    const barFill = this.add
      .rectangle(width / 2 - barW / 2 + 2, height / 2 + 16, 4, barH - 4, 0xf4c430)
      .setOrigin(0, 0.5);

    this.load.on('progress', (pct: number) => {
      barFill.width = Math.max(4, (barW - 4) * pct);
    });

    this.load.on('complete', () => {
      label.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Afternoon village stage backdrop
    this.load.image('bg_panchayat', 'assets/backgrounds/panchayat_afternoon.png');

    // Portraits (normal, angry on hit, alt)
    this.load.image('portrait_pradhan_normal', 'assets/portraits/pradhan_normal.png');
    this.load.image('portrait_pradhan_angry', 'assets/portraits/pradhan_angry.png');
    this.load.image('portrait_pradhan_alt', 'assets/portraits/pradhan_alt.png');
    this.load.image('portrait_banrakas_normal', 'assets/portraits/banrakas_normal.png');
    this.load.image('portrait_banrakas_angry', 'assets/portraits/banrakas_angry.png');
    this.load.image('portrait_banrakas_alt', 'assets/portraits/banrakas_alt.png');

    // Cut-out fighter poses (512x512 POT, bottom-center anchored)
    for (const pose of PRADHAN_POSES) {
      this.load.image(`pradhan_${pose}`, `assets/sprites/pradhan_${pose}.png`);
    }
    for (const pose of BANRAKAS_POSES) {
      this.load.image(`banrakas_${pose}`, `assets/sprites/banrakas_${pose}.png`);
    }
    for (let i = 0; i < 7; i++) {
      this.load.image(`pradhan_walk_${i}`, `assets/sprites/pradhan_walk_${i}.png`);
      this.load.image(`banrakas_walk_${i}`, `assets/sprites/banrakas_walk_${i}.png`);
    }

    // Weapons & special projectile props
    this.load.image('prop_lauki', 'assets/sprites/prop_lauki.png');
    this.load.image('prop_cooker', 'assets/sprites/prop_cooker.png');
    this.load.image('prop_broom', 'assets/sprites/prop_broom.png');
    this.load.image('prop_bamboo', 'assets/sprites/prop_bamboo.png');
  }

  create(): void {
    const soundBank = new SoundBank();
    this.registry.set('soundBank', soundBank);
    void soundBank.preload();

    const startFightScene = () => {
      this.scene.start('FightScene');
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startFightScene, startFightScene);
    } else {
      startFightScene();
    }
  }
}
