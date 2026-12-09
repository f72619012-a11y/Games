import { useCallback, useEffect, useState } from 'react';
import { GameShell } from './components/GameShell';
import { HubView } from './components/HubView';
import { Navbar, NavFilter } from './components/Navbar';
import { GAMES } from './data/games';
import { ApexTurboGame } from './games/ApexTurboGame';
import { BrickBreakerGame } from './games/BrickBreakerGame';
import { CoreTycoonGame } from './games/CoreTycoonGame';
import { FourInRowGame } from './games/FourInRowGame';
import { Merge2048Game } from './games/Merge2048Game';
import { MineGridGame } from './games/MineGridGame';
import { SerpentGridGame } from './games/SerpentGridGame';
import { SkyHopGame } from './games/SkyHopGame';
import { StarshipDefenseGame } from './games/StarshipDefenseGame';
import { StrikerPenaltyGame } from './games/StrikerPenaltyGame';
import { GameId, PlayerProgress } from './types/game';
import { sound } from './utils/sound';
import {
  incrementPlayCount,
  loadProgress,
  saveProgress,
  updateBestScore,
} from './utils/storage';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [activeFilter, setActiveFilter] = useState<NavFilter>('All');
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);

  useEffect(() => {
    sound.setMuted(progress.muted);
  }, [progress.muted]);

  const handleLaunchGame = useCallback((id: GameId) => {
    sound.play('click');
    setProgress((prev) => incrementPlayCount(prev, id));
    setActiveGameId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectNavFilter = useCallback((filter: NavFilter) => {
    sound.play('click');
    setActiveFilter(filter);
    setActiveGameId(null);
    window.setTimeout(() => {
      document.getElementById('game-library')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  }, []);

  const handleGoHome = useCallback(() => {
    sound.play('click');
    setActiveGameId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePlayRandom = useCallback(() => {
    const candidates = GAMES.filter((g) => g.id !== activeGameId);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? GAMES[0];
    handleLaunchGame(pick.id);
  }, [activeGameId, handleLaunchGame]);

  const handleToggleFavorite = useCallback((id: GameId) => {
    sound.play('click');
    setProgress((prev) => {
      const exists = prev.favorites.includes(id);
      const next: PlayerProgress = {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((f) => f !== id)
          : [...prev.favorites, id],
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleLike = useCallback((id: GameId) => {
    sound.play('click');
    setProgress((prev) => {
      const exists = prev.likedIds.includes(id);
      const next: PlayerProgress = {
        ...prev,
        likedIds: exists
          ? prev.likedIds.filter((l) => l !== id)
          : [...prev.likedIds, id],
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setProgress((prev) => {
      const nextMuted = !prev.muted;
      sound.setMuted(nextMuted);
      if (!nextMuted) sound.play('click');
      const next: PlayerProgress = { ...prev, muted: nextMuted };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleRecordScore = useCallback((id: GameId, value: number) => {
    const meta = GAMES.find((g) => g.id === id);
    if (!meta) return;
    setProgress((prev) => updateBestScore(prev, id, value, meta.scoreDirection));
  }, []);

  const handleIncrementWins = useCallback((id: GameId) => {
    setProgress((prev) => {
      const nextWins = (prev.bestScores[id] ?? 0) + 1;
      return updateBestScore(prev, id, nextWins, 'higher');
    });
  }, []);

  const activeGame = activeGameId
    ? GAMES.find((g) => g.id === activeGameId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#0B111E] text-slate-100 flex flex-col">
      <Navbar
        activeFilter={activeFilter}
        onSelectFilter={handleSelectNavFilter}
        onGoHome={handleGoHome}
        onPlayRandom={handlePlayRandom}
      />

      <main className="flex-1">
        {activeGame ? (
          <GameShell
            game={activeGame}
            bestScore={progress.bestScores[activeGame.id]}
            isFavorite={progress.favorites.includes(activeGame.id)}
            isLiked={progress.likedIds.includes(activeGame.id)}
            muted={progress.muted}
            onToggleFavorite={() => handleToggleFavorite(activeGame.id)}
            onToggleLike={() => handleToggleLike(activeGame.id)}
            onToggleMute={handleToggleMute}
            onSelectGame={handleLaunchGame}
            onBackToHub={handleGoHome}
          >
            {activeGame.id === 'apex-turbo' && (
              <ApexTurboGame
                onScoreUpdate={(s) => handleRecordScore('apex-turbo', s)}
              />
            )}
            {activeGame.id === 'striker-penalty' && (
              <StrikerPenaltyGame
                onScoreUpdate={(s) => handleRecordScore('striker-penalty', s)}
              />
            )}
            {activeGame.id === 'sky-hop' && (
              <SkyHopGame
                onScoreUpdate={(s) => handleRecordScore('sky-hop', s)}
              />
            )}
            {activeGame.id === 'core-tycoon' && (
              <CoreTycoonGame
                onScoreUpdate={(s) => handleRecordScore('core-tycoon', s)}
              />
            )}
            {activeGame.id === 'starship-defense' && (
              <StarshipDefenseGame
                onScoreUpdate={(s) => handleRecordScore('starship-defense', s)}
              />
            )}
            {activeGame.id === 'brick-breaker' && (
              <BrickBreakerGame
                onScoreUpdate={(s) => handleRecordScore('brick-breaker', s)}
              />
            )}
            {activeGame.id === 'serpent-grid' && (
              <SerpentGridGame
                onScoreUpdate={(s) => handleRecordScore('serpent-grid', s)}
              />
            )}
            {activeGame.id === 'merge-2048' && (
              <Merge2048Game
                onScoreUpdate={(s) => handleRecordScore('merge-2048', s)}
              />
            )}
            {activeGame.id === 'mine-grid' && (
              <MineGridGame
                onBestTime={(sec) => handleRecordScore('mine-grid', sec)}
              />
            )}
            {activeGame.id === 'four-in-row' && (
              <FourInRowGame onWin={() => handleIncrementWins('four-in-row')} />
            )}
          </GameShell>
        ) : (
          <HubView
            progress={progress}
            activeFilter={activeFilter}
            onChangeFilter={setActiveFilter}
            onLaunchGame={handleLaunchGame}
            onToggleFavorite={handleToggleFavorite}
            onToggleMute={handleToggleMute}
          />
        )}
      </main>
    </div>
  );
}
