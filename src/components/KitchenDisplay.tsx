import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, RotateCcw } from 'lucide-react';
import { formatTimeShort, getElapsedMinutes } from '../lib/storage';
import { KitchenTicket, TicketStatus } from '../types/pos';

interface KitchenDisplayProps {
  tickets: KitchenTicket[];
  onUpdateStatus: (ticketId: string, status: TicketStatus) => void;
  onGoToRegister: () => void;
}

type KdsFilter = 'open' | 'new' | 'preparing' | 'ready' | 'completed';

const STATUS_META: Record<TicketStatus, { label: string; textClass: string; surfaceClass: string; dotClass: string }> = {
  new: {
    label: 'New Ticket',
    textClass: 'text-slate-info',
    surfaceClass: 'bg-slate-soft',
    dotClass: 'bg-slate-info',
  },
  preparing: {
    label: 'Preparing',
    textClass: 'text-ochre',
    surfaceClass: 'bg-ochre-soft',
    dotClass: 'bg-ochre',
  },
  ready: {
    label: 'Ready to Run',
    textClass: 'text-pine',
    surfaceClass: 'bg-pine-soft',
    dotClass: 'bg-pine',
  },
  completed: {
    label: 'Served',
    textClass: 'text-ink-muted',
    surfaceClass: 'bg-surface-muted',
    dotClass: 'bg-ink-subtle',
  },
};

