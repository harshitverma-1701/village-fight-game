import Phaser from 'phaser';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { CombatEngine, emptyInput } from '../combat/CombatEngine';
import { FighterAI } from '../ai/FighterAI';
import { FighterRig } from '../fighters/FighterRig';
import { SoundBank } from '../audio/sfx';
import { TabelaAmbience } from '../ambient/TabelaAmbience';
import {
  GROUND_Y,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from '../data/moves';
import {
  CombatEvent,
  GameMode,
  InputState,
  ProjectileEntity,
  ScreenState,
} from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'dust' | 'spark' | 'steam' | 'gourd';
}

interface GulmoharPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  swayPhase: number;
  color: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  size: number;
  phase: number;
  alpha: number;
}

interface FloatingCallout {
  text: Phaser.GameObjects.Text;
  vy: number;
  life: number;
  maxLife: number;
}

// Measured wooden double-door bounds in assets/backgrounds/panchayat_afternoon.png mapped to 1280x720
const DOOR_X = 594;
const DOOR_Y = 324;
const DOOR_W = 92;
const DOOR_H = 152;

export class FightScene extends Phaser.Scene {
  private engine!: CombatEngine;
  private ai!: FighterAI;
  private rig!: FighterRig;
  private soundBank!: SoundBank;

  private screenState: ScreenState = 'title';
  private mode: GameMode = '1p';
  private showHitboxes = false;
  private accumulator = 0;
  private shakeIntensity = 0;
  private superBannerTimer = 0;
  private doorAnimFrames = 0;
  private readonly doorAnimDuration = 72;

  // Stage & graphics layers (world coordinates 1280x720)
  private worldContainer!: Phaser.GameObjects.Container;
  private tabelaAmbience!: TabelaAmbience;
  private doorGfx!: Phaser.GameObjects.Graphics;
  private atmosphereGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private hitboxGfx!: Phaser.GameObjects.Graphics;
  private superOverlay!: Phaser.GameObjects.Rectangle;
  private projectileSprites = new Map<number, Phaser.GameObjects.Image>();

  private particles: Particle[] = [];
  private petals: GulmoharPetal[] = [];
  private dustMotes: DustMote[] = [];
  private callouts: FloatingCallout[] = [];

  // HUD
  private hudContainer!: Phaser.GameObjects.Container;
  private hudGfx!: Phaser.GameObjects.Graphics;
  private p1Port!: Phaser.GameObjects.Image;
  private p2Port!: Phaser.GameObjects.Image;
  private timerText!: Phaser.GameObjects.Text;
  private p1ComboText!: Phaser.GameObjects.Text;
  private p2ComboText!: Phaser.GameObjects.Text;
  private p1SuperReadyText!: Phaser.GameObjects.Text;
  private p2SuperReadyText!: Phaser.GameObjects.Text;
  private announceText!: Phaser.GameObjects.Text;
  private announceSubText!: Phaser.GameObjects.Text;
  private controlsBarText!: Phaser.GameObjects.Text;
  private hitboxBtnText!: Phaser.GameObjects.Text;
  private muteBtnText!: Phaser.GameObjects.Text;

  // Overlays
  private titleContainer!: Phaser.GameObjects.Container;
  private gameOverContainer!: Phaser.GameObjects.Container;
  private gameOverTitle!: Phaser.GameObjects.Text;
  private gameOverSub!: Phaser.GameObjects.Text;
  private gameOverWinnerPortrait!: Phaser.GameObjects.Image;

  // Keyboard bindings
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private isCoarsePointer = false;

  constructor() {
    super('FightScene');
  }

  create(): void {
    this.screenState = 'title';
    this.mode = '1p';
    this.showHitboxes = false;
    this.accumulator = 0;
    this.shakeIntensity = 0;
    this.superBannerTimer = 0;
    this.doorAnimFrames = 0;
    this.particles = [];
    this.petals = [];
    this.dustMotes = [];
    this.callouts = [];
    this.projectileSprites.clear();

    this.isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)')?.matches === true;

    this.soundBank = (this.registry.get('soundBank') as SoundBank) ?? new SoundBank();
    this.engine = new CombatEngine();
    this.engine.resetTitleDemo();
    this.ai = new FighterAI();

    this.worldContainer = this.add.container(0, 0);

    this.buildStage();
    this.rig = new FighterRig(this, this.worldContainer, 20);

    this.fxGfx = this.add.graphics().setDepth(26);
    this.worldContainer.add(this.fxGfx);

    this.hitboxGfx = this.add.graphics().setDepth(35);
    this.worldContainer.add(this.hitboxGfx);

    this.superOverlay = this.add
      .rectangle(STAGE_WIDTH / 2, STAGE_HEIGHT / 2, STAGE_WIDTH, STAGE_HEIGHT, 0x3b1f09, 0)
      .setDepth(18);
    this.worldContainer.add(this.superOverlay);

    this.buildHUD();
    this.buildTitleOverlay();
    this.buildGameOverOverlay();
    this.setupKeyboard();
    this.registerWindowHandle();

    const unlockOnce = () => {
      this.soundBank.unlockAndStartBgm();
    };
    this.input.once('pointerdown', unlockOnce);
    this.input.keyboard?.once('keydown', unlockOnce);

