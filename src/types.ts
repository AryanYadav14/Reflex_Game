export type ThemeMode = 'dark' | 'light';

export type GameId = 'hub' | 'f1' | 'mole' | 'rhythm';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GameMeta {
  id: Exclude<GameId, 'hub'>;
  title: string;
  subtitle: string;
  tagline: string;
  badge: string;
  accentDark: string;
  accentLight: string;
  gradientDark: string;
  gradientLight: string;
  emoji: string;
  howToPlay: string;
}

export const GAMES: GameMeta[] = [
  {
    id: 'f1',
    title: 'TURBO LIGHTS',
    subtitle: 'F1 Reflex Start',
    tagline: 'Wait for all 5 red lights to go out, then launch like a pro F1 driver!',
    badge: 'SPEED TEST',
    accentDark: '#ff3366',
    accentLight: '#ff2d55',
    gradientDark: 'linear-gradient(135deg, #ff2e63 0%, #ff8a00 100%)',
    gradientLight: 'linear-gradient(135deg, #ff3b6b 0%, #ff9500 100%)',
    emoji: '🏎️',
    howToPlay: 'Listen to the 5 starting beeps — tap the instant the lights turn OFF!',
  },
  {
    id: 'mole',
    title: 'MOLE SMASH',
    subtitle: '3D Whack Arena',
    tagline: 'Pick Easy, Medium, or Hard and bonk 10 speedy 3D moles against the clock!',
    badge: '3 LEVELS',
    accentDark: '#00f5a0',
    accentLight: '#00b87a',
    gradientDark: 'linear-gradient(135deg, #00f5a0 0%, #00d9f5 100%)',
    gradientLight: 'linear-gradient(135deg, #00c985 0%, #0099ff 100%)',
    emoji: '🔨',
    howToPlay: 'Smash 10 popping moles as fast as you can before they duck back down!',
  },
  {
    id: 'rhythm',
    title: 'BEAT DASH',
    subtitle: 'Dance Tile Rush',
    tagline: 'Tap the glowing dance tiles to start the music — survive as the beat speeds up!',
    badge: 'ENDLESS RUSH',
    accentDark: '#b84dff',
    accentLight: '#8a2be2',
    gradientDark: 'linear-gradient(135deg, #a855f7 0%, #ec4899 55%, #f59e0b 100%)',
    gradientLight: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 55%, #f59e0b 100%)',
    emoji: '🎵',
    howToPlay: 'Tap the glowing tile to begin, hit every beat tile, and rack up mega combos!',
  },
];
