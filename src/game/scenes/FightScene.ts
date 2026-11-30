import Phaser from 'phaser';
import { ArenaVisualHandles, renderArena } from '../art/ArenaRenderer';
import {
  playSignatureActiveVfx,
  playSuperFreezeFlash,
  spawnAfterimage,
} from '../art/SpecialVfx';
import { GAME_EVENTS, getSceneBridge } from '../config';
import { FIGHTER_PROFILES } from '../data/fighters';
import { Fighter, MAX_JOSH } from '../entities/Fighter';
import { CombatSystem } from '../systems/CombatSystem';
import { CpuController } from '../systems/CpuController';
import { InputController } from '../systems/InputController';
import { soundSystem } from '../systems/SoundSystem';
import {
  CombatHitEvent,
  GameEventBridge,
  InputSnapshot,
  MatchConfig,
  RoundOutcome,
  RoundPhase,
  RoundResult,
} from '../types';

// ─── Arena geometry constants ─────────────────────────────────────────────────
const W = 800;
const H = 450;
const GROUND_Y = 390;
const ARENA_LEFT = 40;
const ARENA_RIGHT = 760;

const PLAYER_SPAWN_X = 200;
const OPPONENT_SPAWN_X = 600;

// ─── Round & HUD constants ────────────────────────────────────────────────────
const ROUND_DURATION_MS = 60_000;
const MAX_ROUND_WINS = 2;
const MAX_ROUNDS = 3;
const INTRO_ROUND_MS = 650;
const INTRO_FIGHT_MS = 500;
const ROUND_END_DELAY_MS = 1350;
const SUPER_FREEZE_MS = 240;
const AFTERIMAGE_INTERVAL_MS = 36;

const BAR_Y = 24;
const BAR_W = 324;
const BAR_H = 16;
const P1_BAR_LEFT = 24;
const P2_BAR_LEFT = 452;
const JOSH_Y = 44;
const JOSH_H = 6;
const TRAIL_DECAY_PER_SEC = 48;

interface RoundCarryState {
  roundNumber: number;
  p1Rounds: number;
  p2Rounds: number;
  p1Josh: number;
  p2Josh: number;
  p1MaxCombo: number;
  p2MaxCombo: number;
}

const DEFAULT_CARRY_STATE: RoundCarryState = {
  roundNumber: 1,
  p1Rounds: 0,
  p2Rounds: 0,
  p1Josh: 0,
  p2Josh: 0,
  p1MaxCombo: 0,
  p2MaxCombo: 0,
};

/**
 * FightScene — Complete Best-of-3 simulation with multi-frame pixel-art
 * fighters, dual desi arenas, combos, crouch/sweep, dash, Josh specials,
 * hitstop, CPU difficulties, and 1P / 2P local modes.
 */
export class FightScene extends Phaser.Scene {
  private _bridge!: GameEventBridge;
  private _matchConfig!: MatchConfig;
  private _carry: RoundCarryState = { ...DEFAULT_CARRY_STATE };

  private _arenaVisuals!: ArenaVisualHandles;
  private _player!: Fighter;
  private _opponent!: Fighter;
  private _playerShadow!: Phaser.GameObjects.Ellipse;
  private _opponentShadow!: Phaser.GameObjects.Ellipse;
  private _playerWasOnGround = true;
  private _opponentWasOnGround = true;

  private _input!: InputController;
  private _combat!: CombatSystem;
  private _cpuAi: CpuController | null = null;
  private _ground!: Phaser.Physics.Arcade.StaticGroup;

  // Round state & timers
  private _roundPhase: RoundPhase = 'intro';
  private _phaseTimer = 0;
  private _hitstopTimer = 0;
  private _superFreezeTimer = 0;
  private _afterimageTimer = 0;
  private _launchedSpecialAttackId = { player: 0, opponent: 0 };
  private _superDimRect!: Phaser.GameObjects.Rectangle;
  private _fightBellPlayed = false;
  private _timeRemainingMs = ROUND_DURATION_MS;
  private _lastDisplayedSeconds = 60;
  private _matchOverResult: RoundResult | null = null;

  // HUD state
  private _hudGraphics!: Phaser.GameObjects.Graphics;
  private _timerText!: Phaser.GameObjects.Text;
  private _roundLabelText!: Phaser.GameObjects.Text;
  private _bannerText!: Phaser.GameObjects.Text;
  private _comboText!: Phaser.GameObjects.Text;
  private _comboFadeTimer = 0;
  private _playerHpText!: Phaser.GameObjects.Text;
  private _opponentHpText!: Phaser.GameObjects.Text;
  private _playerSpecialHint!: Phaser.GameObjects.Text;
  private _opponentSpecialHint!: Phaser.GameObjects.Text;

  private _playerTrailHp = 100;
  private _opponentTrailHp = 100;
  private _lastHudKey = '';

  constructor() {
    super({ key: 'FightScene' });
  }

  // ─── Lifecycle ─────────────────────────────────────────────────────────────

