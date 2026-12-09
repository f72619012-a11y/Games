import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { sound } from '../utils/sound';

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface Merge2048GameProps {
  onScoreUpdate: (score: number) => void;
}

type Grid = number[][];

function createEmptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function cloneGrid(g: Grid): Grid {
  return g.map((row) => [...row]);
}

function addRandomTile(grid: Grid): Grid {
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return grid;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = cloneGrid(grid);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initBoard(): Grid {
  let g = createEmptyGrid();
  g = addRandomTile(g);
  g = addRandomTile(g);
  return g;
}

function slideRowLeft(row: number[]): { nextRow: number[]; gained: number; moved: boolean } {
  const compact = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;

  for (let i = 0; i < compact.length; i++) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const val = compact[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(compact[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  const moved = merged.some((v, idx) => v !== row[idx]);
  return { nextRow: merged, gained, moved };
}

function rotateGridCW(g: Grid): Grid {
  const next = createEmptyGrid();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      next[c][3 - r] = g[r][c];
    }
  }
  return next;
}

function moveGrid(grid: Grid, dir: Direction): { next: Grid; gained: number; moved: boolean } {
  let work = cloneGrid(grid);
  const rotations = dir === 'LEFT' ? 0 : dir === 'DOWN' ? 1 : dir === 'RIGHT' ? 2 : 3;

  for (let i = 0; i < rotations; i++) work = rotateGridCW(work);

  let gained = 0;
  let moved = false;
  const slid = work.map((row) => {
    const res = slideRowLeft(row);
    gained += res.gained;
    if (res.moved) moved = true;
    return res.nextRow;
  });

  work = slid;
  for (let i = 0; i < (4 - rotations) % 4; i++) work = rotateGridCW(work);

  return { next: work, gained, moved };
}

function hasValidMoves(grid: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const val = grid[r][c];
      if (val === 0) return true;
      if (r < 3 && grid[r + 1][c] === val) return true;
      if (c < 3 && grid[r][c + 1] === val) return true;
    }
  }
  return false;
}

function getTileStyle(val: number): string {
  switch (val) {
    case 0:
      return 'bg-[#0E1525] text-transparent border-white/5';
    case 2:
      return 'bg-slate-800 text-slate-100 border-slate-700';
    case 4:
      return 'bg-slate-700 text-white border-slate-600';
    case 8:
      return 'bg-emerald-900/80 text-emerald-100 border-emerald-700/60';
    case 16:
      return 'bg-emerald-700 text-white border-emerald-500/60';
    case 32:
      return 'bg-emerald-600 text-white border-emerald-400/60';
    case 64:
      return 'bg-teal-500 text-slate-950 border-teal-300/60';
    case 128:
      return 'bg-amber-600 text-white border-amber-400/60';
    case 256:
      return 'bg-amber-500 text-slate-950 border-amber-300/60';
    case 512:
      return 'bg-amber-400 text-slate-950 border-amber-200/70';
    case 1024:
      return 'bg-orange-400 text-slate-950 border-orange-200/70';
    default:
      return 'bg-yellow-300 text-slate-950 border-yellow-100 shadow-lg shadow-amber-400/20';
  }
}

