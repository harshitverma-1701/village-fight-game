import Phaser from 'phaser';
import { Afterimage, FighterEntity, FighterId } from '../types';
import { FIGHTER_SPECS, GROUND_Y } from '../data/moves';

const POSE_ORIGIN_X = 0.5;
const POSE_ORIGIN_Y = 496 / 512;

interface FighterVisualTrack {
  sprite: Phaser.GameObjects.Image;
  weaponSprite: Phaser.GameObjects.Image;
  specialProp: Phaser.GameObjects.Image;
  victoryHead: Phaser.GameObjects.Image;
  activeKey: string;
}

export class FighterRig {
  private scene: Phaser.Scene;
  private underGfx: Phaser.GameObjects.Graphics;
  private overGfx: Phaser.GameObjects.Graphics;
  private tracks: [FighterVisualTrack, FighterVisualTrack];

  constructor(
    scene: Phaser.Scene,
    parentContainer: Phaser.GameObjects.Container,
    depth = 20
  ) {
    this.scene = scene;

    this.underGfx = scene.add.graphics().setDepth(depth - 1);
    this.overGfx = scene.add.graphics().setDepth(depth + 3);
    parentContainer.add(this.underGfx);

    const makeTrack = (
      prefix: FighterId,
      weaponKey: string,
      specialPropKey: string,
      x: number
    ): FighterVisualTrack => {
      const spr = scene.add
        .image(x, GROUND_Y, `${prefix}_walk_0`)
        .setOrigin(POSE_ORIGIN_X, POSE_ORIGIN_Y)
        .setDepth(depth);
      const weapon = scene.add
        .image(x, GROUND_Y - 120, weaponKey)
        .setOrigin(0.15, 0.5)
        .setDepth(depth + 1)
        .setVisible(false);
      const specProp = scene.add
        .image(x, GROUND_Y - 170, specialPropKey)
        .setOrigin(0.5, 0.5)
        .setDepth(depth + 2)
        .setVisible(false);
      const victoryHeadKey =
        prefix === 'pradhan' ? 'portrait_pradhan_normal' : 'portrait_banrakas_alt';
      const victoryHead = scene.add
        .image(x, GROUND_Y - 196, victoryHeadKey)
        .setOrigin(0.5, 0.8)
        .setDepth(depth + 2)
        .setVisible(false);

      parentContainer.add([spr, weapon, specProp, victoryHead]);
      return {
        sprite: spr,
        weaponSprite: weapon,
        specialProp: specProp,
        victoryHead,
        activeKey: `${prefix}_walk_0`,
      };
    };

    this.tracks = [
      makeTrack('pradhan', 'prop_bamboo', 'prop_lauki', 360),
      makeTrack('banrakas', 'prop_broom', 'prop_cooker', 920),
    ];
    parentContainer.add(this.overGfx);
  }

  destroy(): void {
    this.underGfx.destroy();
    this.overGfx.destroy();
    for (const t of this.tracks) {
      t.sprite.destroy();
      t.weaponSprite.destroy();
      t.specialProp.destroy();
      t.victoryHead.destroy();
    }
  }

  private setPose(track: FighterVisualTrack, texKey: string): void {
    if (track.activeKey !== texKey && this.scene.textures.exists(texKey)) {
      track.sprite.setTexture(texKey);
      track.activeKey = texKey;
    }
  }

  render(
    fighters: [FighterEntity, FighterEntity],
    _afterimages: Afterimage[],
    time: number,
    hitstopFrames: number
  ): void {
    this.underGfx.clear();
    this.overGfx.clear();

    for (let i = 0; i < 2; i++) {
      this.updateFighterVisual(fighters[i], this.tracks[i], time, hitstopFrames);
    }
  }