  init(data?: Partial<RoundCarryState>): void {
    this._carry = {
      roundNumber: data?.roundNumber ?? 1,
      p1Rounds: data?.p1Rounds ?? 0,
      p2Rounds: data?.p2Rounds ?? 0,
      p1Josh: data?.p1Josh ?? 0,
      p2Josh: data?.p2Josh ?? 0,
      p1MaxCombo: data?.p1MaxCombo ?? 0,
      p2MaxCombo: data?.p2MaxCombo ?? 0,
    };
  }

  preload(): void {
    // All textures and audio are procedurally generated.
  }

  create(): void {
    this._bridge = getSceneBridge(this);
    this._matchConfig = this._bridge.matchConfig;

    this._roundPhase = 'intro';
    this._phaseTimer = 0;
    this._hitstopTimer = 0;
    this._superFreezeTimer = 0;
    this._afterimageTimer = 0;
    this._launchedSpecialAttackId = { player: 0, opponent: 0 };
    this._fightBellPlayed = false;
    this._timeRemainingMs = ROUND_DURATION_MS;
    this._lastDisplayedSeconds = Math.ceil(ROUND_DURATION_MS / 1000);
    this._matchOverResult = null;
    this._comboFadeTimer = 0;
    this._lastHudKey = '';

    this.physics.world.resume();
    this.tweens.resumeAll();

    this._arenaVisuals = renderArena(this, this._matchConfig.arena);
    this._superDimRect = this.add
      .rectangle(W / 2, H / 2, W, H, 0x060214, 0)
      .setDepth(5);
    this._createGround();
    this._createFighters();
    this._setupCollisions();
    this._createHud();

    this._combat = new CombatSystem();
    this._cpuAi =
      this._matchConfig.mode === '1p'
        ? new CpuController(this._matchConfig.difficulty)
        : null;
    this._input = new InputController(this, this._matchConfig.mode);

    this.game.events.on(
      GAME_EVENTS.RESTART_ROUND,
      this._handleRestartMatchEvent,
      this,
    );
    this.game.events.on(
      GAME_EVENTS.TOGGLE_PAUSE,
      this._handleTogglePauseEvent,
      this,
    );
    this.game.events.on(
      GAME_EVENTS.SET_PAUSED,
      this._handleSetPausedEvent,
      this,
    );
    this.game.events.on(GAME_EVENTS.SET_BGM, this._handleSetBgmEvent, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this._onShutdown, this);

    this._bridge.onPauseChange(false);
    if (this._carry.roundNumber === 1) {
      this._bridge.onRoundReset();
    }

    this._showBanner(`ROUND ${this._carry.roundNumber}`, '#ffd080');
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    const polled = this._input.poll(time);

    if (
      polled.pausePressed &&
      (this._roundPhase === 'active' || this._roundPhase === 'paused')
    ) {
      this._setPaused(this._roundPhase !== 'paused');
      return;
    }

    if (polled.restartPressed && this._roundPhase === 'gameover') {
      this._restartMatch();
      return;
    }

    if (this._roundPhase === 'paused') {
      return;
    }

    this._arenaVisuals.update(dt);
    this._updateComboBanner(dt);

    // Super Freeze & Hitstop freeze frames: pause physics/fighters briefly on dramatic moments
    if (this._superFreezeTimer > 0) {
      this._superFreezeTimer = Math.max(0, this._superFreezeTimer - dt);
      if (
        this._superFreezeTimer === 0 &&
        this._hitstopTimer === 0 &&
        this._roundPhase === 'active'
      ) {
        this.physics.world.resume();
      }
      this._updateHud(dt);
      return;
    }

    if (this._hitstopTimer > 0) {
      this._hitstopTimer = Math.max(0, this._hitstopTimer - dt);
      if (this._hitstopTimer === 0 && this._roundPhase === 'active') {
        this.physics.world.resume();
      }
      this._updateHud(dt);
      return;
    }

    if (this._roundPhase === 'intro') {
      this._updateIntro(dt);
      this._updateShadows();
      this._updateHud(dt);
      return;
    }

    if (this._roundPhase === 'round_end' || this._roundPhase === 'gameover') {
      this._player.update(dt);
      this._opponent.update(dt);
      this._player.clamp(ARENA_LEFT, ARENA_RIGHT);
      this._opponent.clamp(ARENA_LEFT, ARENA_RIGHT);
      this._updateShadows();
      this._updateHud(dt);

      if (this._roundPhase === 'round_end') {
        this._phaseTimer += dt;
        if (this._phaseTimer >= ROUND_END_DELAY_MS) {
          this._advanceAfterRoundEnd();
        }
      }
      return;
    }

    // ── Active round simulation ────────────────────────────────────────────
    const p1Snap = polled.p1;
    if (
      p1Snap.left ||
      p1Snap.right ||
      p1Snap.jump ||
      p1Snap.crouch ||
      p1Snap.punch ||
      p1Snap.kick ||
      p1Snap.block ||
      p1Snap.special
    ) {
      soundSystem.unlock();
      soundSystem.startBgm();
    }

    this._applyFighterControls(this._player, p1Snap, true);

    if (this._superFreezeTimer === 0) {
      const p2Snap =
        this._matchConfig.mode === '2p'
          ? polled.p2
          : this._cpuAi!.update(dt, this._opponent, this._player);
      this._applyFighterControls(
        this._opponent,
        p2Snap,
        this._matchConfig.mode === '2p',
      );
    }

    // Hold on the initial Super Freeze beat if a special just triggered
    if (this._superFreezeTimer > 0) {
      this._updateHud(dt);
      return;
    }

    this._player.update(dt);
    this._opponent.update(dt);
    this._updateSpecialVisuals(dt);

    // Landing dust checks
    if (!this._playerWasOnGround && this._player.isOnGround) {
      this._spawnDust(this._player.x, GROUND_Y, 0);
    }
    if (!this._opponentWasOnGround && this._opponent.isOnGround) {
      this._spawnDust(this._opponent.x, GROUND_Y, 0);
    }
    this._playerWasOnGround = this._player.isOnGround;
    this._opponentWasOnGround = this._opponent.isOnGround;

    // Auto-face, separation & boundary clamp
    this._player.faceOpponent(this._opponent);
    this._opponent.faceOpponent(this._player);
    this._combat.resolveFighterSeparation(
      this._player,
      this._opponent,
      ARENA_LEFT,
      ARENA_RIGHT,
    );
    this._player.clamp(ARENA_LEFT, ARENA_RIGHT);
    this._opponent.clamp(ARENA_LEFT, ARENA_RIGHT);
    this._updateShadows();

    // Combat evaluation
    const hits = this._combat.update(this._player, this._opponent);
    for (const hit of hits) {
      this._handleHitEvent(hit);
    }

    // Countdown timer
    this._timeRemainingMs = Math.max(0, this._timeRemainingMs - dt);
    const secondsLeft = Math.ceil(this._timeRemainingMs / 1000);
    if (secondsLeft !== this._lastDisplayedSeconds) {
      this._lastDisplayedSeconds = secondsLeft;
      this._updateTimerDisplay(secondsLeft);
      if (secondsLeft > 0 && secondsLeft <= 5) {
        soundSystem.playTimerTick();
      }
    }

    this._updateHud(dt);

    if (this._player.isKo || this._opponent.isKo) {
      this._beginRoundEnd('ko');
    } else if (this._timeRemainingMs <= 0) {
      this._beginRoundEnd('time');
    }
  }