export function Merge2048Game({ onScoreUpdate }: Merge2048GameProps) {
  const [grid, setGrid] = useState<Grid>(() => initBoard());
  const [score, setScore] = useState(0);
  const [prevSnapshot, setPrevSnapshot] = useState<{ grid: Grid; score: number } | null>(null);
  const [wonAck, setWonAck] = useState(false);
  const [showWinBanner, setShowWinBanner] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const resetGame = useCallback(() => {
    setGrid(initBoard());
    setScore(0);
    setPrevSnapshot(null);
    setWonAck(false);
    setShowWinBanner(false);
    setGameOver(false);
    sound.play('click');
  }, []);

  const performMove = useCallback(
    (dir: Direction) => {
      if (gameOver || showWinBanner) return;
      const { next, gained, moved } = moveGrid(grid, dir);
      if (!moved) return;

      setPrevSnapshot({ grid: cloneGrid(grid), score });
      const withTile = addRandomTile(next);
      const nextScore = score + gained;
      setGrid(withTile);
      setScore(nextScore);
      onScoreUpdate(nextScore);

      if (gained > 0) sound.play('merge');
      else sound.play('move');

      if (!wonAck && withTile.some((row) => row.some((v) => v >= 2048))) {
        setShowWinBanner(true);
        sound.play('win');
      } else if (!hasValidMoves(withTile)) {
        setGameOver(true);
        sound.play('gameover');
      }
    },
    [gameOver, grid, onScoreUpdate, score, showWinBanner, wonAck]
  );

  const handleUndo = () => {
    if (!prevSnapshot) return;
    setGrid(prevSnapshot.grid);
    setScore(prevSnapshot.score);
    setPrevSnapshot(null);
    setGameOver(false);
    sound.play('click');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
      }
      if (k === 'arrowup' || k === 'w') performMove('UP');
      else if (k === 'arrowdown' || k === 's') performMove('DOWN');
      else if (k === 'arrowleft' || k === 'a') performMove('LEFT');
      else if (k === 'arrowright' || k === 'd') performMove('RIGHT');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performMove]);

  const maxTile = Math.max(...grid.flat());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5 text-sm">
          <div>
            <span className="text-slate-400 mr-2">Score</span>
            <span className="font-mono tabular-nums font-bold text-white">
              {score.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-2">Top Tile</span>
            <span className="font-mono tabular-nums font-bold text-amber-300">
              {maxTile}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!prevSnapshot}
            onClick={handleUndo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Game</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4">
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            if (!touchStartRef.current) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - touchStartRef.current.x;
            const dy = t.clientY - touchStartRef.current.y;
            touchStartRef.current = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
            if (Math.abs(dx) > Math.abs(dy)) {
              performMove(dx > 0 ? 'RIGHT' : 'LEFT');
            } else {
              performMove(dy > 0 ? 'DOWN' : 'UP');
            }
          }}
          className="relative w-full max-w-[400px] aspect-square bg-[#080D18] border border-white/10 rounded-2xl p-3 grid grid-cols-4 gap-2.5 select-none touch-none"
        >
          {grid.flat().map((val, idx) => (
            <div
              key={idx}
              className={`rounded-xl border flex items-center justify-center font-display font-bold tabular-nums transition-transform duration-100 ${
                val >= 1024 ? 'text-xl sm:text-2xl' : val >= 128 ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-3xl'
              } ${getTileStyle(val)}`}
            >
              {val > 0 ? val : ''}
            </div>
          ))}

          {(showWinBanner || gameOver) && (
            <div className="absolute inset-0 bg-[#0B111E]/88 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-6 text-center space-y-4">
              {showWinBanner ? (
                <>
                  <div className="text-xs font-medium text-emerald-400">Milestone Reached</div>
                  <h2 className="font-display text-3xl font-bold text-white">
                    You forged 2048!
                  </h2>
                  <p className="text-sm text-slate-300">
                    Current Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setWonAck(true);
                        setShowWinBanner(false);
                      }}
                      className="px-4 py-2 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                    >
                      Keep Going
                    </button>
                    <button
                      type="button"
                      onClick={resetGame}
                      className="px-4 py-2 text-sm font-medium text-slate-200 bg-[#1B253C] border border-white/10 rounded-lg cursor-pointer"
                    >
                      Play Again
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-medium text-rose-400">No Moves Left</div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={resetGame}
                    className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                  >
                    Play Again
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Click/Touch Direction Pad */}
        <div className="grid grid-cols-3 gap-2 w-40" aria-label="Slide controls">
          <div />
          <button
            type="button"
            onClick={() => performMove('UP')}
            aria-label="Slide up"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            onClick={() => performMove('LEFT')}
            aria-label="Slide left"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => performMove('DOWN')}
            aria-label="Slide down"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => performMove('RIGHT')}
            aria-label="Slide right"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
