import { ReactNode } from 'react';
import { GameMode, RoundResult } from '../game/types';
import GameOver from './GameOver';

interface GameHUDProps {
  mode: GameMode;
  isPaused: boolean;
  isMuted: boolean;
  bgmEnabled: boolean;
  roundResult: RoundResult | null;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  children: ReactNode;
}

/**
 * React shell around the Phaser canvas: top bar with audio/pause/menu buttons,
 * central game stage with Pause/GameOver overlays, and mode-aware controls bar.
 */
export default function GameHUD({
  mode,
  isPaused,
  isMuted,
  bgmEnabled,
  roundResult,
  onToggleMute,
  onToggleBgm,
  onTogglePause,
  onRestart,
  onReturnToMenu,
  children,
}: GameHUDProps) {
  return (
    <div className="game-shell">
      <header className="game-topbar">
        <span className="game-topbar-title">
          <span className="title-desi">DESI</span>
          <span className="title-brawl">BRAWL</span>
        </span>
        <div className="topbar-actions">
          <button
            type="button"
            className="menu-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleBgm();
            }}
            aria-pressed={bgmEnabled}
          >
            {bgmEnabled ? 'Music: ON' : 'Music: OFF'}
          </button>
          <button
            type="button"
            className="menu-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-pressed={isMuted}
          >
            {isMuted ? 'SFX: OFF' : 'SFX: ON'}
          </button>
          <button
            type="button"
            className="menu-btn"
            disabled={roundResult !== null}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
          >
            {isPaused ? 'Resume (Esc)' : 'Pause (Esc)'}
          </button>
          <button
            type="button"
            className="menu-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnToMenu();
            }}
          >
            ← Menu
          </button>
        </div>
      </header>

      <main className="game-stage">
        {children}

        {isPaused && roundResult === null && (
          <div
            className="stage-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Game paused"
          >
            <div className="overlay-card">
              <h2 className="overlay-title">PAUSED</h2>
              <p className="overlay-subtitle">Catch your breath in the bazaar</p>
              <div className="overlay-actions">
                <button
                  type="button"
                  className="play-btn overlay-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePause();
                  }}
                >
                  ▶ Resume (Esc)
                </button>
                <button
                  type="button"
                  className="menu-btn overlay-secondary-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                >
                  ↻ Restart Match
                </button>
                <button
                  type="button"
                  className="menu-btn overlay-secondary-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onReturnToMenu();
                  }}
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {roundResult !== null && (
          <GameOver
            result={roundResult}
            onRestart={onRestart}
            onReturnToMenu={onReturnToMenu}
          />
        )}
      </main>

      <footer className="game-controls-bar" aria-label="Game controls">
        {mode === '1p' ? (
          <>
            <span><kbd>A</kbd>/<kbd>D</kbd> or <kbd>←</kbd>/<kbd>→</kbd> Move (2×Dash)</span>
            <span><kbd>W</kbd>/<kbd>↑</kbd>/<kbd>Space</kbd> Jump</span>
            <span><kbd>S</kbd>/<kbd>↓</kbd> Crouch</span>
            <span><kbd>J</kbd> Punch</span>
            <span><kbd>K</kbd> Kick (<kbd>↓+K</kbd> Sweep)</span>
            <span><kbd>L</kbd> Block</span>
            <span><kbd>U</kbd>/<kbd>J+K</kbd> Special</span>
            <span><kbd>R</kbd> Rematch • <kbd>Esc</kbd> Pause</span>
          </>
        ) : (
          <>
            <span><strong>P1:</strong> <kbd>WASD</kbd> Move • <kbd>J</kbd> Punch • <kbd>K</kbd> Kick • <kbd>L</kbd> Block • <kbd>U</kbd> Special</span>
            <span><strong>P2:</strong> <kbd>Arrows</kbd> Move • <kbd>N</kbd>/<kbd>1</kbd> Punch • <kbd>M</kbd>/<kbd>2</kbd> Kick • <kbd>,</kbd>/<kbd>3</kbd> Block • <kbd>.</kbd>/<kbd>0</kbd> Special</span>
            <span><kbd>Esc</kbd> Pause</span>
          </>
        )}
      </footer>
    </div>
  );
}