export function KitchenDisplay({
  tickets,
  onUpdateStatus,
  onGoToRegister,
}: KitchenDisplayProps) {
  const [filter, setFilter] = useState<KdsFilter>('open');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const counts = useMemo(() => {
    const acc = { open: 0, new: 0, preparing: 0, ready: 0, completed: 0 };
    for (const t of tickets) {
      acc[t.status] += 1;
      if (t.status !== 'completed') acc.open += 1;
    }
    return acc;
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const list = tickets.filter((t) => {
      if (filter === 'open') return t.status !== 'completed';
      return t.status === filter;
    });
    // Sort open tickets oldest-first so kitchen prioritizes longest waits; completed newest-first
    return list.sort((a, b) => {
      const ta = new Date(filter === 'completed' ? a.completedAt ?? a.updatedAt : a.createdAt).getTime();
      const tb = new Date(filter === 'completed' ? b.completedAt ?? b.updatedAt : b.createdAt).getTime();
      return filter === 'completed' ? tb - ta : ta - tb;
    });
  }, [tickets, filter]);

  const filterTabs: { id: KdsFilter; label: string; count: number }[] = [
    { id: 'open', label: 'All Open', count: counts.open },
    { id: 'new', label: 'New', count: counts.new },
    { id: 'preparing', label: 'Preparing', count: counts.preparing },
    { id: 'ready', label: 'Ready', count: counts.ready },
    { id: 'completed', label: 'Served', count: counts.completed },
  ];

  return (
    <div className="mx-auto max-w-[1480px] px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8 lg:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Kitchen Display
          </h1>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {counts.open} open {counts.open === 1 ? 'ticket' : 'tickets'} · {counts.new} new ·{' '}
            {counts.preparing} preparing · {counts.ready} ready
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToRegister}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center self-start whitespace-nowrap rounded-lg border border-border-hair bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted sm:self-auto"
        >
          Open Register
        </button>
      </div>

      {/* Filter tabs */}
      <div className="mt-6 flex items-center">
        <div
          role="tablist"
          aria-label="Filter kitchen tickets"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setFilter(tab.id)}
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
      </div>

      {/* Ticket grid */}
      {filteredTickets.length === 0 ? (
        <div className="mt-8 rounded-xl border border-border-hair bg-surface p-12 text-center">
          <p className="font-display text-2xl text-ink">
            {filter === 'open' ? 'All caught up on the pass' : `No ${filter} tickets right now`}
          </p>
          <p className="mt-1.5 text-sm text-ink-muted">
            {filter === 'open'
              ? 'New tickets appear here automatically when staff fire or complete an order.'
              : 'Switch to All Open to monitor active dishes on the line.'}
          </p>
          {filter !== 'open' && (
            <button
              type="button"
              onClick={() => setFilter('open')}
              className="mt-5 inline-flex min-h-[44px] items-center rounded-lg border border-border-hair px-4 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Show All Open
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredTickets.map((ticket) => {
            const meta = STATUS_META[ticket.status];
            const elapsed = getElapsedMinutes(ticket.createdAt, nowMs);
            const isLongWait = ticket.status !== 'completed' && elapsed >= 15;

            return (
              <article
                key={ticket.id}
                className="flex flex-col overflow-hidden rounded-xl border border-border-hair bg-surface"
              >
                {/* Ticket header strip */}
                <div className={`border-b border-border-hair px-5 py-4 ${meta.surfaceClass}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-baseline gap-2.5">
                        <h2 className="font-display text-2xl font-medium text-ink tabular-nums">
                          #{ticket.ticketNumber}
                        </h2>
                        <span className="text-sm font-medium text-ink">{ticket.tableLabel}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {ticket.orderType} · {ticket.guestName || 'Walk-in'} · {ticket.covers}{' '}
                        {ticket.covers === 1 ? 'guest' : 'guests'}
                        {ticket.isPaid ? ' · Paid' : ' · Open tab'}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className={`block text-xs font-medium ${meta.textClass}`}>
                        {meta.label}
                      </span>
                      <span
                        className={`mt-1 inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                          isLongWait ? 'font-medium text-rust' : 'text-ink-muted'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {ticket.status === 'completed' && ticket.completedAt
                          ? formatTimeShort(ticket.completedAt)
                          : `${elapsed}m ago`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Items list */}
                <div className="flex-1 px-5 py-4">
                  <ul className="divide-y divide-border-hair">
                    {ticket.items.map((line) => (
                      <li key={line.lineId} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span className="flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-md bg-surface-muted font-mono text-sm font-medium text-ink tabular-nums">
                          {line.quantity}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-medium leading-snug text-ink">
                            {line.name}
                          </p>
                          <p className="text-xs text-ink-subtle">{line.category}</p>
                          {line.note && (
                            <p className="mt-1 text-xs font-medium text-ochre">
                              Note: {line.note}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>

                  {ticket.orderNote && (
                    <div className="mt-4 rounded-lg border border-border-hair bg-ochre-soft/65 px-3.5 py-2.5 text-xs text-ink">
                      <span className="font-medium text-ochre">Ticket note: </span>
                      {ticket.orderNote}
                    </div>
                  )}
                </div>

                {/* Large touch-friendly action footer */}
                <div className="border-t border-border-hair bg-canvas/40 p-4">
                  {ticket.status === 'new' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(ticket.id, 'preparing')}
                      className="flex min-h-[48px] w-full items-center justify-center rounded-lg bg-pine px-4 text-sm font-medium text-white transition-colors hover:bg-pine-hover active:scale-[0.99]"
                    >
                      Start Preparing
                    </button>
                  )}

                  {ticket.status === 'preparing' && (
                    <div className="grid grid-cols-[auto_1fr] gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(ticket.id, 'new')}
                        aria-label="Move back to New"
                        className="flex min-h-[48px] items-center justify-center rounded-lg border border-border-hair bg-surface px-3.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(ticket.id, 'ready')}
                        className="flex min-h-[48px] items-center justify-center rounded-lg bg-pine px-4 text-sm font-medium text-white transition-colors hover:bg-pine-hover active:scale-[0.99]"
                      >
                        Mark Ready
                      </button>
                    </div>
                  )}

                  {ticket.status === 'ready' && (
                    <div className="grid grid-cols-[auto_1fr] gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(ticket.id, 'preparing')}
                        aria-label="Move back to Preparing"
                        className="flex min-h-[48px] items-center justify-center rounded-lg border border-border-hair bg-surface px-3.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(ticket.id, 'completed')}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-pine px-4 text-sm font-medium text-white transition-colors hover:bg-pine-hover active:scale-[0.99]"
                      >
                        <Check className="h-4 w-4" />
                        <span>Bump as Served</span>
                      </button>
                    </div>
                  )}

                  {ticket.status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(ticket.id, 'ready')}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-border-hair bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Recall to Ready</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
