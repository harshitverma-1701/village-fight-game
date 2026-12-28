import Phaser from 'phaser';
import { SoundBank } from '../audio/sfx';

interface BreathingPatch {
  sprite: Phaser.GameObjects.Image;
  baseScaleX: number;
  baseScaleY: number;
  phase: number;
  speed: number;
  amp: number;
  chewPattern?: boolean;
  mooBoost: number;
}

interface CowTail {
  rootX: number;
  rootY: number;
  length: number;
  restAngle: number; // radians from +Y (0 = straight down, positive = right, negative = left)
  swishDir: number; // -1 or +1
  swayPhase: number;
  swishTimer: number;
  swishDuration: number;
  swishStrength: number;
  angle: number;
  tipLag: number;
  isSitting: boolean;
  shooTriggered: boolean;
}

interface AmbientFly {
  cowIndex: number; // 0 = white cow, 1 = sitting cow, 2 = brown cow
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  wanderPhase: number;
  wanderSpeed: number;
  wingPhase: number;
  hoverTime: number;
  shooCooldown: number;
  fleeTimer: number;
}

export class TabelaAmbience {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private gfx: Phaser.GameObjects.Graphics;
  private patches: BreathingPatch[] = [];
  private tails: CowTail[] = [];
  private flies: AmbientFly[] = [];

  private elapsed = 0;
  private bellSwayTimer = 0;
  private bellSwayPhase = 0;

  // Ambient audio timers (seconds)
  private nextBellTimer = 4.5;
  private nextMooTimer = 9.0;

  constructor(
    scene: Phaser.Scene,
    worldContainer: Phaser.GameObjects.Container,
    stageW: number,
    stageH: number
  ) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(2);
    worldContainer.add(this.container);

    this.buildBreathingPatches(stageW, stageH);

    this.gfx = scene.add.graphics();
    this.container.add(this.gfx);

    // Standing white cow tail (leftmost, hanging from hip at world ~33.2, 462)
    this.tails.push({
      rootX: 33.2,
      rootY: 462,
      length: 56,
      restAngle: -0.05,
      swishDir: -1,
      swayPhase: 0.4,
      swishTimer: 0,
      swishDuration: 0.72,
      swishStrength: 0,
      angle: -0.05,
      tipLag: 0,
      isSitting: false,
      shooTriggered: false,
    });

    // Sitting spotted cow tail (front-right, curling off rump at world ~454, 576)
    this.tails.push({
      rootX: 454,
      rootY: 576,
      length: 21,
      restAngle: -0.35,
      swishDir: -1, // whips upward/left across flank to shoo flies
      swayPhase: 2.1,
      swishTimer: 0,
      swishDuration: 0.62,
      swishStrength: 0,
      angle: -0.35,
      tipLag: 0,
      isSitting: true,
      shooTriggered: false,
    });

    // 3 tiny flies buzzing softly around the cows in the tabela
    this.flies = [
      {
        cowIndex: 0,
        homeX: 36,
        homeY: 492,
        x: 34,
        y: 488,
        vx: 0,
        vy: 0,
        wanderPhase: 0.5,
        wanderSpeed: 2.8,
        wingPhase: 0,
        hoverTime: 1.5,
        shooCooldown: 0,
        fleeTimer: 0,
      },
      {
        cowIndex: 1,
        homeX: 438,
        homeY: 552,
        x: 444,
        y: 548,
        vx: 0,
        vy: 0,
        wanderPhase: 2.3,
        wanderSpeed: 3.1,
        wingPhase: 1.2,
        hoverTime: 0.6,
        shooCooldown: 0,
        fleeTimer: 0,
      },
      {
        cowIndex: 2,
        homeX: 256,
        homeY: 472,
        x: 260,
        y: 470,
        vx: 0,
        vy: 0,
        wanderPhase: 4.1,
        wanderSpeed: 2.5,
        wingPhase: 2.4,
        hoverTime: 0,
        shooCooldown: 0,
        fleeTimer: 0,
      },
    ];

