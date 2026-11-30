import Phaser from 'phaser';
import {
  ensureFighterTextures,
  FighterPose,
  getFighterTextureKey,
  SPRITE_GRID_H,
  SPRITE_GRID_W,
  SPRITE_SCALE,
} from '../art/FighterSprites';
import { FighterProfile } from '../data/fighters';
import {
  AttackPhase,
  AttackTiming,
  AttackType,
  BoxRect,
  FighterSide,
  FighterState,
  MAX_JOSH,
} from '../types';

// ─── Physics body dimensions (before 3x scale) ────────────────────────────────
const BODY_W = 24;
const BODY_H = 48;
const BODY_OFFSET_X = (SPRITE_GRID_W - BODY_W) / 2; // 15
const BODY_OFFSET_Y = SPRITE_GRID_H - BODY_H;       // 4

// ─── Hurtbox dimensions (world pixels, at 3x scale) ──────────────────────────
const HURTBOX_W = 64;
const HURTBOX_H_STANDING = 140;
const HURTBOX_H_JUMPING = 124;
const HURTBOX_H_CROUCHING = 94;

// ─── Combat & animation constants ────────────────────────────────────────────
export { MAX_JOSH };
const DASH_SPEED = 420;
const DASH_DURATION_MS = 160;
const DASH_COOLDOWN_MS = 380;
const KO_POP_VEL = -230;
const IDLE_FRAME_MS = 380;
const WALK_FRAME_MS = 105;
const HIT_FLASH_MS = 95;
const KNOCKBACK_DAMP_RATE = 0.0012;

const BASE_ATTACK_TIMINGS: Record<AttackType, AttackTiming> = {
  punch: { startupMs: 65, activeMs: 115, recoveryMs: 125 },
  kick: { startupMs: 105, activeMs: 145, recoveryMs: 185 },
  sweep: { startupMs: 115, activeMs: 150, recoveryMs: 220 },
  special: { startupMs: 95, activeMs: 225, recoveryMs: 230 },
};

export interface ReceiveHitResult {
  ko: boolean;
  comboCount: number;
}

/**
 * Fighter entity.
 *
 * Parameterized by FighterProfile (stats, speed, special move, palette).
 * Manages multi-frame pixel animations, crouch/dash/combo-chain states,
 * Josh super meter, dynamic hurtboxes, hitstun, and KO collapse.
 */
export class Fighter {
  readonly side: FighterSide;
  readonly profile: FighterProfile;
  readonly sprite: Phaser.Physics.Arcade.Sprite;