  private _updateIntro(dt: number): void {
    this._phaseTimer += dt;
    this._player.standStill();
    this._opponent.standStill();
    this._player.update(dt);
    this._opponent.update(dt);

    if (this._phaseTimer >= INTRO_ROUND_MS && !this._fightBellPlayed) {
      this._fightBellPlayed = true;
      this._showBanner('FIGHT!', '#ffaa22');
      soundSystem.playRoundStart();
    }

    if (this._phaseTimer >= INTRO_ROUND_MS + INTRO_FIGHT_MS) {
      this._roundPhase = 'active';
      this._bannerText.setVisible(false);
      soundSystem.startBgm();
    }
  }

  private _updateSpecialVisuals(dt: number): void {
    const fighters = [this._player, this._opponent];
    let anyActiveSpecial = false;

    for (const fighter of fighters) {
      if (fighter.state === 'special' && fighter.attackPhase === 'active') {
        anyActiveSpecial = true;
        if (this._launchedSpecialAttackId[fighter.side] !== fighter.attackId) {
          this._launchedSpecialAttackId[fighter.side] = fighter.attackId;
          soundSystem.playSpecialErupt(fighter.profile.id);
          playSignatureActiveVfx(this, fighter, GROUND_Y);
          this._arenaVisuals.onBigHit();
        }
      } else if (fighter.state !== 'special' && fighter.sprite.depth !== 6) {
        fighter.sprite.setDepth(6);
      }
    }

    if (anyActiveSpecial) {
      this._afterimageTimer -= dt;
      if (this._afterimageTimer <= 0) {
        this._afterimageTimer = AFTERIMAGE_INTERVAL_MS;
        for (const fighter of fighters) {
          if (fighter.state === 'special' && fighter.attackPhase === 'active') {
            spawnAfterimage(this, fighter);
          }
        }
      }
    } else {
      this._afterimageTimer = 0;
    }
  }

