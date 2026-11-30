import type { Fighter } from '../entities/Fighter';
import { Difficulty, InputSnapshot, MAX_JOSH } from '../types';

export interface CpuDifficultyConfig {
  reactionIntervalMs: number;
  approachRangePx: number;
  minComfortRangePx: number;
  punchRangePx: number;
  kickRangePx: number;
  specialRangePx: number;
  threatRangePx: number;
  attackCooldownMs: number;
  aggression: number;
  blockProbability: number;
  blockDurationMs: number;
  comboProbability: number;
  sweepProbability: number;
  specialProbability: number;
  retreatProbability: number;
}

export const CPU_DIFFICULTY_CONFIGS: Record<Difficulty, CpuDifficultyConfig> = {
  easy: {
    reactionIntervalMs: 260,
    approachRangePx: 94,
    minComfortRangePx: 66,
    punchRangePx: 84,
    kickRangePx: 96,
    specialRangePx: 112,
    threatRangePx: 120,
    attackCooldownMs: 950,
    aggression: 0.45,
    blockProbability: 0.22,
    blockDurationMs: 320,
    comboProbability: 0.15,
    sweepProbability: 0.12,
    specialProbability: 0.35,
    retreatProbability: 0.22,
  },
  normal: {
    reactionIntervalMs: 180,
    approachRangePx: 92,
    minComfortRangePx: 68,
    punchRangePx: 86,
    kickRangePx: 98,
    specialRangePx: 118,
    threatRangePx: 124,
    attackCooldownMs: 650,
    aggression: 0.65,
    blockProbability: 0.42,
    blockDurationMs: 360,
    comboProbability: 0.45,
    sweepProbability: 0.25,
    specialProbability: 0.65,
    retreatProbability: 0.16,
  },
  hard: {
    reactionIntervalMs: 120,
    approachRangePx: 90,
    minComfortRangePx: 68,
    punchRangePx: 88,
    kickRangePx: 102,
    specialRangePx: 126,
    threatRangePx: 132,
    attackCooldownMs: 420,
    aggression: 0.85,
    blockProbability: 0.65,
    blockDurationMs: 380,
    comboProbability: 0.72,
    sweepProbability: 0.34,
    specialProbability: 0.9,
    retreatProbability: 0.1,
  },
};

export const CPU_CONFIG = CPU_DIFFICULTY_CONFIGS.normal;

type MoveIntent = 'left' | 'right' | 'stay';

const EMPTY_SNAPSHOT: InputSnapshot = {
  left: false,
  right: false,
  jump: false,
  crouch: false,
  punch: false,
  kick: false,
  block: false,
  special: false,
  dashLeft: false,
  dashRight: false,
  pausePressed: false,
  restartPressed: false,
};

/**
 * Deterministic rule-based CPU controller supporting Easy, Normal, and Hard
 * difficulty presets, combo follow-ups, low sweeps, specials, and reactive blocking.
 */
export class CpuController {
  private readonly _rng: () => number;
  private readonly _cfg: CpuDifficultyConfig;
  private _decisionTimer = 0;
  private _attackCooldownTimer = 450;
  private _blockTimer = 0;
  private _blockCrouched = false;
  private _sweepLatch = false;
  private _moveIntent: MoveIntent = 'stay';
  private _lastObservedPlayerAttackId = 0;
  private _lastComboFollowupAttackId = 0;

  constructor(
    difficultyOrRng: Difficulty | (() => number) = 'normal',
    rng: () => number = Math.random,
  ) {
    if (typeof difficultyOrRng === 'function') {
      this._cfg = CPU_DIFFICULTY_CONFIGS.normal;
      this._rng = difficultyOrRng;
    } else {
      this._cfg = CPU_DIFFICULTY_CONFIGS[difficultyOrRng];
      this._rng = rng;
    }
  }

  reset(): void {
    this._decisionTimer = 0;
    this._attackCooldownTimer = 450;
    this._blockTimer = 0;
    this._blockCrouched = false;
    this._sweepLatch = false;
    this._moveIntent = 'stay';
    this._lastObservedPlayerAttackId = 0;
    this._lastComboFollowupAttackId = 0;
  }

