import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Pause, Play, RotateCcw } from 'lucide-react';
import { sound } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface BrickBreakerGameProps {
  onScoreUpdate: (score: number) => void;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
}

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
}

interface Drop {
  x: number;
  y: number;
  vy: number;
  kind: 'wide' | 'multi';
}

const WIDTH = 640;
const HEIGHT = 440;
const PADDLE_H = 14;
const PADDLE_Y = HEIGHT - 32;

function createLevelBricks(level: number): Brick[] {
  const cols = 9;
  const rows = Math.min(6, 4 + Math.floor((level - 1) / 2));
  const padX = 28;
  const gap = 6;
  const brickW = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
  const brickH = 22;
  const palette = ['#64748B', '#10B981', '#059669', '#F59E0B', '#D97706', '#38BDF8'];

  const list: Brick[] = [];
  for (let r = 0; r < rows; r++) {
    const armored = r === 0 || (level >= 2 && r === 1);
    for (let c = 0; c < cols; c++) {
      list.push({
        x: padX + c * (brickW + gap),
        y: 44 + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp: armored ? 2 : 1,
        maxHp: armored ? 2 : 1,
        color: palette[r % palette.length],
      });
    }
  }
  return list;
}

export function BrickBreakerGame({ onScoreUpdate }: BrickBreakerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(3);

  const stateRef = useRef({
    status: 'TITLE_MENU' as GameState,
    paddleX: WIDTH / 2,
    paddleW: 104,
    wideTimer: 0,
    keys: new Set<string>(),
    balls: [{ x: WIDTH / 2, y: PADDLE_Y - 8, vx: 210, vy: -290, stuck: true }] as Ball[],
    bricks: createLevelBricks(1),
    drops: [] as Drop[],
    score: 0,
    level: 1,
    lives: 3,
  });

  const startNewGame = useCallback(() => {
    const s = stateRef.current;
    s.status = 'PLAYING';
    s.paddleX = WIDTH / 2;
    s.paddleW = 104;
    s.wideTimer = 0;
    s.score = 0;
    s.level = 1;
    s.lives = 3;
    s.bricks = createLevelBricks(1);
    s.drops = [];
    s.balls = [{ x: WIDTH / 2, y: PADDLE_Y - 8, vx: 210, vy: -290, stuck: true }];
    setScore(0);
    setLevel(1);
    setLives(3);
    setGameState('PLAYING');
    sound.play('click');
  }, []);

  const launchStuckBalls = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== 'PLAYING') return;
    let launched = false;
    for (const ball of s.balls) {
      if (ball.stuck) {
        ball.stuck = false;
        const speed = 320 + s.level * 22;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.55;
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        launched = true;
      }
    }
    if (launched) sound.play('move');
  }, []);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key) && stateRef.current.status === 'PLAYING') {
        e.preventDefault();
      }
      if (e.key === ' ') {
        launchStuckBalls();
      }
      if (e.key === 'p' || e.key === 'P') {
        togglePause();
      }
      stateRef.current.keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [launchStuckBalls, togglePause]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.03, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const ctx = canvasRef.current?.getContext('2d');

      if (s.status === 'PLAYING') {
        if (s.wideTimer > 0) {
          s.wideTimer = Math.max(0, s.wideTimer - dt);
          if (s.wideTimer === 0) s.paddleW = 104;
        }

        const moveSpeed = 420;
        if (s.keys.has('arrowleft') || s.keys.has('a')) s.paddleX -= moveSpeed * dt;
        if (s.keys.has('arrowright') || s.keys.has('d')) s.paddleX += moveSpeed * dt;
        s.paddleX = Math.max(s.paddleW / 2 + 8, Math.min(WIDTH - s.paddleW / 2 - 8, s.paddleX));

        const nextBalls: Ball[] = [];
        for (const ball of s.balls) {
          if (ball.stuck) {
            ball.x = s.paddleX;
            ball.y = PADDLE_Y - 8;
            nextBalls.push(ball);
            continue;
          }

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // Wall bounce
          if (ball.x < 8) {
            ball.x = 8;
            ball.vx = Math.abs(ball.vx);
            sound.play('move');
          } else if (ball.x > WIDTH - 8) {
            ball.x = WIDTH - 8;
            ball.vx = -Math.abs(ball.vx);
            sound.play('move');
          }
          if (ball.y < 8) {
            ball.y = 8;
            ball.vy = Math.abs(ball.vy);
            sound.play('move');
          }

          // Paddle bounce
          if (
            ball.vy > 0 &&
            ball.y >= PADDLE_Y - 8 &&
            ball.y <= PADDLE_Y + PADDLE_H &&
            ball.x >= s.paddleX - s.paddleW / 2 - 6 &&
            ball.x <= s.paddleX + s.paddleW / 2 + 6
          ) {
            const offset = (ball.x - s.paddleX) / (s.paddleW / 2);
            const speed = Math.hypot(ball.vx, ball.vy);
            const bounceAngle = offset * (Math.PI / 3);
            ball.vx = Math.sin(bounceAngle) * speed;
            ball.vy = -Math.cos(bounceAngle) * speed;
            ball.y = PADDLE_Y - 9;
            sound.play('click');
          }

          // Brick collision
          for (let i = s.bricks.length - 1; i >= 0; i--) {
            const br = s.bricks[i];
            if (
              ball.x + 7 > br.x &&
              ball.x - 7 < br.x + br.w &&
              ball.y + 7 > br.y &&
              ball.y - 7 < br.y + br.h
            ) {
              const overlapLeft = ball.x + 7 - br.x;
              const overlapRight = br.x + br.w - (ball.x - 7);
              const overlapTop = ball.y + 7 - br.y;
              const overlapBottom = br.y + br.h - (ball.y - 7);
              const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
              if (minOverlap === overlapLeft || minOverlap === overlapRight) {
                ball.vx *= -1;
              } else {
                ball.vy *= -1;
              }

              br.hp -= 1;
              if (br.hp <= 0) {
                s.bricks.splice(i, 1);
                s.score += 25 * s.level;
                if (Math.random() < 0.16) {
                  s.drops.push({
                    x: br.x + br.w / 2,
                    y: br.y + br.h / 2,
                    vy: 135,
                    kind: Math.random() < 0.55 ? 'wide' : 'multi',
                  });
                }
              } else {
                s.score += 10;
              }
              setScore(s.score);
              onScoreUpdate(s.score);
              sound.play('score');
              break;
            }
          }

          if (ball.y <= HEIGHT + 14) {
            nextBalls.push(ball);
          }
        }
        s.balls = nextBalls;

        // Drops
        s.drops = s.drops.filter((d) => {
          d.y += d.vy * dt;
          if (
            d.y >= PADDLE_Y - 10 &&
            d.y <= PADDLE_Y + PADDLE_H + 6 &&
            Math.abs(d.x - s.paddleX) <= s.paddleW / 2 + 12
          ) {
            if (d.kind === 'wide') {
              s.paddleW = 152;
              s.wideTimer = 10;
            } else if (s.balls.length < 4) {
              const ref = s.balls[0];
              if (ref) {
                s.balls.push({
                  x: ref.x,
                  y: ref.y,
                  vx: -ref.vx,
                  vy: -Math.abs(ref.vy),
                  stuck: false,
                });
              }
            }
            sound.play('win');
            return false;
          }
          return d.y < HEIGHT + 20;
        });

        // Level clear
        if (s.bricks.length === 0) {
          s.level += 1;
          setLevel(s.level);
          s.bricks = createLevelBricks(s.level);
          s.drops = [];
          s.balls = [{ x: s.paddleX, y: PADDLE_Y - 8, vx: 220, vy: -310, stuck: true }];
          sound.play('win');
        }

        // Lost all balls
        if (s.balls.length === 0) {
          s.lives -= 1;
          setLives(s.lives);
          sound.play('hit');
          if (s.lives <= 0) {
            s.status = 'GAME_OVER';
            setGameState('GAME_OVER');
            onScoreUpdate(s.score);
            sound.play('gameover');
          } else {
            s.paddleW = 104;
            s.wideTimer = 0;
            s.balls = [{ x: s.paddleX, y: PADDLE_Y - 8, vx: 210, vy: -290, stuck: true }];
          }
        }
      }

      if (ctx) {
        ctx.fillStyle = '#080D18';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Bricks
        for (const br of s.bricks) {
          ctx.fillStyle = br.hp === 1 && br.maxHp === 2 ? '#94A3B8' : br.color;
          ctx.beginPath();
          ctx.roundRect(br.x, br.y, br.w, br.h, 5);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Drops
        for (const d of s.drops) {
          ctx.fillStyle = d.kind === 'wide' ? '#10B981' : '#F59E0B';
          ctx.beginPath();
          ctx.roundRect(d.x - 14, d.y - 8, 28, 16, 8);
          ctx.fill();
          ctx.fillStyle = '#0B111E';
          ctx.font = 'bold 10px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(d.kind === 'wide' ? 'W' : '2X', d.x, d.y + 0.5);
        }

        // Paddle
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(s.paddleX - s.paddleW / 2, PADDLE_Y, s.paddleW, PADDLE_H, 7);
        ctx.fill();
        ctx.fillStyle = '#10B981';
        ctx.fillRect(s.paddleX - 18, PADDLE_Y + 4, 36, 6);

        // Balls
        for (const b of s.balls) {
          ctx.fillStyle = '#FBBF24';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.status === 'PLAYING' && s.balls.some((b) => b.stuck)) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
          ctx.font = '500 13px Plus Jakarta Sans, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Click canvas or press Space to launch ball', WIDTH / 2, HEIGHT - 72);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onScoreUpdate]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.status !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const half = stateRef.current.paddleW / 2;
    stateRef.current.paddleX = Math.max(half + 8, Math.min(WIDTH - half - 8, x));
  };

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
            <span className="text-slate-400 mr-2">Stage</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {level}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-white">
              {lives} {lives === 1 ? 'Life' : 'Lives'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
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

      <div className="relative mx-auto w-full max-w-[680px] aspect-[16/11] rounded-xl overflow-hidden border border-white/10 bg-[#080D18]">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          onPointerMove={handlePointerMove}
          onPointerDown={() => launchStuckBalls()}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {gameState !== 'PLAYING' && (
          <div className="absolute inset-0 bg-[#0B111E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
            {gameState === 'TITLE_MENU' && (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Crystal Shatter
                </h2>
                <p className="text-sm text-slate-300 max-w-sm">
                  Move the paddle with your mouse, touch, or arrow keys. Break every brick
                  and catch Wide Paddle (W) or Multi-Ball (2X) capsules.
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
                <div className="text-xs font-medium text-rose-400">Out of Lives</div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                </h2>
                <p className="text-sm text-slate-300">Cleared up to Stage {level}</p>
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
    </div>
  );
}
