export type GameCategory =
  | 'Action'
  | 'Racing'
  | 'Arcade'
  | 'Sports'
  | 'Hypercasual'
  | 'Puzzle'
  | 'Clicker'
  | 'Board';

export type GameId =
  | 'apex-turbo'
  | 'striker-penalty'
  | 'sky-hop'
  | 'core-tycoon'
  | 'starship-defense'
  | 'brick-breaker'
  | 'serpent-grid'
  | 'merge-2048'
  | 'mine-grid'
  | 'four-in-row';

export type ScoreDirection = 'higher' | 'lower';

export interface GameMeta {
  id: GameId;
  title: string;
  studio: string;
  category: GameCategory;
  modeLabel: string;
  rating: number;
  basePlays: number;
  isHot?: boolean;
  isNew?: boolean;
  tagline: string;
  description: string;
  controlsHint: string;
  image: string;
  scoreUnit: string;
  scoreDirection: ScoreDirection;
}

export interface PlayerProgress {
  bestScores: Partial<Record<GameId, number>>;
  playCounts: Partial<Record<GameId, number>>;
  favorites: GameId[];
  likedIds: GameId[];
  recentIds: GameId[];
  muted: boolean;
}
