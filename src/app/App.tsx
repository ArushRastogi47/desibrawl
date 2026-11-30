import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import ErrorBoundary from '../components/ErrorBoundary';
import MainMenu from '../components/MainMenu';
import { MatchConfig } from '../game/types';
import './App.css';

const GameCanvas = lazy(() => import('../components/GameCanvas'));

type View = 'menu' | 'game';

const WINS_STORAGE_KEY = 'desibrawl_wins';
const MIN_VIEWPORT_WIDTH = 640;
const MIN_VIEWPORT_HEIGHT = 420;

const DEFAULT_MATCH_CONFIG: MatchConfig = {
  mode: '1p',
  difficulty: 'normal',
  p1Fighter: 'raju',
  p2Fighter: 'shera',
  arena: 'bazaar',
};

function readSavedWins(): number {
  try {
    const raw = window.localStorage.getItem(WINS_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function checkViewportTooSmall(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < MIN_VIEWPORT_WIDTH ||
    window.innerHeight < MIN_VIEWPORT_HEIGHT
  );
}

export default function App() {
  const [view, setView] = useState<View>('menu');
  const [wins, setWins] = useState<number>(readSavedWins);
  const [matchConfig, setMatchConfig] =
    useState<MatchConfig>(DEFAULT_MATCH_CONFIG);
  const [isTooSmall, setIsTooSmall] = useState<boolean>(checkViewportTooSmall);

  useEffect(() => {
    const handleResize = () => {
      setIsTooSmall(checkViewportTooSmall());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePlayerWin = useCallback(() => {
    setWins((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(WINS_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return next;
    });
  }, []);

  const handlePlay = useCallback(() => setView('game'), []);
  const handleReturnToMenu = useCallback(() => setView('menu'), []);

  return (
    <div className="app">
      <ErrorBoundary onReset={handleReturnToMenu}>
        {view === 'menu' && (
          <MainMenu
            wins={wins}
            config={matchConfig}
            onChangeConfig={setMatchConfig}
            onPlay={handlePlay}
          />
        )}

        {view === 'game' && (
          <Suspense
            fallback={<div className="loading-stage">Loading Arena…</div>}
          >
            <GameCanvas
              matchConfig={matchConfig}
              isTooSmall={isTooSmall}
              onPlayerWin={handlePlayerWin}
              onReturnToMenu={handleReturnToMenu}
            />
          </Suspense>
        )}
      </ErrorBoundary>

      {isTooSmall && (
        <div
          className="viewport-warning"
          role="alert"
          aria-live="polite"
        >
          <div className="overlay-card">
            <h2 className="overlay-title">VIEWPORT TOO SMALL</h2>
            <p className="overlay-subtitle">
              Desi Brawl is built for desktop keyboard play. Please resize your
              browser window to at least {MIN_VIEWPORT_WIDTH}×{MIN_VIEWPORT_HEIGHT}.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
