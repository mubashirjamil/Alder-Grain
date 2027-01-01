import { useMemo, useState } from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import { formatCurrency } from '../lib/storage';
import { MenuCategory, MenuItem } from '../types/pos';
import { DishMedia } from './DishPlateIllustration';

interface InventoryViewProps {
  menu: MenuItem[];
  onToggleAvailability: (menuItemId: string) => void;
  onAdjustStock: (menuItemId: string, delta: number) => void;
  onToggleTrackStock: (menuItemId: string) => void;
  onToggleHappyHour: (menuItemId: string) => void;
}

type StatusFilter = 'all' | 'available' | 'low' | 'sold-out';

const CATEGORIES: ('All' | MenuCategory)[] = [
  'All',
  'Small Plates',
  'Mains',
  'Wood-Fired',
  'Drinks',
  'Desserts',
];

export function InventoryView({
  menu,
  onToggleAvailability,
  onAdjustStock,
  onToggleTrackStock,
  onToggleHappyHour,
}: InventoryViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MenuCategory>('All');
  const [search, setSearch] = useState('');

  const summary = useMemo(() => {
    let available = 0;
    let soldOut = 0;
    let low = 0;
    for (const item of menu) {
      if (!item.available) {
        soldOut += 1;
      } else {
        available += 1;
        if (item.trackStock && item.stockCount <= item.lowStockThreshold) {
          low += 1;
        }
      }
    }
    return { total: menu.length, available, soldOut, low };
  }, [menu]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter === 'available' && !item.available) return false;
      if (statusFilter === 'sold-out' && item.available) return false;
      if (
        statusFilter === 'low' &&
        (!item.available || !item.trackStock || item.stockCount > item.lowStockThreshold)
      ) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menu, statusFilter, categoryFilter, search]);

  return (
    <div className="mx-auto max-w-[1480px] px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8 lg:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Menu Inventory
          </h1>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {summary.available} available · {summary.low} low stock · {summary.soldOut} sold out
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a dish..."
            aria-label="Find a dish"
            className="min-h-[46px] w-full rounded-lg border border-border-hair bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1">
          {(
            [
              { id: 'all', label: 'All Items', count: summary.total },
              { id: 'available', label: 'Available', count: summary.available },
              { id: 'low', label: 'Low Stock', count: summary.low },
              { id: 'sold-out', label: 'Sold Out', count: summary.soldOut },
            ] as { id: StatusFilter; label: string; count: number }[]
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition-colors ${
                  active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-xs text-ink-subtle tabular-nums">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | MenuCategory)}
          className="min-h-[44px] rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'All categories' : c}
            </option>
          ))}
        </select>
      </div>

      {/* Inventory table / list */}
      <div className="mt-6 overflow-hidden rounded-xl border border-border-hair bg-surface">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-xl text-ink">No dishes match this filter</p>
            <p className="mt-1 text-sm text-ink-muted">
              Clear your search or select All Items to view the full menu.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border-hair">
            {filtered.map((item) => {
              const isLow =
                item.available && item.trackStock && item.stockCount <= item.lowStockThreshold;
              return (
                <li
                  key={item.id}
                  className={`flex flex-col gap-4 p-4 transition-colors sm:p-5 lg:flex-row lg:items-center lg:justify-between ${
                    !item.available ? 'bg-canvas/55' : 'hover:bg-canvas/30'
                  }`}
                >
                  {/* Dish thumbnail & info */}
                  <div className="flex min-w-0 items-center gap-4">
                    <div
                      className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-border-hair bg-surface-muted ${
                        !item.available ? 'opacity-60 grayscale' : ''
                      }`}
                    >
                      <DishMedia item={item} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-lg font-medium text-ink">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        {item.category} · {formatCurrency(item.price)}
                        {!item.available ? (
                          <span className="font-medium text-rust"> · Sold out</span>
                        ) : isLow ? (
                          <span className="font-medium text-ochre"> · Low stock</span>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap items-center gap-3 lg:justify-end">
                    {/* Happy hour eligibility toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleHappyHour(item.id)}
                      className={`min-h-[42px] whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                        item.happyHourEligible
                          ? 'border-pine/30 bg-pine-soft text-pine'
                          : 'border-border-hair bg-surface text-ink-muted hover:text-ink'
                      }`}
                    >
                      {item.happyHourEligible ? 'Happy hour: On' : 'Happy hour: Off'}
                    </button>

                    {/* Stock tracker toggle + stepper */}
                    <div className="flex items-center gap-2">
                      {item.trackStock ? (
                        <div className="flex items-center rounded-lg border border-border-hair bg-surface">
                          <button
                            type="button"
                            aria-label={`Decrease stock for ${item.name}`}
                            onClick={() => onAdjustStock(item.id, -1)}
                            className="flex h-[42px] w-10 items-center justify-center rounded-l-lg text-ink hover:bg-surface-muted"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span
                            className={`min-w-[44px] text-center font-mono text-sm font-medium tabular-nums ${
                              !item.available || item.stockCount === 0
                                ? 'text-rust'
                                : isLow
                                  ? 'text-ochre'
                                  : 'text-ink'
                            }`}
                          >
                            {item.stockCount}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase stock for ${item.name}`}
                            onClick={() => onAdjustStock(item.id, 1)}
                            className="flex h-[42px] w-10 items-center justify-center text-ink hover:bg-surface-muted"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdjustStock(item.id, 5)}
                            className="h-[42px] rounded-r-lg border-l border-border-hair px-2.5 font-mono text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
                          >
                            +5
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleTrackStock(item.id)}
                          className="min-h-[42px] whitespace-nowrap rounded-lg border border-border-hair bg-canvas/50 px-3 text-xs text-ink-muted hover:bg-surface-muted hover:text-ink"
                        >
                          Track count
                        </button>
                      )}

                      {item.trackStock && (
                        <button
                          type="button"
                          onClick={() => onToggleTrackStock(item.id)}
                          className="min-h-[42px] whitespace-nowrap rounded-lg px-2 text-xs text-ink-subtle hover:text-ink"
                        >
                          Unlimited
                        </button>
                      )}
                    </div>

                    {/* Prominent Sold Out / Available toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleAvailability(item.id)}
                      className={`min-h-[46px] min-w-[144px] whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors active:scale-[0.98] ${
                        item.available
                          ? 'border border-border-strong bg-surface text-ink hover:border-rust hover:bg-rust-soft hover:text-rust'
                          : 'bg-rust text-white hover:opacity-90'
                      }`}
                    >
                      {item.available ? 'Mark Sold Out' : 'Sold Out · Restock'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
