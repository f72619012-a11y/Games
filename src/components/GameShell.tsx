import { ReactNode, useRef } from 'react';
import {
  ArrowLeft,
  Heart,
  Maximize2,
  Play,
  Star,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAMES } from '../data/games';
import { GameId, GameMeta } from '../types/game';
import { GameImage } from './GameImage';
import { formatBestScore } from './HubView';

interface GameShellProps {
  game: GameMeta;
  bestScore: number | undefined;
  isFavorite: boolean;
  isLiked: boolean;
  muted: boolean;
  onToggleFavorite: () => void;
  onToggleLike: () => void;
  onToggleMute: () => void;
  onSelectGame: (id: GameId) => void;
  onBackToHub: () => void;
  children: ReactNode;
}

export function GameShell({
  game,
  bestScore,
  isFavorite,
  isLiked,
  muted,
  onToggleFavorite,
  onToggleLike,
  onToggleMute,
  onSelectGame,
  onBackToHub,
  children,
}: GameShellProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const relatedGames = GAMES.filter((g) => g.id !== game.id)
    .sort((a, b) => (a.category === game.category ? -1 : b.category === game.category ? 1 : 0))
    .slice(0, 6);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#141C2F] hover:bg-[#1B253C] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>All Games</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="text-emerald-400 font-medium">{game.category}</span>
              <span aria-hidden="true">·</span>
              <span>by {game.studio}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-mono tabular-nums">
                <Star className="w-3 h-3 fill-amber-300" aria-hidden="true" />
                {game.rating.toFixed(1)}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
              {game.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="px-3.5 py-2 bg-[#141C2F] border border-white/10 rounded-lg text-xs font-mono tabular-nums text-amber-300 whitespace-nowrap">
            {formatBestScore(game, bestScore)}
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isLiked
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-[#141C2F] hover:bg-[#1B253C] border-white/10 text-slate-200'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isLiked ? 'Liked' : 'Like'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isFavorite
                ? 'bg-rose-500/15 border-rose-400/50 text-rose-300'
                : 'bg-[#141C2F] hover:bg-[#1B253C] border-white/10 text-slate-200'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-400' : ''}`} aria-hidden="true" />
            <span>{isFavorite ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141C2F] hover:bg-[#1B253C] border border-white/10 rounded-lg text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Toggle fullscreen game view"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141C2F] hover:bg-[#1B253C] border border-white/10 rounded-lg text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Theater Game Stage */}
        <div className="lg:col-span-9 space-y-4">
          <div
            ref={stageRef}
            className="bg-[#141C2F] border border-white/10 rounded-2xl p-4 sm:p-6"
          >
            {children}
          </div>

          <div className="bg-[#141C2F] border border-white/10 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-white">About & Controls</div>
              <p className="text-xs text-slate-300 leading-relaxed">{game.description}</p>
            </div>
            <div className="text-xs text-slate-400 sm:text-right shrink-0 max-w-xs">
              {game.controlsHint}
            </div>
          </div>
        </div>

        {/* Up Next / Similar Games Sidebar */}
        <aside className="lg:col-span-3 space-y-3" aria-label="More games">
          <h2 className="font-display text-sm font-semibold text-white">
            Up Next & Similar Games
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {relatedGames.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectGame(item.id)}
                className="group flex items-center gap-3 bg-[#141C2F] hover:bg-[#1B253C] border border-white/10 hover:border-emerald-400/40 rounded-xl p-2.5 text-left transition-colors cursor-pointer"
              >
                <div className="relative w-20 h-15 rounded-lg overflow-hidden shrink-0 bg-slate-900">
                  <GameImage
                    src={item.image}
                    alt={item.title}
                    title={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-sm font-semibold text-white truncate group-hover:text-emerald-400 transition-colors">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {item.category} · ★ {item.rating.toFixed(1)}
                  </div>
                </div>
                <Play className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
