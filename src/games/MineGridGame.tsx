import { useCallback, useEffect, useState } from 'react';
import { Bomb, Flag, RotateCcw } from 'lucide-react';
import { sound } from '../utils/sound';

type Difficulty = 'easy' | 'medium' | 'hard';
type BoardStatus = 'READY' | 'PLAYING' | 'WON' | 'LOST';

interface MineGridGameProps {
  onBestTime: (seconds: number) => void;
}

interface Cell {
  isMine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

const PRESETS: Record<Difficulty, { label: string; size: number; mines: number }> = {
  easy: { label: '8×8 (10 Mines)', size: 8, mines: 10 },
  medium: { label: '10×10 (18 Mines)', size: 10, mines: 18 },
  hard: { label: '12×12 (28 Mines)', size: 12, mines: 28 },
};

function createBlankBoard(size: number): Cell[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      isMine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

function populateMines(board: Cell[][], size: number, mines: number, safeR: number, safeC: number): Cell[][] {
  const next = board.map((row) => row.map((c) => ({ ...c })));
  let placed = 0;

  while (placed < mines) {
    const r = Math.floor(Math.random() * size);
    const c = Math.floor(Math.random() * size);
    if (next[r][c].isMine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    next[r][c].isMine = true;
    placed++;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && next[nr][nc].isMine) {
            count++;
          }
        }
      }
      next[r][c].adjacent = count;
    }
  }
  return next;
}

function revealFlood(board: Cell[][], size: number, startR: number, startC: number): Cell[][] {
  const next = board.map((row) => row.map((c) => ({ ...c })));
  const queue: [number, number][] = [[startR, startC]];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const cell = next[r][c];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;

    if (cell.adjacent === 0 && !cell.isMine) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && !next[nr][nc].revealed) {
            queue.push([nr, nc]);
          }
        }
      }
    }
  }
  return next;
}

function getNumberColor(n: number): string {
  switch (n) {
    case 1:
      return 'text-sky-400';
    case 2:
      return 'text-emerald-400';
    case 3:
      return 'text-amber-400';
    case 4:
      return 'text-rose-400';
    default:
      return 'text-orange-300';
  }
}

export function MineGridGame({ onBestTime }: MineGridGameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const preset = PRESETS[difficulty];

  const [board, setBoard] = useState<Cell[][]>(() => createBlankBoard(preset.size));
  const [status, setStatus] = useState<BoardStatus>('READY');
  const [seconds, setSeconds] = useState(0);
  const [flagMode, setFlagMode] = useState(false);

  const resetBoard = useCallback((diff: Difficulty) => {
    setDifficulty(diff);
    setBoard(createBlankBoard(PRESETS[diff].size));
    setStatus('READY');
    setSeconds(0);
    sound.play('click');
  }, []);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const flaggedCount = board.flat().filter((c) => c.flagged).length;
  const minesRemaining = Math.max(0, preset.mines - flaggedCount);

  const toggleFlag = (r: number, c: number) => {
    if (status === 'WON' || status === 'LOST') return;
    const target = board[r][c];
    if (target.revealed) return;

    const next = board.map((row, ri) =>
      row.map((cell, ci) => (ri === r && ci === c ? { ...cell, flagged: !cell.flagged } : cell))
    );
    setBoard(next);
    sound.play('flag');
  };

  const handleCellClick = (r: number, c: number) => {
    if (status === 'WON' || status === 'LOST') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }

    const clicked = board[r][c];
    if (clicked.revealed || clicked.flagged) return;

    let working = board;
    let nextStatus = status;

    if (status === 'READY') {
      working = populateMines(board, preset.size, preset.mines, r, c);
      nextStatus = 'PLAYING';
      setStatus('PLAYING');
    }

    if (working[r][c].isMine) {
      const revealedAll = working.map((row) =>
        row.map((cell) => (cell.isMine ? { ...cell, revealed: true } : cell))
      );
      setBoard(revealedAll);
      setStatus('LOST');
      sound.play('gameover');
      return;
    }

    const revealedBoard = revealFlood(working, preset.size, r, c);
    const unrevealedSafe = revealedBoard
      .flat()
      .filter((cell) => !cell.isMine && !cell.revealed).length;

    if (unrevealedSafe === 0) {
      const cleared = revealedBoard.map((row) =>
        row.map((cell) => (cell.isMine ? { ...cell, flagged: true } : cell))
      );
      setBoard(cleared);
      setStatus('WON');
      const finalSec = Math.max(1, seconds);
      onBestTime(finalSec);
      sound.play('win');
    } else {
      if (nextStatus === 'PLAYING') setStatus('PLAYING');
      setBoard(revealedBoard);
      sound.play('move');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5 text-sm">
          <div className="flex items-center gap-1.5">
            <Bomb className="w-4 h-4 text-rose-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-white">
              {minesRemaining} Mines
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-2">Time</span>
            <span className="font-mono tabular-nums font-bold text-amber-300">
              {seconds}s
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFlagMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              flagMode
                ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                : 'bg-[#1B253C] border-white/10 text-slate-300'
            }`}
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Flag Mode: {flagMode ? 'On' : 'Off'}</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-[#0E1525] border border-white/10 rounded-lg">
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => resetBoard(diff)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  difficulty === diff
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {diff}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => resetBoard(difficulty)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div
          className="grid gap-1 bg-[#080D18] border border-white/10 rounded-xl p-2.5 w-full max-w-[480px]"
          style={{ gridTemplateColumns: `repeat(${preset.size}, minmax(0, 1fr))` }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              let content: React.ReactNode = null;
              let cellClasses =
                'bg-[#1B253C] hover:bg-slate-700 border-white/10 text-slate-200';

              if (cell.revealed) {
                if (cell.isMine) {
                  cellClasses = 'bg-rose-950/90 border-rose-500/50 text-rose-400';
                  content = <Bomb className="w-4 h-4" aria-label="Mine" />;
                } else {
                  cellClasses = 'bg-[#0E1525] border-white/5';
                  if (cell.adjacent > 0) {
                    content = (
                      <span
                        className={`font-mono tabular-nums font-bold text-sm sm:text-base ${getNumberColor(
                          cell.adjacent
                        )}`}
                      >
                        {cell.adjacent}
                      </span>
                    );
                  }
                }
              } else if (cell.flagged) {
                cellClasses = 'bg-[#1B253C] border-rose-400/40 text-rose-400';
                content = <Flag className="w-3.5 h-3.5 fill-rose-400" aria-label="Flagged" />;
              }

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    toggleFlag(r, c);
                  }}
                  aria-label={`Row ${r + 1} Column ${c + 1}`}
                  className={`aspect-square min-h-[28px] rounded-md border flex items-center justify-center transition-colors cursor-pointer select-none ${cellClasses}`}
                >
                  {content}
                </button>
              );
            })
          )}
        </div>

        {(status === 'WON' || status === 'LOST') && (
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <span
              className={`text-sm font-semibold ${
                status === 'WON' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {status === 'WON'
                ? `Field cleared in ${seconds} seconds!`
                : 'Mine triggered!'}
            </span>
            <button
              type="button"
              onClick={() => resetBoard(difficulty)}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
