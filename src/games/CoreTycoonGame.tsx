import { useCallback, useEffect, useMemo, useState } from 'react';
import { Cpu, RotateCcw, Zap } from 'lucide-react';
import { sound } from '../utils/sound';

interface CoreTycoonGameProps {
  onScoreUpdate: (score: number) => void;
}

interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  cps: number;
  clickBonus: number;
}

const UPGRADES: UpgradeDef[] = [
  {
    id: 'conduit',
    name: 'Click Overdrive',
    description: 'Boosts manual click charge power',
    baseCost: 15,
    cps: 0,
    clickBonus: 2,
  },
  {
    id: 'solar',
    name: 'Solar Array',
    description: 'Generates steady passive energy',
    baseCost: 25,
    cps: 2,
    clickBonus: 0,
  },
  {
    id: 'rotor',
    name: 'Kinetic Rotor',
    description: 'High-RPM generator turbine',
    baseCost: 120,
    cps: 10,
    clickBonus: 0,
  },
  {
    id: 'quantum',
    name: 'Quantum Condenser',
    description: 'Extracts ambient grid flux',
    baseCost: 550,
    cps: 42,
    clickBonus: 0,
  },
  {
    id: 'fusion',
    name: 'Fusion Matrix',
    description: 'Industrial-scale reactor bank',
    baseCost: 2200,
    cps: 180,
    clickBonus: 0,
  },
];

function getCost(base: number, owned: number): number {
  return Math.floor(base * Math.pow(1.22, owned));
}

export function CoreTycoonGame({ onScoreUpdate }: CoreTycoonGameProps) {
  const [credits, setCredits] = useState(0);
  const [totalEarned, setTotalEarned] = useState(0);
  const [owned, setOwned] = useState<Record<string, number>>({});
  const [pulse, setPulse] = useState(false);

  const perClick = useMemo(
    () => 1 + (owned.conduit ?? 0) * 2,
    [owned.conduit]
  );

  const perSecond = useMemo(
    () =>
      UPGRADES.reduce(
        (sum, u) => sum + (owned[u.id] ?? 0) * u.cps,
        0
      ),
    [owned]
  );

  useEffect(() => {
    if (perSecond <= 0) return;
    const timer = window.setInterval(() => {
      const tickGain = perSecond / 5;
      setCredits((c) => c + tickGain);
      setTotalEarned((t) => {
        const next = t + tickGain;
        onScoreUpdate(Math.floor(next));
        return next;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [onScoreUpdate, perSecond]);

  const handleCoreClick = useCallback(() => {
    setPulse(true);
    window.setTimeout(() => setPulse(false), 110);
    setCredits((c) => c + perClick);
    setTotalEarned((t) => {
      const next = t + perClick;
      onScoreUpdate(Math.floor(next));
      return next;
    });
    sound.play('merge');
  }, [onScoreUpdate, perClick]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && !e.repeat) {
        e.preventDefault();
        handleCoreClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCoreClick]);

  const buyUpgrade = (u: UpgradeDef) => {
    const count = owned[u.id] ?? 0;
    const cost = getCost(u.baseCost, count);
    if (credits < cost) return;
    setCredits((c) => c - cost);
    setOwned((prev) => ({ ...prev, [u.id]: count + 1 }));
    sound.play('score');
  };

  const resetRun = () => {
    setCredits(0);
    setTotalEarned(0);
    setOwned({});
    sound.play('click');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <div>
            <span className="text-slate-400 mr-2">Available Credits</span>
            <span className="font-mono tabular-nums font-bold text-amber-300">
              {Math.floor(credits).toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-2">Per Second</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              +{perSecond.toLocaleString()}/s
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-2">Total Output</span>
            <span className="font-mono tabular-nums font-bold text-white">
              {Math.floor(totalEarned).toLocaleString()}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={resetRun}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B253C] hover:bg-slate-700 border border-white/10 rounded-lg text-slate-200 whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Core</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-5 flex flex-col items-center justify-center bg-[#080D18] border border-white/10 rounded-2xl p-6 text-center space-y-4">
          <button
            type="button"
            onClick={handleCoreClick}
            className={`w-40 h-40 rounded-full bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-900 border-4 border-emerald-300/60 flex flex-col items-center justify-center shadow-lg shadow-emerald-500/20 transition-transform duration-100 cursor-pointer select-none ${
              pulse ? 'scale-95' : 'hover:scale-[1.03]'
            }`}
          >
            <Zap className="w-10 h-10 text-white mb-1" aria-hidden="true" />
            <span className="font-display text-sm font-bold text-white">
              Charge Core
            </span>
            <span className="font-mono tabular-nums text-xs text-emerald-100">
              +{perClick} / click
            </span>
          </button>

          <p className="text-xs text-slate-400 max-w-xs">
            Click the core or tap Space to charge manually, then unlock automated
            turbines on the right.
          </p>
        </div>

        <div className="md:col-span-7 space-y-2.5">
          {UPGRADES.map((u) => {
            const count = owned[u.id] ?? 0;
            const cost = getCost(u.baseCost, count);
            const affordable = credits >= cost;

            return (
              <div
                key={u.id}
                className="flex items-center justify-between gap-4 bg-[#0E1525] border border-white/10 rounded-xl px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#1B253C] border border-white/10 flex items-center justify-center shrink-0">
                    <Cpu className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold text-white truncate">
                        {u.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-400">
                        ×{count}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {u.cps > 0 ? `+${u.cps}/sec` : `+${u.clickBonus} per click`} · {u.description}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => buyUpgrade(u)}
                  className={`px-3.5 py-2 text-xs font-mono tabular-nums font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    affordable
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-[#1B253C] text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {cost.toLocaleString()} CR
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
