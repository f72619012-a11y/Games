import { useCallback, useEffect, useState } from 'react';
import { Bot, RotateCcw, Users } from 'lucide-react';
import { sound } from '../utils/sound';

type Disc = 0 | 1 | 2; // 0 empty, 1 Player 1 (Emerald), 2 Bot/Player 2 (Amber)
type PlayMode = 'bot' | 'local';

interface FourInRowGameProps {
  onWin: () => void;
}

const ROWS = 6;
const COLS = 7;

function createBoard(): Disc[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0) as Disc[]);
}

function getAvailableRow(board: Disc[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

function findWinningLine(board: Disc[][]): [number, number][] | null {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== p) {
            break;
          }
          line.push([nr, nc]);
        }
        if (line.length === 4) return line;
      }
    }
  }
  return null;
}

function isBoardFull(board: Disc[][]): boolean {
  return board[0].every((cell) => cell !== 0);
}

function evaluateWindow(window: Disc[], botDisc: Disc): number {
  const humanDisc: Disc = botDisc === 2 ? 1 : 2;
  const botCount = window.filter((x) => x === botDisc).length;
  const humanCount = window.filter((x) => x === humanDisc).length;
  const emptyCount = window.filter((x) => x === 0).length;

  if (botCount === 4) return 1000;
  if (humanCount === 4) return -1000;
  if (botCount === 3 && emptyCount === 1) return 15;
  if (botCount === 2 && emptyCount === 2) return 4;
  if (humanCount === 3 && emptyCount === 1) return -22;
  return 0;
}

function scoreBoard(board: Disc[][], botDisc: Disc): number {
  let score = 0;
  const centerCol = Math.floor(COLS / 2);
  let centerCount = 0;
  for (let r = 0; r < ROWS; r++) {
    if (board[r][centerCol] === botDisc) centerCount++;
  }
  score += centerCount * 4;

  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]],
        botDisc
      );
    }
  }
  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      score += evaluateWindow(
        [board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]],
        botDisc
      );
    }
  }
  // Diagonals
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]],
        botDisc
      );
      score += evaluateWindow(
        [board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]],
        botDisc
      );
    }
  }
  return score;
}

function pickBestBotColumn(board: Disc[][]): number {
  const validCols = [3, 2, 4, 1, 5, 0, 6].filter((c) => getAvailableRow(board, c) !== -1);
  if (validCols.length === 0) return -1;

  // Immediate win check
  for (const col of validCols) {
    const r = getAvailableRow(board, col);
    const copy = board.map((row) => [...row]);
    copy[r][col] = 2;
    if (findWinningLine(copy)) return col;
  }

  // Immediate block check
  for (const col of validCols) {
    const r = getAvailableRow(board, col);
    const copy = board.map((row) => [...row]);
    copy[r][col] = 1;
    if (findWinningLine(copy)) return col;
  }

  // Heuristic 2-ply lookahead
  let bestCol = validCols[0];
  let bestScore = -Infinity;

  for (const col of validCols) {
    const r = getAvailableRow(board, col);
    const copy = board.map((row) => [...row]);
    copy[r][col] = 2;

    const oppCols = validCols.filter((c) => getAvailableRow(copy, c) !== -1);
    let worstCase = Infinity;

    if (oppCols.length === 0) {
      worstCase = scoreBoard(copy, 2);
    } else {
      for (const oc of oppCols) {
        const or = getAvailableRow(copy, oc);
        const oppCopy = copy.map((row) => [...row]);
        oppCopy[or][oc] = 1;
        const val = findWinningLine(oppCopy) ? -9000 : scoreBoard(oppCopy, 2);
        if (val < worstCase) worstCase = val;
      }
    }

    if (worstCase > bestScore) {
      bestScore = worstCase;
      bestCol = col;
    }
  }

  return bestCol;
}

