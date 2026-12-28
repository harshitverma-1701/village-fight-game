import { FighterId, MoveDef, MoveId } from '../types';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;
export const GROUND_Y = 612;
export const STAGE_LEFT = 92;
export const STAGE_RIGHT = 1188;
export const GRAVITY = 2250;

export interface FighterSpec {
  id: FighterId;
  name: string;
  subtitle: string;
  maxHp: number;
  walkSpeed: number;
  jumpVel: number;
  weight: number;
  bodyWidth: number;
  standHeight: number;
  accentColor: number;
  accentHex: string;
  moves: Record<MoveId, MoveDef>;
}

export const FIGHTER_SPECS: Record<FighterId, FighterSpec> = {
  pradhan: {
    id: 'pradhan',
    name: 'PRADHAN JI',
    subtitle: 'Village Sarpanch • Bamboo Stick & Lauki',
    maxHp: 1000,
    walkSpeed: 330,
    jumpVel: -875,
    weight: 1.0,
    bodyWidth: 78,
    standHeight: 202,
    accentColor: 0xf4c430,
    accentHex: '#f4c430',
    moves: {
      hit: {
        id: 'hit',
        name: 'Bamboo Stick Whack',
        startup: 12,
        active: 7,
        recovery: 20,
        damage: 75,
        chipDamage: 12,
        knockbackX: 260,
        knockbackY: 0,
        hitstun: 18,
        blockstun: 12,
        hitstop: 5,
        superGain: 34,
        superCost: 0,
        moveVelX: 210,
        hitbox: { offsetX: 98, offsetY: -124, w: 124, h: 66 },
        sfx: 'whoosh_bamboo',
      },
      kick: {
        id: 'kick',
        name: 'Chappal Kick',
        startup: 11,
        active: 8,
        recovery: 19,
        damage: 90,
        chipDamage: 15,
        knockbackX: 350,
        knockbackY: -165,
        hitstun: 22,
        blockstun: 14,
        hitstop: 7,
        superGain: 38,
        superCost: 0,
        moveVelX: 160,
        hitbox: { offsetX: 92, offsetY: -96, w: 118, h: 74 },
        sfx: 'whoosh_heavy',
      },
      airAttack: {
        id: 'airAttack',
        name: 'Flying Bamboo Swat',
        startup: 7,
        active: 12,
        recovery: 10,
        damage: 72,
        chipDamage: 10,
        knockbackX: 240,
        knockbackY: 80,
        hitstun: 18,
        blockstun: 12,
        hitstop: 5,
        superGain: 30,
        superCost: 0,
        hitbox: { offsetX: 78, offsetY: -86, w: 110, h: 76 },
        sfx: 'whoosh_bamboo',
      },
      special: {
        id: 'special',
        name: 'LAUKI FENK',
        startup: 18,
        active: 8,
        recovery: 22,
        damage: 200, // 20% of 1000 maxHp
        chipDamage: 50, // quarter damage on block
        knockbackX: 410,
        knockbackY: -220,
        hitstun: 26,
        blockstun: 16,
        hitstop: 8,
        superGain: 0,
        superCost: 100,
        invulnFrames: 12,
        projectile: 'lauki',
        sfx: 'lauki_throw',
      },
    },
  },

  banrakas: {
    id: 'banrakas',
    name: 'BANRAKAS',
    subtitle: 'Village Instigator • Broom & Cooker',
    maxHp: 1000,
    walkSpeed: 315,
    jumpVel: -865,
    weight: 1.05,
    bodyWidth: 82,
    standHeight: 202,
    accentColor: 0xe87b2e,
    accentHex: '#f08936',
    moves: {
      hit: {
        id: 'hit',
        name: 'Broom Whack',
        startup: 13,
        active: 7,
        recovery: 21,
        damage: 80,
        chipDamage: 14,
        knockbackX: 280,
        knockbackY: 0,
        hitstun: 19,
        blockstun: 13,
        hitstop: 6,
        superGain: 34,
        superCost: 0,
        moveVelX: 220,
        hitbox: { offsetX: 102, offsetY: -124, w: 128, h: 66 },
        sfx: 'whoosh_broom',
      },
      kick: {
        id: 'kick',
        name: 'Slipper Punt',
        startup: 11,
        active: 8,
        recovery: 19,
        damage: 90,
        chipDamage: 15,
        knockbackX: 355,
        knockbackY: -170,
        hitstun: 22,
        blockstun: 14,
        hitstop: 7,
        superGain: 38,
        superCost: 0,
        moveVelX: 165,
        hitbox: { offsetX: 94, offsetY: -98, w: 120, h: 76 },
        sfx: 'whoosh_heavy',
      },
      airAttack: {
        id: 'airAttack',
        name: 'Aerial Broom Bonk',
        startup: 7,
        active: 12,
        recovery: 10,
        damage: 74,
        chipDamage: 10,
        knockbackX: 250,
        knockbackY: 85,
        hitstun: 18,
        blockstun: 12,
        hitstop: 5,
        superGain: 30,
        superCost: 0,
        hitbox: { offsetX: 80, offsetY: -86, w: 112, h: 76 },
        sfx: 'whoosh_broom',
      },
      special: {
        id: 'special',
        name: 'COOKER TANTRUM',
        startup: 24,
        active: 8,
        recovery: 24,
        damage: 200, // 20% of 1000 maxHp
        chipDamage: 50, // quarter damage on block
        knockbackX: 380,
        knockbackY: -150,
        hitstun: 60, // 1 second stun!
        blockstun: 16,
        hitstop: 9,
        superGain: 0,
        superCost: 100,
        invulnFrames: 12,
        projectile: 'cooker',
        sfx: 'cooker_whistle',
      },
    },
  },
};
