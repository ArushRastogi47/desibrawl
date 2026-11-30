import { useCallback, useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { createGameConfig, GAME_EVENTS } from '../game/config';
import { soundSystem } from '../game/systems/SoundSystem';
import { MatchConfig, RoundResult } from '../game/types';
import GameHUD from './GameHUD';

interface GameCanvasProps {
  matchConfig: MatchConfig;
  isTooSmall: boolean;
  onPlayerWin: () => void;
  onReturnToMenu: () => void;
}

const SCROLL_PREVENTION_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export default function GameCanvas({
  matchConfig,
  isTooSmall,
  onPlayerWin,
  onReturnToMenu,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const startedRef = useRef(false);

  const matchConfigRef = useRef(matchConfig);
  matchConfigRef.current = matchConfig;
  const onReturnToMenuRef = useRef(onReturnToMenu);
  onReturnToMenuRef.current = onReturnToMenu;
  const onPlayerWinRef = useRef(onPlayerWin);
  onPlayerWinRef.current = onPlayerWin;

  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(() => soundSystem.muted);
  const [bgmEnabled, setBgmEnabled] = useState(() => soundSystem.bgmEnabled);
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || startedRef.current) return;
    startedRef.current = true;

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (!SCROLL_PREVENTION_CODES.has(e.code)) return;
      e.preventDefault();

      if (
        e.code === 'Space' &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement.tagName === 'BUTTON' &&
        !document.activeElement.closest('.stage-overlay')
      ) {
        document.activeElement.blur();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown, { passive: false });

    const config = createGameConfig(container, {
      matchConfig: matchConfigRef.current,
      onReturnToMenu: () => onReturnToMenuRef.current(),
      onGameOver: (result) => {
        setRoundResult(result);
        if (result.mode === '1p' && result.outcome === 'win') {
          onPlayerWinRef.current();
        }
      },
      onPauseChange: (paused) => setIsPaused(paused),
      onRoundReset: () => {
        setRoundResult(null);
        setIsPaused(false);
      },
    });

    const game = new Phaser.Game(config);
    gameRef.current = game;

    let rafId = 0;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
              gameRef.current?.scale.refresh();
            });
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      soundSystem.stopBgm();
      window.removeEventListener('keydown', handleWindowKeyDown);
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();

      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
      startedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isTooSmall) {
      gameRef.current?.events.emit(GAME_EVENTS.SET_PAUSED, true);
    }
  }, [isTooSmall]);

  const handleTogglePause = useCallback(() => {
    soundSystem.unlock();
    gameRef.current?.events.emit(GAME_EVENTS.TOGGLE_PAUSE);
  }, []);

  const handleRestart = useCallback(() => {
    soundSystem.unlock();
    gameRef.current?.events.emit(GAME_EVENTS.RESTART_ROUND);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundSystem.toggleMute();
    setIsMuted(nextMuted);
    if (!nextMuted && soundSystem.bgmEnabled) {
      gameRef.current?.events.emit(GAME_EVENTS.SET_BGM, true);
    }
  }, []);

  const handleToggleBgm = useCallback(() => {
    soundSystem.unlock();
    const next = soundSystem.toggleBgm();
    setBgmEnabled(next);
    gameRef.current?.events.emit(GAME_EVENTS.SET_BGM, next);
  }, []);

  return (
    <GameHUD
      mode={matchConfig.mode}
      isPaused={isPaused}
      isMuted={isMuted}
      bgmEnabled={bgmEnabled}
      roundResult={roundResult}
      onToggleMute={handleToggleMute}
      onToggleBgm={handleToggleBgm}
      onTogglePause={handleTogglePause}
      onRestart={handleRestart}
      onReturnToMenu={onReturnToMenu}
    >
      <div ref={containerRef} className="game-container" />
    </GameHUD>
  );
}