  private updateFighterVisual(
    f: FighterEntity,
    track: FighterVisualTrack,
    time: number,
    hitstopFrames: number
  ): void {
    const spr = track.sprite;
    const weapon = track.weaponSprite;
    const specProp = track.specialProp;
    const victoryHead = track.victoryHead;
    const p = f.id;
    const dir = f.facing;

    weapon.setVisible(false);
    specProp.setVisible(false);
    victoryHead.setVisible(false);

    // 1. Warm afternoon ground contact shadow
    const groundDist = Math.max(0, GROUND_Y - f.y);
    const shadowScale = Math.max(0.42, 1 - groundDist / 380);
    this.underGfx.fillStyle(0x3a2410, 0.34 * shadowScale);
    this.underGfx.fillEllipse(
      f.x,
      GROUND_Y - 2,
      148 * shadowScale,
      20 * shadowScale
    );

    // 2. Select pose + comic procedural polish!
    let offsetX = 0;
    let offsetY = 0;
    let scaleX = 1.0;
    let scaleY = 1.0;
    let angleDeg = 0;

    if (f.state === 'idle') {
      // Ready stance holding thin bamboo stick (Pradhan) or broom (Banrakas)
      this.setPose(track, `${p}_walk_0`);
      const breath = Math.sin(time * 0.0055 + f.index * 1.4);
      scaleY = 1.0 + breath * 0.024;
      scaleX = 1.0 - breath * 0.014;
      offsetY = -Math.max(0, breath) * 2.2;
    } else if (f.state === 'victory') {
      // Replace the winning fighter's face on their standing sprite with the smiley wobbly head!
      this.setPose(track, `${p}_victory_body`);
      const bounce = Math.abs(Math.sin(time * 0.009));
      offsetY = -bounce * 12;
      scaleY = 1.0 + bounce * 0.03;
      const glow = 0.25 + 0.14 * Math.sin(time * 0.01);
      this.underGfx.fillStyle(FIGHTER_SPECS[f.id].accentColor, glow);
      this.underGfx.fillEllipse(f.x, GROUND_Y + 2, 175, 32);

      const wobAngle = Math.sin(time * 0.014) * 16;
      const squash = Math.sin(time * 0.022) * 0.1;
      const headSize = 76;
      const neckX = f.x + offsetX + (p === 'pradhan' ? 11 : 6) * dir;
      const neckY = f.y + offsetY - (p === 'pradhan' ? 192 : 190) * scaleY;
      victoryHead
        .setVisible(true)
        .setPosition(neckX, neckY)
        .setFlipX(dir === -1)
        .setDisplaySize(headSize * (1 + squash), headSize * (1 - squash))
        .setAngle(wobAngle);
    } else if (f.state === 'walk') {
      // Normal 6-frame stride walk cycle with a funny/jaunty comic bounce & sway!
      const walkingBackward = f.vx * dir < -5;
      const rawIdx = Math.floor(f.stateFrame / 5) % 6;
      const frameIdx = walkingBackward ? 6 - rawIdx : rawIdx + 1;
      this.setPose(track, `${p}_walk_${frameIdx}`);

      const phase = (f.stateFrame / 5) * (Math.PI / 3);
      const stepBob = Math.abs(Math.sin(phase));
      const comicSway = Math.sin(phase);
      offsetY = -stepBob * 5.5;
      angleDeg = comicSway * 2.8 + (walkingBackward ? -1.5 : 1.5) * dir;
      scaleX = 1.0 + (1 - stepBob) * 0.02;
      scaleY = 1.0 - (1 - stepBob) * 0.02;
    } else if (f.state === 'jump') {
      this.setPose(track, `${p}_kick`);
      angleDeg = (f.vy < 0 ? -7 : 8) * dir;
      scaleY = f.vy < 0 ? 1.04 : 0.96;
    } else if (f.state === 'block' || f.state === 'blockstun') {
      this.setPose(track, `${p}_block`);
      if (f.state === 'blockstun') {
        offsetX = -9 * dir + (f.stateFrame % 2 === 0 ? 3 : -3);
        angleDeg = -7 * dir;
        scaleX = 0.95;
        scaleY = 1.04;
      }
    } else if (f.state === 'hitstun' || f.state === 'stunned') {
      // Tilt back & flail comically when hit!
      this.setPose(track, `${p}_hurt`);
      const flail = Math.sin(time * 0.045) * 6;
      angleDeg = -13 * dir + flail;
      offsetX = -10 * dir + (hitstopFrames > 0 ? (hitstopFrames % 2 === 0 ? 5 : -5) : 0);
      offsetY = -Math.abs(Math.sin(time * 0.035)) * 5;

      // Spinning comic dizzy stars when stunned by Cooker Tantrum!
      if (f.state === 'stunned') {
        this.drawDizzyStars(f.x, f.y - 216, time);
      }
    } else if (f.state === 'knockdown' || f.state === 'defeat') {
      this.setPose(track, `${p}_ko`);
      if (!f.grounded) {
        angleDeg = -18 * dir;
      }
    } else if (f.state === 'wakeup') {
      this.setPose(track, `${p}_walk_0`);
      const prog = Math.min(1, f.stateFrame / 16);
      scaleY = 0.72 + 0.28 * prog;
      angleDeg = (1 - prog) * -14 * dir;
    } else if (f.state === 'attack' && f.currentMove) {
      const move = FIGHTER_SPECS[f.id].moves[f.currentMove];
      const sf = f.stateFrame;

      if (f.currentMove === 'hit' || f.currentMove === 'airAttack') {
        // Normal hand weapon attack: Thin bamboo stick for Pradhan Ji, Broom for Banrakas!
        weapon.setVisible(true).setFlipX(dir === -1);
        if (p === 'pradhan') {
          // Thin bamboo stick proportion
          weapon.setScale(0.62, 0.42);
        } else {
          // Village broom proportion
          weapon.setScale(0.56, 0.56);
        }

        if (sf < move.startup) {
          // Long comic wind-up coil back!
          const prog = sf / Math.max(1, move.startup);
          this.setPose(track, `${p}_windup`);
          const shake = Math.sin(sf * 1.9) * 2.5;
          offsetX = -dir * 16 * prog + shake;
          angleDeg = -dir * 10 * prog;
          scaleX = 1 - 0.05 * prog;
          scaleY = 1 + 0.05 * prog;

          // Position thin bamboo stick / broom raised right in fighter's hands
          const handX = p === 'pradhan' ? f.x + offsetX - dir * 20 : f.x + offsetX - dir * 26;
          const handY = p === 'pradhan' ? f.y - 194 : f.y - 170;
          const windAng = p === 'pradhan' ? -115 - prog * 22 : -26 - prog * 18;
          weapon
            .setPosition(handX, handY)
            .setOrigin(dir === 1 ? 0.14 : 0.86, 0.5)
            .setAngle(dir === 1 ? windAng : -windAng);
        } else if (sf < move.startup + move.active) {
          // Forward lunge + overshooting comic swing!
          const prog = (sf - move.startup) / Math.max(1, move.active);
          this.setPose(track, `${p}_swing`);
          offsetX = dir * (24 + prog * 8);
          angleDeg = dir * (8 + prog * 8);
          scaleX = 1.07;
          scaleY = 0.94;

          // Swing weapon directly from extended hands
          const handX = p === 'pradhan' ? f.x + offsetX + dir * 28 : f.x + offsetX + dir * 32;
          const handY = p === 'pradhan' ? f.y - 158 + prog * 14 : f.y - 148 + prog * 14;
          const swingAng = p === 'pradhan' ? -40 + prog * 92 : -28 + prog * 52;
          weapon
            .setPosition(handX, handY)
            .setOrigin(dir === 1 ? 0.14 : 0.86, 0.5)
            .setAngle(dir === 1 ? swingAng : -swingAng);

          this.drawWeaponSmear(f, 1 - prog * 0.5);
        } else {
          // Recovery: if missed, stumble clumsily forward!
          const prog = (sf - move.startup - move.active) / Math.max(1, move.recovery);
          if (!f.moveHitConnected) {
            this.setPose(track, p === 'pradhan' ? 'pradhan_stumble' : 'banrakas_swing');
            const wobble = Math.sin(prog * Math.PI * 3) * 8;
            offsetX = dir * (26 * (1 - prog * 0.5));
            angleDeg = dir * (16 * (1 - prog * 0.4)) + wobble;
            offsetY = Math.abs(Math.sin(prog * Math.PI * 2)) * -7;
          } else {
            this.setPose(track, `${p}_swing`);
            offsetX = dir * 16 * (1 - prog);
            angleDeg = dir * 8 * (1 - prog);
          }
          // Overshot weapon held forward in hands
          const handX = p === 'pradhan' ? f.x + offsetX + dir * 34 : f.x + offsetX + dir * 34;
          const handY = p === 'pradhan' ? f.y - 150 : f.y - 138;
          const droopAng = 22 - prog * 12;
          weapon
            .setPosition(handX, handY)
            .setOrigin(dir === 1 ? 0.14 : 0.86, 0.5)
            .setAngle(dir === 1 ? droopAng : -droopAng);
        }
      } else if (f.currentMove === 'kick') {
        // High comic slipper-flying kick!
        if (sf < move.startup) {
          const prog = sf / Math.max(1, move.startup);
          this.setPose(track, `${p}_windup`);
          offsetX = -dir * 12 * prog;
          angleDeg = -dir * 8 * prog;
          scaleY = 0.94;
        } else if (sf < move.startup + move.active) {
          const prog = (sf - move.startup) / Math.max(1, move.active);
          this.setPose(track, `${p}_kick`);
          offsetX = dir * 22;
          angleDeg = -dir * 6;
          scaleX = 1.05;
          this.drawWeaponSmear(f, 1 - prog * 0.5);
        } else {
          const prog = (sf - move.startup - move.active) / Math.max(1, move.recovery);
          if (!f.moveHitConnected) {
            this.setPose(track, p === 'pradhan' ? 'pradhan_stumble' : 'banrakas_swing');
            offsetX = dir * 22 * (1 - prog * 0.5);
            angleDeg = dir * 15 * (1 - prog * 0.4) + Math.sin(prog * Math.PI * 3) * 7;
          } else {
            this.setPose(track, `${p}_kick`);
            offsetX = dir * 14 * (1 - prog);
          }
        }
      } else if (f.currentMove === 'special') {
        if (p === 'pradhan') {
          // LAUKI FENK: raises bottle gourd overhead, then hurls it in an arc!
          if (sf < move.startup) {
            const prog = sf / Math.max(1, move.startup);
            this.setPose(track, 'pradhan_windup');
            offsetX = -dir * 10 * prog;
            angleDeg = -dir * 8 * prog + Math.sin(sf * 1.6) * 2;
            specProp
              .setVisible(true)
              .setScale(0.32)
              .setPosition(f.x + offsetX + dir * 10, f.y - 210 - prog * 18)
              .setAngle(-25 * dir + Math.sin(sf * 1.4) * 8);
          } else {
            const prog = (sf - move.startup) / Math.max(1, move.active + move.recovery);
            this.setPose(track, 'pradhan_stumble');
            offsetX = dir * 24 * (1 - prog * 0.6);
            angleDeg = dir * 12 * (1 - prog);
          }
        } else {
          // COOKER TANTRUM: stamps & points furiously, then hurls pressure cooker!
          if (sf < move.startup) {
            const stomp = Math.abs(Math.sin(sf * 0.65));
            this.setPose(track, 'banrakas_tantrum');
            offsetY = -stomp * 14;
            angleDeg = Math.sin(sf * 0.9) * 7;
            specProp
              .setVisible(true)
              .setScale(0.32)
              .setFlipX(dir === -1)
              .setPosition(f.x - dir * 16, f.y - 196 + offsetY)
              .setAngle(Math.sin(sf * 1.3) * 14);
          } else {
            const prog = (sf - move.startup) / Math.max(1, move.active + move.recovery);
            this.setPose(track, 'banrakas_swing');
            offsetX = dir * 22 * (1 - prog * 0.6);
            angleDeg = dir * 10 * (1 - prog);
          }
        }
      }
    }

    // 3. Apply transform to fighter sprite
    spr
      .setPosition(f.x + offsetX, f.y + offsetY)
      .setFlipX(dir === -1)
      .setScale(scaleX, scaleY)
      .setAngle(angleDeg);

    // 4. Hit flash (Phaser 4 safe TintModes.FILL)
    const flash = f.flashFrames > 0 && f.flashFrames % 2 === 0;
    if (flash) {
      spr.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    } else if (f.state === 'stunned') {
      spr.setTint(0xfff0b3).setTintMode(Phaser.TintModes.MULTIPLY);
    } else {
      spr.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
  }

  private drawWeaponSmear(f: FighterEntity, alpha: number): void {
    const g = this.overGfx;
    const dir = f.facing;
    const color = FIGHTER_SPECS[f.id].accentColor;
    const cx = f.x + 26 * dir;
    const cy = f.y - 122;
    const radius = 112;

    const startA = dir === 1 ? -1.1 : Math.PI + 1.1;
    const endA = dir === 1 ? 0.5 : Math.PI - 0.5;
    const anticlockwise = dir === -1;

    g.lineStyle(18, color, alpha * 0.42);
    g.beginPath();
    g.arc(cx, cy, radius, startA, endA, anticlockwise);
    g.strokePath();

    g.lineStyle(7, 0xffffff, alpha * 0.72);
    g.beginPath();
    g.arc(cx, cy, radius + 5, startA * 0.8, endA * 0.9, anticlockwise);
    g.strokePath();
  }

  private drawDizzyStars(cx: number, cy: number, time: number): void {
    const g = this.overGfx;
    for (let i = 0; i < 3; i++) {
      const ang = time * 0.008 + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(ang) * 34;
      const sy = cy + Math.sin(ang) * 10;
      g.fillStyle(0xffe14d, 0.96);
      g.lineStyle(2, 0x1a120a, 1);
      g.fillCircle(sx, sy, 6.5);
      g.strokeCircle(sx, sy, 6.5);
    }
  }
}