  private _applyFighterControls(
    fighter: Fighter,
    snap: InputSnapshot,
    playActionSfx: boolean,
  ): void {
    if (snap.special) {
      if (fighter.special()) {
        soundSystem.playSpecial();
        this._superFreezeTimer = SUPER_FREEZE_MS;
        this._afterimageTimer = 0;
        this.physics.world.pause();
        fighter.sprite.setDepth(12);
        playSuperFreezeFlash(this, fighter, this._superDimRect, SUPER_FREEZE_MS);
        this._spawnDust(fighter.x, GROUND_Y, fighter.facingRight ? -1 : 1);
      }
    } else if (snap.punch) {
      if (fighter.punch() && playActionSfx) {
        soundSystem.playWhoosh(false);
      }
    } else if (snap.kick) {
      const wasCrouching = fighter.isCrouching || snap.crouch;
      if (fighter.kick() && playActionSfx) {
        if (wasCrouching) soundSystem.playSweep();
        else soundSystem.playWhoosh(true);
      }
    }

    if (snap.block) {
      fighter.setBlocking(true, snap.crouch);
    } else {
      fighter.setBlocking(false, snap.crouch);
      fighter.setCrouching(snap.crouch);
    }

    if (snap.dashLeft && fighter.dash(-1)) {
      if (playActionSfx) soundSystem.playDash();
      this._spawnDust(fighter.x, GROUND_Y, 1);
    } else if (snap.dashRight && fighter.dash(1)) {
      if (playActionSfx) soundSystem.playDash();
      this._spawnDust(fighter.x, GROUND_Y, -1);
    }

    if (snap.left && !snap.right) {
      fighter.walkLeft();
    } else if (snap.right && !snap.left) {
      fighter.walkRight();
    } else {
      fighter.standStill();
    }

    if (snap.jump && fighter.jump() && playActionSfx) {
      soundSystem.playJump();
      this._spawnDust(fighter.x, GROUND_Y, 0);
    }
  }

  private _handleHitEvent(hit: CombatHitEvent): void {
    if (!hit.blocked) {
      if (hit.attackerSide === 'player') {
        this._carry.p1MaxCombo = Math.max(
          this._carry.p1MaxCombo,
          hit.comboCount,
        );
      } else {
        this._carry.p2MaxCombo = Math.max(
          this._carry.p2MaxCombo,
          hit.comboCount,
        );
      }
    }

    // Trigger hitstop freeze frames on heavy strikes / KOs
    if (hit.hitstopMs > 0) {
      this._hitstopTimer = Math.max(this._hitstopTimer, hit.hitstopMs);
      this.physics.world.pause();
    }

    if (hit.ko) {
      this.cameras.main.shake(190, 0.009);
      this._arenaVisuals.onBigHit();
    } else if (hit.blocked) {
      soundSystem.playBlock();
      this.cameras.main.shake(45, 0.002);
    } else {
      soundSystem.playHit(
        hit.attackType === 'kick' || hit.attackType === 'special',
      );
      this.cameras.main.shake(
        hit.attackType === 'special' ? 140 : 90,
        hit.attackType === 'special' ? 0.0065 : 0.004,
      );
      if (hit.attackType === 'special' || hit.comboCount >= 2) {
        this._arenaVisuals.onBigHit();
      }
    }

    if (!hit.blocked && (hit.comboCount >= 2 || hit.attackType === 'special')) {
      this._showComboCallout(hit);
    }

    this._spawnHitFeedback(hit);
  }

  private _beginRoundEnd(reason: 'ko' | 'time'): void {
    this._roundPhase = 'round_end';
    this._phaseTimer = 0;
    this._hitstopTimer = 0;
    this.physics.world.resume();

    if (!this._player.isKo) this._player.standStill();
    if (!this._opponent.isKo) this._opponent.standStill();

    let roundWinner: 'p1' | 'p2' | 'draw';
    if (this._player.isKo && this._opponent.isKo) {
      roundWinner = 'draw';
    } else if (this._opponent.isKo) {
      roundWinner = 'p1';
    } else if (this._player.isKo) {
      roundWinner = 'p2';
    } else if (this._player.hp > this._opponent.hp) {
      roundWinner = 'p1';
    } else if (this._opponent.hp > this._player.hp) {
      roundWinner = 'p2';
    } else {
      roundWinner = 'draw';
    }

    if (roundWinner === 'p1') this._carry.p1Rounds += 1;
    if (roundWinner === 'p2') this._carry.p2Rounds += 1;

    if (reason === 'ko') {
      soundSystem.playKo();
      this._showBanner('K.O.!', '#ff4433');
    } else {
      this._showBanner('TIME UP!', '#ffcc33');
    }

    const matchFinished =
      this._carry.p1Rounds >= MAX_ROUND_WINS ||
      this._carry.p2Rounds >= MAX_ROUND_WINS ||
      this._carry.roundNumber >= MAX_ROUNDS;

    if (matchFinished) {
      soundSystem.stopBgm();
      let outcome: RoundOutcome;
      if (this._carry.p1Rounds > this._carry.p2Rounds) outcome = 'win';
      else if (this._carry.p2Rounds > this._carry.p1Rounds) outcome = 'loss';
      else outcome = 'draw';

      const p1Name = this._player.profile.name;
      const p2Name = this._opponent.profile.name;
      let winnerLabel: string;
      if (outcome === 'draw') {
        winnerLabel = 'DRAW!';
      } else if (this._matchConfig.mode === '2p') {
        winnerLabel =
          outcome === 'win' ? `${p1Name} (P1) WINS!` : `${p2Name} (P2) WINS!`;
      } else {
        winnerLabel = outcome === 'win' ? 'YOU WIN!' : `${p2Name} WINS!`;
      }

      this._matchOverResult = {
        outcome,
        winnerLabel,
        reason,
        p1Name,
        p2Name,
        p1Rounds: this._carry.p1Rounds,
        p2Rounds: this._carry.p2Rounds,
        p1Hp: this._player.hp,
        p2Hp: this._opponent.hp,
        p1MaxCombo: this._carry.p1MaxCombo,
        p2MaxCombo: this._carry.p2MaxCombo,
        timeRemainingSec: Math.ceil(this._timeRemainingMs / 1000),
        mode: this._matchConfig.mode,
      };
    }
  }

