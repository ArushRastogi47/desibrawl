/** Maximum Josh super meter value. */
export const MAX_JOSH = 100;

/** All possible states a fighter can be in. */
export type FighterState =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'crouch'
  | 'dash'
  | 'punch'
  | 'kick'
  | 'sweep'
  | 'special'
  | 'block'
  | 'crouch_block'
  | 'hit'
  | 'ko';

/** Attack move identifiers. */
export type AttackType = 'punch' | 'kick' | 'sweep' | 'special';

/** Attack lifecycle phases. */
export type AttackPhase = 'startup' | 'active' | 'recovery';

/** Timing configuration (in milliseconds) for a single attack move. */
export interface AttackTiming {
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
}

/** Axis-aligned rectangle in world coordinates (top-left origin). */
export interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Combat balance parameters for an attack move. */
export interface AttackSpec {
  damage: number;
  blockedDamage: number;
  knockbackX: number;
  blockedKnockbackX: number;
  knockupY: number;
  hitstunMs: number;
  blockstunMs: number;
  hitstopMs: number;
  hitboxOffsetX: number;
  hitboxWidth: number;
  hitboxHeight: number;
  hitboxTopOffsetY: number;
  canHitCrouching: boolean;
}

/** Playable fighter identifiers. */
export type FighterId = 'raju' | 'shera' | 'meera' | 'chacha';

/** Selectable arena identifiers. */
export type ArenaId = 'bazaar' | 'rooftop';

/** Game mode selection. */
export type GameMode = '1p' | '2p';

/** CPU difficulty presets. */
export type Difficulty = 'easy' | 'normal' | 'hard';

/** Configuration chosen on the start screen and passed to Phaser. */
export interface MatchConfig {
  mode: GameMode;
  difficulty: Difficulty;
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  arena: ArenaId;
}

/** Which side of the arena the fighter starts on. */
export type FighterSide = 'player' | 'opponent';

/** Outcome of an attack landing on a defender. */
export interface CombatHitEvent {
  attackerSide: FighterSide;
  defenderSide: FighterSide;
  attackType: AttackType;
  damage: number;
  blocked: boolean;
  ko: boolean;
  comboCount: number;
  hitstopMs: number;
  impactX: number;
  impactY: number;
}

/** Round lifecycle states inside FightScene. */
export type RoundPhase =
  | 'intro'
  | 'active'
  | 'paused'
  | 'round_end'
  | 'gameover';

/** Outcome of a match from Player 1's perspective. */
export type RoundOutcome = 'win' | 'loss' | 'draw';

/** Payload emitted to React when a match finishes. */
export interface RoundResult {
  outcome: RoundOutcome;
  winnerLabel: string;
  reason: 'ko' | 'time';
  p1Name: string;
  p2Name: string;
  p1Rounds: number;
  p2Rounds: number;
  p1Hp: number;
  p2Hp: number;
  p1MaxCombo: number;
  p2MaxCombo: number;
  timeRemainingSec: number;
  mode: GameMode;
}

/** Typed callbacks bridging Phaser scenes back into React UI. */
export interface GameEventBridge {
  matchConfig: MatchConfig;
  onReturnToMenu: () => void;
  onGameOver: (result: RoundResult) => void;
  onPauseChange: (paused: boolean) => void;
  onRoundReset: () => void;
}

/** Snapshot of raw control intent for one frame (shared by P1, P2 & CPU). */
export interface InputSnapshot {
  left: boolean;
  right: boolean;
  jump: boolean;
  crouch: boolean;
  punch: boolean;
  kick: boolean;
  block: boolean;
  special: boolean;
  dashLeft: boolean;
  dashRight: boolean;
  pausePressed: boolean;
  restartPressed: boolean;
}