export function FourInRowGame({ onWin }: FourInRowGameProps) {
  const [mode, setMode] = useState<PlayMode>('bot');
  const [board, setBoard] = useState<Disc[][]>(() => createBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [winLine, setWinLine] = useState<[number, number][] | null>(null);
  const [winner, setWinner] = useState<0 | 1 | 2>(0);
  const [draw, setDraw] = useState(false);

  const resetGame = useCallback((nextMode?: PlayMode) => {
    if (nextMode) setMode(nextMode);
    setBoard(createBoard());
    setTurn(1);
    setWinLine(null);
    setWinner(0);
    setDraw(false);
    sound.play('click');
  }, []);

  const dropDisc = useCallback(
    (col: number, player: 1 | 2) => {
      if (winner !== 0 || draw) return false;
      const row = getAvailableRow(board, col);
      if (row === -1) return false;

      const next = board.map((r) => [...r]);
      next[row][col] = player;
      setBoard(next);

      const line = findWinningLine(next);
      if (line) {
        setWinLine(line);
        setWinner(player);
        if (player === 1) {
          onWin();
          sound.play('win');
        } else {
          sound.play('gameover');
        }
      } else if (isBoardFull(next)) {
        setDraw(true);
        sound.play('click');
      } else {
        setTurn(player === 1 ? 2 : 1);
        sound.play('move');
      }
      return true;
    },
    [board, draw, onWin, winner]
  );

  // Bot turn handler with realistic 500ms thinking delay
  useEffect(() => {
    if (mode !== 'bot' || turn !== 2 || winner !== 0 || draw) return;
    const timer = window.setTimeout(() => {
      const col = pickBestBotColumn(board);
      if (col !== -1) {
        dropDisc(col, 2);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [board, draw, dropDisc, mode, turn, winner]);

  const isWinningCell = (r: number, c: number) =>
    winLine?.some(([wr, wc]) => wr === r && wc === c) ?? false;

  const statusText =
    winner === 1
      ? mode === 'bot'
        ? 'You Win! Four Emerald discs connected.'
        : 'Player 1 (Emerald) Wins!'
      : winner === 2
      ? mode === 'bot'
        ? 'Bot Wins! Four Amber discs connected.'
        : 'Player 2 (Amber) Wins!'
      : draw
      ? 'Board Full — Match Drawn!'
      : turn === 1
      ? mode === 'bot'
        ? 'Your Turn (Emerald)'
        : 'Player 1 Turn (Emerald)'
      : mode === 'bot'
      ? 'Bot is thinking...'
      : 'Player 2 Turn (Amber)';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <span
            className={`w-3.5 h-3.5 rounded-full shrink-0 ${
              winner === 2 || (winner === 0 && turn === 2)
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            aria-hidden="true"
          />
          <span className="text-white">{statusText}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#0E1525] border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => resetGame('bot')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'bot'
                  ? 'bg-emerald-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vs Bot</span>
            </button>
            <button
              type="button"
              onClick={() => resetGame('local')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'local'
                  ? 'bg-emerald-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>2 Players</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => resetGame()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4">
        <div className="w-full max-w-[490px] bg-[#0B1426] border border-white/15 rounded-2xl p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-2">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const winning = isWinningCell(r, c);
                const canClick =
                  winner === 0 &&
                  !draw &&
                  !(mode === 'bot' && turn === 2) &&
                  getAvailableRow(board, c) !== -1;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!canClick}
                    onClick={() => dropDisc(c, turn)}
                    aria-label={`Drop disc in column ${c + 1}`}
                    className={`aspect-square rounded-full border-2 transition-transform duration-150 ${
                      cell === 1
                        ? 'bg-emerald-400 border-emerald-200'
                        : cell === 2
                        ? 'bg-amber-400 border-amber-200'
                        : 'bg-[#080D18] border-white/10 hover:border-white/30'
                    } ${winning ? 'ring-2 ring-white scale-105' : ''} ${
                      canClick ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>

        {(winner !== 0 || draw) && (
          <button
            type="button"
            onClick={() => resetGame()}
            className="px-5 py-2 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Play Again
          </button>
        )}
      </div>
    </div>
  );
}
