import { FighterEntity, InputState, ProjectileEntity } from '../types';
import { emptyInput } from '../combat/CombatEngine';

export class FighterAI {
  private decisionTimer = 0;
  private holdAction: 'approach' | 'retreat' | 'idle' | 'block' = 'idle';
  private reactionCooldown = 0;

  reset(): void {
    this.decisionTimer = 10;
    this.holdAction = 'idle';
    this.reactionCooldown = 0;
  }

  decide(
    me: FighterEntity,
    opp: FighterEntity,
    projectiles: ProjectileEntity[]
  ): InputState {
    const inp = emptyInput();
    const dx = opp.x - me.x;
    const dist = Math.abs(dx);
    const towardLeft = dx < 0;

    if (this.reactionCooldown > 0) this.reactionCooldown--;

    // 1. Defensive reaction to incoming lauki or pressure cooker
    const threatProj = projectiles.find(
      (p) =>
        p.ownerIndex !== me.index &&
        Math.abs(p.x - me.x) < 280 &&
        Math.sign(p.vx) === Math.sign(me.x - p.x)
    );
    if (threatProj && me.grounded && this.reactionCooldown === 0) {
      const r = Math.random();
      if (r < 0.42) {
        inp.up = true;
        if (towardLeft) inp.left = true;
        else inp.right = true;
        this.reactionCooldown = 28;
        return inp;
      } else if (r < 0.78) {
        inp.block = true;
        this.holdAction = 'block';
        this.decisionTimer = 18;
        this.reactionCooldown = 20;
        return inp;
      }
    }

    // 2. Defensive reaction when opponent is actively swinging close by
    if (opp.state === 'attack' && dist < 200 && me.grounded && this.reactionCooldown === 0) {
      if (Math.random() < 0.45) {
        inp.block = true;
        this.holdAction = 'block';
        this.decisionTimer = 16;
        this.reactionCooldown = 24;
        return inp;
      }
    }

    // 3. Re-evaluate tactical plan periodically
    this.decisionTimer--;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = 14 + Math.floor(Math.random() * 18);

      // Unleash special when SUPER bar is full!
      if (me.superMeter >= me.maxSuper && dist > 150 && dist < 680 && me.grounded && Math.random() < 0.58) {
        inp.special = true;
        return inp;
      }

      if (dist < 165) {
        const r = Math.random();
        if (r < 0.42) {
          inp.hit = true;
        } else if (r < 0.74) {
          inp.kick = true;
        } else if (r < 0.88) {
          this.holdAction = 'block';
        } else {
          this.holdAction = 'retreat';
        }
      } else if (dist < 340) {
        const r = Math.random();
        if (r < 0.56) {
          this.holdAction = 'approach';
        } else if (r < 0.72) {
          inp.hit = true;
        } else if (r < 0.86) {
          inp.up = true;
          if (towardLeft) inp.left = true;
          else inp.right = true;
        } else {
          this.holdAction = 'retreat';
        }
      } else {
        const r = Math.random();
        if (r < 0.78) {
          this.holdAction = 'approach';
        } else {
          this.holdAction = 'idle';
        }
      }
    }

    // Air attack if jumping close to opponent
    if (!me.grounded && dist < 175 && me.vy > -120 && Math.random() < 0.22) {
      inp.hit = true;
    }

    // Execute sustained movement/guard action
    if (this.holdAction === 'approach') {
      if (towardLeft) inp.left = true;
      else inp.right = true;
    } else if (this.holdAction === 'retreat') {
      if (towardLeft) inp.right = true;
      else inp.left = true;
    } else if (this.holdAction === 'block') {
      inp.block = true;
    }

    return inp;
  }
}