  private _hp: number;
  private _josh: number;
  private _state: FighterState = 'idle';
  private _attackPhase: AttackPhase | null = null;
  private _attackId = 0;
  private _attackConnected = false;
  private _comboStep = 0;
  private _comboHitsTaken = 0;
  private _stateTimer = 0;
  private _stunTimer = 0;
  private _blockStunTimer = 0;
  private _dashTimer = 0;
  private _dashCooldownTimer = 0;
  private _dashDir: -1 | 1 = 1;
  private _flashTimer = 0;
  private _animTimer = 0;
  private _animFrame = 0;
  private _facingRight: boolean;
  private _currentTextureKey: string;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    side: FighterSide,
    profile: FighterProfile,
    initialJosh = 0,
  ) {
    this.side = side;
    this.profile = profile;
    this._hp = profile.maxHp;
    this._josh = Phaser.Math.Clamp(initialJosh, 0, MAX_JOSH);
    this._facingRight = side === 'player';

    ensureFighterTextures(scene, profile);

    this._currentTextureKey = getFighterTextureKey(profile.id, 'idle1');
    this.sprite = scene.physics.add.sprite(x, y, this._currentTextureKey);
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setScale(SPRITE_SCALE);
    this.sprite.setFlipX(!this._facingRight);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(BODY_W, BODY_H);
    body.setOffset(BODY_OFFSET_X, BODY_OFFSET_Y);
  }

  // ─── State & properties ───────────────────────────────────────────────────

  get hp(): number {
    return this._hp;
  }

  get maxHp(): number {
    return this.profile.maxHp;
  }

  get josh(): number {
    return this._josh;
  }

  get isKo(): boolean {
    return this._state === 'ko' || this._hp <= 0;
  }

  get state(): FighterState {
    return this._state;
  }

  get attackPhase(): AttackPhase | null {
    return this._attackPhase;
  }

  get attackId(): number {
    return this._attackId;
  }

  get isBlocking(): boolean {
    return this._state === 'block' || this._state === 'crouch_block';
  }

  get isCrouching(): boolean {
    return (
      this._state === 'crouch' ||
      this._state === 'crouch_block' ||
      this._state === 'sweep'
    );
  }

  get canMove(): boolean {
    return (
      this._state === 'idle' ||
      this._state === 'walk' ||
      this._state === 'jump' ||
      this._state === 'crouch'
    );
  }

  get facingRight(): boolean {
    return this._facingRight;
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.sprite.body as Phaser.Physics.Arcade.Body;
  }

  get isOnGround(): boolean {
    return this.body.blocked.down;
  }

  // ─── Combat geometry ──────────────────────────────────────────────────────

  /** World-space hurtbox AABB, or null when knocked out. */
  getHurtbox(): BoxRect | null {
    if (this._state === 'ko') return null;

    let h = HURTBOX_H_STANDING;
    if (this._state === 'jump') {
      h = HURTBOX_H_JUMPING;
    } else if (this.isCrouching) {
      h = HURTBOX_H_CROUCHING;
    }

    return {
      x: this.x - HURTBOX_W / 2,
      y: this.y - h,
      width: HURTBOX_W,
      height: h,
    };
  }

  /** Returns active attack metadata only during the active hit window. */
  getActiveAttack(): { id: number; type: AttackType } | null {
    if (
      (this._state === 'punch' ||
        this._state === 'kick' ||
        this._state === 'sweep' ||
        this._state === 'special') &&
      this._attackPhase === 'active'
    ) {
      return { id: this._attackId, type: this._state };
    }
    return null;
  }

  markAttackConnected(): void {
    this._attackConnected = true;
  }

  addJosh(amount: number): void {
    if (this.isKo) return;
    this._josh = Phaser.Math.Clamp(this._josh + amount, 0, MAX_JOSH);
  }

  // ─── Direction ────────────────────────────────────────────────────────────

  setFacing(right: boolean): void {
    if (this._facingRight === right) return;
    this._facingRight = right;
    this.sprite.setFlipX(!right);
  }

  faceOpponent(other: Fighter): void {
    if (
      this._state === 'punch' ||
      this._state === 'kick' ||
      this._state === 'sweep' ||
      this._state === 'special' ||
      this._state === 'dash' ||
      this._state === 'hit' ||
      this._state === 'ko'
    ) {
      return;
    }
    this.setFacing(other.x >= this.x);
  }

  // ─── Movement ─────────────────────────────────────────────────────────────

  setCrouching(active: boolean): void {
    if (active) {
      if (!this.isOnGround) return;
      if (this._state === 'idle' || this._state === 'walk') {
        this._setState('crouch');
        this.body.setVelocityX(0);
      }
    } else if (this._state === 'crouch') {
      this._setState('idle');
    }
  }

  walkLeft(): void {
    if (!this.canMove || this._state === 'crouch') return;
    this.body.setVelocityX(-this.profile.walkSpeed);
    if (this.isOnGround) this._setState('walk');
  }

  walkRight(): void {
    if (!this.canMove || this._state === 'crouch') return;
    this.body.setVelocityX(this.profile.walkSpeed);
    if (this.isOnGround) this._setState('walk');
  }

  jump(): boolean {
    if (!this.canMove || this._state === 'crouch') return false;
    if (this.isOnGround) {
      this.body.setVelocityY(this.profile.jumpVel);
      this._setState('jump');
      return true;
    }
    return false;
  }

  standStill(): void {
    if (!this.canMove) return;
    this.body.setVelocityX(0);
    if (this.isOnGround && this._state === 'walk') {
      this._setState('idle');
    }
  }

  dash(dir: -1 | 1): boolean {
    if (!this.isOnGround) return false;
    if (this._dashCooldownTimer > 0) return false;
    if (this._state !== 'idle' && this._state !== 'walk') return false;

    this._setState('dash');
    this._dashDir = dir;
    this._dashTimer = DASH_DURATION_MS;
    this._dashCooldownTimer = DASH_COOLDOWN_MS;
    this.body.setVelocityX(dir * DASH_SPEED);
    return true;
  }

  // ─── Combat Actions ───────────────────────────────────────────────────────

  punch(): boolean {
    // Allow fast punch -> punch combo chain if first jab connected
    if (
      this._state === 'punch' &&
      this._attackConnected &&
      this._comboStep === 1 &&
      (this._attackPhase === 'active' || this._attackPhase === 'recovery')
    ) {
      return this._startAttack('punch', 2);
    }
    return this._startAttack('punch', 1);
  }

  kick(): boolean {
    // Crouching + Kick performs a low sweep
    if (
      (this._state === 'crouch' || this._state === 'crouch_block') &&
      this.isOnGround
    ) {
      return this._startAttack('sweep', 1);
    }

    // Allow punch -> kick combo finisher if punch connected
    if (
      this._state === 'punch' &&
      this._attackConnected &&
      this._comboStep <= 2 &&
      (this._attackPhase === 'active' || this._attackPhase === 'recovery')
    ) {
      return this._startAttack('kick', 3);
    }
    return this._startAttack('kick', 1);
  }

  special(): boolean {
    if (this._josh < MAX_JOSH) return false;
    // Allow cancelling from normal states or a connected punch/kick
    const canCancel =
      this.canMove ||
      ((this._state === 'punch' || this._state === 'kick') &&
        this._attackConnected);
    if (!canCancel) return false;

    this._josh = 0;
    const started = this._startAttack('special', 1);
    if (started) {
      this.body.setVelocityX(0);
      this._syncTexture();
    }
    return started;
  }

  /**
   * Hold/release guard. Supports both standing and crouching guard;
   * releasing waits for active blockstun to finish.
   */
  setBlocking(active: boolean, crouching = false): void {
    if (active) {
      if (!this.isOnGround) return;
      if (
        this._state === 'idle' ||
        this._state === 'walk' ||
        this._state === 'crouch' ||
        this._state === 'block' ||
        this._state === 'crouch_block'
      ) {
        this._setState(crouching ? 'crouch_block' : 'block');
        if (this._blockStunTimer <= 0) {
          this.body.setVelocityX(0);
        }
      }
    } else if (
      (this._state === 'block' || this._state === 'crouch_block') &&
      this._blockStunTimer <= 0
    ) {
      this._setState(crouching ? 'crouch' : 'idle');
    }
  }

  private _startAttack(type: AttackType, comboStep: number): boolean {
    const isCancel = comboStep > 1 || type === 'special';
    if (!isCancel && !this.canMove) return false;

    this._setState(type);
    this._attackPhase = 'startup';
    this._attackId += 1;
    this._attackConnected = false;
    this._comboStep = comboStep;
    this._stateTimer = 0;

    if (this.isOnGround && type !== 'special') {
      this.body.setVelocityX(0);
    }
    return true;
  }

  /**
   * Applies incoming damage, stun, knockback, and combo tracking.
   */
  receiveHit(
    damage: number,
    knockbackVx: number,
    knockupY: number,
    stunMs: number,
    blocked: boolean,
  ): ReceiveHitResult {
    if (this._state === 'ko') {
      return { ko: false, comboCount: 0 };
    }

    this._hp = Math.max(0, this._hp - damage);
    this._flashTimer = HIT_FLASH_MS;
    this.sprite.setTintFill(blocked ? 0x88ddff : 0xffffff);
    this.sprite.setAlpha(0.86);

    if (this._hp <= 0) {
      const finalCombo =
        this._state === 'hit' ? this._comboHitsTaken + 1 : 1;
      this._setState('ko');
      this._attackPhase = null;
      this._attackConnected = false;
      this._comboStep = 0;
      this._stateTimer = 0;
      this._stunTimer = 0;
      this._blockStunTimer = 0;
      this._comboHitsTaken = 0;
      this.body.setVelocityX(knockbackVx * 1.25);
      if (this.isOnGround) {
        this.body.setVelocityY(KO_POP_VEL);
      }
      this._syncTexture();
      return { ko: true, comboCount: finalCombo };
    }

    if (blocked) {
      this._blockStunTimer = Math.max(this._blockStunTimer, stunMs);
      this.body.setVelocityX(knockbackVx);
      this._syncTexture();
      return { ko: false, comboCount: 0 };
    }

    const wasHit = this._state === 'hit';
    this._comboHitsTaken = wasHit ? this._comboHitsTaken + 1 : 1;

    this._setState('hit');
    this._attackPhase = null;
    this._attackConnected = false;
    this._comboStep = 0;
    this._stateTimer = 0;
    this._blockStunTimer = 0;
    this._stunTimer = stunMs;
    this.body.setVelocityX(knockbackVx);
    if (knockupY < 0 && this.isOnGround) {
      this.body.setVelocityY(knockupY);
    }
    this._syncTexture();
    return { ko: false, comboCount: this._comboHitsTaken };
  }

  // ─── Arena boundary ───────────────────────────────────────────────────────

  clamp(minX: number, maxX: number): void {
    const halfW = (BODY_W * Math.abs(this.sprite.scaleX)) / 2;
    if (this.sprite.x < minX + halfW) {
      this.sprite.x = minX + halfW;
      if (this.body.velocity.x < 0) this.body.setVelocityX(0);
    } else if (this.sprite.x > maxX - halfW) {
      this.sprite.x = maxX - halfW;
      if (this.body.velocity.x > 0) this.body.setVelocityX(0);
    }
  }

  // ─── Per-frame update ─────────────────────────────────────────────────────

  update(delta: number): void {
    this._updateFlash(delta);
    this._dashCooldownTimer = Math.max(0, this._dashCooldownTimer - delta);

    if (this._state === 'ko') {
      this._dampHorizontalVelocity(delta);
    } else if (this._state === 'hit') {
      this._dampHorizontalVelocity(delta);
      this._stunTimer -= delta;
      if (this._stunTimer <= 0) {
        this._stunTimer = 0;
        this._comboHitsTaken = 0;
        if (this.isOnGround) this.body.setVelocityX(0);
        this._setState(this.isOnGround ? 'idle' : 'jump');
      }
    } else if (this._state === 'dash') {
      this._dashTimer -= delta;
      this.body.setVelocityX(this._dashDir * DASH_SPEED);
      if (this._dashTimer <= 0) {
        this._dashTimer = 0;
        this.body.setVelocityX(0);
        this._setState(this.isOnGround ? 'idle' : 'jump');
      }
    } else if (
      this._state === 'punch' ||
      this._state === 'kick' ||
      this._state === 'sweep' ||
      this._state === 'special'
    ) {
      this._updateAttack(delta, this._state);
    } else if (this._state === 'block' || this._state === 'crouch_block') {
      if (!this.isOnGround) {
        this._blockStunTimer = 0;
        this._setState('jump');
      } else if (this._blockStunTimer > 0) {
        this._blockStunTimer = Math.max(0, this._blockStunTimer - delta);
        this._dampHorizontalVelocity(delta);
        if (this._blockStunTimer === 0) {
          this.body.setVelocityX(0);
        }
      } else {
        this.body.setVelocityX(0);
      }
    } else if (this._state === 'crouch') {
      if (!this.isOnGround) {
        this._setState('jump');
      } else {
        this.body.setVelocityX(0);
      }
    } else {
      if (!this.isOnGround) {
        this._setState('jump');
      } else if (this._state === 'jump') {
        this._setState('idle');
      }
    }

    this._advanceAnimation(delta);
    this._syncTexture();
  }

  private _advanceAnimation(delta: number): void {
    if (this._state === 'walk' && this.isOnGround) {
      this._animTimer += delta;
      if (this._animTimer >= WALK_FRAME_MS) {
        this._animTimer -= WALK_FRAME_MS;
        this._animFrame = (this._animFrame + 1) % 4;
      }
    } else if (this._state === 'idle' && this.isOnGround) {
      this._animTimer += delta;
      if (this._animTimer >= IDLE_FRAME_MS) {
        this._animTimer -= IDLE_FRAME_MS;
        this._animFrame = (this._animFrame + 1) % 2;
      }
    } else {
      this._animTimer = 0;
      this._animFrame = 0;
    }
  }

  private _updateFlash(delta: number): void {
    if (this._flashTimer <= 0) return;
    this._flashTimer -= delta;
    if (this._flashTimer <= 0) {
      this._flashTimer = 0;
      this.sprite.clearTint();
      this.sprite.setAlpha(1);
    }
  }

  private _dampHorizontalVelocity(delta: number): void {
    if (!this.isOnGround) return;
    const vx = this.body.velocity.x;
    if (Math.abs(vx) < 4) {
      this.body.setVelocityX(0);
      return;
    }
    const factor = Math.pow(KNOCKBACK_DAMP_RATE, delta / 1000);
    this.body.setVelocityX(vx * factor);
  }

  private _updateAttack(delta: number, type: AttackType): void {
    if (this.isOnGround) {
      if (type === 'special') {
        this._dampHorizontalVelocity(delta);
      } else {
        this.body.setVelocityX(0);
      }
    }

    const base = BASE_ATTACK_TIMINGS[type];
    const scale =
      type === 'punch' && this._comboStep === 2
        ? this.profile.attackTimeScale * 0.78
        : this.profile.attackTimeScale;

    const startupMs = Math.round(base.startupMs * scale);
    const activeMs = Math.round(base.activeMs * scale);
    const recoveryMs = Math.round(base.recoveryMs * scale);

    this._stateTimer += delta;

    const activeEnd = startupMs + activeMs;
    const totalMs = activeEnd + recoveryMs;

    if (this._stateTimer < startupMs) {
      this._attackPhase = 'startup';
    } else if (this._stateTimer < activeEnd) {
      if (type === 'special' && this._attackPhase === 'startup') {
        const dir = this._facingRight ? 1 : -1;
        this.body.setVelocityX(dir * this.profile.specialVelX);
        if (this.profile.specialVelY < 0 && this.isOnGround) {
          this.body.setVelocityY(this.profile.specialVelY);
        }
      }
      this._attackPhase = 'active';
    } else if (this._stateTimer < totalMs) {
      this._attackPhase = 'recovery';
    } else {
      this._attackPhase = null;
      this._attackConnected = false;
      this._comboStep = 0;
      this._stateTimer = 0;
      this._setState(this.isOnGround ? 'idle' : 'jump');
    }
  }

  // ─── Internals ────────────────────────────────────────────────────────────

  private _setState(next: FighterState): void {
    if (this._state === next) return;
    this._state = next;
    this._animTimer = 0;
    this._animFrame = 0;
  }

  private _resolvePose(): FighterPose {
    switch (this._state) {
      case 'idle':
        return this._animFrame === 0 ? 'idle1' : 'idle2';
      case 'walk': {
        const frames: readonly FighterPose[] = [
          'walk1',
          'walk2',
          'walk3',
          'walk4',
        ];
        return frames[this._animFrame % 4];
      }
      case 'dash':
        return 'walk1';
      case 'jump':
        return 'jump';
      case 'crouch':
        return 'crouch';
      case 'block':
        return 'block';
      case 'crouch_block':
        return 'crouch_block';
      case 'hit':
        return 'hit';
      case 'ko':
        return this.isOnGround ? 'ko2' : 'ko1';
      case 'punch':
        return this._attackPhase === 'active'
          ? 'punch_active'
          : 'punch_startup';
      case 'kick':
        return this._attackPhase === 'active'
          ? 'kick_active'
          : 'kick_startup';
      case 'sweep':
        return this._attackPhase === 'active'
          ? 'sweep_active'
          : 'sweep_startup';
      case 'special':
        return this._attackPhase === 'active'
          ? 'special_active'
          : 'special_startup';
      default:
        return 'idle1';
    }
  }

  private _syncTexture(): void {
    const key = getFighterTextureKey(this.profile.id, this._resolvePose());
    if (key !== this._currentTextureKey) {
      this._currentTextureKey = key;
      this.sprite.setTexture(key);
    }
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
