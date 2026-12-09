import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { sound } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface SerpentGridGameProps {
  onScoreUpdate: (score: number) => void;
}

interface Point {
  x: number;
  y: number;
}

const GRID_SIZE = 20;
const CANVAS_PX = 460;
const CELL = CANVAS_PX / GRID_SIZE;

function randomCell(occupied: Point[]): Point {
  while (true) {
    const p = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
    if (!occupied.some((o) => o.x === p.x && o.y === p.y)) return p;
  }
}

function isOpposite(a: Dir, b: Dir): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

export function SerpentGridGame({ onScoreUpdate }: SerpentGridGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [length, setLength] = useState(3);
  const [wrapWalls, setWrapWalls] = useState(false);

  const stateRef = useRef({
    status: 'TITLE_MENU' as GameState,
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ] as Point[],
    dir: 'RIGHT' as Dir,
    dirQueue: [] as Dir[],
    food: { x: 15, y: 10 } as Point,
    bonus: null as (Point & { ttl: number }) | null,
    score: 0,
    wrapWalls: false,
    tickMs: 120,
  });

  useEffect(() => {
    stateRef.current.wrapWalls = wrapWalls;
  }, [wrapWalls]);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#080D18';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, CANVAS_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(CANVAS_PX, i * CELL);
      ctx.stroke();
    }

    // Standard food
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(
      s.food.x * CELL + CELL / 2,
      s.food.y * CELL + CELL / 2,
      CELL * 0.34,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Bonus prism
    if (s.bonus) {
      const bx = s.bonus.x * CELL + CELL / 2;
      const by = s.bonus.y * CELL + CELL / 2;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(bx, by - CELL * 0.4);
      ctx.lineTo(bx + CELL * 0.36, by);
      ctx.lineTo(bx, by + CELL * 0.4);
      ctx.lineTo(bx - CELL * 0.36, by);
      ctx.closePath();
      ctx.fill();
    }

    // Snake segments
    s.snake.forEach((seg, idx) => {
      const isHead = idx === 0;
      ctx.fillStyle = isHead ? '#34D399' : '#10B981';
      ctx.beginPath();
      ctx.roundRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4, isHead ? 6 : 4);
      ctx.fill();
    });
  }, []);

  const startNewGame = useCallback(() => {
    const s = stateRef.current;
    s.status = 'PLAYING';
    s.snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    s.dir = 'RIGHT';
    s.dirQueue = [];
    s.food = randomCell(s.snake);
    s.bonus = null;
    s.score = 0;
    s.tickMs = 120;
    setScore(0);
    setLength(3);
    setGameState('PLAYING');
    sound.play('click');
    draw();
  }, [draw]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.status === 'PLAYING') {
      s.status = 'PAUSED';
      setGameState('PAUSED');
    } else if (s.status === 'PAUSED') {
      s.status = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const queueDirection = useCallback((nextDir: Dir) => {
    const s = stateRef.current;
    if (s.status !== 'PLAYING') return;
    const lastPlanned = s.dirQueue[s.dirQueue.length - 1] ?? s.dir;
    if (nextDir !== lastPlanned && !isOpposite(nextDir, lastPlanned) && s.dirQueue.length < 2) {
      s.dirQueue.push(nextDir);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        if (stateRef.current.status === 'PLAYING') e.preventDefault();
      }
      if (key === 'arrowup' || key === 'w') queueDirection('UP');
      else if (key === 'arrowdown' || key === 's') queueDirection('DOWN');
      else if (key === 'arrowleft' || key === 'a') queueDirection('LEFT');
      else if (key === 'arrowright' || key === 'd') queueDirection('RIGHT');
      else if (key === ' ' || key === 'p') togglePause();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, togglePause]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const timer = window.setInterval(() => {
      const s = stateRef.current;
      if (s.status !== 'PLAYING') return;

      if (s.dirQueue.length > 0) {
        s.dir = s.dirQueue.shift()!;
      }

      const head = s.snake[0];
      let nx = head.x + (s.dir === 'RIGHT' ? 1 : s.dir === 'LEFT' ? -1 : 0);
      let ny = head.y + (s.dir === 'DOWN' ? 1 : s.dir === 'UP' ? -1 : 0);

      if (s.wrapWalls) {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      } else if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
        s.status = 'GAME_OVER';
        setGameState('GAME_OVER');
        onScoreUpdate(s.score);
        sound.play('gameover');
        return;
      }

      const eatsFood = nx === s.food.x && ny === s.food.y;
      const eatsBonus = s.bonus && nx === s.bonus.x && ny === s.bonus.y;

      const bodyCheck = eatsFood || eatsBonus ? s.snake : s.snake.slice(0, -1);
      if (bodyCheck.some((seg) => seg.x === nx && seg.y === ny)) {
        s.status = 'GAME_OVER';
        setGameState('GAME_OVER');
        onScoreUpdate(s.score);
        sound.play('gameover');
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...s.snake];
      if (!eatsFood && !eatsBonus) {
        nextSnake.pop();
      }
      s.snake = nextSnake;

      if (s.bonus) {
        s.bonus.ttl -= 1;
        if (s.bonus.ttl <= 0) s.bonus = null;
      }

      if (eatsFood) {
        s.score += 10;
        s.food = randomCell(s.snake);
        if (!s.bonus && Math.random() < 0.25) {
          s.bonus = { ...randomCell([...s.snake, s.food]), ttl: 38 };
        }
        setScore(s.score);
        setLength(s.snake.length);
        onScoreUpdate(s.score);
        sound.play('score');
      } else if (eatsBonus) {
        s.score += 35;
        s.bonus = null;
        setScore(s.score);
        setLength(s.snake.length);
        onScoreUpdate(s.score);
        sound.play('win');
      }

      draw();
    }, 115);

    return () => window.clearInterval(timer);
  }, [draw, gameState, onScoreUpdate]);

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
            <span className="text-slate-400 mr-2">Length</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {length}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWrapWalls((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              wrapWalls
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-[#1B253C] border-white/10 text-slate-300'
            }`}
          >
            Walls: {wrapWalls ? 'Wrap' : 'Solid'}
          </button>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
            >
              {gameState === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={startNewGame}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4">
        <div className="relative w-full max-w-[460px] aspect-square rounded-xl overflow-hidden border border-white/10 bg-[#080D18]">
          <canvas ref={canvasRef} width={CANVAS_PX} height={CANVAS_PX} className="w-full h-full block" />

          {gameState !== 'PLAYING' && (
            <div className="absolute inset-0 bg-[#0B111E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
              {gameState === 'TITLE_MENU' && (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Serpent Grid
                  </h2>
                  <p className="text-sm text-slate-300 max-w-xs">
                    Collect amber orbs (+10) and rare blue prisms (+35) without crashing
                    into your tail or solid walls.
                  </p>
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Start Game
                  </button>
                </>
              )}

              {gameState === 'PAUSED' && (
                <>
                  <h2 className="font-display text-2xl font-bold text-white">
                    Game Paused
                  </h2>
                  <button
                    type="button"
                    onClick={togglePause}
                    className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Resume Game
                  </button>
                </>
              )}

              {gameState === 'GAME_OVER' && (
                <>
                  <div className="text-xs font-medium text-rose-400">Collision</div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                  </h2>
                  <p className="text-sm text-slate-300">Final Length: {length}</p>
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Play Again
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Touch / Click D-Pad */}
        <div className="grid grid-cols-3 gap-2 w-40" aria-label="Directional pad">
          <div />
          <button
            type="button"
            onClick={() => queueDirection('UP')}
            aria-label="Move up"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 active:bg-emerald-500/30 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            onClick={() => queueDirection('LEFT')}
            aria-label="Move left"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 active:bg-emerald-500/30 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDirection('DOWN')}
            aria-label="Move down"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 active:bg-emerald-500/30 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDirection('RIGHT')}
            aria-label="Move right"
            className="h-11 flex items-center justify-center bg-[#1B253C] hover:bg-slate-700 active:bg-emerald-500/30 border border-white/10 rounded-lg text-slate-200 cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
