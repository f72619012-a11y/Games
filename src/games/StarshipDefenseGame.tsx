import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Shield, Zap } from 'lucide-react';
import { sound } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface StarshipDefenseGameProps {
  onScoreUpdate: (score: number) => void;
}

interface Bullet {
  x: number;
  y: number;
  vy: number;
}

interface Enemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  kind: 'drone' | 'meteor' | 'striker';
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'shield' | 'rapid';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const WIDTH = 640;
const HEIGHT = 440;

export function StarshipDefenseGame({ onScoreUpdate }: StarshipDefenseGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [hp, setHp] = useState(3);
  const [autoFire, setAutoFire] = useState(true);
  const [rapidTimer, setRapidTimer] = useState(0);

  const stateRef = useRef({
    status: 'TITLE_MENU' as GameState,
    shipX: WIDTH / 2,
    shipY: HEIGHT - 54,
    targetX: null as number | null,
    targetY: null as number | null,
    keys: new Set<string>(),
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    stars: Array.from({ length: 55 }, () => ({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      speed: 25 + Math.random() * 65,
      size: Math.random() > 0.7 ? 2 : 1,
    })),
    score: 0,
    wave: 1,
    hp: 3,
    invuln: 0,
    rapid: 0,
    shootCooldown: 0,
    spawnTimer: 0,
    waveKills: 0,
    autoFire: true,
  });

  useEffect(() => {
    stateRef.current.autoFire = autoFire;
  }, [autoFire]);

  const startNewGame = useCallback(() => {
    const s = stateRef.current;
    s.status = 'PLAYING';
    s.shipX = WIDTH / 2;
    s.shipY = HEIGHT - 54;
    s.targetX = null;
    s.targetY = null;
    s.bullets = [];
    s.enemies = [];
    s.powerUps = [];
    s.particles = [];
    s.score = 0;
    s.wave = 1;
    s.hp = 3;
    s.invuln = 0.8;
    s.rapid = 0;
    s.shootCooldown = 0;
    s.spawnTimer = 0.4;
    s.waveKills = 0;
    setScore(0);
    setWave(1);
    setHp(3);
    setRapidTimer(0);
    setGameState('PLAYING');
    sound.play('click');
  }, []);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.status === 'PLAYING') {
      s.status = 'PAUSED';
      setGameState('PAUSED');
      sound.play('click');
    } else if (s.status === 'PAUSED') {
      s.status = 'PLAYING';
      setGameState('PLAYING');
      sound.play('click');
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        if (stateRef.current.status === 'PLAYING') {
          e.preventDefault();
        }
      }
      if (e.key === 'p' || e.key === 'P') {
        togglePause();
        return;
      }
      stateRef.current.keys.add(e.key.toLowerCase());
      stateRef.current.targetX = null;
      stateRef.current.targetY = null;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [togglePause]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 140;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.35 + Math.random() * 0.25,
          color,
        });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (s.status === 'PLAYING') {
        // Stars
        for (const star of s.stars) {
          star.y += star.speed * dt;
          if (star.y > HEIGHT) {
            star.y = -2;
            star.x = Math.random() * WIDTH;
          }
        }

        // Ship movement
        const speed = 320;
        let dx = 0;
        let dy = 0;
        if (s.keys.has('arrowleft') || s.keys.has('a')) dx -= 1;
        if (s.keys.has('arrowright') || s.keys.has('d')) dx += 1;
        if (s.keys.has('arrowup') || s.keys.has('w')) dy -= 1;
        if (s.keys.has('arrowdown') || s.keys.has('s')) dy += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          s.shipX += (dx / len) * speed * dt;
          s.shipY += (dy / len) * speed * dt;
        } else if (s.targetX !== null && s.targetY !== null) {
          s.shipX += (s.targetX - s.shipX) * Math.min(1, dt * 14);
          s.shipY += (s.targetY - s.shipY) * Math.min(1, dt * 14);
        }

        s.shipX = Math.max(24, Math.min(WIDTH - 24, s.shipX));
        s.shipY = Math.max(40, Math.min(HEIGHT - 26, s.shipY));

        if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);
        if (s.rapid > 0) {
          s.rapid = Math.max(0, s.rapid - dt);
          setRapidTimer(Math.ceil(s.rapid));
        } else {
          setRapidTimer(0);
        }

        // Shooting
        s.shootCooldown -= dt;
        const wantsShoot = s.autoFire || s.keys.has(' ');
        if (wantsShoot && s.shootCooldown <= 0) {
          const isRapid = s.rapid > 0;
          s.shootCooldown = isRapid ? 0.11 : 0.2;
          s.bullets.push(
            { x: s.shipX - 10, y: s.shipY - 14, vy: -520 },
            { x: s.shipX + 10, y: s.shipY - 14, vy: -520 }
          );
          if (isRapid) {
            s.bullets.push({ x: s.shipX, y: s.shipY - 20, vy: -560 });
          }
          sound.play('shoot');
        }

        // Bullets update
        s.bullets = s.bullets.filter((b) => {
          b.y += b.vy * dt;
          return b.y > -16;
        });

        // Enemy spawning
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const interval = Math.max(0.32, 1.05 - s.wave * 0.08);
          s.spawnTimer = interval;

          const roll = Math.random();
          if (roll < 0.45) {
            s.enemies.push({
              x: 28 + Math.random() * (WIDTH - 56),
              y: -24,
              vx: (Math.random() - 0.5) * 45,
              vy: 95 + s.wave * 16 + Math.random() * 40,
              radius: 17,
              hp: 1,
              maxHp: 1,
              kind: 'drone',
            });
          } else if (roll < 0.8) {
            const hpVal = s.wave >= 3 ? 3 : 2;
            s.enemies.push({
              x: 32 + Math.random() * (WIDTH - 64),
              y: -28,
              vx: (Math.random() - 0.5) * 30,
              vy: 75 + s.wave * 11,
              radius: 22,
              hp: hpVal,
              maxHp: hpVal,
              kind: 'meteor',
            });
          } else {
            s.enemies.push({
              x: 32 + Math.random() * (WIDTH - 64),
              y: -24,
              vx: (Math.random() > 0.5 ? 1 : -1) * (90 + s.wave * 10),
              vy: 110 + s.wave * 12,
              radius: 15,
              hp: 2,
              maxHp: 2,
              kind: 'striker',
            });
          }
        }

        // Update enemies & collisions
        const survivingEnemies: Enemy[] = [];
        for (const enemy of s.enemies) {
          enemy.x += enemy.vx * dt;
          enemy.y += enemy.vy * dt;
          if (enemy.kind === 'striker' && (enemy.x < 24 || enemy.x > WIDTH - 24)) {
            enemy.vx *= -1;
          }

          let destroyed = false;
          for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
            const b = s.bullets[bi];
            if (Math.hypot(b.x - enemy.x, b.y - enemy.y) < enemy.radius + 5) {
              s.bullets.splice(bi, 1);
              enemy.hp -= 1;
              spawnParticles(b.x, b.y, '#F59E0B', 4);
              if (enemy.hp <= 0) {
                destroyed = true;
                const pts = enemy.kind === 'meteor' ? 35 : enemy.kind === 'striker' ? 40 : 20;
                s.score += pts * s.wave;
                s.waveKills += 1;
                setScore(s.score);
                onScoreUpdate(s.score);
                sound.play('score');
                spawnParticles(
                  enemy.x,
                  enemy.y,
                  enemy.kind === 'meteor' ? '#94A3B8' : '#10B981',
                  14
                );

                if (s.waveKills >= 10 + s.wave * 3) {
                  s.wave += 1;
                  s.waveKills = 0;
                  setWave(s.wave);
                }

                if (Math.random() < 0.14) {
                  s.powerUps.push({
                    x: enemy.x,
                    y: enemy.y,
                    vy: 90,
                    kind: Math.random() < 0.5 ? 'shield' : 'rapid',
                  });
                }
              }
              break;
            }
          }

          if (!destroyed) {
            const hitShip = Math.hypot(enemy.x - s.shipX, enemy.y - s.shipY) < enemy.radius + 16;
            if (hitShip && s.invuln <= 0) {
              s.hp -= 1;
              s.invuln = 1.4;
              setHp(s.hp);
              sound.play('hit');
              spawnParticles(s.shipX, s.shipY, '#EF4444', 18);

              if (s.hp <= 0) {
                s.status = 'GAME_OVER';
                setGameState('GAME_OVER');
                onScoreUpdate(s.score);
                sound.play('gameover');
              }
              continue;
            }

            if (enemy.y < HEIGHT + 35) {
              survivingEnemies.push(enemy);
            }
          }
        }
        s.enemies = survivingEnemies;

        // Powerups
        s.powerUps = s.powerUps.filter((p) => {
          p.y += p.vy * dt;
          if (Math.hypot(p.x - s.shipX, p.y - s.shipY) < 28) {
            if (p.kind === 'shield') {
              s.hp = Math.min(4, s.hp + 1);
              setHp(s.hp);
            } else {
              s.rapid = 7;
              setRapidTimer(7);
            }
            sound.play('win');
            spawnParticles(p.x, p.y, '#34D399', 10);
            return false;
          }
          return p.y < HEIGHT + 20;
        });

        // Particles
        s.particles = s.particles.filter((pt) => {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          return pt.life > 0;
        });
      }

      if (ctx) {
        // Render frame
        ctx.fillStyle = '#080D18';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Subtle tactical grid
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        for (let x = 0; x < WIDTH; x += 40) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, HEIGHT);
          ctx.stroke();
        }

        // Stars
        for (const star of s.stars) {
          ctx.fillStyle = star.size > 1 ? 'rgba(226,232,240,0.6)' : 'rgba(148,163,184,0.35)';
          ctx.fillRect(star.x, star.y, star.size, star.size);
        }

        // PowerUps
        for (const p of s.powerUps) {
          ctx.fillStyle = p.kind === 'shield' ? '#10B981' : '#F59E0B';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0B111E';
          ctx.font = 'bold 11px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.kind === 'shield' ? '+' : 'R', p.x, p.y + 0.5);
        }

        // Bullets
        ctx.fillStyle = '#FBBF24';
        for (const b of s.bullets) {
          ctx.fillRect(b.x - 2, b.y - 8, 4, 12);
        }

        // Enemies
        for (const e of s.enemies) {
          ctx.save();
          ctx.translate(e.x, e.y);
          if (e.kind === 'meteor') {
            ctx.fillStyle = '#475569';
            ctx.strokeStyle = '#94A3B8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (e.kind === 'striker') {
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.moveTo(0, e.radius);
            ctx.lineTo(-e.radius, -e.radius * 0.8);
            ctx.lineTo(e.radius, -e.radius * 0.8);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.moveTo(0, e.radius);
            ctx.lineTo(-e.radius, 0);
            ctx.lineTo(0, -e.radius);
            ctx.lineTo(e.radius, 0);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Particles
        for (const pt of s.particles) {
          ctx.globalAlpha = Math.max(0, pt.life * 2);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;

        // Ship
        const blink = s.invuln > 0 && Math.floor(s.invuln * 14) % 2 === 0;
        if (!blink && s.status !== 'GAME_OVER') {
          ctx.save();
          ctx.translate(s.shipX, s.shipY);

          // Thruster glow
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(-6, 14);
          ctx.lineTo(6, 14);
          ctx.lineTo(0, 24 + Math.random() * 5);
          ctx.closePath();
          ctx.fill();

          // Hull
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.moveTo(0, -20);
          ctx.lineTo(18, 14);
          ctx.lineTo(6, 10);
          ctx.lineTo(-6, 10);
          ctx.lineTo(-18, 14);
          ctx.closePath();
          ctx.fill();

          // Cockpit
          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(5, 3);
          ctx.lineTo(-5, 3);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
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
    const y = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    stateRef.current.targetX = x;
    stateRef.current.targetY = y;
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
            <span className="text-slate-400 mr-2">Wave</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {wave}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-white">
              Shield {hp}/4
            </span>
          </div>
          {rapidTimer > 0 && (
            <div className="flex items-center gap-1 text-amber-300 font-mono tabular-nums text-xs font-semibold">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rapid {rapidTimer}s</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoFire((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              autoFire
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-[#1B253C] border-white/10 text-slate-300'
            }`}
          >
            Auto-Fire: {autoFire ? 'On' : 'Off'}
          </button>

          {gameState === 'PLAYING' || gameState === 'PAUSED' ? (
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
          ) : null}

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
          onPointerDown={handlePointerMove}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {gameState !== 'PLAYING' && (
          <div className="absolute inset-0 bg-[#0B111E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
            {gameState === 'TITLE_MENU' && (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Astra Shift
                </h2>
                <p className="text-sm text-slate-300 max-w-sm">
                  Steer your starfighter with mouse, touch, or arrow keys. Destroy drones
                  and meteors, and catch green Shield or amber Rapid-Fire drops.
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
                <div className="text-xs font-medium text-rose-400">Ship Destroyed</div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Final Score: <span className="font-mono tabular-nums text-amber-300">{score.toLocaleString()}</span>
                </h2>
                <p className="text-sm text-slate-300">
                  Reached Wave {wave}
                </p>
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
