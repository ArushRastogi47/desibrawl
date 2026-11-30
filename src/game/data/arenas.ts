import { ArenaId } from '../types';

export interface ArenaConfig {
  id: ArenaId;
  name: string;
  subtitle: string;
  accentHex: string;
}

export const ARENA_IDS: readonly ArenaId[] = ['bazaar', 'rooftop'];

export const ARENA_CONFIGS: Record<ArenaId, ArenaConfig> = {
  bazaar: {
    id: 'bazaar',
    name: 'Chandni Bazaar',
    subtitle: 'Evening Market, Chai Stall & Festival Bunting',
    accentHex: '#ff9900',
  },
  rooftop: {
    id: 'rooftop',
    name: 'Jaipur Rooftop',
    subtitle: 'Sunset Fort Skyline, Diyas & Flying Kites',
    accentHex: '#ff5544',
  },
};
