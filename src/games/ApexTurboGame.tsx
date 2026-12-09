import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { sound } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface ApexTurboGameProps {
  onScoreUpdate: (score: number) => void;
}

interface TrafficCar {
  lane: number;
  x: number;
  y: number;
  speed: number;
  color: string;
  passed: boolean;
}

interface Pickup {
  x: number;
  y: number;
  kind: 'nitro' | 'coin';
}

const WIDTH = 640;
const HEIGHT = 440;
const ROAD_LEFT = 120;
const ROAD_W = 400;
const LANE_W = ROAD_W / 4;
const CAR_W = 38;
const CAR_H = 66;

const TRAFFIC_COLORS = ['#64748B', '#38BDF8', '#EF4444', '#A78BFA'];

function laneCenter(lane: number): number {
  return ROAD_LEFT + lane * LANE_W + LANE_W / 2;
}

export function ApexTurboGame({ onScoreUpdate }: ApexTurboGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(140);
  const [nitro, setNitro] = useState(100);
  const [boostActive, setBoostActive] = useState(false);

  const stateRef = useRef({
    status: 'TITLE_MENU' as GameState,
    carX: laneCenter(1),
    carY: HEIGHT - 84,
    targetX: null as number | null,
    keys: new Set<string>(),
    boostBtn: false,
    traffic: [] as TrafficCar[],
    pickups: [] as Pickup[],
    roadOffset: 0,
    score: 0,
    distanceAcc: 0,
    nitro: 100,
    baseSpeed: 290,
    spawnTimer: 0.6,
    pickupTimer: 2.0,
    nearMissBanner: 0,
  });

  const startNewGame = useCallback(() => {
    const s = stateRef.current;
    s.status = 'PLAYING';
    s.carX = laneCenter(1);
    s.targetX = null;
    s.traffic = [];
    s.pickups = [];
    s.roadOffset = 0;
    s.score = 0;
    s.distanceAcc = 0;
    s.nitro = 100;
    s.baseSpeed = 290;
    s.spawnTimer = 0.5;
    s.pickupTimer = 1.8;
    s.nearMissBanner = 0;
    setScore(0);
    setNitro(100);
    setSpeedKmh(140);
    setBoostActive(false);
    setGameState('PLAYING');
    sound.play('click');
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
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(k) && stateRef.current.status === 'PLAYING') {
        e.preventDefault();
      }
      if (k === 'p') {
        togglePause();
        return;
      }
      stateRef.current.keys.add(k);
      if (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd') {
        stateRef.current.targetX = null;
      }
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
  }, [togglePause]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      const ctx = canvasRef.current?.getContext('2d');

      if (s.status === 'PLAYING') {
        const wantsBoost =
          s.boostBtn ||
          s.keys.has('arrowup') ||
          s.keys.has('w') ||
          s.keys.has('shift') ||
          s.keys.has(' ');

        const boosting = wantsBoost && s.nitro > 4;
        setBoostActive(boosting);

        if (boosting) {
          s.nitro = Math.max(0, s.nitro - 38 * dt);
        } else {
          s.nitro = Math.min(100, s.nitro + 9 * dt);
        }
        setNitro(Math.round(s.nitro));

        s.baseSpeed = Math.min(540, s.baseSpeed + 5.5 * dt);
        const worldSpeed = s.baseSpeed * (boosting ? 1.55 : 1);
        setSpeedKmh(Math.round(worldSpeed * 0.48));

        s.roadOffset = (s.roadOffset + worldSpeed * dt) % 48;

        // Distance points
        s.distanceAcc += (worldSpeed / 40) * dt;
        if (s.distanceAcc >= 1) {
          const add = Math.floor(s.distanceAcc);
          s.distanceAcc -= add;
          s.score += add * (boosting ? 2 : 1);
          setScore(s.score);
          onScoreUpdate(s.score);
        }

        // Steering
        const steerSpeed = 340;
        if (s.keys.has('arrowleft') || s.keys.has('a')) s.carX -= steerSpeed * dt;
        if (s.keys.has('arrowright') || s.keys.has('d')) s.carX += steerSpeed * dt;
        if (s.targetX !== null) {
          s.carX += (s.targetX - s.carX) * Math.min(1, dt * 14);
        }
        s.carX = Math.max(ROAD_LEFT + CAR_W / 2 + 6, Math.min(ROAD_LEFT + ROAD_W - CAR_W / 2 - 6, s.carX));

        // Spawn traffic
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          s.spawnTimer = Math.max(0.38, 1.05 - (s.baseSpeed - 290) / 420);
          const lane = Math.floor(Math.random() * 4);
          const tooClose = s.traffic.some((t) => t.lane === lane && t.y < 85);
          if (!tooClose) {
            s.traffic.push({
              lane,
              x: laneCenter(lane),
              y: -CAR_H,
              speed: 120 + Math.random() * 90,
              color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
              passed: false,
            });
          }
        }

        // Spawn pickups
        s.pickupTimer -= dt;
        if (s.pickupTimer <= 0) {
          s.pickupTimer = 2.4 + Math.random() * 1.4;
          const lane = Math.floor(Math.random() * 4);
          s.pickups.push({
            x: laneCenter(lane),
            y: -24,
            kind: Math.random() < 0.45 ? 'nitro' : 'coin',
          });
        }

        if (s.nearMissBanner > 0) s.nearMissBanner = Math.max(0, s.nearMissBanner - dt);

        // Update traffic & collisions
        const nextTraffic: TrafficCar[] = [];
        for (const t of s.traffic) {
          t.y += (worldSpeed - t.speed) * dt;

          const overlapX = Math.abs(t.x - s.carX) < CAR_W - 8;
          const overlapY = Math.abs(t.y - s.carY) < CAR_H - 10;

          if (overlapX && overlapY) {
            s.status = 'GAME_OVER';
            setGameState('GAME_OVER');
            onScoreUpdate(s.score);
            sound.play('gameover');
            break;
          }

          // Near miss check
          if (!t.passed && t.y > s.carY + 12) {
            t.passed = true;
            if (Math.abs(t.x - s.carX) < CAR_W + 26 && Math.abs(t.y - s.carY) < CAR_H + 22) {
              s.score += 25;
              s.nearMissBanner = 0.8;
              setScore(s.score);
              onScoreUpdate(s.score);
              sound.play('score');
            }
          }

          if (t.y < HEIGHT + 90) nextTraffic.push(t);
        }
        s.traffic = nextTraffic;

        // Update pickups
        s.pickups = s.pickups.filter((p) => {
          p.y += worldSpeed * 0.72 * dt;
          if (Math.abs(p.x - s.carX) < CAR_W * 0.8 && Math.abs(p.y - s.carY) < CAR_H * 0.7) {
            if (p.kind === 'nitro') {
              s.nitro = Math.min(100, s.nitro + 35);
              s.score += 40;
            } else {
              s.score += 50;
            }
            setScore(s.score);
            onScoreUpdate(s.score);
            sound.play('win');
            return false;
          }
          return p.y < HEIGHT + 30;
        });
      }

      if (ctx) {
        // City verge
        ctx.fillStyle = '#070B14';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Road surface
        ctx.fillStyle = '#141C2F';
        ctx.fillRect(ROAD_LEFT, 0, ROAD_W, HEIGHT);

        // Road guard rails
        ctx.fillStyle = '#10B981';
        ctx.fillRect(ROAD_LEFT - 4, 0, 4, HEIGHT);
        ctx.fillRect(ROAD_LEFT + ROAD_W, 0, 4, HEIGHT);

        // Lane dashes
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([24, 24]);
        ctx.lineDashOffset = -s.roadOffset;
        for (let lane = 1; lane < 4; lane++) {
          const lx = ROAD_LEFT + lane * LANE_W;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, HEIGHT);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Pickups
        for (const p of s.pickups) {
          ctx.fillStyle = p.kind === 'nitro' ? '#10B981' : '#F59E0B';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#080D18';
          ctx.font = 'bold 11px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.kind === 'nitro' ? 'N' : '$', p.x, p.y + 0.5);
        }

        // Traffic cars
        for (const t of s.traffic) {
          ctx.save();
          ctx.translate(t.x, t.y);
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 8);
          ctx.fill();
          // Windshield
          ctx.fillStyle = '#0B111E';
          ctx.fillRect(-CAR_W / 2 + 5, -14, CAR_W - 10, 14);
          // Tail lights
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(-CAR_W / 2 + 4, CAR_H / 2 - 5, 9, 4);
          ctx.fillRect(CAR_W / 2 - 13, CAR_H / 2 - 5, 9, 4);
          ctx.restore();
        }

        // Player car
        ctx.save();
        ctx.translate(s.carX, s.carY);
        // Headlight beams
        const grad = ctx.createLinearGradient(0, -CAR_H / 2, 0, -CAR_H / 2 - 70);
        grad.addColorStop(0, 'rgba(251, 191, 36, 0.25)');
        grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-CAR_W / 2 + 4, -CAR_H / 2);
        ctx.lineTo(-CAR_W / 2 - 12, -CAR_H / 2 - 70);
        ctx.lineTo(CAR_W / 2 + 12, -CAR_H / 2 - 70);
        ctx.lineTo(CAR_W / 2 - 4, -CAR_H / 2);
        ctx.closePath();
        ctx.fill();

        // Car body
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 9);
        ctx.fill();
        // Racing stripe
        ctx.fillStyle = '#064E3B';
        ctx.fillRect(-4, -CAR_H / 2 + 2, 8, CAR_H - 4);
        // Cabin
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-CAR_W / 2 + 6, -12, CAR_W - 12, 22, 4);
        ctx.fill();
        ctx.restore();

        if (s.nearMissBanner > 0) {
          ctx.fillStyle = '#FBBF24';
          ctx.font = 'bold 14px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('NEAR MISS +25!', s.carX, s.carY - 52);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onScoreUpdate]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.status !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    stateRef.current.targetX = x;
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
            <Gauge className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {speedKmh} km/h
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-amber-300">
              Nitro {nitro}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              stateRef.current.boostBtn = true;
            }}
            onPointerUp={() => {
              stateRef.current.boostBtn = false;
            }}
            onPointerLeave={() => {
              stateRef.current.boostBtn = false;
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              boostActive
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#1B253C] text-amber-300 border-amber-400/40'
            }`}
          >
            Hold Nitro
          </button>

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

      <div className="relative mx-auto w-full max-w-[680px] aspect-[16/11] rounded-xl overflow-hidden border border-white/10 bg-[#070B14]">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          className="w-full h-full block touch-none cursor-ew-resize"
        />

        {gameState !== 'PLAYING' && (
          <div className="absolute inset-0 bg-[#0B111E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
            {gameState === 'TITLE_MENU' && (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Apex Turbo
                </h2>
                <p className="text-sm text-slate-300 max-w-sm">
                  Steer smoothly across 4 highway lanes, overtake traffic for Near Miss
                  bonuses, and trigger Nitro boost for double points.
                </p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Start Race
                </button>
              </>
            )}

            {gameState === 'PAUSED' && (
              <>
                <h2 className="font-display text-2xl font-bold text-white">Race Paused</h2>
                <button
                  type="button"
                  onClick={togglePause}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                >
                  Resume Race
                </button>
              </>
            )}

            {gameState === 'GAME_OVER' && (
              <>
                <div className="text-xs font-medium text-rose-400">Traffic Collision</div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                </h2>
                <p className="text-sm text-slate-300">Peak Velocity: {speedKmh} km/h</p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                >
                  Race Again
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
