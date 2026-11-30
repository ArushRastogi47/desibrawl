import { RoundResult } from '../game/types';

interface GameOverProps {
  result: RoundResult;
  onRestart: () => void;
  onReturnToMenu: () => void;
}

function getReasonLabel(result: RoundResult): string {
  if (result.reason === 'ko') {
    if (result.outcome === 'draw') return 'Double Knockout!';
    return `Final Round Knockout (${result.p1Rounds} – ${result.p2Rounds})`;
  }
  if (result.outcome === 'draw') return 'Time Up — Even Match!';
  return `Time Up Decision (${result.p1Rounds} – ${result.p2Rounds})`;
}

export default function GameOver({
  result,
  onRestart,
  onReturnToMenu,
}: GameOverProps) {
  const p2Tag = result.mode === '2p' ? `${result.p2Name} (P2)` : `${result.p2Name} (CPU)`;
  const p1Tag = result.mode === '2p' ? `${result.p1Name} (P1)` : `${result.p1Name} (YOU)`;

  return (
    <div
      className="stage-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Match result"
    >
      <div className={`overlay-card outcome-${result.outcome}`}>
        <h2 className="overlay-title">{result.winnerLabel}</h2>
        <p className="overlay-subtitle">{getReasonLabel(result)}</p>

        <div className="result-stats">
          <div className="stat-row">
            <span>Rounds (BO3)</span>
            <strong>
              {result.p1Rounds} – {result.p2Rounds}
            </strong>
          </div>
          <div className="stat-row">
            <span>{p1Tag}</span>
            <strong>
              {result.p1Hp} HP • Max {result.p1MaxCombo} Hit
            </strong>
          </div>
          <div className="stat-row">
            <span>{p2Tag}</span>
            <strong>
              {result.p2Hp} HP • Max {result.p2MaxCombo} Hit
            </strong>
          </div>
          <div className="stat-row">
            <span>Time Remaining</span>
            <strong>{result.timeRemainingSec}s</strong>
          </div>
        </div>

        <div className="overlay-actions">
          <button
            type="button"
            className="play-btn overlay-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
          >
            ↻ Rematch (R)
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
  );
}
