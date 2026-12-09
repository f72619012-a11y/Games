import { useMemo, useState } from 'react';
import {
  Heart,
  Play,
  Search,
  Shuffle,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GAMES } from '../data/games';
import { GameId, GameMeta, PlayerProgress } from '../types/game';
import { GameImage } from './GameImage';
import { NavFilter } from './Navbar';

type SortOption = 'popular' | 'rating' | 'newest';

interface HubViewProps {
  progress: PlayerProgress;
  activeFilter: NavFilter;
  onChangeFilter: (filter: NavFilter) => void;
  onLaunchGame: (id: GameId) => void;
  onToggleFavorite: (id: GameId) => void;
  onToggleMute: () => void;
}

const FILTER_TABS: { label: string; value: NavFilter }[] = [
  { label: 'All', value: 'All' },
  { label: 'Racing', value: 'Racing' },
  { label: 'Sports', value: 'Sports' },
  { label: 'Action', value: 'Action' },
  { label: 'Arcade', value: 'Arcade' },
  { label: 'Hypercasual', value: 'Hypercasual' },
  { label: 'Puzzle', value: 'Puzzle' },
  { label: 'Clicker', value: 'Clicker' },
  { label: 'Board', value: 'Board' },
  { label: 'Favorites', value: 'Favorites' },
];

export function formatBestScore(game: GameMeta, best: number | undefined): string {
  if (best === undefined) return 'No record yet';
  if (game.scoreUnit === 'sec') return `Best: ${best}s`;
  if (game.scoreUnit === 'wins') return `Wins: ${best}`;
  return `Best: ${best.toLocaleString()} pts`;
}

function formatTotalPlays(base: number, localPlays: number): string {
  const total = base + localPlays;
  if (total >= 1000) return `${(total / 1000).toFixed(1)}k`;
  return String(total);
}