  update(delta: number, cpu: Fighter, player: Fighter): InputSnapshot {
    if (cpu.isKo || player.isKo) {
      return EMPTY_SNAPSHOT;
    }

    this._attackCooldownTimer = Math.max(0, this._attackCooldownTimer - delta);
    this._blockTimer = Math.max(0, this._blockTimer - delta);
    this._decisionTimer = Math.max(0, this._decisionTimer - delta);

    const dx = player.x - cpu.x;
    const dist = Math.abs(dx);
    const cfg = this._cfg;

    // 1. Reactive defense when player begins an attack within threat range
    if (
      (player.state === 'punch' ||
        player.state === 'kick' ||
        player.state === 'sweep' ||
        player.state === 'special') &&
      player.attackId !== this._lastObservedPlayerAttackId
    ) {
      this._lastObservedPlayerAttackId = player.attackId;
      if (
        dist <= cfg.threatRangePx &&
        cpu.isOnGround &&
        cpu.canMove &&
        this._blockTimer <= 0 &&
        this._rng() < cfg.blockProbability
      ) {
        this._blockTimer = cfg.blockDurationMs;
        this._blockCrouched = player.state === 'sweep';
        this._moveIntent = 'stay';
      }
    }

    if (this._blockTimer > 0) {
      return {
        ...EMPTY_SNAPSHOT,
        block: true,
        crouch: this._blockCrouched,
      };
    }

    let punch = false;
    let kick = false;
    let crouch = false;
    let special = false;
    let dashLeft = false;
    let dashRight = false;

    // 2. Follow-up combo chain after landing a punch
    if (
      cpu.state === 'punch' &&
      cpu.attackPhase === 'recovery' &&
      cpu.attackId !== this._lastComboFollowupAttackId &&
      dist <= cfg.kickRangePx
    ) {
      this._lastComboFollowupAttackId = cpu.attackId;
      if (this._rng() < cfg.comboProbability) {
        kick = true;
      }
    }

    // 3. Delayed sweep follow-through if latched on previous tick
    if (this._sweepLatch) {
      this._sweepLatch = false;
      crouch = true;
      kick = true;
    } else if (this._decisionTimer <= 0) {
      this._decisionTimer = cfg.reactionIntervalMs;

      const toward: MoveIntent = dx >= 0 ? 'right' : 'left';
      const away: MoveIntent = dx >= 0 ? 'left' : 'right';

      if (
        cpu.josh >= MAX_JOSH &&
        dist <= cfg.specialRangePx &&
        cpu.canMove &&
        this._rng() < cfg.specialProbability
      ) {
        special = true;
        this._attackCooldownTimer = cfg.attackCooldownMs;
        this._moveIntent = 'stay';
      } else if (dist > cfg.approachRangePx) {
        this._moveIntent = toward;
        // Occasional dash-in when far away on harder difficulties
        if (dist > 220 && this._rng() < cfg.aggression * 0.25) {
          if (toward === 'left') dashLeft = true;
          else dashRight = true;
        }
      } else if (dist <= cfg.kickRangePx) {
        if (
          this._attackCooldownTimer <= 0 &&
          cpu.canMove &&
          this._rng() < cfg.aggression
        ) {
          const effectivePunchRange = cfg.punchRangePx + cpu.profile.reachBonusPx;
          if (
            dist <= effectivePunchRange &&
            this._rng() < cfg.sweepProbability
          ) {
            crouch = true;
            this._sweepLatch = true;
          } else if (dist <= effectivePunchRange && this._rng() < 0.58) {
            punch = true;
          } else {
            kick = true;
          }
          this._attackCooldownTimer = cfg.attackCooldownMs;
          this._moveIntent = 'stay';
        } else if (
          dist < cfg.minComfortRangePx &&
          this._rng() < cfg.retreatProbability
        ) {
          this._moveIntent = away;
        } else {
          this._moveIntent = 'stay';
        }
      } else {
        this._moveIntent = 'stay';
      }
    }

    return {
      ...EMPTY_SNAPSHOT,
      left: this._moveIntent === 'left',
      right: this._moveIntent === 'right',
      crouch,
      punch,
      kick,
      special,
      dashLeft,
      dashRight,
    };
  }
}
