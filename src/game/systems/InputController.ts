import Phaser from 'phaser';
import { GameMode, InputSnapshot } from '../types';

const DOUBLE_TAP_WINDOW_MS = 230;

const CAPTURED_KEY_CODES = [
  Phaser.Input.Keyboard.KeyCodes.SPACE,
  Phaser.Input.Keyboard.KeyCodes.UP,
  Phaser.Input.Keyboard.KeyCodes.DOWN,
  Phaser.Input.Keyboard.KeyCodes.LEFT,
  Phaser.Input.Keyboard.KeyCodes.RIGHT,
  Phaser.Input.Keyboard.KeyCodes.W,
  Phaser.Input.Keyboard.KeyCodes.A,
  Phaser.Input.Keyboard.KeyCodes.S,
  Phaser.Input.Keyboard.KeyCodes.D,
  Phaser.Input.Keyboard.KeyCodes.J,
  Phaser.Input.Keyboard.KeyCodes.K,
  Phaser.Input.Keyboard.KeyCodes.L,
  Phaser.Input.Keyboard.KeyCodes.U,
  Phaser.Input.Keyboard.KeyCodes.N,
  Phaser.Input.Keyboard.KeyCodes.M,
  Phaser.Input.Keyboard.KeyCodes.COMMA,
  Phaser.Input.Keyboard.KeyCodes.PERIOD,
];

