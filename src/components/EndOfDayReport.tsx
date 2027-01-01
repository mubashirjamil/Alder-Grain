import { useMemo, useState } from 'react';
import { Archive, Download, Printer, RotateCcw } from 'lucide-react';
import { getTodayKey } from '../data/seed';
import {
  exportOrdersCsv,
  formatCurrency,
  formatDateLong,
  formatTimeShort,
  roundMoney,
} from '../lib/storage';
import {
  ArchivedReport,
  CompletedOrder,
  MenuCategory,
  PaymentMethod,
  PosSettings,
} from '../types/pos';

interface EndOfDayReportProps {
  orders: CompletedOrder[];
  archivedReports: ArchivedReport[];
  settings: PosSettings;
  openTicketCount: number;
  soldOutCount: number;
  onUpdateOpeningFloat: (amount: number) => void;
  onCloseOutDay: (snapshot: Omit<ArchivedReport, 'id' | 'closedAt'>) => void;
  onResetSampleData: () => void;
}

export function EndOfDayReport({
  orders,
  archivedReports,
  settings,
  openTicketCount,
  soldOutCount,
  onUpdateOpeningFloat,
  onCloseOutDay,
  onResetSampleData,
}: EndOfDayReportProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayKey());
  const [floatInput, setFloatInput] = useState(String(settings.openingFloat));
  const [confirmReset, setConfirmReset] = useState(false);

  const dayOrders = useMemo(
    () =>
      orders
        .filter((o) => o.dateKey === selectedDate)
        .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()),
    [orders, selectedDate]
  );

  const stats = useMemo(() => {
    let grossSales = 0;
    let happyHourDiscounts = 0;
    let manualDiscounts = 0;
    let netSales = 0;
    let tax = 0;
    let tips = 0;
    let totalCollected = 0;
    let covers = 0;
    let discountedOrderCount = 0;

    const byPayment: Record<PaymentMethod, { count: number; total: number; tips: number }> = {
      Card: { count: 0, total: 0, tips: 0 },
      Cash: { count: 0, total: 0, tips: 0 },
      Split: { count: 0, total: 0, tips: 0 },
    };

    const byCategory = new Map<MenuCategory, { qty: number; revenue: number }>();
    const byDish = new Map<string, { name: string; category: MenuCategory; qty: number; revenue: number }>();

    for (const o of dayOrders) {
      grossSales += o.subtotal;
      happyHourDiscounts += o.happyHourDiscount;
      manualDiscounts += o.manualDiscount;
      netSales += o.netSales;
      tax += o.taxAmount;
      tips += o.tipAmount;
      totalCollected += o.totalAmount;
      covers += o.covers;
      if (o.discountTotal > 0) discountedOrderCount += 1;

      byPayment[o.paymentMethod].count += 1;
      byPayment[o.paymentMethod].total += o.totalAmount;
      byPayment[o.paymentMethod].tips += o.tipAmount;

      for (const line of o.items) {
        const lineRev = line.unitPrice * line.quantity;
        const cat = byCategory.get(line.category) ?? { qty: 0, revenue: 0 };
        byCategory.set(line.category, { qty: cat.qty + line.quantity, revenue: cat.revenue + lineRev });

        const dish = byDish.get(line.menuItemId) ?? {
          name: line.name,
          category: line.category,
          qty: 0,
          revenue: 0,
        };
        byDish.set(line.menuItemId, {
          ...dish,
          qty: dish.qty + line.quantity,
          revenue: dish.revenue + lineRev,
        });
      }
    }

    const totalDiscounts = roundMoney(happyHourDiscounts + manualDiscounts);
    const avgCheck = dayOrders.length > 0 ? roundMoney(netSales / dayOrders.length) : 0;
    const expectedDrawerCash = roundMoney(settings.openingFloat + byPayment.Cash.total);

    const topDishes = Array.from(byDish.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    const categoryRows = Array.from(byCategory.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      orderCount: dayOrders.length,
      covers,
      grossSales: roundMoney(grossSales),
      happyHourDiscounts: roundMoney(happyHourDiscounts),
      manualDiscounts: roundMoney(manualDiscounts),
      totalDiscounts,
      discountedOrderCount,
      netSales: roundMoney(netSales),
      tax: roundMoney(tax),
      tips: roundMoney(tips),
      totalCollected: roundMoney(totalCollected),
      avgCheck,
      expectedDrawerCash,
      byPayment,
      topDishes,
      categoryRows,
    };
  }, [dayOrders, settings.openingFloat]);

  const handleFloatBlur = () => {
    const val = parseFloat(floatInput);
    if (Number.isFinite(val) && val >= 0) {
      onUpdateOpeningFloat(roundMoney(val));
    } else {
      setFloatInput(String(settings.openingFloat));
    }
  };

  const handleCloseOut = () => {
    onCloseOutDay({
      dateKey: selectedDate,
      orderCount: stats.orderCount,
      grossSales: stats.grossSales,
      discounts: stats.totalDiscounts,
      netSales: stats.netSales,
      tax: stats.tax,
      tips: stats.tips,
      totalCollected: stats.totalCollected,
      openingFloat: settings.openingFloat,
      expectedDrawerCash: stats.expectedDrawerCash,
    });
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8 lg:py-8">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            End-of-Day Report
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Printable Z-report, drawer reconciliation, and daily sales ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            aria-label="Report date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[46px] rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink tabular-nums"
          />
          <button
            type="button"
            disabled={dayOrders.length === 0}
            onClick={() => exportOrdersCsv(dayOrders, selectedDate)}
            className="inline-flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-45"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-pine px-5 text-sm font-medium text-white hover:bg-pine-hover"
          >
            <Printer className="h-4 w-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <article className="print-sheet mt-6 rounded-2xl border border-border-hair bg-surface p-6 sm:p-10">
        {/* Report masthead */}
        <header className="flex flex-col justify-between gap-4 border-b border-border-hair pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-ink-subtle">End-of-Day Z-Report</p>
            <h2 className="mt-1 font-display text-3xl font-medium text-ink">
              {settings.restaurantName}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">{settings.address}</p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-sm font-medium text-ink">{formatDateLong(selectedDate)}</p>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              Generated {formatTimeShort(new Date().toISOString())} · {stats.orderCount} closed{' '}
              {stats.orderCount === 1 ? 'check' : 'checks'} · {stats.covers} guests
            </p>
          </div>
        </header>

        {/* Key Summary Strip */}
        <section className="print-break-avoid mt-7 grid grid-cols-2 gap-6 border-b border-border-hair pb-7 sm:grid-cols-4">
          <div>
            <p className="text-xs text-ink-muted">Net Sales</p>
            <p className="mt-1 font-mono text-2xl font-medium text-ink tabular-nums sm:text-3xl">
              {formatCurrency(stats.netSales)}
            </p>
            <p className="mt-1 text-xs text-ink-subtle tabular-nums">
              Gross {formatCurrency(stats.grossSales)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Total Collected</p>
            <p className="mt-1 font-mono text-2xl font-medium text-ink tabular-nums sm:text-3xl">
              {formatCurrency(stats.totalCollected)}
            </p>
            <p className="mt-1 text-xs text-ink-subtle tabular-nums">
              Incl. tax &amp; tips
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Discounts Given</p>
            <p className="mt-1 font-mono text-2xl font-medium text-pine tabular-nums sm:text-3xl">
              -{formatCurrency(stats.totalDiscounts)}
            </p>
            <p className="mt-1 text-xs text-ink-subtle tabular-nums">
              {stats.discountedOrderCount}{' '}
              {stats.discountedOrderCount === 1 ? 'check' : 'checks'} discounted
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Average Check</p>
            <p className="mt-1 font-mono text-2xl font-medium text-ink tabular-nums sm:text-3xl">
              {formatCurrency(stats.avgCheck)}
            </p>
            <p className="mt-1 text-xs text-ink-subtle tabular-nums">
              Tips {formatCurrency(stats.tips)}
            </p>
          </div>
        </section>

        {/* Financial Ledger + Tender Breakdown + Cash Drawer */}
        <section className="print-break-avoid mt-7 grid grid-cols-1 gap-8 border-b border-border-hair pb-7 md:grid-cols-2">
          <div>
            <h3 className="font-display text-xl font-medium text-ink">Sales Summary</h3>
            <dl className="mt-3 divide-y divide-border-hair text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Gross sales</dt>
                <dd className="font-mono text-ink tabular-nums">
                  {formatCurrency(stats.grossSales)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Happy-hour discounts</dt>
                <dd className="font-mono text-pine tabular-nums">
                  -{formatCurrency(stats.happyHourDiscounts)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Manual discounts / comps</dt>
                <dd className="font-mono text-ochre tabular-nums">
                  -{formatCurrency(stats.manualDiscounts)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5 font-medium">
                <dt className="text-ink">Net sales</dt>
                <dd className="font-mono text-ink tabular-nums">
                  {formatCurrency(stats.netSales)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Sales tax ({(settings.taxRate * 100).toFixed(1)}%)</dt>
                <dd className="font-mono text-ink tabular-nums">{formatCurrency(stats.tax)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Tips collected</dt>
                <dd className="font-mono text-ink tabular-nums">{formatCurrency(stats.tips)}</dd>
              </div>
              <div className="flex justify-between py-3 text-base font-medium">
                <dt className="font-display text-ink">Total tender</dt>
                <dd className="font-mono text-ink tabular-nums">
                  {formatCurrency(stats.totalCollected)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-7">
            <div>
              <h3 className="font-display text-xl font-medium text-ink">Payment Methods</h3>
              <dl className="mt-3 divide-y divide-border-hair text-sm">
                {(['Card', 'Cash', 'Split'] as PaymentMethod[]).map((method) => {
                  const row = stats.byPayment[method];
                  return (
                    <div key={method} className="flex items-center justify-between py-2.5">
                      <dt className="text-ink-muted">
                        {method}{' '}
                        <span className="text-xs text-ink-subtle tabular-nums">
                          ({row.count} {row.count === 1 ? 'check' : 'checks'})
                        </span>
                      </dt>
                      <dd className="font-mono text-ink tabular-nums">
                        {formatCurrency(row.total)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>

            <div className="rounded-xl border border-border-hair bg-canvas/55 p-4">
              <h3 className="font-display text-lg font-medium text-ink">Cash Drawer Check</h3>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="opening-float" className="text-ink-muted">
                    Opening drawer float
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="font-mono text-xs text-ink-subtle">$</span>
                    <input
                      id="opening-float"
                      type="number"
                      min="0"
                      step="1"
                      value={floatInput}
                      onChange={(e) => setFloatInput(e.target.value)}
                      onBlur={handleFloatBlur}
                      className="no-print min-h-[36px] w-24 rounded-md border border-border-hair bg-surface px-2 text-right font-mono text-sm text-ink tabular-nums"
                    />
                    <span className="hidden font-mono text-sm text-ink tabular-nums print:inline">
                      {settings.openingFloat.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Cash sales + cash tips</span>
                  <span className="font-mono text-ink tabular-nums">
                    {formatCurrency(stats.byPayment.Cash.total)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border-hair pt-2 font-medium text-ink">
                  <span>Expected cash in drawer</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(stats.expectedDrawerCash)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Category & Top Dishes */}
        <section className="print-break-avoid mt-7 grid grid-cols-1 gap-8 border-b border-border-hair pb-7 md:grid-cols-2">
          <div>
            <h3 className="font-display text-xl font-medium text-ink">Sales by Category</h3>
            {stats.categoryRows.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">No completed orders for this date.</p>
            ) : (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-border-hair text-left text-xs text-ink-subtle">
                    <th className="py-2 font-medium">Category</th>
                    <th className="py-2 text-right font-medium">Qty</th>
                    <th className="py-2 text-right font-medium">Gross</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hair">
                  {stats.categoryRows.map((row) => (
                    <tr key={row.category}>
                      <td className="py-2.5 text-ink">{row.category}</td>
                      <td className="py-2.5 text-right font-mono text-ink-muted tabular-nums">
                        {row.qty}
                      </td>
                      <td className="py-2.5 text-right font-mono text-ink tabular-nums">
                        {formatCurrency(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div>
            <h3 className="font-display text-xl font-medium text-ink">Top-Selling Dishes</h3>
            {stats.topDishes.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">No dishes sold for this date.</p>
            ) : (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-border-hair text-left text-xs text-ink-subtle">
                    <th className="py-2 font-medium">Dish</th>
                    <th className="py-2 text-right font-medium">Sold</th>
                    <th className="py-2 text-right font-medium">Gross</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hair">
                  {stats.topDishes.map((dish) => (
                    <tr key={dish.name}>
                      <td className="py-2.5 pr-3 text-ink">{dish.name}</td>
                      <td className="py-2.5 text-right font-mono text-ink-muted tabular-nums">
                        {dish.qty}
                      </td>
                      <td className="py-2.5 text-right font-mono text-ink tabular-nums">
                        {formatCurrency(dish.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Completed Checks Ledger */}
        <section className="mt-7">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-medium text-ink">Check Ledger</h3>
            <p className="text-xs text-ink-muted tabular-nums">
              {openTicketCount} open kitchen tickets · {soldOutCount} dishes sold out
            </p>
          </div>

          {dayOrders.length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">
              No payments have been recorded for {formatDateLong(selectedDate)}.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border-hair text-left text-xs text-ink-subtle">
                    <th className="py-2.5 font-medium">Check</th>
                    <th className="py-2.5 font-medium">Time</th>
                    <th className="py-2.5 font-medium">Table / Guest</th>
                    <th className="py-2.5 font-medium">Method</th>
                    <th className="py-2.5 text-right font-medium">Discounts</th>
                    <th className="py-2.5 text-right font-medium">Tip</th>
                    <th className="py-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hair">
                  {dayOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 font-mono text-ink tabular-nums">#{o.ticketNumber}</td>
                      <td className="py-3 font-mono text-xs text-ink-muted tabular-nums">
                        {formatTimeShort(o.paidAt)}
                      </td>
                      <td className="py-3 text-ink">
                        {o.tableLabel}
                        <span className="text-ink-subtle"> · {o.guestName || 'Walk-in'}</span>
                      </td>
                      <td className="py-3 text-ink-muted">{o.paymentMethod}</td>
                      <td className="py-3 text-right font-mono text-pine tabular-nums">
                        {o.discountTotal > 0 ? `-${formatCurrency(o.discountTotal)}` : '—'}
                      </td>
                      <td className="py-3 text-right font-mono text-ink-muted tabular-nums">
                        {formatCurrency(o.tipAmount)}
                      </td>
                      <td className="py-3 text-right font-mono font-medium text-ink tabular-nums">
                        {formatCurrency(o.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Sign-off line for printed copy */}
        <footer className="mt-12 hidden grid-cols-2 gap-12 pt-8 text-xs text-ink-muted print:grid">
          <div className="border-t border-ink/40 pt-2">Manager Signature</div>
          <div className="border-t border-ink/40 pt-2">Date &amp; Cash Count Verified</div>
        </footer>
      </article>

      {/* Actions & Archived Reports (hidden on print) */}
      <div className="no-print mt-6 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={dayOrders.length === 0}
            onClick={handleCloseOut}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-45"
          >
            <Archive className="h-4 w-4" />
            <span>Save End-of-Day Snapshot</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg px-3 text-xs font-medium text-ink-muted hover:bg-rust-soft hover:text-rust"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset sample data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-rust/30 bg-rust-soft px-3 py-1.5 text-xs">
              <span className="text-rust">Restore initial demo records?</span>
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmReset(false);
                }}
                className="min-h-[34px] rounded bg-rust px-2.5 font-medium text-white"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[34px] rounded px-2 text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {archivedReports.length > 0 && (
          <div className="w-full max-w-md rounded-xl border border-border-hair bg-surface p-4">
            <h3 className="font-display text-lg font-medium text-ink">Saved Snapshots</h3>
            <ul className="mt-2 divide-y divide-border-hair text-xs">
              {archivedReports.map((rep) => (
                <li key={rep.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-medium text-ink">{rep.dateKey}</span>
                    <span className="text-ink-subtle">
                      {' '}
                      · Closed {formatTimeShort(rep.closedAt)} · {rep.orderCount} checks
                    </span>
                  </div>
                  <span className="font-mono font-medium text-ink tabular-nums">
                    {formatCurrency(rep.totalCollected)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
