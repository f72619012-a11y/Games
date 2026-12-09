import { GameCategory } from '../types/game';

export type NavFilter = 'All' | GameCategory | 'Favorites';

interface NavbarProps {
  activeFilter: NavFilter;
  onSelectFilter: (filter: NavFilter) => void;
  onGoHome: () => void;
  onPlayRandom: () => void;
}

const NAV_ITEMS: { label: string; value: NavFilter }[] = [
  { label: 'All Games', value: 'All' },
  { label: 'Racing', value: 'Racing' },
  { label: 'Action', value: 'Action' },
  { label: 'Puzzle', value: 'Puzzle' },
  { label: 'Favorites', value: 'Favorites' },
];

export function Navbar({
  activeFilter,
  onSelectFilter,
  onGoHome,
  onPlayRandom,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B111E]/95 backdrop-blur-md">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={onGoHome}
          className="font-display text-xl font-bold tracking-tight text-white hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
        >
          PlayDeck
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary game sections">
          {NAV_ITEMS.map((item) => {
            const isActive = activeFilter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSelectFilter(item.value)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded ${
                  isActive
                    ? 'text-emerald-400'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-emerald-400 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPlayRandom}
            className="px-4 py-2 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Random Game
          </button>
        </div>
      </div>
    </header>
  );
}