export function HubView({
  progress,
  activeFilter,
  onChangeFilter,
  onLaunchGame,
  onToggleFavorite,
  onToggleMute,
}: HubViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('popular');
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const featuredGame = GAMES[spotlightIndex % GAMES.length];

  const totalLocalPlays = useMemo(
    () => Object.values(progress.playCounts).reduce((sum, count) => sum + (count ?? 0), 0),
    [progress.playCounts]
  );

  const genreCount = useMemo(
    () => new Set(GAMES.map((g) => g.category)).size,
    []
  );

  const recentGames = useMemo(
    () =>
      progress.recentIds
        .map((id) => GAMES.find((g) => g.id === id))
        .filter((g): g is GameMeta => Boolean(g)),
    [progress.recentIds]
  );

  const filteredGames = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = GAMES.filter((game) => {
      if (activeFilter === 'Favorites' && !progress.favorites.includes(game.id)) {
        return false;
      }
      if (
        activeFilter !== 'All' &&
        activeFilter !== 'Favorites' &&
        game.category !== activeFilter
      ) {
        return false;
      }
      if (query) {
        return (
          game.title.toLowerCase().includes(query) ||
          game.studio.toLowerCase().includes(query) ||
          game.category.toLowerCase().includes(query) ||
          game.tagline.toLowerCase().includes(query)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'newest') return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
      const aTotal = a.basePlays + (progress.playCounts[a.id] ?? 0);
      const bTotal = b.basePlays + (progress.playCounts[b.id] ?? 0);
      return bTotal - aTotal;
    });
  }, [activeFilter, progress.favorites, progress.playCounts, searchQuery, sortBy]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Portal Spotlight Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#141C2F] border border-white/10 rounded-2xl p-6 sm:p-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-300">
              <span className="text-emerald-400">Featured Release</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{featuredGame.category}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">by {featuredGame.studio}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-mono tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-300" aria-hidden="true" />
                {featuredGame.rating.toFixed(1)}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
              Instant browser games across every genre
            </h1>

            <p className="text-slate-300 text-base leading-relaxed max-w-2xl">
              Jump directly into {featuredGame.title} or browse {GAMES.length} playable
              HTML5 games spanning racing, sports, action shooters, runners, clickers,
              puzzles, and board classics with zero downloads.
            </p>
          </div>

          <div className="pt-6 mt-6 border-t border-white/10 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onLaunchGame(featuredGame.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Play {featuredGame.title}</span>
            </button>

            <button
              type="button"
              onClick={() => setSpotlightIndex((prev) => (prev + 1) % GAMES.length)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-[#1B253C] hover:bg-slate-700/80 border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Shuffle className="w-4 h-4" aria-hidden="true" />
              <span>Next Spotlight</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onLaunchGame(featuredGame.id)}
          className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 bg-[#141C2F] min-h-[250px] text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <GameImage
            src={featuredGame.image}
            alt={`${featuredGame.title} key art`}
            title={featuredGame.title}
            className="w-full h-full lg:h-full object-cover aspect-[4/3] transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B111E] via-[#0B111E]/35 to-transparent"
          />
          <div className="absolute bottom-0 inset-x-0 p-6 flex items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-emerald-400 font-medium">
                {featuredGame.modeLabel}
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                {featuredGame.title}
              </h2>
              <p className="text-xs text-slate-300 line-clamp-1">
                {featuredGame.tagline}
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
              {formatBestScore(featuredGame, progress.bestScores[featuredGame.id])}
            </span>
          </div>
        </button>
      </section>

      {/* 4-Column Portal Metrics Strip */}
      <section
        aria-label="Catalog overview"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-[#141C2F] border border-white/10 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Playable Catalog</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
            {GAMES.length} Games
          </div>
        </div>

        <div className="bg-[#141C2F] border border-white/10 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Game Genres</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-400">
            {genreCount} Categories
          </div>
        </div>

        <div className="bg-[#141C2F] border border-white/10 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Your Sessions</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
            {totalLocalPlays}
          </div>
        </div>

        <div className="bg-[#141C2F] border border-white/10 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-400">Saved Favorites</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-400">
            {progress.favorites.length}
          </div>
        </div>
      </section>

      {/* Recently Played Strip */}
      {recentGames.length > 0 && (
        <section aria-label="Recently played" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Continue Playing
            </h2>
            <span className="text-xs text-slate-400">
              Your recent games on this browser
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentGames.slice(0, 3).map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => onLaunchGame(game.id)}
                className="flex items-center justify-between gap-4 bg-[#141C2F] hover:bg-[#1B253C] border border-white/10 rounded-xl p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GameImage
                    src={game.image}
                    alt={game.title}
                    title={game.title}
                    className="w-16 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-semibold text-white truncate">
                      {game.title}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {game.category} · {formatBestScore(game, progress.bestScores[game.id])}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                  Play
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Multi-Genre Catalog Toolbar + Grid */}
      <section id="game-library" className="space-y-6">
        <div className="flex flex-col gap-4 pb-4 border-b border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              className="flex items-center gap-1 p-1 bg-[#141C2F] border border-white/10 rounded-lg overflow-x-auto"
              role="tablist"
              aria-label="Filter catalog by genre"
            >
              {FILTER_TABS.map((tab) => {
                const active = activeFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onChangeFilter(tab.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                      active
                        ? 'bg-emerald-400 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search games or studios..."
                  aria-label="Search games or studios"
                  className="w-full pl-9 pr-8 py-2 text-xs bg-[#141C2F] border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort games"
                className="px-3 py-2 text-xs font-medium bg-[#141C2F] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value="popular">Sort: Popular</option>
                <option value="rating">Sort: Top Rated</option>
                <option value="newest">Sort: Newest</option>
              </select>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={progress.muted ? 'Unmute game audio' : 'Mute game audio'}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141C2F] hover:bg-[#1B253C] border border-white/10 rounded-lg text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {progress.muted ? (
                  <>
                    <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    <span>Sound On</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {filteredGames.length === 0 ? (
          <div className="bg-[#141C2F] border border-white/10 rounded-2xl p-10 text-center space-y-3">
            <h3 className="font-display text-lg font-semibold text-white">
              No matching games found
            </h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {activeFilter === 'Favorites'
                ? 'Save any game using the heart button on its card to pin it to your Favorites shelf.'
                : 'Try clearing your search filter or browsing another genre tab.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onChangeFilter('All');
                }}
                className="px-4 py-2 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Show All Games
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredGames.map((game) => {
              const isFavorite = progress.favorites.includes(game.id);
              const localPlays = progress.playCounts[game.id] ?? 0;

              return (
                <article
                  key={game.id}
                  className="group flex flex-col bg-[#141C2F] border border-white/10 hover:border-emerald-400/45 rounded-2xl overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onLaunchGame(game.id)}
                    className="relative aspect-[4/3] overflow-hidden bg-slate-900 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <GameImage
                      src={game.image}
                      alt={`${game.title} thumbnail`}
                      title={game.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[#0B111E]/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-400 text-slate-950 text-xs font-bold">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play Now
                      </span>
                    </div>
                  </button>

                  <div className="flex-1 flex flex-col justify-between p-4 gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="text-emerald-400 font-medium">
                            {game.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{game.studio}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-300 shrink-0">
                          <Star className="w-3 h-3 fill-amber-300" aria-hidden="true" />
                          {game.rating.toFixed(1)}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-white leading-snug truncate">
                          {game.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(game.id)}
                          aria-label={
                            isFavorite
                              ? `Remove ${game.title} from favorites`
                              : `Add ${game.title} to favorites`
                          }
                          className="p-1.5 -mr-1 -mt-0.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              isFavorite ? 'fill-rose-500 text-rose-500' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                        {game.tagline}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-xs text-slate-400 truncate">
                        {formatTotalPlays(game.basePlays, localPlays)} plays
                        {progress.bestScores[game.id] !== undefined
                          ? ` · ${formatBestScore(game, progress.bestScores[game.id])}`
                          : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onLaunchGame(game.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Play
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Minimal Footer */}
      <footer className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
        <div>PlayDeck — Instant-play HTML5 browser games across 8 genres.</div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {GAMES.slice(0, 6).map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => onLaunchGame(game.id)}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {game.title}
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