const EMPTY_INPUT: InputSnapshot = {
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

interface PlayerKeyBindings {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  jump: Phaser.Input.Keyboard.Key[];
  crouch: Phaser.Input.Keyboard.Key[];
  punch: Phaser.Input.Keyboard.Key[];
  kick: Phaser.Input.Keyboard.Key[];
  block: Phaser.Input.Keyboard.Key[];
  special: Phaser.Input.Keyboard.Key[];
}

class TapTracker {
  private _lastLeftAt = -Infinity;
  private _lastRightAt = -Infinity;

  check(
    leftJustPressed: boolean,
    rightJustPressed: boolean,
    now: number,
  ): { dashLeft: boolean; dashRight: boolean } {
    let dashLeft = false;
    let dashRight = false;

    if (leftJustPressed) {
      if (now - this._lastLeftAt <= DOUBLE_TAP_WINDOW_MS) {
        dashLeft = true;
        this._lastLeftAt = -Infinity;
      } else {
        this._lastLeftAt = now;
      }
      this._lastRightAt = -Infinity;
    }

    if (rightJustPressed) {
      if (now - this._lastRightAt <= DOUBLE_TAP_WINDOW_MS) {
        dashRight = true;
        this._lastRightAt = -Infinity;
      } else {
        this._lastRightAt = now;
      }
      this._lastLeftAt = -Infinity;
    }

    return { dashLeft, dashRight };
  }
}

/**
 * Wraps Phaser's keyboard API for 1P or 2P local play, including
 * double-tap dash detection and clean teardown on scene shutdown.
 */
export class InputController {
  private readonly _kb: Phaser.Input.Keyboard.KeyboardPlugin;
  private readonly _mode: GameMode;
  private readonly _p1: PlayerKeyBindings;
  private readonly _p2: PlayerKeyBindings;
  private readonly _p1Tap = new TapTracker();
  private readonly _p2Tap = new TapTracker();
  private readonly _escape: Phaser.Input.Keyboard.Key;
  private readonly _restart: Phaser.Input.Keyboard.Key;
  private readonly _allKeys: Phaser.Input.Keyboard.Key[] = [];
  private _destroyed = false;

  constructor(scene: Phaser.Scene, mode: GameMode) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard plugin not available');
    this._kb = kb;
    this._mode = mode;

    kb.removeAllKeys(true, true);

    const add = (code: number) => {
      const k = kb.addKey(code, false, false);
      this._allKeys.push(k);
      return k;
    };

    const kA = add(Phaser.Input.Keyboard.KeyCodes.A);
    const kD = add(Phaser.Input.Keyboard.KeyCodes.D);
    const kW = add(Phaser.Input.Keyboard.KeyCodes.W);
    const kS = add(Phaser.Input.Keyboard.KeyCodes.S);
    const kSpace = add(Phaser.Input.Keyboard.KeyCodes.SPACE);
    const kJ = add(Phaser.Input.Keyboard.KeyCodes.J);
    const kK = add(Phaser.Input.Keyboard.KeyCodes.K);
    const kL = add(Phaser.Input.Keyboard.KeyCodes.L);
    const kU = add(Phaser.Input.Keyboard.KeyCodes.U);

    const kLeft = add(Phaser.Input.Keyboard.KeyCodes.LEFT);
    const kRight = add(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    const kUp = add(Phaser.Input.Keyboard.KeyCodes.UP);
    const kDown = add(Phaser.Input.Keyboard.KeyCodes.DOWN);

    const kN = add(Phaser.Input.Keyboard.KeyCodes.N);
    const kM = add(Phaser.Input.Keyboard.KeyCodes.M);
    const kComma = add(Phaser.Input.Keyboard.KeyCodes.COMMA);
    const kPeriod = add(Phaser.Input.Keyboard.KeyCodes.PERIOD);
    const kNum1 = add(Phaser.Input.Keyboard.KeyCodes.NUMPAD_ONE);
    const kNum2 = add(Phaser.Input.Keyboard.KeyCodes.NUMPAD_TWO);
    const kNum3 = add(Phaser.Input.Keyboard.KeyCodes.NUMPAD_THREE);
    const kNum0 = add(Phaser.Input.Keyboard.KeyCodes.NUMPAD_ZERO);

    this._escape = add(Phaser.Input.Keyboard.KeyCodes.ESC);
    this._restart = add(Phaser.Input.Keyboard.KeyCodes.R);

    this._p1 = {
      left: mode === '1p' ? [kA, kLeft] : [kA],
      right: mode === '1p' ? [kD, kRight] : [kD],
      jump: mode === '1p' ? [kW, kUp, kSpace] : [kW, kSpace],
      crouch: mode === '1p' ? [kS, kDown] : [kS],
      punch: [kJ],
      kick: [kK],
      block: [kL],
      special: [kU],
    };

    this._p2 = {
      left: [kLeft],
      right: [kRight],
      jump: [kUp],
      crouch: [kDown],
      punch: [kN, kNum1],
      kick: [kM, kNum2],
      block: [kComma, kNum3],
      special: [kPeriod, kNum0],
    };

    kb.addCapture(CAPTURED_KEY_CODES);
  }

  /** Call once per frame; returns P1, P2, and global control snapshots. */
  poll(now: number): {
    p1: InputSnapshot;
    p2: InputSnapshot;
    pausePressed: boolean;
    restartPressed: boolean;
  } {
    if (this._destroyed) {
      return {
        p1: EMPTY_INPUT,
        p2: EMPTY_INPUT,
        pausePressed: false,
        restartPressed: false,
      };
    }

    const down = Phaser.Input.Keyboard.JustDown;
    const pausePressed = down(this._escape);
    const restartPressed =
      down(this._restart) &&
      !this._restart.ctrlKey &&
      !this._restart.originalEvent?.metaKey;

    const p1 = this._readBindings(
      this._p1,
      this._p1Tap,
      now,
      pausePressed,
      restartPressed,
    );
    const p2 =
      this._mode === '2p'
        ? this._readBindings(
            this._p2,
            this._p2Tap,
            now,
            pausePressed,
            restartPressed,
          )
        : EMPTY_INPUT;

    return { p1, p2, pausePressed, restartPressed };
  }

  private _readBindings(
    b: PlayerKeyBindings,
    taps: TapTracker,
    now: number,
    pausePressed: boolean,
    restartPressed: boolean,
  ): InputSnapshot {
    const anyDown = (keys: Phaser.Input.Keyboard.Key[]) =>
      keys.some((k) => k.isDown);
    const anyJustDown = (keys: Phaser.Input.Keyboard.Key[]) =>
      keys.some((k) => Phaser.Input.Keyboard.JustDown(k));

    const left = anyDown(b.left);
    const right = anyDown(b.right);
    const leftTap = anyJustDown(b.left);
    const rightTap = anyJustDown(b.right);
    const { dashLeft, dashRight } = taps.check(leftTap, rightTap, now);

    const punchDown = anyJustDown(b.punch);
    const kickDown = anyJustDown(b.kick);
    const specialDown = anyJustDown(b.special);

    // Allow J+K (or N+M) chord as an alternative special trigger
    const chordSpecial =
      (punchDown && anyDown(b.kick)) || (kickDown && anyDown(b.punch));

    return {
      left,
      right,
      jump: anyDown(b.jump),
      crouch: anyDown(b.crouch),
      punch: punchDown && !chordSpecial,
      kick: kickDown && !chordSpecial,
      block: anyDown(b.block),
      special: specialDown || chordSpecial,
      dashLeft,
      dashRight,
      pausePressed,
      restartPressed,
    };
  }

  destroy(): void {
    if (this._destroyed) return;
    this._destroyed = true;

    if (!this._kb.manager) return;

    for (const key of this._allKeys) {
      this._kb.removeKey(key, true, true);
    }
    this._kb.removeCapture(CAPTURED_KEY_CODES);
  }
}
