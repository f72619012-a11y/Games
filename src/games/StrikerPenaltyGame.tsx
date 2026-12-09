import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Trophy } from 'lucide-react';
import { sound } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface StrikerPenaltyGameProps {
  onScoreUpdate: (score: number) => void;
}

const WIDTH = 640;
const HEIGHT = 420;
const GOAL_LEFT = 140;
const GOAL_RIGHT = 500;
const GOAL_TOP = 64;
const GOAL_BOTTOM = 212;
const BALL_START_X = WIDTH / 2;
const BALL_START_Y = HEIGHT - 58;

export function StrikerPenaltyGame({ onScoreUpdate }: StrikerPenaltyGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [goals, setGoals] = useState(0);
  const [streak, setStreak] = useState(0);
  const [chances, setChances] = useState(3);
  const [banner, setBanner] = useState<string>('');

  const stateRef = useRef({
    status: 'TITLE_MENU' as GameState,
    aimX: WIDTH / 2,
    aimY: 135,
    ballX: BALL_START_X,
    ballY: BALL_START_Y,
    ballScale: 1,
    shooting: false,
    shotT: 0,
    shotTargetX: WIDTH / 2,
    shotTargetY: 135,
    keeperX: WIDTH / 2,
    keeperY: GOAL_BOTTOM - 32,
    keeperDiveX: WIDTH / 2,
    keeperDiveY: GOAL_BOTTOM - 32,
    score: 0,
    goals: 0,
    streak: 0,
    chances: 3,
    resetTimer: 0,
  });

  const startNewGame = useCallback(() => {
    const s = stateRef.current;
    s.status = 'PLAYING';
    s.aimX = WIDTH / 2;
    s.aimY = 130;
    s.ballX = BALL_START_X;
    s.ballY = BALL_START_Y;
    s.ballScale = 1;
    s.shooting = false;
    s.shotT = 0;
    s.keeperX = WIDTH / 2;
    s.keeperY = GOAL_BOTTOM - 32;
    s.score = 0;
    s.goals = 0;
    s.streak = 0;
    s.chances = 3;
    s.resetTimer = 0;
    setScore(0);
    setGoals(0);
    setStreak(0);
    setChances(3);
    setBanner('');
    setGameState('PLAYING');
    sound.play('click');
  }, []);

  const takeShot = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== 'PLAYING' || s.shooting || s.resetTimer > 0) return;

    s.shooting = true;
    s.shotT = 0;
    s.shotTargetX = Math.max(GOAL_LEFT + 14, Math.min(GOAL_RIGHT - 14, s.aimX));
    s.shotTargetY = Math.max(GOAL_TOP + 14, Math.min(GOAL_BOTTOM - 14, s.aimY));

    // Keeper predicts partially based on randomness + slight bias
    const zones = [GOAL_LEFT + 55, WIDTH / 2, GOAL_RIGHT - 55];
    const pickedZone =
      Math.random() < 0.35
        ? s.shotTargetX + (Math.random() - 0.5) * 70
        : zones[Math.floor(Math.random() * zones.length)];
    s.keeperDiveX = Math.max(GOAL_LEFT + 34, Math.min(GOAL_RIGHT - 34, pickedZone));
    s.keeperDiveY = GOAL_TOP + 45 + Math.random() * (GOAL_BOTTOM - GOAL_TOP - 70);
    sound.play('shoot');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (s.status !== 'PLAYING') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a') s.aimX = Math.max(GOAL_LEFT + 16, s.aimX - 24);
      if (e.key === 'ArrowRight' || e.key === 'd') s.aimX = Math.min(GOAL_RIGHT - 16, s.aimX + 24);
      if (e.key === 'ArrowUp' || e.key === 'w') s.aimY = Math.max(GOAL_TOP + 16, s.aimY - 20);
      if (e.key === 'ArrowDown' || e.key === 's') s.aimY = Math.min(GOAL_BOTTOM - 16, s.aimY + 20);
      if (e.key === ' ') takeShot();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [takeShot]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      const ctx = canvasRef.current?.getContext('2d');

      if (s.status === 'PLAYING') {
        if (s.resetTimer > 0) {
          s.resetTimer -= dt;
          if (s.resetTimer <= 0) {
            s.ballX = BALL_START_X;
            s.ballY = BALL_START_Y;
            s.ballScale = 1;
            s.keeperX = WIDTH / 2;
            s.keeperY = GOAL_BOTTOM - 32;
            setBanner('');
          }
        } else if (s.shooting) {
          s.shotT = Math.min(1, s.shotT + dt * 2.25);
          const ease = 1 - Math.pow(1 - s.shotT, 2);
          s.ballX = BALL_START_X + (s.shotTargetX - BALL_START_X) * ease;
          s.ballY =
            BALL_START_Y +
            (s.shotTargetY - BALL_START_Y) * ease -
            Math.sin(s.shotT * Math.PI) * 34;
          s.ballScale = 1 - ease * 0.42;

          // Keeper moves
          s.keeperX += (s.keeperDiveX - s.keeperX) * Math.min(1, dt * 8);
          s.keeperY += (s.keeperDiveY - s.keeperY) * Math.min(1, dt * 8);

          if (s.shotT >= 1) {
            s.shooting = false;
            const saved = Math.hypot(s.ballX - s.keeperX, s.ballY - s.keeperY) < 42;
            if (saved) {
              s.streak = 0;
              s.chances -= 1;
              setStreak(0);
              setChances(s.chances);
              setBanner('SAVED BY KEEPER!');
              sound.play('hit');

              if (s.chances <= 0) {
                s.status = 'GAME_OVER';
                setGameState('GAME_OVER');
                onScoreUpdate(s.score);
                sound.play('gameover');
              } else {
                s.resetTimer = 0.85;
              }
            } else {
              s.streak += 1;
              s.goals += 1;
              const isCorner =
                (s.shotTargetX < GOAL_LEFT + 75 || s.shotTargetX > GOAL_RIGHT - 75) &&
                s.shotTargetY < GOAL_TOP + 52;
              const pts = 100 * s.streak + (isCorner ? 50 : 0);
              s.score += pts;
              setGoals(s.goals);
              setStreak(s.streak);
              setScore(s.score);
              onScoreUpdate(s.score);
              setBanner(isCorner ? `TOP CORNER! +${pts}` : `GOAL! +${pts}`);
              sound.play('win');
              s.resetTimer = 0.85;
            }
          }
        }
      }

      if (ctx) {
        // Stadium sky & turf
        ctx.fillStyle = '#09101D';
        ctx.fillRect(0, 0, WIDTH, GOAL_BOTTOM);

        // Crowd lights
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(80 + i * 95, 28, 18, 0, Math.PI * 2);
          ctx.fill();
        }

        // Turf pitch
        const turfGrad = ctx.createLinearGradient(0, GOAL_BOTTOM, 0, HEIGHT);
        turfGrad.addColorStop(0, '#064E3B');
        turfGrad.addColorStop(1, '#022C22');
        ctx.fillStyle = turfGrad;
        ctx.fillRect(0, GOAL_BOTTOM, WIDTH, HEIGHT - GOAL_BOTTOM);

        // Penalty box lines
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(95, GOAL_BOTTOM, WIDTH - 190, 145);

        // Goal net grid
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(GOAL_LEFT, GOAL_TOP, GOAL_RIGHT - GOAL_LEFT, GOAL_BOTTOM - GOAL_TOP);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        for (let x = GOAL_LEFT; x <= GOAL_RIGHT; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, GOAL_TOP);
          ctx.lineTo(x, GOAL_BOTTOM);
          ctx.stroke();
        }
        for (let y = GOAL_TOP; y <= GOAL_BOTTOM; y += 24) {
          ctx.beginPath();
          ctx.moveTo(GOAL_LEFT, y);
          ctx.lineTo(GOAL_RIGHT, y);
          ctx.stroke();
        }

        // Goal frame
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(GOAL_LEFT, GOAL_BOTTOM);
        ctx.lineTo(GOAL_LEFT, GOAL_TOP);
        ctx.lineTo(GOAL_RIGHT, GOAL_TOP);
        ctx.lineTo(GOAL_RIGHT, GOAL_BOTTOM);
        ctx.stroke();

        // Goalkeeper
        ctx.save();
        ctx.translate(s.keeperX, s.keeperY);
        // Body
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(-16, -24, 32, 44, 8);
        ctx.fill();
        // Gloves
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(-24, -10, 8, 0, Math.PI * 2);
        ctx.arc(24, -10, 8, 0, Math.PI * 2);
        ctx.fill();
        // Head
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, -34, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Aim target reticle
        if (s.status === 'PLAYING' && !s.shooting && s.resetTimer <= 0) {
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.aimX, s.aimY, 15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(s.aimX - 20, s.aimY);
          ctx.lineTo(s.aimX + 20, s.aimY);
          ctx.moveTo(s.aimX, s.aimY - 20);
          ctx.lineTo(s.aimX, s.aimY + 20);
          ctx.stroke();
        }

        // Ball shadow & ball
        const r = 16 * s.ballScale;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(s.ballX, s.ballY + r + 2, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onScoreUpdate]);

  const handleAim = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.status !== 'PLAYING' || s.shooting) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    s.aimX = Math.max(GOAL_LEFT + 14, Math.min(GOAL_RIGHT - 14, x));
    s.aimY = Math.max(GOAL_TOP + 14, Math.min(GOAL_BOTTOM - 14, y));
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
          <div className="flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {goals} Goals
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-amber-300">
              {streak}x Streak
            </span>
          </div>
          <div className="font-mono tabular-nums font-bold text-rose-400">
            Saves Left: {chances}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={takeShot}
            disabled={gameState !== 'PLAYING'}
            className="px-4 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 rounded-lg cursor-pointer"
          >
            Shoot Ball
          </button>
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

      <div className="relative mx-auto w-full max-w-[680px] aspect-[16/10.5] rounded-xl overflow-hidden border border-white/10 bg-[#09101D]">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          onPointerMove={handleAim}
          onPointerDown={(e) => {
            handleAim(e);
            takeShot();
          }}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {banner && gameState === 'PLAYING' && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#0B111E]/90 border border-white/15 font-display text-sm font-bold text-amber-300">
            {banner}
          </div>
        )}

        {gameState !== 'PLAYING' && (
          <div className="absolute inset-0 bg-[#0B111E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
            {gameState === 'TITLE_MENU' ? (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Arcade Soccer Pro
                </h2>
                <p className="text-sm text-slate-300 max-w-sm">
                  Aim your target inside the goal frame and click or press Space to strike.
                  Hit top corners for +50 bonus and build consecutive goal streaks!
                </p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                >
                  Kick Off
                </button>
              </>
            ) : (
              <>
                <div className="text-xs font-medium text-rose-400">Shootout Ended</div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                </h2>
                <p className="text-sm text-slate-300">Total Goals Scored: {goals}</p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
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
