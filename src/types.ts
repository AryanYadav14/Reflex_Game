export type ThemeMode = 'dark' | 'light';

export type GameId = 'hub' | 'f1' | 'mole' | 'rhythm';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GameMeta {
  id: Exclude<GameId, 'hub'>;
  title: string;
  subtitle: string;
  tagline: string;
  howToPlay: string;
  accentDark: string;
  accentLight: string;
}

export const GAMES: GameMeta[] = [
  {
    id: 'f1',
    title: 'Turbo Lights',
    subtitle: 'Formula start reaction',
    tagline: 'Track the five red start lights, hold your nerve through the beeps, and launch the instant they go out.',
    howToPlay: 'Wait for all five red lights to extinguish, then tap anywhere or press Space.',
    accentDark: '#ff4522',
    accentLight: '#e63917',
  },
  {
    id: 'mole',
    title: 'Mole Smash',
    subtitle: 'Three-speed reflex arena',
    tagline: 'Choose Easy, Medium, or Hard and clear ten rising targets against a live precision stopwatch.',
    howToPlay: 'Tap each rising mole directly across the 3D board to clear ten in record time.',
    accentDark: '#16c784',
    accentLight: '#0f9d68',
  },
  {
    id: 'rhythm',
    title: 'Beat Dash',
    subtitle: 'Fullscreen rhythm highway',
    tagline: 'Tap the first illuminated tile to start the beat, hit every color lane, and survive as the tempo climbs.',
    howToPlay: 'Tap directly on the glowing highway lanes, use the four color plates, or press D, F, J, K.',
    accentDark: '#3b82f6',
    accentLight: '#2563eb',
  },
];