  private _advanceAfterRoundEnd(): void {
    if (this._matchOverResult) {
      this._roundPhase = 'gameover';
      this._bannerText.setVisible(false);
      soundSystem.playRoundEnd(this._matchOverResult.outcome);
      this._bridge.onGameOver(this._matchOverResult);
      return;
    }

    this.scene.restart({
      roundNumber: this._carry.roundNumber + 1,
      p1Rounds: this._carry.p1Rounds,
      p2Rounds: this._carry.p2Rounds,
      p1Josh: this._player.josh,
      p2Josh: this._opponent.josh,
      p1MaxCombo: this._carry.p1MaxCombo,
      p2MaxCombo: this._carry.p2MaxCombo,
    });
  }

  private _setPaused(paused: boolean): void {
    if (paused && this._roundPhase === 'active') {
      this._roundPhase = 'paused';
      this.physics.world.pause();
      this.tweens.pauseAll();
      soundSystem.stopBgm();
      this._bridge.onPauseChange(true);
    } else if (!paused && this._roundPhase === 'paused') {
      this._roundPhase = 'active';
      if (this._hitstopTimer <= 0 && this._superFreezeTimer <= 0) {
        this.physics.world.resume();
      }
      this.tweens.resumeAll();
      soundSystem.startBgm();
      this._bridge.onPauseChange(false);
    }
  }

  private _restartMatch(): void {
    this.scene.restart({ ...DEFAULT_CARRY_STATE });
  }

  private _handleRestartMatchEvent(): void {
    this._restartMatch();
  }

  private _handleTogglePauseEvent(): void {
    if (this._roundPhase === 'active' || this._roundPhase === 'paused') {
      this._setPaused(this._roundPhase !== 'paused');
    }
  }

  private _handleSetPausedEvent(paused: boolean): void {
    this._setPaused(paused);
  }

  private _handleSetBgmEvent(enabled: boolean): void {
    if (enabled && this._roundPhase === 'active') {
      soundSystem.startBgm();
    } else if (!enabled) {
      soundSystem.stopBgm();
    }
  }

  private _onShutdown(): void {
    soundSystem.stopBgm();
    this.game.events.off(
      GAME_EVENTS.RESTART_ROUND,
      this._handleRestartMatchEvent,
      this,
    );
    this.game.events.off(
      GAME_EVENTS.TOGGLE_PAUSE,
      this._handleTogglePauseEvent,
      this,
    );
    this.game.events.off(
      GAME_EVENTS.SET_PAUSED,
      this._handleSetPausedEvent,
      this,
    );
    this.game.events.off(GAME_EVENTS.SET_BGM, this._handleSetBgmEvent, this);

    this._arenaVisuals.destroy();
    this._superDimRect.destroy();
    this._input.destroy();
    this._player.destroy();
    this._opponent.destroy();
    this._playerShadow.destroy();
    this._opponentShadow.destroy();
    this._hudGraphics.destroy();
    this._timerText.destroy();
    this._roundLabelText.destroy();
    this._bannerText.destroy();
    this._comboText.destroy();
    this._playerHpText.destroy();
    this._opponentHpText.destroy();
    this._playerSpecialHint.destroy();
    this._opponentSpecialHint.destroy();
  }

  // ─── Setup helpers ─────────────────────────────────────────────────────────

  private _createGround(): void {
    this._ground = this.physics.add.staticGroup();
    const tile = this._ground.create(W / 2, GROUND_Y + 1, '__DEFAULT') as
      Phaser.Physics.Arcade.Sprite;
    tile.setVisible(false);
    tile.setDisplaySize(W, 2);
    tile.refreshBody();
  }

