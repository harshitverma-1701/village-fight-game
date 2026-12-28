import {
  Afterimage,
  CombatEvent,
  FighterEntity,
  FighterId,
  InputState,
  MoveDef,
  MoveId,
  ProjectileEntity,
  Rect,
  RoundPhase,
} from '../types';
import {
  FIGHTER_SPECS,
  GRAVITY,
  GROUND_Y,
  STAGE_LEFT,
  STAGE_RIGHT,
} from '../data/moves';

export function emptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    block: false,
    hit: false,
    kick: false,
    special: false,
  };
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class CombatEngine {
  fighters: [FighterEntity, FighterEntity];
  projectiles: ProjectileEntity[] = [];
  afterimages: Afterimage[] = [];
  events: CombatEvent[] = [];

  round = 1;
  roundPhase: RoundPhase = 'intro';
  phaseTimer = 105;
  roundTimer = 60.0;
  hitstopFrames = 0;
  superFlashFrames = 0;
  superFlashOwner: 0 | 1 | null = null;
  winnerIndex: 0 | 1 | -1 | null = null;
  matchWinner: string | null = null;
  score = 0;

  private nextProjId = 1;

  constructor() {
    this.fighters = [
      this.createFighter(0, 'pradhan', 360, 1),
      this.createFighter(1, 'banrakas', 920, -1),
    ];
  }

  private createFighter(
    index: 0 | 1,
    id: FighterId,
    x: number,
    facing: 1 | -1
  ): FighterEntity {
    const spec = FIGHTER_SPECS[id];
    return {
      index,
      id,
      name: spec.name,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      grounded: true,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      displayHp: spec.maxHp,
      superMeter: 100,
      maxSuper: 100,
      state: 'idle',
      stateFrame: 0,
      currentMove: null,
      moveHitConnected: false,
      stunFrames: 0,
      invulnFrames: 0,
      comboCount: 0,
      comboTimer: 0,
      flashFrames: 0,
      angryPortraitFrames: 0,
      roundsWon: 0,
      walkSpeed: spec.walkSpeed,
      jumpVel: spec.jumpVel,
      weight: spec.weight,
      bodyWidth: spec.bodyWidth,
      standHeight: spec.standHeight,
      prevInput: emptyInput(),
    };
  }

  resetMatch(): void {
    this.round = 1;
    this.matchWinner = null;
    this.score = 0;
    this.fighters[0].roundsWon = 0;
    this.fighters[1].roundsWon = 0;
    this.fighters[0].superMeter = this.fighters[0].maxSuper;
    this.fighters[1].superMeter = this.fighters[1].maxSuper;
    this.startRound(1);
  }

  resetTitleDemo(): void {
    this.round = 1;
    this.roundPhase = 'fighting';
    this.roundTimer = 60;
    this.hitstopFrames = 0;
    this.superFlashFrames = 0;
    this.projectiles = [];
    this.afterimages = [];
    this.events = [];
    this.resetFighterForRound(this.fighters[0], 400, 1);
    this.resetFighterForRound(this.fighters[1], 880, -1);
  }

  startRound(roundNum: number): void {
    this.round = roundNum;
    this.roundPhase = 'intro';
    this.phaseTimer = 105;
    this.roundTimer = 60.0;
    this.hitstopFrames = 0;
    this.superFlashFrames = 0;
    this.superFlashOwner = null;
    this.winnerIndex = null;
    this.projectiles = [];
    this.afterimages = [];
    this.resetFighterForRound(this.fighters[0], 360, 1);
    this.resetFighterForRound(this.fighters[1], 920, -1);
    this.events.push({ type: 'round_start', label: `ROUND ${roundNum}`, sfx: 'bell' });
  }

  private resetFighterForRound(f: FighterEntity, x: number, facing: 1 | -1): void {
    f.x = x;
    f.y = GROUND_Y;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.grounded = true;
    f.hp = f.maxHp;
    f.displayHp = f.maxHp;
    f.superMeter = f.maxSuper;
    f.state = 'idle';
    f.stateFrame = 0;
    f.currentMove = null;
    f.moveHitConnected = false;
    f.stunFrames = 0;
    f.invulnFrames = 0;
    f.comboCount = 0;
    f.comboTimer = 0;
    f.flashFrames = 0;
    f.angryPortraitFrames = 0;
    f.prevInput = emptyInput();
  }

  getMoveDef(f: FighterEntity, moveId: MoveId): MoveDef {
    return FIGHTER_SPECS[f.id].moves[moveId];
  }

  getPushbox(f: FighterEntity): Rect {
    const w = f.bodyWidth * 0.78;
    const h = f.standHeight * 0.85;
    return { x: f.x - w / 2, y: f.y - h, w, h };
  }

  getHurtbox(f: FighterEntity): Rect {
    if (f.state === 'knockdown' || f.state === 'defeat') {
      return { x: f.x - 68, y: f.y - 46, w: 136, h: 46 };
    }
    const w = f.bodyWidth;
    const h = f.standHeight;
    return {
      x: f.x - w / 2,
      y: f.y - h,
      w,
      h,
    };
  }

  getActiveHitbox(f: FighterEntity): Rect | null {
    if (f.state !== 'attack' || !f.currentMove) return null;
    const move = this.getMoveDef(f, f.currentMove);
    if (!move.hitbox) return null;
    if (f.stateFrame < move.startup || f.stateFrame >= move.startup + move.active) {
      return null;
    }
    const hb = move.hitbox;
    const cx = f.x + hb.offsetX * f.facing;
    return {
      x: cx - hb.w / 2,
      y: f.y + hb.offsetY - hb.h / 2,
      w: hb.w,
      h: hb.h,
    };
  }

  getProjectileBox(p: ProjectileEntity): Rect {
    return {
      x: p.x - p.w / 2,
      y: p.y - p.h / 2,
      w: p.w,
      h: p.h,
    };
  }

  /** Advance one deterministic 1/60s simulation tick. */
  step(inputs: [InputState, InputState]): CombatEvent[] {
    this.events = [];
    const dt = 1 / 60;

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= 0.07;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    for (const f of this.fighters) {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - 6.5);
      } else {
        f.displayHp = f.hp;
      }
      if (f.flashFrames > 0) f.flashFrames--;
      if (f.angryPortraitFrames > 0) f.angryPortraitFrames--;
    }

    if (this.superFlashFrames > 0) {
      this.superFlashFrames--;
      return this.events;
    }

    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      return this.events;
    }

    if (this.roundPhase === 'intro') {
      this.phaseTimer--;
      if (this.phaseTimer === 32) {
        this.events.push({ type: 'fight_go', label: 'FIGHT!', sfx: 'bell' });
      }
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'fighting';
      }
      this.updateFighterIdleOnly(this.fighters[0]);
      this.updateFighterIdleOnly(this.fighters[1]);
      return this.events;
    }

    if (this.roundPhase === 'ko') {
      this.phaseTimer--;
      if (this.phaseTimer % 2 === 0) {
        this.integratePhysics(this.fighters[0], dt);
        this.integratePhysics(this.fighters[1], dt);
      }
      if (this.phaseTimer <= 0) {
        this.finishRound();
      }
      return this.events;
    }

    if (this.roundPhase === 'round_over') {
      this.phaseTimer--;
      this.updateFighterIdleOnly(this.fighters[0]);
      this.updateFighterIdleOnly(this.fighters[1]);
      if (this.phaseTimer <= 0) {
        this.startRound(this.round + 1);
      }
      return this.events;
    }

    if (this.roundPhase === 'match_over') {
      this.updateFighterIdleOnly(this.fighters[0]);
      this.updateFighterIdleOnly(this.fighters[1]);
      return this.events;
    }

    // Active fighting phase
    this.roundTimer = Math.max(0, this.roundTimer - dt);
    if (this.roundTimer <= 0) {
      this.triggerTimeOver();
      return this.events;
    }

    // Fast passive SUPER bar refill (~6s full cooldown, even faster with hits/blocks)
    const passiveSuperPerTick = 16 * dt;
    for (const f of this.fighters) {
      if (f.superMeter < f.maxSuper) {
        f.superMeter = Math.min(f.maxSuper, f.superMeter + passiveSuperPerTick);
      }
    }

    this.updateFighter(this.fighters[0], this.fighters[1], inputs[0], dt);
    this.updateFighter(this.fighters[1], this.fighters[0], inputs[1], dt);

    this.resolvePushboxes();
    this.updateFacing();
    this.updateProjectiles(dt);

    this.checkMeleeHit(this.fighters[0], this.fighters[1], inputs[1]);
    this.checkMeleeHit(this.fighters[1], this.fighters[0], inputs[0]);
    this.checkProjectileHits(inputs);

    this.fighters[0].prevInput = { ...inputs[0] };
    this.fighters[1].prevInput = { ...inputs[1] };

    if (this.fighters[0].hp <= 0 || this.fighters[1].hp <= 0) {
      this.triggerKO();
    }

    return this.events;
  }

  private updateFighterIdleOnly(f: FighterEntity): void {
    f.stateFrame++;
    this.integratePhysics(f, 1 / 60);
  }

  private updateFacing(): void {
    const f0 = this.fighters[0];
    const f1 = this.fighters[1];
    const canTurn = (f: FighterEntity) =>
      f.grounded &&
      (f.state === 'idle' || f.state === 'walk' || f.state === 'block');

    if (Math.abs(f0.x - f1.x) > 8) {
      if (canTurn(f0)) f0.facing = f1.x >= f0.x ? 1 : -1;
      if (canTurn(f1)) f1.facing = f0.x >= f1.x ? 1 : -1;
    }
  }

  private isPressed(cur: InputState, prev: InputState, key: keyof InputState): boolean {
    return cur[key] && !prev[key];
  }

  private isHoldingBack(f: FighterEntity, inp: InputState): boolean {
    return (f.facing === 1 && inp.left) || (f.facing === -1 && inp.right);
  }

  private updateFighter(
    f: FighterEntity,
    opp: FighterEntity,
    inp: InputState,
    dt: number
  ): void {
    f.stateFrame++;
    if (f.invulnFrames > 0) f.invulnFrames--;
    if (f.comboTimer > 0) {
      f.comboTimer--;
      if (f.comboTimer === 0) f.comboCount = 0;
    }

    // Stunned / hitstun / blockstun
    if (f.state === 'hitstun' || f.state === 'blockstun' || f.state === 'stunned') {
      f.stunFrames--;
      if (f.grounded) f.vx *= 0.84;
      this.integratePhysics(f, dt);
      if (f.stunFrames <= 0) {
        f.state = f.grounded ? 'idle' : 'jump';
        f.stateFrame = 0;
      }
      return;
    }

    if (f.state === 'knockdown') {
      if (f.grounded) f.vx *= 0.82;
      this.integratePhysics(f, dt);
      if (f.grounded && f.stateFrame > 38) {
        f.state = 'wakeup';
        f.stateFrame = 0;
        f.invulnFrames = 16;
      }
      return;
    }

    if (f.state === 'wakeup') {
      f.vx *= 0.75;
      this.integratePhysics(f, dt);
      if (f.stateFrame >= 16) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      return;
    }

    // Active attack
    if (f.state === 'attack' && f.currentMove) {
      const move = this.getMoveDef(f, f.currentMove);
      const totalFrames = move.startup + move.active + move.recovery;

      // Forward lunge during active frames
      if (
        move.moveVelX &&
        f.stateFrame >= move.startup &&
        f.stateFrame < move.startup + move.active
      ) {
        f.vx = move.moveVelX * f.facing;
      } else if (f.grounded) {
        f.vx *= 0.8;
      }

      // Spawn projectile when startup finishes
      if (f.stateFrame === move.startup) {
        if (move.projectile) {
          this.spawnProjectile(f, move);
        }
      }

      // Stumble clumsily forward after missing a melee swing!
      if (
        f.stateFrame === move.startup + move.active &&
        !f.moveHitConnected &&
        (f.currentMove === 'hit' || f.currentMove === 'kick') &&
        f.grounded
      ) {
        f.vx = 185 * f.facing;
        this.events.push({
          type: 'stumble',
          x: f.x,
          y: GROUND_Y,
          sfx: 'stumble',
        });
      }

      this.integratePhysics(f, dt);

      // Landing cancels air attack cleanly
      if (f.currentMove === 'airAttack' && f.grounded) {
        f.state = 'idle';
        f.currentMove = null;
        f.stateFrame = 0;
        f.vx *= 0.4;
        return;
      }

      if (f.stateFrame >= totalFrames) {
        f.state = f.grounded ? 'idle' : 'jump';
        f.currentMove = null;
        f.stateFrame = 0;
      }
      return;
    }

    // Check attack triggers (edge-triggered)
    const triggeredMove = this.checkMoveTrigger(f, inp);
    if (triggeredMove) {
      this.startMove(f, triggeredMove);
      this.integratePhysics(f, dt);
      return;
    }

    // Airborne movement
    if (!f.grounded) {
      this.integratePhysics(f, dt);
      return;
    }

    // Explicit block key (S for P1, Down for P2)
    if (inp.block) {
      f.state = 'block';
      f.vx *= 0.7;
      this.integratePhysics(f, dt);
      return;
    }

    // Jump (W for P1, Up for P2)
    if (inp.up) {
      f.grounded = false;
      f.vy = f.jumpVel;
      if (inp.left && !inp.right) f.vx = -f.walkSpeed * 0.95;
      else if (inp.right && !inp.left) f.vx = f.walkSpeed * 0.95;
      else f.vx = 0;
      f.state = 'jump';
      f.stateFrame = 0;
      this.events.push({ type: 'jump', x: f.x, y: GROUND_Y, sfx: 'jump' });
      this.integratePhysics(f, dt);
      return;
    }

    // Walk left / right (or guard if holding back against active threat)
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir !== 0) {
      const oppThreat =
        (opp.state === 'attack' && Math.abs(opp.x - f.x) < 320) ||
        this.projectiles.some((p) => p.ownerIndex !== f.index);
      if (this.isHoldingBack(f, inp) && oppThreat) {
        f.state = 'block';
        f.vx = dir * f.walkSpeed * 0.25;
      } else {
        f.state = 'walk';
        // Smooth normal walk with a slight jaunty comic cadence
        const wobble = 0.93 + 0.14 * Math.abs(Math.sin(f.stateFrame * 0.22));
        f.vx = dir * f.walkSpeed * wobble * (dir === f.facing ? 1.0 : 0.84);
        if (f.stateFrame % 16 === 0) {
          this.events.push({ type: 'walk_dust', x: f.x - dir * 18, y: GROUND_Y });
        }
      }
    } else {
      f.state = 'idle';
      f.vx *= 0.65;
      if (Math.abs(f.vx) < 8) f.vx = 0;
    }

    this.integratePhysics(f, dt);
  }

  private checkMoveTrigger(f: FighterEntity, inp: InputState): MoveId | null {
    const prev = f.prevInput;

    // Special (ONLY when SUPER bar is full, grounded)
    if (f.grounded && this.isPressed(inp, prev, 'special') && f.superMeter >= f.maxSuper) {
      return 'special';
    }

    // Air attack
    if (!f.grounded) {
      if (this.isPressed(inp, prev, 'hit') || this.isPressed(inp, prev, 'kick')) {
        return 'airAttack';
      }
      return null;
    }

    // Grounded normals
    if (this.isPressed(inp, prev, 'kick')) return 'kick';
    if (this.isPressed(inp, prev, 'hit')) return 'hit';

    return null;
  }

  private startMove(f: FighterEntity, moveId: MoveId): void {
    const move = this.getMoveDef(f, moveId);
    f.state = 'attack';
    f.currentMove = moveId;
    f.stateFrame = 0;
    f.moveHitConnected = false;
    if (move.invulnFrames) f.invulnFrames = move.invulnFrames;

    if (move.superCost > 0) {
      f.superMeter = Math.max(0, f.superMeter - move.superCost);
      this.superFlashFrames = 22;
      this.superFlashOwner = f.index;

      // Both specials open & close the Panchayat door with a funny creak!
      this.events.push({
        type: 'panchayat_door',
        sfx: 'door_creak',
      });

      this.events.push({
        type: 'super_flash',
        x: f.x,
        y: f.y - 120,
        attackerIndex: f.index,
        label: move.name,
        sfx: 'super',
        shake: 8,
      });
    } else {
      this.events.push({
        type: 'whiff',
        x: f.x + 50 * f.facing,
        y: f.y - 110,
        sfx: move.sfx,
      });
    }
  }

  private spawnProjectile(f: FighterEntity, move: MoveDef): void {
    if (!move.projectile) return;

    if (move.projectile === 'lauki') {
      // Pradhan Ji's Lauki Fenk — parabolic arc throw!
      this.events.push({ type: 'whiff', sfx: 'lauki_throw' });
      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        kind: 'lauki',
        x: f.x + 48 * f.facing,
        y: f.y - 165,
        vx: 585 * f.facing,
        vy: -430,
        gravity: 1120,
        rotation: 0,
        rotSpeed: 0.22 * f.facing,
        facing: f.facing,
        w: 58,
        h: 58,
        damage: move.damage,
        chipDamage: move.chipDamage,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        hitstop: move.hitstop,
        stunOnHit: 0,
        life: 140,
        maxLife: 140,
        age: 0,
        hasHit: false,
      });
    } else if (move.projectile === 'cooker') {
      // Banrakas's Cooker Tantrum — whistling pressure cooker!
      this.events.push({ type: 'cooker_whistle', x: f.x + 56 * f.facing, y: f.y - 135, sfx: 'cooker_whistle' });
      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        kind: 'cooker',
        x: f.x + 56 * f.facing,
        y: f.y - 135,
        vx: 620 * f.facing,
        vy: -175,
        gravity: 430,
        rotation: 0,
        rotSpeed: 0.14 * f.facing,
        facing: f.facing,
        w: 64,
        h: 54,
        damage: move.damage,
        chipDamage: move.chipDamage,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        hitstop: move.hitstop,
        stunOnHit: 60, // 1 full second stun!
        life: 140,
        maxLife: 140,
        age: 0,
        hasHit: false,
      });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age++;
      p.life--;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotSpeed;

      // Pressure cooker whistles in flight!
      if (p.kind === 'cooker' && p.age % 16 === 0) {
        this.events.push({
          type: 'cooker_whistle',
          x: p.x,
          y: p.y - 20,
          sfx: 'cooker_whistle',
        });
      }

      // Ground impact splat / steam burst
      if (p.y >= GROUND_Y - 14) {
        if (p.kind === 'lauki') {
          this.events.push({
            type: 'lauki_splat',
            x: p.x,
            y: GROUND_Y - 12,
            sfx: 'lauki_splat',
            shake: 5,
          });
        } else {
          this.events.push({
            type: 'cooker_burst',
            x: p.x,
            y: GROUND_Y - 18,
            sfx: 'steam_burst',
            shake: 9,
          });
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || p.x < STAGE_LEFT - 120 || p.x > STAGE_RIGHT + 120) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private integratePhysics(f: FighterEntity, dt: number): void {
    const wasGrounded = f.grounded;
    f.x += f.vx * dt;
    if (!f.grounded) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.grounded = true;
        if (!wasGrounded) {
          this.events.push({ type: 'land', x: f.x, y: GROUND_Y, sfx: 'land' });
          if (f.state === 'jump') {
            f.state = 'idle';
            f.stateFrame = 0;
            f.vx *= 0.35;
          }
        }
      }
    }
    if (f.x < STAGE_LEFT) {
      f.x = STAGE_LEFT;
      if (f.vx < 0) f.vx = 0;
    } else if (f.x > STAGE_RIGHT) {
      f.x = STAGE_RIGHT;
      if (f.vx > 0) f.vx = 0;
    }
  }

  private resolvePushboxes(): void {
    const f0 = this.fighters[0];
    const f1 = this.fighters[1];
    const b0 = this.getPushbox(f0);
    const b1 = this.getPushbox(f1);
    if (!rectsOverlap(b0, b1)) return;

    const overlapX = Math.min(b0.x + b0.w, b1.x + b1.w) - Math.max(b0.x, b1.x);
    if (overlapX <= 0) return;

    const push = overlapX * 0.52;
    if (f0.x <= f1.x) {
      f0.x = Math.max(STAGE_LEFT, f0.x - push);
      f1.x = Math.min(STAGE_RIGHT, f1.x + push);
    } else {
      f0.x = Math.min(STAGE_RIGHT, f0.x + push);
      f1.x = Math.max(STAGE_LEFT, f1.x - push);
    }
  }

  private canBlockAttack(defender: FighterEntity, defInput: InputState): boolean {
    if (!defender.grounded) return false;
    if (
      defender.state === 'attack' ||
      defender.state === 'hitstun' ||
      defender.state === 'stunned' ||
      defender.state === 'knockdown' ||
      defender.state === 'wakeup'
    ) {
      return false;
    }
    return defInput.block || this.isHoldingBack(defender, defInput);
  }

  private checkMeleeHit(
    attacker: FighterEntity,
    defender: FighterEntity,
    defInput: InputState
  ): void {
    if (attacker.moveHitConnected) return;
    if (defender.invulnFrames > 0 || defender.state === 'knockdown') return;

    const hitbox = this.getActiveHitbox(attacker);
    if (!hitbox) return;
    const hurtbox = this.getHurtbox(defender);
    if (!rectsOverlap(hitbox, hurtbox)) return;

    attacker.moveHitConnected = true;
    const move = this.getMoveDef(attacker, attacker.currentMove!);
    const contactX =
      (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
    const contactY =
      (Math.max(hitbox.y, hurtbox.y) + Math.min(hitbox.y + hitbox.h, hurtbox.y + hurtbox.h)) / 2;

    this.applyImpact(attacker, defender, defInput, {
      damage: move.damage,
      chipDamage: move.chipDamage,
      knockbackX: move.knockbackX,
      knockbackY: move.knockbackY,
      hitstun: move.hitstun,
      blockstun: move.blockstun,
      hitstop: move.hitstop,
      superGain: move.superGain,
      knockdown: !!move.knockdown,
      heavy: move.damage >= 85,
      contactX,
      contactY,
      dir: attacker.facing,
      projectileKind: null,
      stunOnHit: 0,
    });
  }

  private checkProjectileHits(inputs: [InputState, InputState]): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.hasHit) continue;
      const attacker = this.fighters[p.ownerIndex];
      const defIdx = (1 - p.ownerIndex) as 0 | 1;
      const defender = this.fighters[defIdx];
      if (defender.invulnFrames > 0 || defender.state === 'knockdown') continue;

      const pBox = this.getProjectileBox(p);
      const hurtbox = this.getHurtbox(defender);
      if (!rectsOverlap(pBox, hurtbox)) continue;

      p.hasHit = true;
      const contactX = p.x;
      const contactY = Math.min(p.y, defender.y - 80);

      // Visual splat / steam burst on impact
      if (p.kind === 'lauki') {
        this.events.push({
          type: 'lauki_splat',
          x: contactX,
          y: contactY,
          sfx: 'lauki_splat',
          shake: 10,
        });
      } else {
        this.events.push({
          type: 'cooker_burst',
          x: contactX,
          y: contactY,
          sfx: 'steam_burst',
          shake: 12,
        });
      }

      this.applyImpact(attacker, defender, inputs[defIdx], {
        damage: p.damage,
        chipDamage: p.chipDamage,
        knockbackX: p.knockbackX,
        knockbackY: p.knockbackY,
        hitstun: p.hitstun,
        blockstun: p.blockstun,
        hitstop: p.hitstop,
        superGain: 0,
        knockdown: false,
        heavy: true,
        contactX,
        contactY,
        dir: p.facing,
        projectileKind: p.kind,
        stunOnHit: p.stunOnHit,
      });

      this.projectiles.splice(i, 1);
    }
  }

  private applyImpact(
    attacker: FighterEntity,
    defender: FighterEntity,
    defInput: InputState,
    hit: {
      damage: number;
      chipDamage: number;
      knockbackX: number;
      knockbackY: number;
      hitstun: number;
      blockstun: number;
      hitstop: number;
      superGain: number;
      knockdown: boolean;
      heavy: boolean;
      contactX: number;
      contactY: number;
      dir: 1 | -1;
      projectileKind: 'lauki' | 'cooker' | null;
      stunOnHit: number;
    }
  ): void {
    // Blocked! (Specials deal quarter damage = 50 on block, no stun, no voice line)
    if (this.canBlockAttack(defender, defInput)) {
      defender.hp = Math.max(1, defender.hp - hit.chipDamage);
      defender.state = 'blockstun';
      defender.stateFrame = 0;
      defender.stunFrames = hit.blockstun;
      defender.vx = (hit.knockbackX * 0.52 * hit.dir) / defender.weight;
      defender.superMeter = Math.min(defender.maxSuper, defender.superMeter + 18);
      attacker.superMeter = Math.min(
        attacker.maxSuper,
        attacker.superMeter + Math.round(hit.superGain * 0.65)
      );
      this.hitstopFrames = Math.max(3, Math.floor(hit.hitstop * 0.65));

      if (defender.x <= STAGE_LEFT + 14 || defender.x >= STAGE_RIGHT - 14) {
        attacker.vx = -hit.knockbackX * 0.45 * hit.dir;
      }

      this.events.push({
        type: 'block',
        x: hit.contactX,
        y: hit.contactY,
        defenderIndex: defender.index,
        label: 'BLOCK!',
        sfx: 'block',
        shake: 3,
      });
      return;
    }

    // Clean hit! (Specials deal exact 20% = 200 damage unscaled)
    const comboScale = hit.projectileKind ? 1.0 : Math.max(0.65, 1 - attacker.comboCount * 0.08);
    const finalDamage = Math.round(hit.damage * comboScale);
    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.flashFrames = 8;
    defender.angryPortraitFrames = 48;
    defender.currentMove = null;

    attacker.comboCount++;
    attacker.comboTimer = 54;
    if (attacker.index === 0) {
      this.score += finalDamage * attacker.comboCount;
    }

    // SUPER bar fills rapidly by hitting and getting hit!
    if (hit.superGain > 0) {
      attacker.superMeter = Math.min(attacker.maxSuper, attacker.superMeter + hit.superGain);
      defender.superMeter = Math.min(
        defender.maxSuper,
        defender.superMeter + Math.round(hit.superGain * 0.9)
      );
    } else {
      // Getting hit by a special still charges defender's super meter rapidly!
      defender.superMeter = Math.min(defender.maxSuper, defender.superMeter + 36);
    }

    this.hitstopFrames = hit.hitstop;

    if (hit.knockdown || defender.hp <= 0) {
      defender.state = 'knockdown';
      defender.stateFrame = 0;
      defender.vx = (hit.knockbackX * hit.dir) / defender.weight;
      defender.vy = Math.min(-230, hit.knockbackY);
      defender.grounded = false;
    } else if (hit.stunOnHit > 0) {
      // Cooker Tantrum stuns for 1 full second (60 frames)!
      defender.state = 'stunned';
      defender.stateFrame = 0;
      defender.stunFrames = hit.stunOnHit;
      defender.vx = (hit.knockbackX * 0.7 * hit.dir) / defender.weight;
    } else {
      defender.state = 'hitstun';
      defender.stateFrame = 0;
      defender.stunFrames = hit.hitstun;
      defender.vx = (hit.knockbackX * hit.dir) / defender.weight;
      if (hit.knockbackY < -60) {
        defender.vy = hit.knockbackY;
        defender.grounded = false;
      }
    }

    if (defender.x <= STAGE_LEFT + 16 || defender.x >= STAGE_RIGHT - 16) {
      attacker.vx = -hit.knockbackX * 0.35 * hit.dir;
    }

    // Special hit voice lines:
    // - Cooker Tantrum hits Pradhan Ji: Banrakas makes NO sound; Pradhan Ji shouts "Aee sasur!!"
    // - Lauki Fenk hits Banrakas: Banrakas cries "aah..dekh raha hai Binod"
    if (hit.projectileKind === 'cooker' && defender.id === 'pradhan') {
      this.events.push({
        type: 'speech_bubble',
        speakerIndex: defender.index,
        voiceKey: 'sasur',
      });
    } else if (hit.projectileKind === 'lauki' && defender.id === 'banrakas') {
      this.events.push({
        type: 'speech_bubble',
        speakerIndex: defender.index,
        voiceKey: 'dekh_hit',
      });
    }

    this.events.push({
      type: 'hit',
      x: hit.contactX,
      y: hit.contactY,
      heavy: hit.heavy,
      attackerIndex: attacker.index,
      defenderIndex: defender.index,
      damage: finalDamage,
      label:
        hit.projectileKind === 'lauki'
          ? 'SPLAT!'
          : hit.projectileKind === 'cooker'
          ? 'STUNNED!'
          : hit.heavy
          ? 'DHADHAM!'
          : 'THWACK!',
      sfx: hit.projectileKind ? undefined : hit.heavy ? 'hit_heavy' : 'hit_light',
      shake: hit.heavy ? 10 : 5,
    });
  }

  private triggerKO(): void {
    this.roundPhase = 'ko';
    this.phaseTimer = 95;
    this.hitstopFrames = 14;

    const p0Dead = this.fighters[0].hp <= 0;
    const p1Dead = this.fighters[1].hp <= 0;
    if (p0Dead && p1Dead) {
      this.winnerIndex = -1;
      this.events.push({ type: 'ko', label: 'DOUBLE K.O.!', sfx: 'ko', shake: 15 });
    } else if (p1Dead) {
      this.winnerIndex = 0;
      this.score += 1000;
      this.events.push({ type: 'ko', label: 'K.O.!', sfx: 'ko', shake: 15 });
    } else {
      this.winnerIndex = 1;
      this.events.push({ type: 'ko', label: 'K.O.!', sfx: 'ko', shake: 15 });
    }
  }

  private triggerTimeOver(): void {
    this.roundPhase = 'ko';
    this.phaseTimer = 90;
    const pct0 = this.fighters[0].hp / this.fighters[0].maxHp;
    const pct1 = this.fighters[1].hp / this.fighters[1].maxHp;
    if (Math.abs(pct0 - pct1) < 0.001) {
      this.winnerIndex = -1;
    } else {
      this.winnerIndex = pct0 > pct1 ? 0 : 1;
    }
    this.events.push({ type: 'time_over', label: 'TIME OVER!', sfx: 'bell', shake: 6 });
  }

  private finishRound(): void {
    if (this.winnerIndex === 0) {
      this.fighters[0].roundsWon++;
      this.fighters[0].state = 'victory';
      this.fighters[1].state = 'defeat';
    } else if (this.winnerIndex === 1) {
      this.fighters[1].roundsWon++;
      this.fighters[1].state = 'victory';
      this.fighters[0].state = 'defeat';
    } else {
      if (this.fighters[0].roundsWon < 1) this.fighters[0].roundsWon++;
      if (this.fighters[1].roundsWon < 1) this.fighters[1].roundsWon++;
    }

    if (this.fighters[0].roundsWon >= 2 || this.fighters[1].roundsWon >= 2) {
      this.roundPhase = 'match_over';
      this.matchWinner =
        this.fighters[0].roundsWon >= 2 ? this.fighters[0].name : this.fighters[1].name;
      this.events.push({
        type: 'match_over',
        label: `${this.matchWinner} WINS!`,
        sfx: 'bell',
      });
    } else {
      this.roundPhase = 'round_over';
      this.phaseTimer = 95;
    }
  }
}
