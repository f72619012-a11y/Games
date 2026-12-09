import { GameId, PlayerProgress, ScoreDirection } from '../types/game';

const STORAGE_KEY = 'playdeck_progress_v2';

const DEFAULT_PROGRESS: PlayerProgress = {
  bestScores: {},
  playCounts: {},
  favorites: [],
  likedIds: [],
  recentIds: [],
  muted: false,
};

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      bestScores: parsed.bestScores ?? {},
      playCounts: parsed.playCounts ?? {},
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateBestScore(
  current: PlayerProgress,
  gameId: GameId,
  score: number,
  direction: ScoreDirection
): PlayerProgress {
  const prev = current.bestScores[gameId];
  const isBetter =
    prev === undefined || (direction === 'higher' ? score > prev : score < prev);
  if (!isBetter) return current;

  const next: PlayerProgress = {
    ...current,
    bestScores: {
      ...current.bestScores,
      [gameId]: score,
    },
  };
  saveProgress(next);
  return next;
}

export function incrementPlayCount(current: PlayerProgress, gameId: GameId): PlayerProgress {
  const nextRecent = [gameId, ...current.recentIds.filter((id) => id !== gameId)].slice(0, 6);
  const next: PlayerProgress = {
    ...current,
    playCounts: {
      ...current.playCounts,
      [gameId]: (current.playCounts[gameId] ?? 0) + 1,
    },
    recentIds: nextRecent,
  };
  saveProgress(next);
  return next;
}
