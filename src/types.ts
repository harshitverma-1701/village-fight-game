export type FighterId = 'pradhan' | 'banrakas';

export type GameMode = '1p' | '2p';

export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type RoundPhase = 'intro' | 'fighting' | 'ko' | 'round_over' | 'match_over';

export type FighterState =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'block'
  | 'attack'
  | 'hitstun'
  | 'blockstun'
  | 'stunned'
  | 'knockdown'
  | 'wakeup'
  | 'victory'
  | 'defeat';

export type MoveId = 'hit' | 'kick' | 'airAttack' | 'special';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MoveDef {
  id: MoveId;
  name: string;
  startup: number;      // frames of wind-up
  active: number;       // frames of active strike
  recovery: number;     // frames of follow-through / stumble
  damage: number;
  chipDamage: number;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  superGain: number;
  superCost: number;
  knockdown?: boolean;
  invulnFrames?: number;
  moveVelX?: number;    // forward lunge during active frames
  hitbox?: {
    offsetX: number;
    offsetY: number;    // upward from feet (negative = higher)
    w: number;
    h: number;
  };
  projectile?: 'lauki' | 'cooker';
  sfx: string;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  block: boolean;
  hit: boolean;
  kick: boolean;
  special: boolean;
}

export interface ProjectileEntity {
  id: number;
  ownerIndex: 0 | 1;
  kind: 'lauki' | 'cooker';
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  rotation: number;
  rotSpeed: number;
  facing: 1 | -1;
  w: number;
  h: number;
  damage: number;
  chipDamage: number;
  knockbackX: number;
  knockbackY: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  stunOnHit: number;    // extra stun frames (60 = 1s for Cooker Tantrum)
  life: number;
  maxLife: number;
  age: number;
  hasHit: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  fighterId: FighterId;
  alpha: number;
  tint: number;
}

export interface FighterEntity {
  index: 0 | 1;
  id: FighterId;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  hp: number;
  maxHp: number;
  displayHp: number; // trailing yellow damage bar
  superMeter: number;
  maxSuper: number;
  state: FighterState;
  stateFrame: number;
  currentMove: MoveId | null;
  moveHitConnected: boolean;
  stunFrames: number;
  invulnFrames: number;
  comboCount: number;
  comboTimer: number;
  flashFrames: number;
  angryPortraitFrames: number;
  roundsWon: number;
  walkSpeed: number;
  jumpVel: number;
  weight: number;
  bodyWidth: number;
  standHeight: number;
  prevInput: InputState;
}

export interface CombatEvent {
  type:
    | 'hit'
    | 'block'
    | 'whiff'
    | 'stumble'
    | 'walk_dust'
    | 'super_flash'
    | 'panchayat_door'
    | 'speech_bubble'
    | 'lauki_splat'
    | 'cooker_whistle'
    | 'cooker_burst'
    | 'jump'
    | 'land'
    | 'round_start'
    | 'fight_go'
    | 'ko'
    | 'time_over'
    | 'match_over';
  x?: number;
  y?: number;
  heavy?: boolean;
  attackerIndex?: 0 | 1;
  defenderIndex?: 0 | 1;
  speakerIndex?: 0 | 1;
  speechText?: string;
  voiceKey?: 'sasur' | 'dekh' | 'dekh_hit';
  damage?: number;
  label?: string;
  sfx?: string;
  shake?: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    mode: GameMode;
    round: number;
    roundPhase: RoundPhase;
    timer: number;
    score: number;
    lives: number;
    showHitboxes: boolean;
    muted: boolean;
    player: {
      x: number;
      y: number;
      hp: number;
      superMeter: number;
      state: FighterState;
      roundsWon: number;
    };
    opponent: {
      x: number;
      y: number;
      hp: number;
      superMeter: number;
      state: FighterState;
      roundsWon: number;
    };
    winner: string | null;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startMatch(mode?: GameMode): void;
  toggleHitboxes(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
