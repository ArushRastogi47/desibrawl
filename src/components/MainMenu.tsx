import { useEffect, useMemo, useState } from 'react';
import { getFighterPortraitUrl } from '../game/art/FighterSprites';
import { ARENA_CONFIGS, ARENA_IDS } from '../game/data/arenas';
import { FIGHTER_IDS, FIGHTER_PROFILES } from '../game/data/fighters';
import { soundSystem } from '../game/systems/SoundSystem';
import { Difficulty, FighterId, GameMode, MatchConfig } from '../game/types';

interface MainMenuProps {
  wins: number;
  config: MatchConfig;
  onChangeConfig: (next: MatchConfig) => void;
  onPlay: () => void;
}

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export default function MainMenu({
  wins,
  config,
  onChangeConfig,
  onPlay,
}: MainMenuProps) {
  const [isMuted, setIsMuted] = useState(() => soundSystem.muted);
  const [bgmEnabled, setBgmEnabled] = useState(() => soundSystem.bgmEnabled);
  const [selectingSlot, setSelectingSlot] = useState<'p1' | 'p2'>('p1');

  const portraits = useMemo(() => {
    const map: Record<FighterId, string> = {
      raju: '',
      shera: '',
      meera: '',
      chacha: '',
    };
    for (const id of FIGHTER_IDS) {
      map[id] = getFighterPortraitUrl(FIGHTER_PROFILES[id]);
    }
    return map;
  }, []);

  const handleStart = () => {
    soundSystem.unlock();
    onPlay();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement.tagName === 'BUTTON'
        ) {
          return;
        }
        e.preventDefault();
        soundSystem.unlock();
        onPlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlay]);

  const setMode = (mode: GameMode) => onChangeConfig({ ...config, mode });
  const setDifficulty = (difficulty: Difficulty) =>
    onChangeConfig({ ...config, difficulty });

  const selectFighter = (id: FighterId) => {
    if (selectingSlot === 'p1') {
      onChangeConfig({ ...config, p1Fighter: id });
    } else {
      onChangeConfig({ ...config, p2Fighter: id });
    }
  };

  const p1Profile = FIGHTER_PROFILES[config.p1Fighter];
  const p2Profile = FIGHTER_PROFILES[config.p2Fighter];

  return (
    <div className="main-menu">
      <div className="menu-header">
        <div className="menu-badge">Best-of-3 Bazaar Championship</div>
        <h1 className="game-title">
          <span className="title-desi">DESI</span>
          <span className="title-brawl">BRAWL</span>
        </h1>
        <p className="game-subtitle">
          {p1Profile.name} vs {p2Profile.name} •{' '}
          {ARENA_CONFIGS[config.arena].name}
        </p>
      </div>

      {/* Mode, Difficulty & Arena Bar */}
      <div className="setup-row">
        <div className="setup-group">
          <span className="setup-label">Mode</span>
          <div className="pill-group">
            <button
              type="button"
              className={`pill-btn ${config.mode === '1p' ? 'active' : ''}`}
              onClick={() => setMode('1p')}
            >
              1P vs CPU
            </button>
            <button
              type="button"
              className={`pill-btn ${config.mode === '2p' ? 'active' : ''}`}
              onClick={() => setMode('2p')}
            >
              2P Local
            </button>
          </div>
        </div>

        {config.mode === '1p' && (
          <div className="setup-group">
            <span className="setup-label">CPU Level</span>
            <div className="pill-group">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={`pill-btn ${config.difficulty === diff ? 'active' : ''}`}
                  onClick={() => setDifficulty(diff)}
                >
                  {diff[0].toUpperCase() + diff.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="setup-group">
          <span className="setup-label">Arena</span>
          <div className="pill-group">
            {ARENA_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={`pill-btn ${config.arena === id ? 'active' : ''}`}
                onClick={() => onChangeConfig({ ...config, arena: id })}
              >
                {ARENA_CONFIGS[id].name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Fighter Roster Picker */}
      <div className="roster-section">
        <div className="roster-slot-tabs">
          <button
            type="button"
            className={`slot-tab ${selectingSlot === 'p1' ? 'active p1' : ''}`}
            onClick={() => setSelectingSlot('p1')}
          >
            P1: {p1Profile.name}
          </button>
          <span className="vs-divider">VS</span>
          <button
            type="button"
            className={`slot-tab ${selectingSlot === 'p2' ? 'active p2' : ''}`}
            onClick={() => setSelectingSlot('p2')}
          >
            {config.mode === '2p' ? 'P2' : 'CPU'}: {p2Profile.name}
          </button>
        </div>

        <div className="fighter-grid">
          {FIGHTER_IDS.map((id) => {
            const f = FIGHTER_PROFILES[id];
            const isP1 = config.p1Fighter === id;
            const isP2 = config.p2Fighter === id;
            const selectedByActive =
              (selectingSlot === 'p1' && isP1) ||
              (selectingSlot === 'p2' && isP2);

            return (
              <button
                key={id}
                type="button"
                className={`fighter-card ${selectedByActive ? 'selected' : ''}`}
                style={{ borderColor: selectedByActive ? f.accentHex : undefined }}
                onClick={() => selectFighter(id)}
              >
                <div className="fighter-badges">
                  {isP1 && <span className="tag tag-p1">P1</span>}
                  {isP2 && (
                    <span className="tag tag-p2">
                      {config.mode === '2p' ? 'P2' : 'CPU'}
                    </span>
                  )}
                </div>
                {portraits[id] && (
                  <img
                    src={portraits[id]}
                    alt={f.name}
                    className="fighter-portrait"
                  />
                )}
                <div className="fighter-name">{f.name}</div>
                <div className="fighter-title">{f.title}</div>
                <div className="fighter-special">★ {f.specialName}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Play + Audio Controls */}
      <div className="menu-actions">
        <button type="button" className="play-btn" onClick={handleStart}>
          ▶ FIGHT!
        </button>
        <button
          type="button"
          className="menu-btn"
          onClick={() => setIsMuted(soundSystem.toggleMute())}
          aria-pressed={isMuted}
        >
          {isMuted ? 'SFX: OFF' : 'SFX: ON'}
        </button>
        <button
          type="button"
          className="menu-btn"
          onClick={() => setBgmEnabled(soundSystem.toggleBgm())}
          aria-pressed={bgmEnabled}
        >
          {bgmEnabled ? 'Music: ON' : 'Music: OFF'}
        </button>
        {wins > 0 && (
          <div className="wins-pill" aria-label="Total 1P wins">
            1P Wins: <strong>{wins}</strong>
          </div>
        )}
      </div>

      {/* Compact Controls Legend */}
      <div className="controls-legend">
        <h3>Controls ({config.mode === '1p' ? '1P vs CPU' : '2P Local'})</h3>
        {config.mode === '1p' ? (
          <div className="controls-grid">
            <span><kbd>A</kbd>/<kbd>D</kbd> or <kbd>←</kbd>/<kbd>→</kbd> Move (2×Dash)</span>
            <span><kbd>W</kbd>/<kbd>↑</kbd>/<kbd>Space</kbd> Jump</span>
            <span><kbd>S</kbd>/<kbd>↓</kbd> Crouch</span>
            <span><kbd>J</kbd> Punch (Chain <kbd>J</kbd>→<kbd>J</kbd>→<kbd>K</kbd>)</span>
            <span><kbd>K</kbd> Kick (<kbd>↓+K</kbd> Sweep)</span>
            <span><kbd>L</kbd> Block</span>
            <span><kbd>U</kbd> / <kbd>J+K</kbd> Special (Max Josh)</span>
            <span><kbd>Esc</kbd> Pause • <kbd>R</kbd> Rematch</span>
          </div>
        ) : (
          <div className="controls-grid">
            <span><strong>P1:</strong> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> + <kbd>J</kbd> Punch <kbd>K</kbd> Kick <kbd>L</kbd> Block <kbd>U</kbd> Special</span>
            <span><strong>P2:</strong> <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> + <kbd>N</kbd>/<kbd>1</kbd> Punch <kbd>M</kbd>/<kbd>2</kbd> Kick <kbd>,</kbd>/<kbd>3</kbd> Block <kbd>.</kbd>/<kbd>0</kbd> Special</span>
          </div>
        )}
      </div>
    </div>
  );
}