  private _createFighters(): void {
    const p1Profile = FIGHTER_PROFILES[this._matchConfig.p1Fighter];
    const p2Profile = FIGHTER_PROFILES[this._matchConfig.p2Fighter];

    this._playerTrailHp = p1Profile.maxHp;
    this._opponentTrailHp = p2Profile.maxHp;

    this._playerShadow = this.add
      .ellipse(PLAYER_SPAWN_X, GROUND_Y + 2, 74, 14, 0x000000, 0.38)
      .setDepth(4);
    this._opponentShadow = this.add
      .ellipse(OPPONENT_SPAWN_X, GROUND_Y + 2, 74, 14, 0x000000, 0.38)
      .setDepth(4);

    this._player = new Fighter(
      this,
      PLAYER_SPAWN_X,
      GROUND_Y,
      'player',
      p1Profile,
      this._carry.p1Josh,
    );
    this._opponent = new Fighter(
      this,
      OPPONENT_SPAWN_X,
      GROUND_Y,
      'opponent',
      p2Profile,
      this._carry.p2Josh,
    );

    this._player.sprite.setDepth(6);
    this._opponent.sprite.setDepth(6);
    this._playerWasOnGround = true;
    this._opponentWasOnGround = true;
  }

  private _updateShadows(): void {
    const updateShadow = (
      shadow: Phaser.GameObjects.Ellipse,
      fighter: Fighter,
    ) => {
      const altitude = Math.max(0, GROUND_Y - fighter.y);
      const scale = Math.max(0.45, 1 - altitude / 260);
      shadow.x = fighter.x;
      shadow.setScale(fighter.isKo ? 1.25 : scale, scale);
      shadow.setAlpha(fighter.isKo ? 0.28 : 0.38 * scale);
    };

    updateShadow(this._playerShadow, this._player);
    updateShadow(this._opponentShadow, this._opponent);
  }

  private _setupCollisions(): void {
    this.physics.add.collider(this._player.sprite, this._ground);
    this.physics.add.collider(this._opponent.sprite, this._ground);
  }

  // ─── HUD & VFX ─────────────────────────────────────────────────────────────

  private _createHud(): void {
    this._hudGraphics = this.add.graphics().setDepth(20);

    const p1Tag =
      this._matchConfig.mode === '2p'
        ? `${this._player.profile.name} (P1)`
        : `${this._player.profile.name} (YOU)`;
    const p2Tag =
      this._matchConfig.mode === '2p'
        ? `${this._opponent.profile.name} (P2)`
        : `${this._opponent.profile.name} (CPU)`;

    const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Courier New", monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffd080',
      stroke: '#1a0a00',
      strokeThickness: 3,
    };

    this.add.text(P1_BAR_LEFT, 6, p1Tag, labelStyle).setDepth(21);
    this.add
      .text(P2_BAR_LEFT + BAR_W, 6, p2Tag, labelStyle)
      .setOrigin(1, 0)
      .setDepth(21);

    // Centre 60s countdown clock + round tag
    const timerBg = this.add.graphics().setDepth(20);
    timerBg.fillStyle(0x1a0800, 0.92);
    timerBg.fillRect(W / 2 - 34, 12, 68, 42);
    timerBg.lineStyle(2, 0xff9900, 1);
    timerBg.strokeRect(W / 2 - 34, 12, 68, 42);

    this._timerText = this.add
      .text(W / 2, 29, `${this._lastDisplayedSeconds}`, {
        fontFamily: '"Courier New", monospace',
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffdd88',
        stroke: '#3b1200',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(21);

    this._roundLabelText = this.add
      .text(W / 2, 47, `R${this._carry.roundNumber} / BO3`, {
        fontFamily: '"Courier New", monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffaa44',
      })
      .setOrigin(0.5)
      .setDepth(21);

    const hpStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Courier New", monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#ffeecc',
      stroke: '#1a0a00',
      strokeThickness: 3,
    };

    this._playerHpText = this.add
      .text(
        P1_BAR_LEFT,
        JOSH_Y + JOSH_H + 3,
        `${this._player.hp} / ${this._player.maxHp}`,
        hpStyle,
      )
      .setDepth(21);
    this._opponentHpText = this.add
      .text(
        P2_BAR_LEFT + BAR_W,
        JOSH_Y + JOSH_H + 3,
        `${this._opponent.hp} / ${this._opponent.maxHp}`,
        hpStyle,
      )
      .setOrigin(1, 0)
      .setDepth(21);

    const hintStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Courier New", monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#66ffff',
      stroke: '#1a0a00',
      strokeThickness: 3,
    };

    this._playerSpecialHint = this.add
      .text(P1_BAR_LEFT + 115, JOSH_Y + JOSH_H + 3, 'MAX JOSH! [U]', hintStyle)
      .setDepth(21)
      .setVisible(false);

    const p2Key = this._matchConfig.mode === '2p' ? '[.]' : '';
    this._opponentSpecialHint = this.add
      .text(
        P2_BAR_LEFT + BAR_W - 115,
        JOSH_Y + JOSH_H + 3,
        `MAX JOSH! ${p2Key}`.trim(),
        hintStyle,
      )
      .setOrigin(1, 0)
      .setDepth(21)
      .setVisible(false);

