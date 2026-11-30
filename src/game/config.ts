import Phaser from 'phaser';
import { FightScene } from './scenes/FightScene';
import { GameEventBridge } from './types';

export const GAME_REGISTRY_BRIDGE_KEY = 'bridge';

export const GAME_EVENTS = {
  RESTART_ROUND: 'desibrawl:restart-round',
  TOGGLE_PAUSE: 'desibrawl:toggle-pause',
  SET_PAUSED: 'desibrawl:set-paused',
  SET_BGM: 'desibrawl:set-bgm',
} as const;

export function getSceneBridge(scene: Phaser.Scene): GameEventBridge {
  const bridge = scene.registry.get(GAME_REGISTRY_BRIDGE_KEY) as
    | GameEventBridge
    | undefined;
  if (!bridge) throw new Error('Event bridge not initialised on game registry');
  return bridge;
}

export function createGameConfig(
  parent: HTMLElement,
  bridge: GameEventBridge,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: 800,
    height: 450,
    pixelArt: true,
    backgroundColor: '#1a0a00',
    scene: [FightScene],
    callbacks: {
      preBoot: (game) => {
        game.registry.set(GAME_REGISTRY_BRIDGE_KEY, bridge);
      },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 900 },
        debug: false,
      },
    },
  };
}
