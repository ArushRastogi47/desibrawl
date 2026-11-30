import { FighterId } from '../types';

export type HeadgearStyle = 'headband' | 'turban' | 'braid' | 'cap';

export interface FighterPaletteConfig {
  skin: string;
  skinShade: string;
  skinHi: string;
  kurta: string;
  kurtaShade: string;
  kurtaHi: string;
  dhoti: string;
  dhotiShade: string;
  belt: string;
  headgear: string;
  headgearAccent: string;
  hair: string;
  facialHair: string | null;
  glasses: boolean;
  headStyle: HeadgearStyle;
  energy: string;
  energyCore: string;
  guardAura: string;
}

export interface FighterProfile {
  id: FighterId;
  name: string;
  title: string;
  specialName: string;
  specialVelX: number;
  specialVelY: number;
  maxHp: number;
  walkSpeed: number;
  jumpVel: number;
  damageScale: number;
  attackTimeScale: number;
  reachBonusPx: number;
  accentHex: string;
  summary: string;
  palette: FighterPaletteConfig;
}

export const FIGHTER_IDS: readonly FighterId[] = [
  'raju',
  'shera',
  'meera',
  'chacha',
];

export const FIGHTER_PROFILES: Record<FighterId, FighterProfile> = {
  raju: {
    id: 'raju',
    name: 'RAJU',
    title: 'Bazaar Brawler',
    specialName: 'Chai-Steam Upper',
    specialVelX: 220,
    specialVelY: -360,
    maxHp: 100,
    walkSpeed: 195,
    jumpVel: -630,
    damageScale: 1.0,
    attackTimeScale: 1.0,
    reachBonusPx: 0,
    accentHex: '#3388ff',
    summary: 'Balanced speed, solid reach & crisp uppercut special',
    palette: {
      skin: '#e8a878',
      skinShade: '#bd7c52',
      skinHi: '#f7c59f',
      kurta: '#2358d4',
      kurtaShade: '#16388a',
      kurtaHi: '#4e84ff',
      dhoti: '#ff8c1a',
      dhotiShade: '#c45b00',
      belt: '#ffd700',
      headgear: '#ff3b30',
      headgearAccent: '#ffd700',
      hair: '#171210',
      facialHair: '#1f1612',
      glasses: false,
      headStyle: 'headband',
      energy: '#ffaa22',
      energyCore: '#fff6b3',
      guardAura: '#66ccff',
    },
  },
  shera: {
    id: 'shera',
    name: 'SHERA',
    title: 'Akhada Pehlwan',
    specialName: 'Dholak Slam',
    specialVelX: 350,
    specialVelY: 0,
    maxHp: 115,
    walkSpeed: 165,
    jumpVel: -595,
    damageScale: 1.18,
    attackTimeScale: 1.1,
    reachBonusPx: 2,
    accentHex: '#ee4433',
    summary: 'Heavy powerhouse — highest HP and crushing strikes',
    palette: {
      skin: '#c88352',
      skinShade: '#9a5b32',
      skinHi: '#dfa172',
      kurta: '#961a1a',
      kurtaShade: '#5f0d0d',
      kurtaHi: '#c83232',
      dhoti: '#1d7527',
      dhotiShade: '#0f4716',
      belt: '#e08b1d',
      headgear: '#cc1f1f',
      headgearAccent: '#ff5c4d',
      hair: '#24130a',
      facialHair: '#24130a',
      glasses: false,
      headStyle: 'turban',
      energy: '#ff4422',
      energyCore: '#ffd299',
      guardAura: '#ffaa44',
    },
  },
  meera: {
    id: 'meera',
    name: 'MEERA',
    title: 'Lathi Acrobat',
    specialName: 'Lathi Whirl',
    specialVelX: 380,
    specialVelY: 0,
    maxHp: 92,
    walkSpeed: 230,
    jumpVel: -670,
    damageScale: 0.92,
    attackTimeScale: 0.9,
    reachBonusPx: 14,
    accentHex: '#e84393',
    summary: 'Fast footwork, high jump & long-reach strikes',
    palette: {
      skin: '#dca073',
      skinShade: '#ae724a',
      skinHi: '#f2bc93',
      kurta: '#c82373',
      kurtaShade: '#88114a',
      kurtaHi: '#f0529e',
      dhoti: '#118a88',
      dhotiShade: '#0a5857',
      belt: '#ffd84d',
      headgear: '#ffd84d',
      headgearAccent: '#ff85c0',
      hair: '#171112',
      facialHair: null,
      glasses: false,
      headStyle: 'braid',
      energy: '#ff4da6',
      energyCore: '#ffe0f0',
      guardAura: '#ff88cc',
    },
  },
  chacha: {
    id: 'chacha',
    name: 'CHACHA',
    title: 'Chai-Stall Trickster',
    specialName: 'Kettle Cyclone',
    specialVelX: 310,
    specialVelY: 0,
    maxHp: 96,
    walkSpeed: 208,
    jumpVel: -635,
    damageScale: 0.95,
    attackTimeScale: 0.82,
    reachBonusPx: 4,
    accentHex: '#f5b027',
    summary: 'Rapid startup & recovery — excels at quick counters',
    palette: {
      skin: '#d99a6c',
      skinShade: '#a66d46',
      skinHi: '#eeb68c',
      kurta: '#d98a18',
      kurtaShade: '#985c08',
      kurtaHi: '#f7b747',
      dhoti: '#ece3d0',
      dhotiShade: '#b7ac95',
      belt: '#663a18',
      headgear: '#f4efe6',
      headgearAccent: '#ff9900',
      hair: '#d5d5d5',
      facialHair: '#e5e5e5',
      glasses: true,
      headStyle: 'cap',
      energy: '#44ddcc',
      energyCore: '#e6fffb',
      guardAura: '#66eecc',
    },
  },
};
