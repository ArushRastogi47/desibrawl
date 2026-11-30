import type { Fighter } from '../entities/Fighter';
import {
  AttackSpec,
  AttackType,
  BoxRect,
  CombatHitEvent,
  FighterSide,
} from '../types';

export const MIN_FIGHTER_SEPARATION = 60;
const VERTICAL_SEPARATION_THRESHOLD = 115;

export const ATTACK_SPECS: Record<AttackType, AttackSpec> = {
  punch: {
    damage: 8,
    blockedDamage: 2,
    knockbackX: 175,
    blockedKnockbackX: 90,
    knockupY: 0,
    hitstunMs: 245,
    blockstunMs: 140,
    hitstopMs: 25,
    hitboxOffsetX: 14,
    hitboxWidth: 58,
    hitboxHeight: 28,
    hitboxTopOffsetY: -124, // high jab: crouching fighters duck cleanly underneath
    canHitCrouching: false,
  },
  kick: {
    damage: 14,
    blockedDamage: 3,
    knockbackX: 265,
    blockedKnockbackX: 130,
    knockupY: 0,
    hitstunMs: 330,
    blockstunMs: 190,
    hitstopMs: 50,
    hitboxOffsetX: 14,
    hitboxWidth: 68,
    hitboxHeight: 38,
    hitboxTopOffsetY: -90,
    canHitCrouching: true,
  },
  sweep: {
    damage: 12,
    blockedDamage: 2,
    knockbackX: 220,
    blockedKnockbackX: 115,
    knockupY: -140,
    hitstunMs: 360,
    blockstunMs: 200,
    hitstopMs: 55,
    hitboxOffsetX: 14,
    hitboxWidth: 72,
    hitboxHeight: 34,
    hitboxTopOffsetY: -36,
    canHitCrouching: true,
  },
  special: {
    damage: 24,
    blockedDamage: 5,
    knockbackX: 370,
    blockedKnockbackX: 175,
    knockupY: -240,
    hitstunMs: 440,
    blockstunMs: 240,
    hitstopMs: 90,
    hitboxOffsetX: 12,
    hitboxWidth: 84,
    hitboxHeight: 112,
    hitboxTopOffsetY: -136,
    canHitCrouching: true,
  },
};

/**
 * Pure combat simulation system: computes world-space attack hitboxes,
 * evaluates hitbox vs hurtbox overlap, prevents multi-hit per attack,
 * enforces directional blocking, tracks combos, builds Josh meter,
 * and resolves ground body separation.
 */
export class CombatSystem {
  private readonly _lastHitAttackId: Record<FighterSide, number> = {
    player: 0,
    opponent: 0,
  };

  reset(): void {
    this._lastHitAttackId.player = 0;
    this._lastHitAttackId.opponent = 0;
  }

