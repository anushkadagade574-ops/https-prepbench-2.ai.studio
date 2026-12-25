import type { AppView } from '../types';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewSession: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'generator', label: 'Generator' },
  { id: 'practice', label: 'Practice' },
  { id: 'history', label: 'Saved Sets' },
  { id: 'email', label: 'Email' },
];

export function TopBar({ activeView, onNavigate, onNewSession }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#generator"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('generator');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#101828] whitespace-nowrap shrink-0"
        >
          PrepBench
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#1D4ED8]'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1D4ED8]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewSession}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            New Session
          </button>
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-around border-t border-[#E4E7EC] px-2 bg-white"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative py-2.5 px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
                isActive ? 'text-[#1D4ED8]' : 'text-[#475467]'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#1D4ED8]" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