    this._bannerText = this.add
      .text(W / 2, H / 2 - 44, '', {
        fontFamily: '"Courier New", monospace',
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#ffd080',
        stroke: '#1a0800',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);

    this._comboText = this.add
      .text(W / 2, 102, '', {
        fontFamily: '"Courier New", monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffee55',
        stroke: '#3b1200',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(28)
      .setVisible(false);

    this._updateHud(0);
  }

  private _showBanner(label: string, color: string): void {
    this._bannerText.setText(label);
    this._bannerText.setColor(color);
    this._bannerText.setScale(1.15);
    this._bannerText.setVisible(true);

    this.tweens.add({
      targets: this._bannerText,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });
  }

  private _showComboCallout(hit: CombatHitEvent): void {
    soundSystem.playCombo(hit.comboCount);
    let text = '';
    if (hit.attackType === 'special') {
      const attacker =
        hit.attackerSide === 'player' ? this._player : this._opponent;
      text = `${attacker.profile.specialName.toUpperCase()}! KAMAAL!`;
    } else if (hit.comboCount >= 3) {
      text = `${hit.comboCount} HIT COMBO! DHAAKAD!`;
    } else if (hit.comboCount === 2) {
      text = '2 HIT COMBO! SHABAASH!';
    }

    if (!text) return;
    this._comboFadeTimer = 1100;
    this._comboText.setText(text);
    this._comboText.setColor(
      hit.attackType === 'special' ? '#66ffff' : '#ffee55',
    );
    this._comboText.setAlpha(1);
    this._comboText.setScale(1.16);
    this._comboText.setVisible(true);

    this.tweens.add({
      targets: this._comboText,
      scale: 1,
      duration: 160,
      ease: 'Back.easeOut',
    });
  }

  private _updateComboBanner(dt: number): void {
    if (this._comboFadeTimer <= 0) return;
    this._comboFadeTimer = Math.max(0, this._comboFadeTimer - dt);
    if (this._comboFadeTimer <= 250) {
      this._comboText.setAlpha(this._comboFadeTimer / 250);
    }
    if (this._comboFadeTimer === 0) {
      this._comboText.setVisible(false);
    }
  }

  private _updateTimerDisplay(secondsLeft: number): void {
    this._timerText.setText(`${secondsLeft}`);
    if (secondsLeft <= 10) {
      this._timerText.setColor('#ff4433');
      this._timerText.setScale(1.16);
      this.tweens.add({
        targets: this._timerText,
        scale: 1,
        duration: 180,
        ease: 'Quad.easeOut',
      });
    } else {
      this._timerText.setColor('#ffdd88');
    }
  }

  private _updateHud(delta: number): void {
    const pHp = this._player.hp;
    const oHp = this._opponent.hp;
    const pJosh = this._player.josh;
    const oJosh = this._opponent.josh;

    const decay = (TRAIL_DECAY_PER_SEC * delta) / 1000;
    this._playerTrailHp =
      this._playerTrailHp > pHp ? Math.max(pHp, this._playerTrailHp - decay) : pHp;
    this._opponentTrailHp =
      this._opponentTrailHp > oHp
        ? Math.max(oHp, this._opponentTrailHp - decay)
        : oHp;

    const hudKey = `${pHp}|${Math.round(this._playerTrailHp)}|${pJosh}|${oHp}|${Math.round(this._opponentTrailHp)}|${oJosh}|${this._carry.p1Rounds}|${this._carry.p2Rounds}`;
    if (hudKey === this._lastHudKey) return;
    this._lastHudKey = hudKey;

    this._hudGraphics.clear();
    this._drawHealthBar(
      P1_BAR_LEFT,
      pHp,
      this._player.maxHp,
      this._playerTrailHp,
      true,
    );
    this._drawHealthBar(
      P2_BAR_LEFT,
      oHp,
      this._opponent.maxHp,
      this._opponentTrailHp,
      false,
    );

    this._drawJoshBar(P1_BAR_LEFT, pJosh, true);
    this._drawJoshBar(P2_BAR_LEFT, oJosh, false);

    // Round win pips near center clock
    this._drawRoundPips(P1_BAR_LEFT + BAR_W - 8, 12, this._carry.p1Rounds, -1);
    this._drawRoundPips(P2_BAR_LEFT + 8, 12, this._carry.p2Rounds, 1);

    this._playerHpText.setText(`${pHp} / ${this._player.maxHp}`);
    this._opponentHpText.setText(`${oHp} / ${this._opponent.maxHp}`);
    this._playerSpecialHint.setVisible(pJosh >= MAX_JOSH);
    this._opponentSpecialHint.setVisible(oJosh >= MAX_JOSH);
  }

  private _drawHealthBar(
    x: number,
    hp: number,
    maxHp: number,
    trailHp: number,
    anchorRight: boolean,
  ): void {
    const g = this._hudGraphics;
    const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
    const trailRatio = Phaser.Math.Clamp(trailHp / maxHp, 0, 1);

    g.fillStyle(0x2a0808, 0.92);
    g.fillRect(x, BAR_Y, BAR_W, BAR_H);

    const trailW = Math.round(BAR_W * trailRatio);
    if (trailW > 0) {
      const trailX = anchorRight ? x + BAR_W - trailW : x;
      g.fillStyle(0xffe066, 0.9);
      g.fillRect(trailX, BAR_Y + 2, trailW, BAR_H - 4);
    }

    const fillColor =
      ratio > 0.5 ? 0x33cc44 : ratio > 0.25 ? 0xffaa00 : 0xee3322;
    const fillW = Math.round(BAR_W * ratio);
    if (fillW > 0) {
      const fillX = anchorRight ? x + BAR_W - fillW : x;
      g.fillStyle(fillColor, 1);
      g.fillRect(fillX, BAR_Y + 2, fillW, BAR_H - 4);
      g.fillStyle(0xffffff, 0.28);
      g.fillRect(fillX, BAR_Y + 2, fillW, 3);
    }

    g.lineStyle(2, 0xffd080, 1);
    g.strokeRect(x, BAR_Y, BAR_W, BAR_H);
  }

  private _drawJoshBar(x: number, josh: number, anchorRight: boolean): void {
    const g = this._hudGraphics;
    const w = 180;
    const barX = anchorRight ? x + BAR_W - w : x;
    const ratio = Phaser.Math.Clamp(josh / MAX_JOSH, 0, 1);

    g.fillStyle(0x0b1628, 0.9);
    g.fillRect(barX, JOSH_Y, w, JOSH_H);

    const fillW = Math.round(w * ratio);
    if (fillW > 0) {
      const fillX = anchorRight ? barX + w - fillW : barX;
      g.fillStyle(josh >= MAX_JOSH ? 0x66ffff : 0x2299ee, 1);
      g.fillRect(fillX, JOSH_Y + 1, fillW, JOSH_H - 2);
    }

    g.lineStyle(1, josh >= MAX_JOSH ? 0xffffff : 0x66aaee, 1);
    g.strokeRect(barX, JOSH_Y, w, JOSH_H);
  }

  private _drawRoundPips(
    startX: number,
    y: number,
    wonCount: number,
    dir: -1 | 1,
  ): void {
    const g = this._hudGraphics;
    for (let i = 0; i < MAX_ROUND_WINS; i++) {
      const px = startX + dir * i * 16;
      const won = i < wonCount;
      g.fillStyle(won ? 0xffd700 : 0x2a1404, 1);
      g.fillCircle(px, y, 5);
      g.lineStyle(1.5, won ? 0xffffff : 0x885522, 1);
      g.strokeCircle(px, y, 5);
    }
  }

  private _spawnDust(x: number, y: number, biasDir: -1 | 0 | 1): void {
    for (let i = 0; i < 4; i++) {
      const dx = biasDir !== 0 ? biasDir * (10 + i * 7) : (i - 1.5) * 14;
      const puff = this.add
        .rectangle(x + (i - 1.5) * 6, y - 3, 5, 5, 0xd9b382, 0.7)
        .setDepth(7);

      this.tweens.add({
        targets: puff,
        x: puff.x + dx,
        y: y - 10 - (i % 2) * 6,
        alpha: 0,
        scale: 0.4,
        duration: 210,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private _spawnHitFeedback(event: CombatHitEvent): void {
    const sparkColors = event.blocked
      ? [0x66ddff, 0xffffff, 0x3399ff]
      : event.attackType === 'special'
        ? [0x66ffff, 0xffdd44, 0xffffff]
        : [0xffdd44, 0xff6622, 0xffffff];
    const sparkCount = event.blocked
      ? 5
      : event.attackType === 'special'
        ? 10
        : 7;

    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + (i % 2) * 0.25;
      const dist = event.blocked ? 20 : event.attackType === 'special' ? 42 : 30;
      const size = event.blocked ? 4 : event.attackType === 'special' ? 7 : 6;
      const spark = this.add
        .rectangle(
          event.impactX,
          event.impactY,
          size,
          size,
          sparkColors[i % sparkColors.length],
        )
        .setDepth(25);

      this.tweens.add({
        targets: spark,
        x: event.impactX + Math.cos(angle) * dist,
        y: event.impactY + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.4,
        duration: 190,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }

    const label = event.blocked
      ? `BLOCK -${event.damage}`
      : `-${event.damage}`;
    const popup = this.add
      .text(event.impactX, event.impactY - 12, label, {
        fontFamily: '"Courier New", monospace',
        fontSize: event.blocked
          ? '12px'
          : event.attackType === 'special'
            ? '18px'
            : '15px',
        fontStyle: 'bold',
        color: event.blocked
          ? '#88eeff'
          : event.attackType === 'special'
            ? '#66ffff'
            : '#ffee55',
        stroke: '#1a0a00',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.tweens.add({
      targets: popup,
      y: event.impactY - 48,
      alpha: 0,
      duration: 440,
      ease: 'Cubic.easeOut',
      onComplete: () => popup.destroy(),
    });
  }
}