    this.nextBellTimer = 3.8 + Math.random() * 3.0;
    this.nextMooTimer = 7.5 + Math.random() * 4.5;
  }

  private buildBreathingPatches(stageW: number, stageH: number): void {
    const bgTex = this.scene.textures.get('bg_panchayat');
    const srcImg = bgTex?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!srcImg) return;

    const srcW = srcImg.width;
    const srcH = srcImg.height;
    if (!srcW || !srcH) return;

    const sx = srcW / stageW;
    const sy = srcH / stageH;

    // Define feathered cutouts in 1280x720 world coords so each cow breathes softly
    // without touching the wooden shed post in front of the white cow.
    const defs: Array<{
      key: string;
      wx: number;
      wy: number;
      ww: number;
      wh: number;
      originX: number;
      originY: number;
      phase: number;
      speed: number;
      amp: number;
      chewPattern?: boolean;
    }> = [
      // 0: White cow torso (left of wooden post)
      {
        key: 'cow_patch_white_body',
        wx: 34,
        wy: 420,
        ww: 68,
        wh: 94,
        originX: 0.5,
        originY: 1.0,
        phase: 0.0,
        speed: 1.45,
        amp: 0.022,
      },
      // 1: White cow head & neck (right of wooden post)
      {
        key: 'cow_patch_white_head',
        wx: 124,
        wy: 398,
        ww: 90,
        wh: 82,
        originX: 0.35,
        originY: 1.0,
        phase: 0.25,
        speed: 1.45,
        amp: 0.024,
      },
      // 2: Brown cow head munching hay
      {
        key: 'cow_patch_brown_head',
        wx: 226,
        wy: 446,
        ww: 68,
        wh: 72,
        originX: 0.5,
        originY: 1.0,
        phase: 1.7,
        speed: 2.35,
        amp: 0.03,
        chewPattern: true,
      },
      // 3: Sitting spotted cow body & head
      {
        key: 'cow_patch_sitting',
        wx: 270,
        wy: 484,
        ww: 186,
        wh: 112,
        originX: 0.5,
        originY: 1.0,
        phase: 3.1,
        speed: 1.25,
        amp: 0.022,
      },
    ];

    for (const d of defs) {
      const px = Math.max(0, Math.round(d.wx * sx));
      const py = Math.max(0, Math.round(d.wy * sy));
      const pw = Math.max(2, Math.min(srcW - px, Math.round(d.ww * sx)));
      const ph = Math.max(2, Math.min(srcH - py, Math.round(d.wh * sy)));

      if (!this.scene.textures.exists(d.key)) {
        const canvasTex = this.scene.textures.createCanvas(d.key, pw, ph);
        if (canvasTex) {
          const ctx = canvasTex.getContext();
          ctx.clearRect(0, 0, pw, ph);
          ctx.drawImage(srcImg, px, py, pw, ph, 0, 0, pw, ph);

          // Soft elliptical feather at borders so the patch blends invisibly into bg_panchayat
          ctx.globalCompositeOperation = 'destination-in';
          const cx = pw * 0.5;
          const cy = ph * 0.52;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(pw * 0.5, ph * 0.5);
          const grad = ctx.createRadialGradient(0, 0, 0.52, 0, 0, 1.0);
          grad.addColorStop(0, 'rgba(255,255,255,1)');
          grad.addColorStop(0.78, 'rgba(255,255,255,0.92)');
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.globalCompositeOperation = 'source-over';
          canvasTex.refresh();
        }
      }

      const img = this.scene.add
        .image(d.wx + d.ww * d.originX, d.wy + d.wh * d.originY, d.key)
        .setOrigin(d.originX, d.originY)
        .setDisplaySize(d.ww, d.wh);

      this.container.add(img);
      this.patches.push({
        sprite: img,
        baseScaleX: img.scaleX,
        baseScaleY: img.scaleY,
        phase: d.phase,
        speed: d.speed,
        amp: d.amp,
        chewPattern: d.chewPattern,
        mooBoost: 0,
      });
    }
  }

  public update(
    dt: number,
    soundBank: SoundBank,
    allowAmbientAudio: boolean
  ): void {
    this.elapsed += dt;

    // 1. Update subtle breathing / chewing / moo head lift
    for (const p of this.patches) {
      p.phase += dt * p.speed;
      if (p.mooBoost > 0) {
        p.mooBoost = Math.max(0, p.mooBoost - dt * 0.85);
      }
      let breath = 0.5 + 0.5 * Math.sin(p.phase);
      if (p.chewPattern) {
        // Gentle chewing cadence: two soft nods + brief pause
        breath = Math.pow(0.5 + 0.5 * Math.sin(p.phase), 1.6) * (0.65 + 0.35 * Math.sin(p.phase * 0.37));
      }
      const boost = Math.sin(Math.min(1, p.mooBoost) * Math.PI) * 0.022;
      const scaleYMult = 1.0 + breath * p.amp + boost;
      const scaleXMult = 1.0 + breath * (p.amp * 0.25);
      p.sprite.setScale(p.baseScaleX * scaleXMult, p.baseScaleY * scaleYMult);
    }

    // 2. Update cowbell sway timer
    if (this.bellSwayTimer > 0) {
      this.bellSwayTimer = Math.max(0, this.bellSwayTimer - dt);
      this.bellSwayPhase += dt * 13.5;
    }

    // 3. Update flies & trigger tail swishes to shoo them away
    for (const f of this.flies) {
      f.wanderPhase += dt * f.wanderSpeed;
      f.wingPhase += dt * 44;

      if (f.shooCooldown > 0) {
        f.shooCooldown = Math.max(0, f.shooCooldown - dt);
      }

      if (f.fleeTimer > 0) {
        f.fleeTimer = Math.max(0, f.fleeTimer - dt);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= 0.94;
        f.vy *= 0.94;
        // Slight erratic buzz while fleeing
        f.x += Math.sin(f.wanderPhase * 4.5) * 14 * dt;
        f.y += Math.cos(f.wanderPhase * 5.2) * 12 * dt;
      } else {
        // Lazy figure-8 hovering around the cow's flank/head
        const targetX = f.homeX + Math.sin(f.wanderPhase) * 18 + Math.cos(f.wanderPhase * 0.43) * 9;
        const targetY = f.homeY + Math.sin(f.wanderPhase * 1.7) * 11;
        f.x += (targetX - f.x) * Math.min(1, dt * 3.2);
        f.y += (targetY - f.y) * Math.min(1, dt * 3.2);

        const dist = Math.hypot(f.x - f.homeX, f.y - f.homeY);
        if (dist < 24 && f.shooCooldown <= 0 && f.cowIndex < this.tails.length) {
          f.hoverTime += dt;
          // After hovering near the cow for ~2.2-4s, the cow swishes its tail!
          if (f.hoverTime > 2.4 + (f.cowIndex * 0.7)) {
            const tail = this.tails[f.cowIndex];
            if (tail && tail.swishTimer <= 0) {
              this.triggerTailSwish(tail, 0.85 + Math.random() * 0.3);
              f.hoverTime = 0;
              f.shooCooldown = 4.2 + Math.random() * 3.2;
            }
          }
        }
      }
    }

    // 4. Update tails (lazy sway + occasional fly-shooing swish)
    for (let i = 0; i < this.tails.length; i++) {
      const tail = this.tails[i];
      tail.swayPhase += dt * (tail.isSitting ? 1.3 : 1.7);

      let targetAngle = tail.restAngle + Math.sin(tail.swayPhase) * (tail.isSitting ? 0.045 : 0.065);
      let lag = Math.cos(tail.swayPhase) * 0.05;

      if (tail.swishTimer > 0) {
        tail.swishTimer = Math.max(0, tail.swishTimer - dt);
        const progress = 1 - tail.swishTimer / tail.swishDuration;

        // Natural whip curve: quick flick out, slight double-beat, smooth settle back
        const whip =
          Math.sin(progress * Math.PI) * Math.pow(1 - progress * 0.35, 1.2) +
          Math.sin(progress * Math.PI * 2.2) * 0.22 * (1 - progress);

        const maxSwing = tail.isSitting ? 0.92 : 0.68;
        targetAngle = tail.restAngle + tail.swishDir * maxSwing * tail.swishStrength * whip;
        lag = -tail.swishDir * Math.cos(progress * Math.PI) * 0.45 * tail.swishStrength;

        // Shoo the fly right as the tail reaches peak whip!
        if (!tail.shooTriggered && progress >= 0.36) {
          tail.shooTriggered = true;
          this.shooFliesNearCow(i);
        }
      }

      tail.angle += (targetAngle - tail.angle) * Math.min(1, dt * 16);
      tail.tipLag += (lag - tail.tipLag) * Math.min(1, dt * 12);
    }

    // 5. Ambient cowbell chimes & gentle cow moos during gameplay
    if (allowAmbientAudio) {
      this.nextBellTimer -= dt;
      this.nextMooTimer -= dt;

      if (this.nextBellTimer <= 0) {
        soundBank.playCowbell();
        this.bellSwayTimer = 1.35;
        this.bellSwayPhase = 0;
        // Subtle gentle head shift on sitting cow when bell chimes
        if (this.patches[3]) {
          this.patches[3].mooBoost = Math.max(this.patches[3].mooBoost, 0.45);
        }
        this.nextBellTimer = 7.0 + Math.random() * 6.5;
        // Avoid moo firing right on top of the bell
        if (this.nextMooTimer < 2.4) this.nextMooTimer = 2.4 + Math.random() * 2.0;
      }

      if (this.nextMooTimer <= 0) {
        soundBank.playCowMoo();
        // Gently lift either the white cow's or sitting cow's head on moo
        const patchIdx = Math.random() < 0.55 ? 1 : 3;
        if (this.patches[patchIdx]) {
          this.patches[patchIdx].mooBoost = 1.0;
        }
        this.nextMooTimer = 11.5 + Math.random() * 8.5;
        if (this.nextBellTimer < 2.8) this.nextBellTimer = 2.8 + Math.random() * 2.0;
      }
    }

    this.render();
  }

  private triggerTailSwish(tail: CowTail, strength: number): void {
    tail.swishDuration = tail.isSitting ? 0.62 : 0.76;
    tail.swishTimer = tail.swishDuration;
    tail.swishStrength = strength;
    tail.shooTriggered = false;
    // Standing cow can swish either slightly left/outward or slightly across flank
    if (!tail.isSitting) {
      tail.swishDir = Math.random() < 0.7 ? -1 : 0.65;
    } else {
      tail.swishDir = Math.random() < 0.78 ? -1 : 0.55;
    }
  }

  private shooFliesNearCow(cowIndex: number): void {
    for (const f of this.flies) {
      if (f.cowIndex !== cowIndex) continue;
      f.fleeTimer = 1.2 + Math.random() * 0.7;
      // Dart upward and away from the swishing tail
      const dirX = cowIndex === 0 ? -0.6 - Math.random() * 0.5 : 0.5 + Math.random() * 0.6;
      f.vx = dirX * 72;
      f.vy = -52 - Math.random() * 36;
    }
  }

  private render(): void {
    const g = this.gfx;
    g.clear();

    // 1. Render animated watercolor/ink cow tails
    for (const tail of this.tails) {
      this.drawTail(g, tail);
    }

    // 2. Render subtle swaying brass cowbell on sitting cow's neck (world ~306, 562)
    if (this.bellSwayTimer > 0.02) {
      this.drawSwayingCowbell(g);
    }

    // 3. Render tiny buzzing flies
    for (const f of this.flies) {
      this.drawFly(g, f);
    }
  }

  private drawTail(g: Phaser.GameObjects.Graphics, tail: CowTail): void {
    const steps = 6;
    const pts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const dist = tail.length * t;
      // Progressive curve + tip whip lag
      const segAngle = tail.angle * (0.55 + 0.45 * t) + tail.tipLag * t * t;
      const x = tail.rootX + Math.sin(segAngle) * dist;
      const y = tail.rootY + Math.cos(segAngle) * dist;
      pts.push({ x, y });
    }

    // Soft ground shadow under sitting cow's tail
    if (tail.isSitting) {
      g.lineStyle(5.5, 0x7c552d, 0.24);
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y + 4);
      for (let i = 1; i < pts.length; i++) {
        g.lineTo(pts[i].x, pts[i].y + 4);
      }
      g.strokePath();
    }

    // Dark sepia ink outline of tail shaft (tapers slightly toward tip)
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      const outlineW = (tail.isSitting ? 4.8 : 5.2) * (1 - t * 0.34);
      g.lineStyle(outlineW, 0x24180f, 0.92);
      g.beginPath();
      g.moveTo(pts[i].x, pts[i].y);
      g.lineTo(pts[i + 1].x, pts[i + 1].y);
      g.strokePath();
    }

    // Warm cream/off-white watercolor inner tail shaft
    const shaftColor = tail.isSitting ? 0xefe3cb : 0xe3dac8;
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      const fillW = (tail.isSitting ? 2.4 : 2.6) * (1 - t * 0.38);
      g.lineStyle(fillW, shaftColor, 0.96);
      g.beginPath();
      g.moveTo(pts[i].x, pts[i].y);
      g.lineTo(pts[i + 1].x, pts[i + 1].y);
      g.strokePath();
    }

    // Dark tufted tail brush at the end (teardrop + wisps matching the ink illustration)
    const tip = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const dirAng = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const cos = Math.cos(dirAng);
    const sin = Math.sin(dirAng);
    const tuftLen = tail.isSitting ? 15 : 19;
    const tuftW = tail.isSitting ? 5.2 : 5.6;

    const p0x = tip.x - cos * 3;
    const p0y = tip.y - sin * 3;
    const midX = tip.x + cos * (tuftLen * 0.45);
    const midY = tip.y + sin * (tuftLen * 0.45);
    const endX = tip.x + cos * tuftLen;
    const endY = tip.y + sin * tuftLen;
    const perpX = -sin;
    const perpY = cos;

    g.fillStyle(0x2a211a, 0.94);
    g.beginPath();
    g.moveTo(p0x, p0y);
    g.lineTo(midX + perpX * tuftW, midY + perpY * tuftW);
    g.lineTo(endX, endY);
    g.lineTo(midX - perpX * tuftW, midY - perpY * tuftW);
    g.closePath();
    g.fillPath();

    // Subtle warmer sepia hair highlight inside the dark tuft
    g.lineStyle(1.4, 0x5c4a38, 0.65);
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.lineTo(endX - cos * 3, endY - sin * 3);
    g.strokePath();

    // Tiny wispy hairs at the tip
    g.lineStyle(1.2, 0x24180f, 0.85);
    g.beginPath();
    g.moveTo(endX - cos * 4 + perpX * 2, endY - sin * 4 + perpY * 2);
    g.lineTo(endX + cos * 3 + perpX * 3.5, endY + sin * 3 + perpY * 3.5);
    g.moveTo(endX - cos * 4 - perpX * 2, endY - sin * 4 - perpY * 2);
    g.lineTo(endX + cos * 2 - perpX * 2.5, endY + sin * 2 - perpY * 2.5);
    g.strokePath();
  }

  private drawSwayingCowbell(g: Phaser.GameObjects.Graphics): void {
    // Sitting cow's brass bell sits around world (306, 560)
    const pivotX = 306;
    const pivotY = 559;
    const damp = Math.min(1, this.bellSwayTimer / 1.35);
    const swing = Math.sin(this.bellSwayPhase) * 0.38 * damp;
    const bx = pivotX + Math.sin(swing) * 7.5;
    const by = pivotY + Math.cos(swing) * 7.5;

    // Subtle warm brass bell trapezoid/circle swinging on its rope
    g.fillStyle(0xc48b3b, 0.9 * damp);
    g.lineStyle(1.6, 0x26180d, 0.85 * damp);
    g.fillCircle(bx, by, 4.4);
    g.strokeCircle(bx, by, 4.4);

    // Tiny golden gleam + soft concentric chime arc while ringing
    g.fillStyle(0xffe79c, 0.8 * damp);
    g.fillCircle(bx - 1.2, by - 1.2, 1.3);

    if (damp > 0.35) {
      const ringR = 8 + (1 - damp) * 14;
      g.lineStyle(1.3, 0xfff0c2, (damp - 0.35) * 0.55);
      g.strokeCircle(bx, by, ringR);
    }
  }

  private drawFly(g: Phaser.GameObjects.Graphics, f: AmbientFly): void {
    const flutter = Math.sin(f.wingPhase) * 1.4;
    // Faint translucent wings
    g.fillStyle(0xf5f0e2, 0.48);
    g.fillEllipse(f.x - 1.5, f.y - 1.4 + flutter * 0.35, 3.2, 1.8);
    g.fillEllipse(f.x + 1.5, f.y - 1.4 - flutter * 0.35, 3.2, 1.8);
    // Tiny dark fly body
    g.fillStyle(0x1f1812, 0.88);
    g.fillCircle(f.x, f.y, 1.65);
  }

  public destroy(): void {
    this.patches = [];
    this.tails = [];
    this.flies = [];
    this.container.destroy(true);
  }
}
