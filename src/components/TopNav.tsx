import { BookOpen, ClipboardList, Flame, Package, UtensilsCrossed } from 'lucide-react';
import { ActiveTab } from '../types/pos';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onNewOrder: () => void;
  openTicketCount: number;
  soldOutCount: number;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof UtensilsCrossed }[] = [
  { id: 'register', label: 'Register', shortLabel: 'Register', icon: UtensilsCrossed },
  { id: 'kitchen', label: 'Kitchen', shortLabel: 'Kitchen', icon: Flame },
  { id: 'bookings', label: 'Bookings', shortLabel: 'Bookings', icon: BookOpen },
  { id: 'inventory', label: 'Inventory', shortLabel: 'Inventory', icon: Package },
  { id: 'report', label: 'Report', shortLabel: 'Report', icon: ClipboardList },
];

export function TopNav({
  activeTab,
  onSelectTab,
  onNewOrder,
  openTicketCount,
  soldOutCount,
}: TopNavProps) {
  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b border-border-hair bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onSelectTab('register')}
            className="font-display shrink-0 whitespace-nowrap text-xl font-medium tracking-tight text-ink transition-opacity hover:opacity-80 sm:text-2xl"
          >
            Alder &amp; Grain
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex lg:gap-9"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const subtleCount =
                item.id === 'kitchen' && openTicketCount > 0
                  ? openTicketCount
                  : item.id === 'inventory' && soldOutCount > 0
                    ? soldOutCount
                    : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex h-16 shrink-0 items-center gap-1.5 whitespace-nowrap text-[15px] transition-colors ${
                    isActive
                      ? 'font-medium text-ink'
                      : 'font-normal text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{item.label}</span>
                  {subtleCount !== null && (
                    <span className="font-mono text-xs text-ink-subtle tabular-nums">
                      ({subtleCount})
                    </span>
                  )}
                  <span
                    className={`absolute right-0 bottom-0 left-0 h-[2px] bg-pine transition-opacity duration-200 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onNewOrder}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-pine px-5 text-sm font-medium text-white transition-colors hover:bg-pine-hover active:scale-[0.98]"
            >
              New Order
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-border-hair bg-surface/95 backdrop-blur-md md:hidden"
      >
        <div className="grid h-14 grid-cols-5 items-stretch">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-pine' : 'text-ink-muted'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.1 : 1.75} />
                <span className={`text-[11px] leading-none ${isActive ? 'font-medium' : 'font-normal'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