  /** Standard AABB overlap test in world coordinates. */
  static boxesOverlap(a: BoxRect, b: BoxRect): boolean {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  /** Computes the world-space attack hitbox for an attacker in its active phase. */
  static getAttackHitbox(attacker: Fighter): BoxRect | null {
    const active = attacker.getActiveAttack();
    if (!active) return null;

    const spec = ATTACK_SPECS[active.type];
    const width = spec.hitboxWidth + attacker.profile.reachBonusPx;
    const x = attacker.facingRight
      ? attacker.x + spec.hitboxOffsetX
      : attacker.x - spec.hitboxOffsetX - width;

    return {
      x,
      y: attacker.y + spec.hitboxTopOffsetY,
      width,
      height: spec.hitboxHeight,
    };
  }

  /**
   * Prevents grounded fighters from walking straight through each other while
   * still allowing jumping over an opponent's head.
   */
  resolveFighterSeparation(
    a: Fighter,
    b: Fighter,
    minX: number,
    maxX: number,
  ): void {
    if (a.isKo || b.isKo) return;
    if (Math.abs(a.y - b.y) >= VERTICAL_SEPARATION_THRESHOLD) return;

    const dx = b.x - a.x;
    const absDx = Math.abs(dx);
    if (absDx >= MIN_FIGHTER_SEPARATION) return;

    const overlap = MIN_FIGHTER_SEPARATION - absDx;
    const dir = dx === 0 ? (a.side === 'player' ? 1 : -1) : Math.sign(dx);
    const halfPush = overlap / 2;

    a.sprite.x -= dir * halfPush;
    b.sprite.x += dir * halfPush;

    a.clamp(minX, maxX);
    b.clamp(minX, maxX);

    const remaining = MIN_FIGHTER_SEPARATION - Math.abs(b.x - a.x);
    if (remaining > 0.5) {
      const atLeftWall = (f: Fighter) => f.x <= minX + 39;
      if (dir > 0) {
        if (atLeftWall(a)) b.sprite.x += remaining;
        else a.sprite.x -= remaining;
      } else {
        if (atLeftWall(b)) a.sprite.x += remaining;
        else b.sprite.x -= remaining;
      }
      a.clamp(minX, maxX);
      b.clamp(minX, maxX);
    }
  }

  /** Evaluates both directions of combat for the current frame. */
  update(player: Fighter, opponent: Fighter): CombatHitEvent[] {
    const events: CombatHitEvent[] = [];

    const pHit = this._evaluateAttack(player, opponent);
    if (pHit) events.push(pHit);

    if (!opponent.isKo) {
      const oHit = this._evaluateAttack(opponent, player);
      if (oHit) events.push(oHit);
    }

    return events;
  }

  private _evaluateAttack(
    attacker: Fighter,
    defender: Fighter,
  ): CombatHitEvent | null {
    if (attacker.isKo || defender.isKo) return null;

    const active = attacker.getActiveAttack();
    if (!active) return null;

    if (active.id === this._lastHitAttackId[attacker.side]) {
      return null;
    }

    const defenderInFront = attacker.facingRight
      ? defender.x >= attacker.x - 10
      : defender.x <= attacker.x + 10;
    if (!defenderInFront) return null;

    const spec = ATTACK_SPECS[active.type];
    if (!spec.canHitCrouching && defender.isCrouching) {
      return null;
    }

    const hitbox = CombatSystem.getAttackHitbox(attacker);
    const hurtbox = defender.getHurtbox();
    if (!hitbox || !hurtbox) return null;

    if (!CombatSystem.boxesOverlap(hitbox, hurtbox)) {
      return null;
    }

    this._lastHitAttackId[attacker.side] = active.id;
    attacker.markAttackConnected();

    const defenderFacingAttacker = defender.facingRight
      ? attacker.x >= defender.x
      : attacker.x <= defender.x;
    const blocked = defender.isBlocking && defenderFacingAttacker;

    const scale = attacker.profile.damageScale;
    const rawDamage = blocked ? spec.blockedDamage : spec.damage;
    const damage = Math.max(1, Math.round(rawDamage * scale));

    const knockbackDir = attacker.facingRight ? 1 : -1;
    const knockbackVx =
      knockbackDir * (blocked ? spec.blockedKnockbackX : spec.knockbackX);
    const knockupY = blocked ? 0 : spec.knockupY;
    const stunMs = blocked ? spec.blockstunMs : spec.hitstunMs;

    const result = defender.receiveHit(
      damage,
      knockbackVx,
      knockupY,
      stunMs,
      blocked,
    );

    if (active.type !== 'special') {
      attacker.addJosh(blocked ? 6 : 16);
    }
    defender.addJosh(blocked ? 8 : 10);

    const overlapLeft = Math.max(hitbox.x, hurtbox.x);
    const overlapRight = Math.min(
      hitbox.x + hitbox.width,
      hurtbox.x + hurtbox.width,
    );
    const overlapTop = Math.max(hitbox.y, hurtbox.y);
    const overlapBottom = Math.min(
      hitbox.y + hitbox.height,
      hurtbox.y + hurtbox.height,
    );

    const hitstopMs = result.ko
      ? 95
      : blocked
        ? Math.round(spec.hitstopMs * 0.45)
        : spec.hitstopMs;

    return {
      attackerSide: attacker.side,
      defenderSide: defender.side,
      attackType: active.type,
      damage,
      blocked,
      ko: result.ko,
      comboCount: result.comboCount,
      hitstopMs,
      impactX: (overlapLeft + overlapRight) / 2,
      impactY: (overlapTop + overlapBottom) / 2,
    };
  }
}