    this.updateLayout(this.scale.width, this.scale.height);
    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.updateLayout(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', onResize);

    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      setTouchControls(null);
      this.clearProjectileSprites();
      this.tabelaAmbience?.destroy();
    });

    this.setScreen('title');
  }

  private buildStage(): void {
    // 1. Bright summer afternoon Indian village Panchayat Bhawan backdrop
    const bg = this.add
      .image(STAGE_WIDTH / 2, STAGE_HEIGHT / 2, 'bg_panchayat')
      .setDisplaySize(STAGE_WIDTH, STAGE_HEIGHT)
      .setDepth(0);
    this.worldContainer.add(bg);

    // 1b. Subtle ambient desi cow tabela life (breathing, tail swishes, flies, moos & bells)
    this.tabelaAmbience = new TabelaAmbience(this, this.worldContainer, STAGE_WIDTH, STAGE_HEIGHT);

    // 2. Animated Panchayat wooden double-door overlay (opens/closes on specials!)
    this.doorGfx = this.add.graphics().setDepth(3);
    this.worldContainer.add(this.doorGfx);

    // 3. Falling red gulmohar petals & drifting summer dust layer
    this.atmosphereGfx = this.add.graphics().setDepth(24);
    this.worldContainer.add(this.atmosphereGfx);

    const petalColors = [0xe83b28, 0xf2522e, 0xd62b22, 0xff6b35];
    for (let i = 0; i < 28; i++) {
      this.petals.push({
        x: Math.random() * STAGE_WIDTH,
        y: Math.random() * STAGE_HEIGHT,
        vx: -14 - Math.random() * 22,
        vy: 26 + Math.random() * 34,
        size: 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.08,
        swayPhase: Math.random() * Math.PI * 2,
        color: petalColors[i % petalColors.length],
      });
    }

    for (let i = 0; i < 24; i++) {
      this.dustMotes.push({
        x: Math.random() * STAGE_WIDTH,
        y: 120 + Math.random() * (GROUND_Y - 120),
        vx: 10 + Math.random() * 18,
        size: 1.8 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.28,
      });
    }
  }

  private buildHUD(): void {
    this.hudContainer = this.add.container(0, 0).setDepth(40);
    this.worldContainer.add(this.hudContainer);

    this.hudGfx = this.add.graphics();
    this.hudContainer.add(this.hudGfx);

    // Fighter portraits in top corners (swap to angry on hit!)
    this.p1Port = this.add
      .image(66, 56, 'portrait_pradhan_normal')
      .setDisplaySize(86, 86);
    this.p2Port = this.add
      .image(STAGE_WIDTH - 66, 56, 'portrait_banrakas_normal')
      .setDisplaySize(86, 86);
    this.hudContainer.add([this.p1Port, this.p2Port]);

    // Super meter labels
    const p1SuperLbl = this.add
      .text(28, 652, 'SUPER', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '13px',
        color: '#fff4cf',
        stroke: '#1a1109',
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5);
    const p2SuperLbl = this.add
      .text(STAGE_WIDTH - 28, 652, 'SUPER', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '13px',
        color: '#fff4cf',
        stroke: '#1a1109',
        strokeThickness: 4,
      })
      .setOrigin(1, 0.5);
    this.hudContainer.add([p1SuperLbl, p2SuperLbl]);

    // Fighter names
    const p1Name = this.add
      .text(118, 16, 'PRADHAN JI', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '28px',
        color: '#ffe26a',
        stroke: '#1a1109',
        strokeThickness: 5,
        letterSpacing: 2,
      })
      .setOrigin(0, 0);

    const p2Name = this.add
      .text(STAGE_WIDTH - 118, 16, 'BANRAKAS', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '28px',
        color: '#ff9c4a',
        stroke: '#1a1109',
        strokeThickness: 5,
        letterSpacing: 2,
      })
      .setOrigin(1, 0);

    // Center 60s round timer
    this.timerText = this.add
      .text(STAGE_WIDTH / 2, 50, '60', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '46px',
        color: '#fff8e2',
        stroke: '#1a1109',
        strokeThickness: 7,
      })
      .setOrigin(0.5);

    // Combo counters
    this.p1ComboText = this.add
      .text(118, 128, '', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '34px',
        color: '#ffdf5c',
        stroke: '#1a1109',
        strokeThickness: 6,
      })
      .setOrigin(0, 0);

    this.p2ComboText = this.add
      .text(STAGE_WIDTH - 118, 128, '', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '34px',
        color: '#ff9c4a',
        stroke: '#1a1109',
        strokeThickness: 6,
      })
      .setOrigin(1, 0);

    // Super ready badges
    this.p1SuperReadyText = this.add
      .text(92, 650, 'LAUKI FENK! [R]', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '20px',
        color: '#ffe259',
        stroke: '#1a1109',
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5)
      .setVisible(false);

    this.p2SuperReadyText = this.add
      .text(STAGE_WIDTH - 92, 650, 'COOKER TANTRUM! [L]', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '20px',
        color: '#ff9c4a',
        stroke: '#1a1109',
        strokeThickness: 4,
      })
      .setOrigin(1, 0.5)
      .setVisible(false);

    // Center round/KO/Super announcements
    this.announceText = this.add
      .text(STAGE_WIDTH / 2, STAGE_HEIGHT * 0.36, '', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '84px',
        color: '#ffe052',
        stroke: '#1a1109',
        strokeThickness: 11,
        letterSpacing: 3,
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.announceSubText = this.add
      .text(STAGE_WIDTH / 2, STAGE_HEIGHT * 0.47, '', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '24px',
        color: '#fff8e2',
        stroke: '#1a1109',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Bottom compact control strip
    this.controlsBarText = this.add
      .text(STAGE_WIDTH / 2, 694, '', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '13px',
        color: '#fff4dc',
        backgroundColor: '#2a1a0ecc',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5);

    // Utility buttons under timer
    this.hitboxBtnText = this.createHudPill(STAGE_WIDTH / 2 - 120, 102, '[H] HITBOX: OFF', () => {
      this.toggleHitboxes();
    });
    this.muteBtnText = this.createHudPill(STAGE_WIDTH / 2 + 18, 102, '[M] AUDIO: ON', () => {
      this.toggleMute();
    });
    const menuBtn = this.createHudPill(STAGE_WIDTH / 2 + 132, 102, '[ESC] MENU', () => {
      this.soundBank.play('ui');
      this.setScreen('title');
    });

    this.hudContainer.add([
      p1Name,
      p2Name,
      this.timerText,
      this.p1ComboText,
      this.p2ComboText,
      this.p1SuperReadyText,
      this.p2SuperReadyText,
      this.announceText,
      this.announceSubText,
      this.controlsBarText,
      this.hitboxBtnText,
      this.muteBtnText,
      menuBtn,
    ]);
  }

  private createHudPill(
    x: number,
    y: number,
    label: string,
    onClick: () => void
  ): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, label, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '13px',
        color: '#fff4dc',
        backgroundColor: '#2d1c0fdd',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    t.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      ptr.event.stopPropagation();
      this.soundBank.unlockAndStartBgm();
      onClick();
    });
    return t;
  }

  private buildTitleOverlay(): void {
    this.titleContainer = this.add.container(0, 0).setDepth(50);
    this.worldContainer.add(this.titleContainer);

    const scrim = this.add.graphics();
    scrim.fillStyle(0x23150a, 0.72);
    scrim.fillRoundedRect(128, 52, 1024, 398, 20);
    scrim.lineStyle(4, 0xf4c430, 0.95);
    scrim.strokeRoundedRect(128, 52, 1024, 398, 20);
    this.titleContainer.add(scrim);

    const leftPort = this.add.image(210, 212, 'portrait_pradhan_normal').setDisplaySize(130, 130);
    const rightPort = this.add.image(1070, 212, 'portrait_banrakas_normal').setDisplaySize(130, 130);

    const title = this.add
      .text(STAGE_WIDTH / 2, 112, 'AFTERNOON PANCHAYAT CLASH', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '54px',
        color: '#ffe052',
        stroke: '#1a1008',
        strokeThickness: 10,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(STAGE_WIDTH / 2, 166, 'PRADHAN JI  vs  BANRAKAS  •  BEST OF 3 ROUNDS', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '18px',
        color: '#fff4db',
        stroke: '#1a1008',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const btn1P = this.createMenuButton(
      STAGE_WIDTH / 2 - 142,
      242,
      250,
      62,
      '1P VS AI',
      0xf4c430,
      '#1a1008',
      () => {
        this.soundBank.unlockAndStartBgm();
        this.soundBank.play('ui');
        this.startMatch('1p');
      }
    );

    const btn2P = this.createMenuButton(
      STAGE_WIDTH / 2 + 142,
      242,
      250,
      62,
      '2P LOCAL',
      0xe87b2e,
      '#1a1008',
      () => {
        this.soundBank.unlockAndStartBgm();
        this.soundBank.play('ui');
        this.startMatch('2p');
      }
    );

    const legendLines = this.isCoarsePointer
      ? 'TOUCH CONTROLS: D-Pad Move/Jump  •  A Hit  •  B Kick  •  X Block  •  Y Special (Ready at Start!)'
      : 'P1 (PRADHAN JI): A/D Move • W Jump • S Block • F Hit • G Kick • R Special (Lauki Fenk)\n' +
        'P2 (BANRAKAS): Arrows Move/Jump • Down Block • J Hit • K Kick • L Special (Cooker Tantrum)\n' +
        'SPECIALS: Ready at start & fast recharge  •  [H] Hitboxes  •  [M] Mute';

    const legend = this.add
      .text(STAGE_WIDTH / 2, 360, legendLines, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '15px',
        color: '#fff0d2',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    this.titleContainer.add([leftPort, rightPort, title, subtitle, btn1P, btn2P, legend]);
  }

  private buildGameOverOverlay(): void {
    this.gameOverContainer = this.add.container(0, 0).setDepth(55).setVisible(false);
    this.worldContainer.add(this.gameOverContainer);

    const panel = this.add.graphics();
    panel.fillStyle(0x23150a, 0.88);
    panel.fillRoundedRect(320, 146, 640, 370, 20);
    panel.lineStyle(4, 0xf4c430, 0.95);
    panel.strokeRoundedRect(320, 146, 640, 370, 20);

    this.gameOverWinnerPortrait = this.add
      .image(STAGE_WIDTH / 2, 232, 'portrait_pradhan_normal')
      .setDisplaySize(136, 136);

    this.gameOverTitle = this.add
      .text(STAGE_WIDTH / 2, 326, 'PRADHAN JI WINS!', {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '58px',
        color: '#ffe052',
        stroke: '#1a1008',
        strokeThickness: 9,
      })
      .setOrigin(0.5);

    this.gameOverSub = this.add
      .text(STAGE_WIDTH / 2, 378, 'ROUNDS: 2 - 0', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '20px',
        color: '#fff4db',
      })
      .setOrigin(0.5);

    const rematchBtn = this.createMenuButton(
      STAGE_WIDTH / 2 - 130,
      454,
      224,
      56,
      'REMATCH',
      0xf4c430,
      '#1a1008',
      () => {
        this.soundBank.play('ui');
        this.startMatch(this.mode);
      }
    );

    const menuBtn = this.createMenuButton(
      STAGE_WIDTH / 2 + 130,
      454,
      224,
      56,
      'MAIN MENU',
      0x523620,
      '#fff4db',
      () => {
        this.soundBank.play('ui');
        this.setScreen('title');
      }
    );

    this.gameOverContainer.add([
      panel,
      this.gameOverWinnerPortrait,
      this.gameOverTitle,
      this.gameOverSub,
      rematchBtn,
      menuBtn,
    ]);
  }

  private createMenuButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    bgColor: number,
    textColor: string,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(bgColor, hover ? 1 : 0.94);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
      bg.lineStyle(3.5, 0x1a1008, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
      if (hover) {
        bg.lineStyle(2.5, 0xffffff, 0.85);
        bg.strokeRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 9);
      }
    };
    draw(false);

    const txt = this.add
      .text(0, 2, label, {
        fontFamily: 'Bangers, sans-serif',
        fontSize: '32px',
        color: textColor,
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    const hit = this.add
      .zone(0, 0, w, h)
      .setInteractive({ useHandCursor: true });

    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => {
      c.setScale(0.96);
      this.time.delayedCall(70, () => c.setScale(1));
      onClick();
    });

    c.add([bg, txt, hit]);
    return c;
  }

  private setupKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keys = kb.addKeys({
      // P1: A/D move, W jump, S block, F hit, G kick, R special
      W: Phaser.Input.Keyboard.KeyCodes.W,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      D: Phaser.Input.Keyboard.KeyCodes.D,
      F: Phaser.Input.Keyboard.KeyCodes.F,
      G: Phaser.Input.Keyboard.KeyCodes.G,
      R: Phaser.Input.Keyboard.KeyCodes.R,
      // P2: Arrows move/jump, Down block, J hit, K kick, L special
      UP: Phaser.Input.Keyboard.KeyCodes.UP,
      DOWN: Phaser.Input.Keyboard.KeyCodes.DOWN,
      LEFT: Phaser.Input.Keyboard.KeyCodes.LEFT,
      RIGHT: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      J: Phaser.Input.Keyboard.KeyCodes.J,
      K: Phaser.Input.Keyboard.KeyCodes.K,
      L: Phaser.Input.Keyboard.KeyCodes.L,
      // Globals
      H: Phaser.Input.Keyboard.KeyCodes.H,
      M: Phaser.Input.Keyboard.KeyCodes.M,
      ESC: Phaser.Input.Keyboard.KeyCodes.ESC,
      ENTER: Phaser.Input.Keyboard.KeyCodes.ENTER,
    }) as Record<string, Phaser.Input.Keyboard.Key>;

    kb.on('keydown-H', () => this.toggleHitboxes());
    kb.on('keydown-M', () => this.toggleMute());
    kb.on('keydown-ESC', () => {
      if (this.screenState === 'playing' || this.screenState === 'gameover') {
        this.setScreen('title');
      }
    });
    kb.on('keydown-ENTER', () => {
      if (this.screenState === 'title') {
        this.soundBank.unlockAndStartBgm();
        this.startMatch('1p');
      } else if (this.screenState === 'gameover') {
        this.startMatch(this.mode);
      }
    });
  }

  private setScreen(next: ScreenState): void {
    this.screenState = next;
    this.titleContainer.setVisible(next === 'title');
    this.hudContainer.setVisible(next !== 'title');
    this.gameOverContainer.setVisible(next === 'gameover');

    if (next === 'title') {
      this.engine.resetTitleDemo();
      this.clearProjectileSprites();
      this.announceText.setVisible(false);
      this.announceSubText.setVisible(false);
      setTouchControls(null);
    } else if (next === 'playing') {
      if (this.isCoarsePointer) {
        setTouchControls({
          dpad: 'wasd',
          a: { label: 'HIT', key: 'KeyF' },
          b: { label: 'KICK', key: 'KeyG' },
          x: { label: 'BLOCK', key: 'KeyS' },
          y: { label: 'SPECIAL', key: 'KeyR' },
        });
      }
      this.updateControlsBarText();
    } else if (next === 'gameover') {
      setTouchControls(null);
      const p0Won = this.engine.fighters[0].roundsWon >= 2;
      this.gameOverWinnerPortrait.setTexture(
        p0Won ? 'portrait_pradhan_normal' : 'portrait_banrakas_alt'
      );
      this.gameOverTitle.setText(`${this.engine.matchWinner ?? 'PRADHAN JI'} WINS!`);
      this.gameOverTitle.setColor(p0Won ? '#ffe052' : '#ff9c4a');
      this.gameOverSub.setText(
        `ROUNDS: ${this.engine.fighters[0].roundsWon} - ${this.engine.fighters[1].roundsWon}   •   SCORE: ${this.engine.score}`
      );
    }
  }

  private updateControlsBarText(): void {
    if (this.isCoarsePointer) {
      this.controlsBarText.setText(
        'D-PAD: Move/Jump  •  A: Hit  •  B: Kick  •  X: Block  •  Y: Special'
      );
    } else if (this.mode === '1p') {
      this.controlsBarText.setText(
        'P1 (PRADHAN JI): A/D Move • W Jump • S Block • F Hit • G Kick • R Special'
      );
    } else {
      this.controlsBarText.setText(
        'P1: A/D Move, W Jump, S Block, F Hit, G Kick, R Special   |   P2: Arrows, Down Block, J Hit, K Kick, L Special'
      );
    }
  }

  public startMatch(mode: GameMode = '1p'): void {
    this.mode = mode;
    this.ai.reset();
    this.engine.resetMatch();
    this.particles = [];
    this.clearProjectileSprites();
    this.setScreen('playing');
    this.showAnnouncement('ROUND 1', 'PRADHAN JI vs BANRAKAS', 65);
    this.soundBank.play('bell');
  }

  public toggleHitboxes(): void {
    this.showHitboxes = !this.showHitboxes;
    this.hitboxBtnText.setText(`[H] HITBOX: ${this.showHitboxes ? 'ON' : 'OFF'}`);
    this.hitboxBtnText.setColor(this.showHitboxes ? '#7cff88' : '#fff4dc');
  }

  public toggleMute(): void {
    const muted = this.soundBank.toggleMute();
    this.muteBtnText.setText(`[M] AUDIO: ${muted ? 'OFF' : 'ON'}`);
    this.muteBtnText.setColor(muted ? '#ff8a8a' : '#fff4dc');
  }

  private readPlayer1Input(): InputState {
    const k = this.keys;
    const inp = emptyInput();
    if (!k) return inp;

    inp.left = k.A.isDown;
    inp.right = k.D.isDown;
    inp.up = k.W.isDown;
    inp.block = k.S.isDown;
    inp.hit = k.F.isDown;
    inp.kick = k.G.isDown;
    inp.special = k.R.isDown;

    // Hardware gamepad 0
    const gp = navigator.getGamepads?.()?.[0];
    if (gp) {
      if (gp.axes[0] < -0.35 || gp.buttons[14]?.pressed) inp.left = true;
      if (gp.axes[0] > 0.35 || gp.buttons[15]?.pressed) inp.right = true;
      if (gp.axes[1] < -0.45 || gp.buttons[12]?.pressed) inp.up = true;
      if (gp.axes[1] > 0.45 || gp.buttons[13]?.pressed || gp.buttons[4]?.pressed) inp.block = true;
      if (gp.buttons[0]?.pressed) inp.hit = true;
      if (gp.buttons[1]?.pressed) inp.kick = true;
      if (gp.buttons[2]?.pressed || gp.buttons[3]?.pressed) inp.special = true;
    }
    return inp;
  }

  private readPlayer2Input(): InputState {
    if (this.mode === '1p') {
      return this.ai.decide(
        this.engine.fighters[1],
        this.engine.fighters[0],
        this.engine.projectiles
      );
    }

    const k = this.keys;
    const inp = emptyInput();
    if (!k) return inp;

    inp.left = k.LEFT.isDown;
    inp.right = k.RIGHT.isDown;
    inp.up = k.UP.isDown;
    inp.block = k.DOWN.isDown;
    inp.hit = k.J.isDown;
    inp.kick = k.K.isDown;
    inp.special = k.L.isDown;

    // Hardware gamepad 1
    const gp = navigator.getGamepads?.()?.[1];
    if (gp) {
      if (gp.axes[0] < -0.35 || gp.buttons[14]?.pressed) inp.left = true;
      if (gp.axes[0] > 0.35 || gp.buttons[15]?.pressed) inp.right = true;
      if (gp.axes[1] < -0.45 || gp.buttons[12]?.pressed) inp.up = true;
      if (gp.axes[1] > 0.45 || gp.buttons[13]?.pressed || gp.buttons[4]?.pressed) inp.block = true;
      if (gp.buttons[0]?.pressed) inp.hit = true;
      if (gp.buttons[1]?.pressed) inp.kick = true;
      if (gp.buttons[2]?.pressed || gp.buttons[3]?.pressed) inp.special = true;
    }
    return inp;
  }

  private stepSimulationTick(): void {
    if (this.screenState === 'playing') {
      const inp1 = this.readPlayer1Input();
      const inp2 = this.readPlayer2Input();
      const events = this.engine.step([inp1, inp2]);
      this.handleCombatEvents(events);

      if (this.engine.roundPhase === 'match_over' && this.screenState === 'playing') {
        this.setScreen('gameover');
      }
    }

    // Update ambient afternoon gulmohar petals, drifting dust & cow tabela life
    this.updateAtmosphere(1 / 60);
    const allowCowAudio =
      this.screenState === 'playing' &&
      this.engine.superFlashFrames === 0 &&
      this.engine.roundPhase === 'fighting';
    this.tabelaAmbience.update(1 / 60, this.soundBank, allowCowAudio);

    // Update combat particles, callouts & door animation
    this.updateParticles(1 / 60);
    this.updateCallouts();

    if (this.doorAnimFrames > 0) {
      this.doorAnimFrames--;
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - 0.75);
    }
    if (this.superBannerTimer > 0) {
      this.superBannerTimer--;
      if (this.superBannerTimer === 0) {
        this.announceText.setVisible(false);
        this.announceSubText.setVisible(false);
      }
    }
  }

  private handleCombatEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      if (ev.sfx) this.soundBank.play(ev.sfx);
      if (ev.shake) this.shakeIntensity = Math.max(this.shakeIntensity, ev.shake);

      switch (ev.type) {
        case 'hit':
          this.spawnHitSparks(ev.x ?? 640, ev.y ?? 500, !!ev.heavy, 0xffdf55);
          this.spawnDust(ev.x ?? 640, GROUND_Y, ev.heavy ? 12 : 6);
          if (ev.label) {
            this.spawnCallout(
              ev.x ?? 640,
              (ev.y ?? 500) - 26,
              ev.label,
              ev.heavy ? '#ff6a33' : '#ffe259',
              ev.heavy ? 36 : 26
            );
          }
          break;

        case 'block':
          this.spawnHitSparks(ev.x ?? 640, ev.y ?? 500, false, 0x72d6ff);
          this.spawnCallout(ev.x ?? 640, (ev.y ?? 500) - 24, 'BLOCK!', '#78dcff', 24);
          break;

        case 'stumble':
          this.spawnDust(ev.x ?? 640, GROUND_Y, 8);
          this.spawnCallout(ev.x ?? 640, GROUND_Y - 190, 'WHOA!', '#ffd27a', 22);
          break;

        case 'walk_dust':
          this.spawnDust(ev.x ?? 640, GROUND_Y, 2);
          break;

        case 'panchayat_door':
          this.doorAnimFrames = this.doorAnimDuration;
          break;

        case 'speech_bubble':
          if (ev.voiceKey) {
            this.soundBank.playVoice(ev.voiceKey);
          }
          break;

        case 'lauki_splat':
          this.spawnLaukiSplat(ev.x ?? 640, ev.y ?? 520);
          break;

        case 'cooker_whistle':
          this.spawnSteamPuffs(ev.x ?? 640, ev.y ?? 500, 5, false);
          break;

        case 'cooker_burst':
          this.spawnSteamPuffs(ev.x ?? 640, ev.y ?? 520, 22, true);
          this.spawnDust(ev.x ?? 640, GROUND_Y, 12);
          break;

        case 'jump':
        case 'land':
          this.spawnDust(ev.x ?? 640, GROUND_Y, 6);
          break;

        case 'super_flash':
          this.showAnnouncement(ev.label ?? 'SPECIAL!', '', 52);
          break;

        case 'round_start':
          this.showAnnouncement(ev.label ?? 'ROUND', 'READY...', 68);
          break;

        case 'fight_go':
          this.showAnnouncement('FIGHT!', '', 34);
          break;

        case 'ko':
        case 'time_over':
          this.showAnnouncement(ev.label ?? 'K.O.!', '', 85);
          break;
      }
    }
  }

  private showAnnouncement(main: string, sub: string, frames: number): void {
    this.announceText.setText(main).setVisible(true).setScale(1.18);
    this.tweens.add({
      targets: this.announceText,
      scaleX: 1,
      scaleY: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });
    if (sub) {
      this.announceSubText.setText(sub).setVisible(true);
    } else {
      this.announceSubText.setVisible(false);
    }
    this.superBannerTimer = frames;
  }

  private spawnHitSparks(x: number, y: number, heavy: boolean, color: number): void {
    const count = heavy ? 16 : 9;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (heavy ? 260 : 180) + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: heavy ? 6 + Math.random() * 5 : 4 + Math.random() * 3,
        color: i % 3 === 0 ? 0xffffff : color,
        alpha: 1,
        life: 18 + Math.floor(Math.random() * 10),
        maxLife: 28,
        gravity: 420,
        kind: 'spark',
      });
    }
  }

  private spawnLaukiSplat(x: number, y: number): void {
    // Burst of green bottle gourd rind chunks, pale pulp, and seeds!
    const colors = [0x6bb836, 0x9ce053, 0xe8f5c4, 0x4b8a22];
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 320;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
        size: 7 + Math.random() * 9,
        color: colors[i % colors.length],
        alpha: 1,
        life: 28 + Math.floor(Math.random() * 16),
        maxLife: 44,
        gravity: 680,
        kind: 'gourd',
      });
    }
  }

  private spawnSteamPuffs(x: number, y: number, count: number, burst: boolean): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = burst ? 90 + Math.random() * 240 : 20 + Math.random() * 60;
      this.particles.push({
        x: x + (Math.random() - 0.5) * (burst ? 36 : 16),
        y: y + (Math.random() - 0.5) * (burst ? 36 : 16),
        vx: Math.cos(ang) * spd,
        vy: (burst ? Math.sin(ang) * spd : -70 - Math.random() * 60) - 35,
        size: burst ? 18 + Math.random() * 24 : 10 + Math.random() * 12,
        color: i % 3 === 0 ? 0xffffff : 0xe9eef2,
        alpha: 0.9,
        life: (burst ? 32 : 18) + Math.floor(Math.random() * 14),
        maxLife: burst ? 46 : 32,
        gravity: -65,
        kind: 'steam',
      });
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 52,
        y: y - Math.random() * 8,
        vx: (Math.random() - 0.5) * 165,
        vy: -42 - Math.random() * 95,
        size: 10 + Math.random() * 13,
        color: 0xd8b27c,
        alpha: 0.7,
        life: 22 + Math.floor(Math.random() * 12),
        maxLife: 34,
        gravity: 140,
        kind: 'dust',
      });
    }
  }

  private spawnCallout(
    x: number,
    y: number,
    label: string,
    color: string,
    fontSize: number
  ): void {
    const text = this.add
      .text(x, y, label, {
        fontFamily: 'Bangers, sans-serif',
        fontSize: `${fontSize}px`,
        color,
        stroke: '#1a1108',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(32);
    this.worldContainer.add(text);
    this.callouts.push({ text, vy: -1.6, life: 28, maxLife: 28 });
  }

  private updateAtmosphere(dt: number): void {
    for (const p of this.petals) {
      p.swayPhase += dt * 2.4;
      p.x += (p.vx + Math.sin(p.swayPhase) * 26) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed;
      if (p.y > GROUND_Y + 35) {
        p.y = -14;
        p.x = Math.random() * (STAGE_WIDTH + 160);
      }
      if (p.x < -20) {
        p.x = STAGE_WIDTH + 16;
      }
    }

    for (const d of this.dustMotes) {
      d.phase += dt * 1.4;
      d.x += d.vx * dt;
      d.y += Math.sin(d.phase) * 8 * dt;
      if (d.x > STAGE_WIDTH + 12) {
        d.x = -12;
        d.y = 120 + Math.random() * (GROUND_Y - 120);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life--;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust' || p.kind === 'steam') {
        p.size += 0.4;
      }
      p.alpha = (p.life / p.maxLife) * (p.kind === 'spark' || p.kind === 'gourd' ? 1 : 0.78);
    }
  }

  private updateCallouts(): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life--;
      c.text.y += c.vy;
      c.text.setAlpha(Math.max(0, c.life / c.maxLife));
      if (c.life <= 0) {
        c.text.destroy();
        this.callouts.splice(i, 1);
      }
    }
  }

  private clearProjectileSprites(): void {
    for (const img of this.projectileSprites.values()) {
      img.destroy();
    }
    this.projectileSprites.clear();
  }

  update(time: number, delta: number): void {
    const dtSec = Math.min(0.05, delta / 1000);
    this.accumulator += dtSec;
    const stepSec = 1 / 60;
    while (this.accumulator >= stepSec) {
      this.accumulator -= stepSec;
      this.stepSimulationTick();
    }

    const base = this.computeLayoutTransform(this.scale.width, this.scale.height);
    const sx = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const sy = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 1.6 : 0;
    this.worldContainer.setPosition(base.x + sx, base.y + sy);

    // Warm golden flash dim on special activation
    this.superOverlay.setAlpha(this.engine.superFlashFrames > 0 ? 0.34 : 0);

    // Render animated Panchayat door (opens & closes on specials!)
    this.renderPanchayatDoor();

    // Render afternoon gulmohar petals & drifting dust
    this.renderAtmosphere();

    // Render fighters
    this.rig.render(this.engine.fighters, this.engine.afterimages, time, this.engine.hitstopFrames);

    // Render projectiles & particles
    this.renderEffects();

    // Render hitboxes if toggled
    this.renderHitboxes();

    // Render HUD
    if (this.screenState !== 'title') {
      this.renderHUD(time);
    }
  }

  private renderPanchayatDoor(): void {
    const g = this.doorGfx;
    g.clear();
    if (this.doorAnimFrames <= 0) return;

    const elapsed = this.doorAnimDuration - this.doorAnimFrames;
    let openFrac = 0;
    if (elapsed < 20) {
      openFrac = elapsed / 20;
    } else if (elapsed < 50) {
      openFrac = 1.0;
    } else {
      openFrac = Math.max(0, 1 - (elapsed - 50) / 22);
    }

    // Dark interior room revealed behind the swinging wooden double doors
    g.fillStyle(0x1b1109, 0.92 * Math.min(1, openFrac * 1.4));
    g.fillRect(DOOR_X, DOOR_Y, DOOR_W, DOOR_H);

    // Left & right wooden door panels swinging open outward with foreshortening
    const halfW = DOOR_W / 2;
    const leafW = Math.max(8, halfW * (1 - openFrac * 0.72));
    const skewY = openFrac * 10;

    // Left door panel
    g.fillStyle(0x7c502b, 1);
    g.lineStyle(2.5, 0x261509, 1);
    g.beginPath();
    g.moveTo(DOOR_X, DOOR_Y);
    g.lineTo(DOOR_X + leafW, DOOR_Y - skewY);
    g.lineTo(DOOR_X + leafW, DOOR_Y + DOOR_H + skewY);
    g.lineTo(DOOR_X, DOOR_Y + DOOR_H);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Right door panel
    g.fillStyle(0x7c502b, 1);
    g.beginPath();
    g.moveTo(DOOR_X + DOOR_W, DOOR_Y);
    g.lineTo(DOOR_X + DOOR_W - leafW, DOOR_Y - skewY);
    g.lineTo(DOOR_X + DOOR_W - leafW, DOOR_Y + DOOR_H + skewY);
    g.lineTo(DOOR_X + DOOR_W, DOOR_Y + DOOR_H);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Funny comic creak vibration lines near hinges
    if (openFrac > 0.1 && openFrac < 0.95) {
      g.lineStyle(2.5, 0xfff5d6, 0.85);
      g.strokeCircle(DOOR_X - 6, DOOR_Y + 34, 8 + openFrac * 6);
      g.strokeCircle(DOOR_X + DOOR_W + 6, DOOR_Y + 34, 8 + openFrac * 6);
    }
  }

  private renderAtmosphere(): void {
    const g = this.atmosphereGfx;
    g.clear();

    // Light drifting afternoon dust motes
    for (const d of this.dustMotes) {
      g.fillStyle(0xfff1c9, d.alpha);
      g.fillCircle(d.x, d.y, d.size);
    }

    // Falling red gulmohar petals
    for (const p of this.petals) {
      const cos = Math.cos(p.rot);
      const sin = Math.sin(p.rot);
      const rx = p.size * 1.3;
      const ry = p.size * 0.65;
      g.fillStyle(p.color, 0.92);
      g.beginPath();
      g.moveTo(p.x + cos * rx, p.y + sin * rx);
      g.lineTo(p.x - sin * ry, p.y + cos * ry);
      g.lineTo(p.x - cos * rx, p.y - sin * rx);
      g.lineTo(p.x + sin * ry, p.y - cos * ry);
      g.closePath();
      g.fillPath();
    }
  }

  private renderEffects(): void {
    const g = this.fxGfx;
    g.clear();

    // Sync raster projectile sprites (Lauki & Pressure Cooker)
    const activeIds = new Set<number>();
    for (const p of this.engine.projectiles) {
      activeIds.add(p.id);
      let img = this.projectileSprites.get(p.id);
      if (!img) {
        const key = p.kind === 'lauki' ? 'prop_lauki' : 'prop_cooker';
        img = this.add
          .image(p.x, p.y, key)
          .setDepth(27)
          .setScale(p.kind === 'lauki' ? 0.32 : 0.34);
        this.worldContainer.add(img);
        this.projectileSprites.set(p.id, img);
      }
      img.setPosition(p.x, p.y).setRotation(p.rotation).setFlipX(p.facing === -1);

      // Subtle motion trail ring behind projectile
      g.fillStyle(p.kind === 'lauki' ? 0x8ce04a : 0xffffff, 0.28);
      g.fillCircle(p.x - p.vx * 0.02, p.y - p.vy * 0.02, p.kind === 'lauki' ? 20 : 24);
    }

    for (const [id, img] of this.projectileSprites.entries()) {
      if (!activeIds.has(id)) {
        img.destroy();
        this.projectileSprites.delete(id);
      }
    }

    // Particles
    for (const pt of this.particles) {
      g.fillStyle(pt.color, pt.alpha);
      if (pt.kind === 'spark' || pt.kind === 'gourd') {
        g.fillCircle(pt.x, pt.y, pt.size * 0.65);
        g.lineStyle(2, 0x1a1108, pt.alpha * 0.75);
        g.strokeCircle(pt.x, pt.y, pt.size * 0.65);
      } else {
        g.fillCircle(pt.x, pt.y, pt.size * 0.55);
      }
    }
  }

  private renderHitboxes(): void {
    const g = this.hitboxGfx;
    g.clear();
    if (!this.showHitboxes) return;

    for (const f of this.engine.fighters) {
      const pb = this.engine.getPushbox(f);
      g.lineStyle(2, 0xffe44d, 0.85);
      g.strokeRect(pb.x, pb.y, pb.w, pb.h);

      const hurt = this.engine.getHurtbox(f);
      g.fillStyle(0x28e066, 0.22);
      g.lineStyle(2.5, 0x28e066, 0.95);
      g.fillRect(hurt.x, hurt.y, hurt.w, hurt.h);
      g.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);

      const hit = this.engine.getActiveHitbox(f);
      if (hit) {
        g.fillStyle(0xff2e44, 0.34);
        g.lineStyle(3, 0xff2e44, 1);
        g.fillRect(hit.x, hit.y, hit.w, hit.h);
        g.strokeRect(hit.x, hit.y, hit.w, hit.h);
      }
    }

    for (const p of this.engine.projectiles) {
      const box = this.engine.getProjectileBox(p);
      g.fillStyle(0x33e2ff, 0.28);
      g.lineStyle(2.5, 0x33e2ff, 1);
      g.fillRect(box.x, box.y, box.w, box.h);
      g.strokeRect(box.x, box.y, box.w, box.h);
    }
  }

  private renderHUD(time: number): void {
    const g = this.hudGfx;
    g.clear();

    const f0 = this.engine.fighters[0];
    const f1 = this.engine.fighters[1];

    // Swap HUD portraits to angry face on hit, smiling face on victory, cool/grin on full super!
    const p1Key =
      f0.state === 'victory'
        ? 'portrait_pradhan_normal'
        : f0.angryPortraitFrames > 0 || f0.state === 'hitstun' || f0.state === 'stunned' || f0.state === 'knockdown'
        ? 'portrait_pradhan_angry'
        : f0.superMeter >= f0.maxSuper
        ? 'portrait_pradhan_alt'
        : 'portrait_pradhan_normal';
    if (this.p1Port.texture.key !== p1Key) this.p1Port.setTexture(p1Key);

    const p2Key =
      f1.state === 'victory'
        ? 'portrait_banrakas_alt'
        : f1.angryPortraitFrames > 0 || f1.state === 'hitstun' || f1.state === 'stunned' || f1.state === 'knockdown'
        ? 'portrait_banrakas_angry'
        : f1.superMeter >= f1.maxSuper
        ? 'portrait_banrakas_alt'
        : 'portrait_banrakas_normal';
    if (this.p2Port.texture.key !== p2Key) this.p2Port.setTexture(p2Key);

    // Fun wobble on HUD corner portrait when a fighter wins
    const applyPortraitWobble = (
      img: Phaser.GameObjects.Image,
      baseSize: number,
      baseY: number,
      active: boolean,
      phaseOffset: number
    ) => {
      if (active) {
        const wobAngle = Math.sin(time * 0.014 + phaseOffset) * 14;
        const squash = Math.sin(time * 0.022 + phaseOffset) * 0.1;
        const bounce = Math.abs(Math.sin(time * 0.011 + phaseOffset)) * 10;
        img.setAngle(wobAngle);
        img.setDisplaySize(baseSize * (1 + squash), baseSize * (1 - squash));
        img.setY(baseY - bounce);
      } else {
        img.setAngle(0);
        img.setDisplaySize(baseSize, baseSize);
        img.setY(baseY);
      }
    };

    applyPortraitWobble(this.p1Port, 86, 56, f0.state === 'victory', 0);
    applyPortraitWobble(this.p2Port, 86, 56, f1.state === 'victory', 1.2);

    // Continuous smiling face wobble on the Match Winner / Game Over screen!
    if (this.screenState === 'gameover') {
      applyPortraitWobble(this.gameOverWinnerPortrait, 140, 232, true, 0.7);
    }

    // Portrait frames
    g.fillStyle(0x2a1a0e, 0.9);
    g.lineStyle(4, 0xf4c430, 1);
    g.fillRoundedRect(20, 12, 92, 88, 10);
    g.strokeRoundedRect(20, 12, 92, 88, 10);

    g.lineStyle(4, 0xe87b2e, 1);
    g.fillRoundedRect(STAGE_WIDTH - 112, 12, 92, 88, 10);
    g.strokeRoundedRect(STAGE_WIDTH - 112, 12, 92, 88, 10);

    // Center timer plaque
    g.fillStyle(0x2a1a0e, 0.94);
    g.lineStyle(4, 0xf4c430, 1);
    g.fillRoundedRect(STAGE_WIDTH / 2 - 46, 16, 92, 66, 12);
    g.strokeRoundedRect(STAGE_WIDTH / 2 - 46, 16, 92, 66, 12);

    // Health bars
    const barW = 468;
    const barH = 28;
    const barY = 50;

    // P1 Health Bar
    const p1X = 118;
    g.fillStyle(0x24140d, 0.92);
    g.fillRoundedRect(p1X, barY, barW, barH, 6);
    const p1DispPct = Math.max(0, f0.displayHp / f0.maxHp);
    const p1HpPct = Math.max(0, f0.hp / f0.maxHp);
    if (p1DispPct > 0) {
      g.fillStyle(0xffc93c, 1);
      g.fillRoundedRect(p1X + barW * (1 - p1DispPct), barY + 2, barW * p1DispPct, barH - 4, 4);
    }
    if (p1HpPct > 0) {
      g.fillStyle(p1HpPct < 0.25 ? 0xff4242 : 0x2fd65e, 1);
      g.fillRoundedRect(p1X + barW * (1 - p1HpPct), barY + 2, barW * p1HpPct, barH - 4, 4);
    }
    g.lineStyle(3.5, 0x1a1008, 1);
    g.strokeRoundedRect(p1X, barY, barW, barH, 6);

    // P2 Health Bar
    const p2X = STAGE_WIDTH - 118 - barW;
    g.fillStyle(0x24140d, 0.92);
    g.fillRoundedRect(p2X, barY, barW, barH, 6);
    const p2DispPct = Math.max(0, f1.displayHp / f1.maxHp);
    const p2HpPct = Math.max(0, f1.hp / f1.maxHp);
    if (p2DispPct > 0) {
      g.fillStyle(0xffc93c, 1);
      g.fillRoundedRect(p2X, barY + 2, barW * p2DispPct, barH - 4, 4);
    }
    if (p2HpPct > 0) {
      g.fillStyle(p2HpPct < 0.25 ? 0xff4242 : 0x2fd65e, 1);
      g.fillRoundedRect(p2X, barY + 2, barW * p2HpPct, barH - 4, 4);
    }
    g.lineStyle(3.5, 0x1a1008, 1);
    g.strokeRoundedRect(p2X, barY, barW, barH, 6);

    // Best-of-3 round win orbs
    for (let i = 0; i < 2; i++) {
      const ox1 = 568 - i * 26;
      g.fillStyle(f0.roundsWon > i ? 0xffd94a : 0x3b281a, 1);
      g.lineStyle(2.5, 0x1a1008, 1);
      g.fillCircle(ox1, 32, 8.5);
      g.strokeCircle(ox1, 32, 8.5);

      const ox2 = STAGE_WIDTH - 568 + i * 26;
      g.fillStyle(f1.roundsWon > i ? 0xff9c4a : 0x3b281a, 1);
      g.fillCircle(ox2, 32, 8.5);
      g.strokeCircle(ox2, 32, 8.5);
    }

    // Bottom Super Meters
    const sW = 246;
    const sH = 18;
    const sY = 668;
    const pulse = 0.75 + 0.25 * Math.sin(time * 0.015);

    const p1SuperPct = f0.superMeter / f0.maxSuper;
    g.fillStyle(0x26170c, 0.92);
    g.fillRoundedRect(24, sY, sW, sH, 6);
    if (p1SuperPct > 0) {
      g.fillStyle(p1SuperPct >= 1 ? 0xffe259 : 0x3b9eff, p1SuperPct >= 1 ? pulse : 0.95);
      g.fillRoundedRect(26, sY + 2, (sW - 4) * p1SuperPct, sH - 4, 4);
    }
    g.lineStyle(3, 0x1a1008, 1);
    g.strokeRoundedRect(24, sY, sW, sH, 6);
    this.p1SuperReadyText.setVisible(p1SuperPct >= 1);

    const p2SuperPct = f1.superMeter / f1.maxSuper;
    const p2SX = STAGE_WIDTH - 24 - sW;
    g.fillStyle(0x26170c, 0.92);
    g.fillRoundedRect(p2SX, sY, sW, sH, 6);
    if (p2SuperPct > 0) {
      g.fillStyle(p2SuperPct >= 1 ? 0xff9c4a : 0x3b9eff, p2SuperPct >= 1 ? pulse : 0.95);
      const fillW = (sW - 4) * p2SuperPct;
      g.fillRoundedRect(p2SX + sW - 2 - fillW, sY + 2, fillW, sH - 4, 4);
    }
    g.lineStyle(3, 0x1a1008, 1);
    g.strokeRoundedRect(p2SX, sY, sW, sH, 6);
    this.p2SuperReadyText.setVisible(p2SuperPct >= 1);

    const secs = Math.ceil(this.engine.roundTimer);
    this.timerText.setText(secs.toString().padStart(2, '0'));
    this.timerText.setColor(secs <= 10 ? '#ff6454' : '#fff8e2');

    this.p1ComboText.setText(f0.comboCount >= 2 ? `${f0.comboCount} HIT COMBO!` : '');
    this.p2ComboText.setText(f1.comboCount >= 2 ? `${f1.comboCount} HIT COMBO!` : '');
  }

  private computeLayoutTransform(vw: number, vh: number): { scale: number; x: number; y: number } {
    const scale = Math.min(vw / STAGE_WIDTH, vh / STAGE_HEIGHT);
    const x = (vw - STAGE_WIDTH * scale) * 0.5;
    const y = (vh - STAGE_HEIGHT * scale) * 0.5;
    return { scale, x, y };
  }

  private updateLayout(vw: number, vh: number): void {
    const { scale, x, y } = this.computeLayoutTransform(vw, vh);
    this.worldContainer.setScale(scale);
    this.worldContainer.setPosition(x, y);
  }

  private registerWindowHandle(): void {
    const scene = this;
    window.game = {
      get state() {
        const f0 = scene.engine.fighters[0];
        const f1 = scene.engine.fighters[1];
        return {
          screen: scene.screenState,
          mode: scene.mode,
          round: scene.engine.round,
          roundPhase: scene.engine.roundPhase,
          timer: Math.ceil(scene.engine.roundTimer),
          score: scene.engine.score,
          lives: Math.max(0, 2 - f1.roundsWon),
          showHitboxes: scene.showHitboxes,
          muted: scene.soundBank.isMuted(),
          player: {
            x: Math.round(f0.x),
            y: Math.round(f0.y),
            hp: f0.hp,
            superMeter: f0.superMeter,
            state: f0.state,
            roundsWon: f0.roundsWon,
          },
          opponent: {
            x: Math.round(f1.x),
            y: Math.round(f1.y),
            hp: f1.hp,
            superMeter: f1.superMeter,
            state: f1.state,
            roundsWon: f1.roundsWon,
          },
          winner: scene.engine.matchWinner,
        };
      },
      sim(seconds: number) {
        const ticks = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < ticks; i++) {
          scene.stepSimulationTick();
        }
      },
      pause() {
        scene.scene.pause();
      },
      resume() {
        scene.scene.resume();
      },
      startMatch(mode?: GameMode) {
        scene.startMatch(mode ?? '1p');
      },
      toggleHitboxes() {
        scene.toggleHitboxes();
      },
    };
  }
}
