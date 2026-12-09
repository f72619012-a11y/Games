import { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Pause, Play, RotateCcw } from 'lucide-react';
import { sound } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface SkyHopGameProps {
  onScoreUpdate: (score: number) => void;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  hasHazard?: boolean;
  hazardX?: number;
}

interface Coin {
  x: number;
  y: number;
}

const WIDTH = 640;
const HEIGHT = 380;
const PLAYER_X = 116;

export function SkyHopGame({ onScoreUpdate }: SkyHopGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [coinsCount, setCoinsCount] = useState(0);

  const stateRef = useRef({
    status: 'TITLE_MENU' as GameState,
    py: 210,
    vy: 0,
    jumpsLeft: 2,
    onGround: false,
    speed: 255,
    score: 0,
    distAcc: 0,
    coinsCollected: 0,
    platforms: [{ x: 0, y: 270, w: 520 }] as Platform[],
    coins: [] as Coin[],
  });

  const startNewGame = useCallback(() => {
    const s = stateRef.current;
    s.status = 'PLAYING';
    s.py = 210;
    s.vy = 0;
    s.jumpsLeft = 2;
    s.onGround = false;
    s.speed = 255;
    s.score = 0;
    s.distAcc = 0;
    s.coinsCollected = 0;
    s.platforms = [
      { x: 0, y: 270, w: 420 },
      { x: 485, y: 245, w: 250 },
    ];
    s.coins = [
      { x: 540, y: 195 },
      { x: 585, y: 195 },
    ];
    setScore(0);
    setCoinsCount(0);
    setGameState('PLAYING');
    sound.play('click');
  }, []);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== 'PLAYING') return;
    if (s.jumpsLeft > 0) {
      s.vy = s.jumpsLeft === 2 ? -470 : -430;
      s.jumpsLeft -= 1;
      s.onGround = false;
      sound.play('move');
    }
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
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        if (stateRef.current.status === 'PLAYING') {
          e.preventDefault();
          triggerJump();
        }
      } else if (e.key.toLowerCase() === 'p') {
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePause, triggerJump]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      const ctx = canvasRef.current?.getContext('2d');

      if (s.status === 'PLAYING') {
        s.speed = Math.min(460, s.speed + 6 * dt);
        s.distAcc += (s.speed / 35) * dt;
        if (s.distAcc >= 1) {
          const add = Math.floor(s.distAcc);
          s.distAcc -= add;
          s.score += add;
          setScore(s.score);
          onScoreUpdate(s.score);
        }

        const prevPy = s.py;
        s.vy += 1320 * dt;
        s.py += s.vy * dt;
        s.onGround = false;

        // Scroll platforms
        for (const p of s.platforms) {
          p.x -= s.speed * dt;
          if (p.hasHazard && p.hazardX !== undefined) {
            p.hazardX -= s.speed * dt;
          }
        }
        s.platforms = s.platforms.filter((p) => p.x + p.w > -60);

        // Spawn next rooftop
        const lastPlat = s.platforms[s.platforms.length - 1];
        if (lastPlat && lastPlat.x + lastPlat.w < WIDTH + 120) {
          const gap = 75 + Math.random() * 85;
          const nextW = 190 + Math.random() * 190;
          const nextY = Math.max(175, Math.min(305, lastPlat.y + (Math.random() - 0.5) * 80));
          const nextX = lastPlat.x + lastPlat.w + gap;
          const hasHazard = nextW > 240 && Math.random() < 0.55;
          const hazardX = hasHazard ? nextX + nextW * 0.55 : undefined;

          s.platforms.push({ x: nextX, y: nextY, w: nextW, hasHazard, hazardX });

          const coinCount = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < coinCount; i++) {
            s.coins.push({
              x: nextX + 45 + i * 38,
              y: nextY - (hasHazard ? 62 : 34),
            });
          }
        }

        // Platform landing & hazard check
        for (const p of s.platforms) {
          const withinX = PLAYER_X + 12 > p.x && PLAYER_X - 12 < p.x + p.w;
          if (withinX && s.vy >= 0 && prevPy + 18 <= p.y + 8 && s.py + 18 >= p.y) {
            s.py = p.y - 18;
            s.vy = 0;
            s.jumpsLeft = 2;
            s.onGround = true;
          }

          if (p.hasHazard && p.hazardX !== undefined) {
            if (Math.hypot(PLAYER_X - p.hazardX, s.py - (p.y - 14)) < 20) {
              s.status = 'GAME_OVER';
              setGameState('GAME_OVER');
              onScoreUpdate(s.score);
              sound.play('gameover');
            }
          }
        }

        // Coins
        s.coins = s.coins.filter((c) => {
          c.x -= s.speed * dt;
          if (Math.hypot(c.x - PLAYER_X, c.y - s.py) < 25) {
            s.score += 20;
            s.coinsCollected += 1;
            setScore(s.score);
            setCoinsCount(s.coinsCollected);
            onScoreUpdate(s.score);
            sound.play('score');
            return false;
          }
          return c.x > -24;
        });

        // Fell into abyss
        if (s.py > HEIGHT + 40) {
          s.status = 'GAME_OVER';
          setGameState('GAME_OVER');
          onScoreUpdate(s.score);
          sound.play('gameover');
        }
      }

      if (ctx) {
        // Twilight sky
        const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        sky.addColorStop(0, '#0B111E');
        sky.addColorStop(1, '#1E293B');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Background skyline silhouettes
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        for (let i = 0; i < 8; i++) {
          const bh = 90 + ((i * 37) % 110);
          ctx.fillRect(i * 90, HEIGHT - bh, 74, bh);
        }

        // Platforms (rooftops)
        for (const p of s.platforms) {
          ctx.fillStyle = '#141C2F';
          ctx.fillRect(p.x, p.y, p.w, HEIGHT - p.y);
          ctx.fillStyle = '#334155';
          ctx.fillRect(p.x, p.y, p.w, 8);
          ctx.fillStyle = '#10B981';
          ctx.fillRect(p.x, p.y, p.w, 2);

          if (p.hasHazard && p.hazardX !== undefined) {
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.moveTo(p.hazardX, p.y - 24);
            ctx.lineTo(p.hazardX - 12, p.y);
            ctx.lineTo(p.hazardX + 12, p.y);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Coins
        for (const c of s.coins) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(c.x - 2, c.y - 2, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Runner character
        ctx.save();
        ctx.translate(PLAYER_X, s.py);
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.roundRect(-12, -18, 24, 36, 6);
        ctx.fill();
        // Visor
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(2, -12, 9, 6);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onScoreUpdate]);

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
          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-amber-300">
              {coinsCount} Coins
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
              {gameState === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={startNewGame}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[680px] aspect-[16/9.5] rounded-xl overflow-hidden border border-white/10 bg-[#0B111E]">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          onPointerDown={() => triggerJump()}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {gameState !== 'PLAYING' && (
          <div className="absolute inset-0 bg-[#0B111E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
            {gameState === 'TITLE_MENU' && (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Sky Hop
                </h2>
                <p className="text-sm text-slate-300 max-w-sm">
                  Tap, click, or press Space to jump and double-jump across skyline
                  rooftops. Avoid red spikes and collect gold coins!
                </p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                >
                  Start Run
                </button>
              </>
            )}

            {gameState === 'PAUSED' && (
              <>
                <h2 className="font-display text-2xl font-bold text-white">Run Paused</h2>
                <button
                  type="button"
                  onClick={togglePause}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                >
                  Resume Run
                </button>
              </>
            )}

            {gameState === 'GAME_OVER' && (
              <>
                <div className="text-xs font-medium text-rose-400">Run Ended</div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                </h2>
                <p className="text-sm text-slate-300">Coins Collected: {coinsCount}</p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                >
                  Run Again
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
