import { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Minus,
  Percent,
  Plus,
  Printer,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { TABLE_OPTIONS } from '../data/seed';
import {
  calculateDraftTotals,
  formatCurrency,
  formatTimeShort,
  roundMoney,
} from '../lib/storage';
import {
  CompletedOrder,
  DraftOrder,
  ManualDiscountType,
  MenuCategory,
  MenuItem,
  OrderType,
  PaymentMethod,
  PosSettings,
} from '../types/pos';
import { DishMedia } from './DishPlateIllustration';

interface PosRegisterProps {
  menu: MenuItem[];
  draft: DraftOrder;
  settings: PosSettings;
  nextTicketNumber: number;
  onAddItem: (item: MenuItem) => void;
  onUpdateQty: (lineId: string, delta: number) => void;
  onUpdateItemNote: (lineId: string, note: string) => void;
  onRemoveItem: (lineId: string) => void;
  onUpdateDraft: (patch: Partial<DraftOrder>) => void;
  onClearDraft: () => void;
  onSendToKitchen: () => void;
  onCompletePayment: (payload: {
    paymentMethod: PaymentMethod;
    tipAmount: number;
    cashTendered?: number;
    changeDue?: number;
  }) => CompletedOrder;
}

const CATEGORIES: ('All' | MenuCategory)[] = [
  'All',
  'Small Plates',
  'Mains',
  'Wood-Fired',
  'Drinks',
  'Desserts',
];

const ORDER_TYPES: OrderType[] = ['Dine-In', 'Bar', 'Takeout'];
const TIP_PERCENT_OPTIONS = [0, 15, 18, 20];

export function PosRegister({
  menu,
  draft,
  settings,
  nextTicketNumber,
  onAddItem,
  onUpdateQty,
  onUpdateItemNote,
  onRemoveItem,
  onUpdateDraft,
  onClearDraft,
  onSendToKitchen,
  onCompletePayment,
}: PosRegisterProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMobileOrder, setShowMobileOrder] = useState(false);
  const [showDiscountPanel, setShowDiscountPanel] = useState(false);
  const [editingNoteLineId, setEditingNoteLineId] = useState<string | null>(null);
  const [customDiscountInput, setCustomDiscountInput] = useState('');
  const [customDiscountMode, setCustomDiscountMode] = useState<'percent' | 'fixed'>('percent');

  // Checkout modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [tipPercent, setTipPercent] = useState<number>(18);
  const [customTipInput, setCustomTipInput] = useState('');
  const [useCustomTip, setUseCustomTip] = useState(false);
  const [cashTenderedInput, setCashTenderedInput] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<CompletedOrder | null>(null);

  const totals = useMemo(() => calculateDraftTotals(draft, settings), [draft, settings]);

  const itemQtyByMenuId = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of draft.items) {
      map.set(line.menuItemId, (map.get(line.menuItemId) ?? 0) + line.quantity);
    }
    return map;
  }, [draft.items]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.shortDesc.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [menu, selectedCategory, searchQuery]);

  const computedTip = useMemo(() => {
    if (useCustomTip) {
      const val = parseFloat(customTipInput);
      return Number.isFinite(val) && val >= 0 ? roundMoney(val) : 0;
    }
    return roundMoney(totals.netSales * (tipPercent / 100));
  }, [useCustomTip, customTipInput, totals.netSales, tipPercent]);

  const grandTotal = roundMoney(totals.totalBeforeTip + computedTip);
  const cashTenderedVal = parseFloat(cashTenderedInput);
  const effectiveCashTendered =
    Number.isFinite(cashTenderedVal) && cashTenderedVal >= 0 ? roundMoney(cashTenderedVal) : grandTotal;
  const changeDue = roundMoney(Math.max(0, effectiveCashTendered - grandTotal));
  const cashShort = paymentMethod === 'Cash' && cashTenderedInput !== '' && effectiveCashTendered < grandTotal;

  const openCheckout = () => {
    if (draft.items.length === 0) return;
    setPaymentMethod('Card');
    setTipPercent(18);
    setUseCustomTip(false);
    setCustomTipInput('');
    setCashTenderedInput('');
    setReceiptOrder(null);
    setCheckoutOpen(true);
    setShowMobileOrder(false);
  };

  const handleConfirmPayment = () => {
    if (cashShort) return;
    const completed = onCompletePayment({
      paymentMethod,
      tipAmount: computedTip,
      cashTendered: paymentMethod === 'Cash' ? effectiveCashTendered : undefined,
      changeDue: paymentMethod === 'Cash' ? changeDue : undefined,
    });
    setReceiptOrder(completed);
  };

  const applyManualDiscount = (type: ManualDiscountType, value: number) => {
    onUpdateDraft({ manualDiscountType: type, manualDiscountValue: value });
  };

  const handleApplyCustomDiscount = () => {
    const val = parseFloat(customDiscountInput);
    if (!Number.isFinite(val) || val <= 0) {
      applyManualDiscount('none', 0);
      return;
    }
    applyManualDiscount(customDiscountMode, val);
    setCustomDiscountInput('');
  };

  const renderOrderPanelContent = (isDrawer: boolean) => (
    <div className="flex h-full flex-col bg-surface">
      {/* Order header */}
      <div className="border-b border-border-hair px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
              Current Order
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              Ticket #{nextTicketNumber} · {totals.itemCount}{' '}
              {totals.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {draft.items.length > 0 && (
              <button
                type="button"
                onClick={onClearDraft}
                className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-rust"
              >
                Clear
              </button>
            )}
            {isDrawer && (
              <button
                type="button"
                onClick={() => setShowMobileOrder(false)}
                aria-label="Close order drawer"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Order type + Table selector */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-1">
          {ORDER_TYPES.map((type) => {
            const active = draft.orderType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() =>
                  onUpdateDraft({
                    orderType: type,
                    tableLabel:
                      type === 'Takeout'
                        ? 'Takeout'
                        : type === 'Bar'
                          ? draft.tableLabel.startsWith('Bar')
                            ? draft.tableLabel
                            : 'Bar 1'
                          : draft.tableLabel === 'Takeout' || draft.tableLabel.startsWith('Bar')
                            ? 'Table 4'
                            : draft.tableLabel,
                  })
                }
                className={`min-h-[40px] whitespace-nowrap rounded-md px-2 text-xs font-medium transition-colors ${
                  active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <select
            aria-label="Select table"
            value={draft.tableLabel}
            onChange={(e) => onUpdateDraft({ tableLabel: e.target.value })}
            className="min-h-[44px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink transition-colors hover:border-border-strong"
          >
            {TABLE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-lg border border-border-hair bg-surface">
            <button
              type="button"
              aria-label="Decrease guests"
              onClick={() => onUpdateDraft({ covers: Math.max(1, draft.covers - 1) })}
              className="flex h-[42px] w-10 items-center justify-center text-ink-muted hover:text-ink"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center text-xs font-medium text-ink tabular-nums">
              {draft.covers} {draft.covers === 1 ? 'gst' : 'gsts'}
            </span>
            <button
              type="button"
              aria-label="Increase guests"
              onClick={() => onUpdateDraft({ covers: Math.min(16, draft.covers + 1) })}
              className="flex h-[42px] w-10 items-center justify-center text-ink-muted hover:text-ink"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={draft.guestName}
          onChange={(e) => onUpdateDraft({ guestName: e.target.value })}
          placeholder="Guest name (optional)"
          className="mt-2 min-h-[40px] w-full rounded-lg border border-border-hair bg-canvas/60 px-3 text-sm text-ink placeholder:text-ink-subtle focus:bg-surface"
        />
      </div>

      {/* Order line items */}
      <div className="flex-1 overflow-y-auto px-5 py-3">
        {draft.items.length === 0 ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
            <ShoppingBag className="h-7 w-7 text-ink-subtle/60" strokeWidth={1.5} />
            <p className="mt-3 font-display text-lg text-ink">No dishes added yet</p>
            <p className="mt-1 max-w-[220px] text-sm text-ink-muted">
              Tap any dish photo on the menu to begin building this order.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border-hair">
            {draft.items.map((line) => {
              const lineGross = line.unitPrice * line.quantity;
              const hhCut =
                draft.happyHourApplied && line.happyHourEligible
                  ? roundMoney(lineGross * settings.happyHourRate)
                  : 0;
              const lineNet = roundMoney(lineGross - hhCut);
              const isEditingNote = editingNoteLineId === line.lineId;

              return (
                <li key={line.lineId} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium leading-snug text-ink">
                        {line.name}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        {formatCurrency(line.unitPrice)} each
                        {draft.happyHourApplied && line.happyHourEligible && (
                          <span className="text-pine">
                            {' '}
                            · Happy hour -{Math.round(settings.happyHourRate * 100)}%
                          </span>
                        )}
                      </p>
                      {line.note && !isEditingNote && (
                        <p className="mt-1 text-xs italic text-ochre">Note: {line.note}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right font-mono text-sm tabular-nums">
                      <span className="font-medium text-ink">{formatCurrency(lineNet)}</span>
                      {hhCut > 0 && (
                        <span className="block text-[11px] text-ink-subtle line-through">
                          {formatCurrency(lineGross)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border border-border-hair bg-canvas/50">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${line.name}`}
                        onClick={() => onUpdateQty(line.lineId, -1)}
                        className="flex h-11 w-11 items-center justify-center rounded-l-lg text-ink hover:bg-surface-muted active:bg-surface-warm"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-[32px] text-center font-mono text-sm font-medium text-ink tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${line.name}`}
                        onClick={() => onUpdateQty(line.lineId, 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-r-lg text-ink hover:bg-surface-muted active:bg-surface-warm"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingNoteLineId(isEditingNote ? null : line.lineId)}
                        className="min-h-[44px] rounded-lg px-3 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        {line.note ? 'Edit note' : 'Add note'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${line.name}`}
                        onClick={() => onRemoveItem(line.lineId)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-subtle hover:bg-rust-soft hover:text-rust"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isEditingNote && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={line.note ?? ''}
                        onChange={(e) => onUpdateItemNote(line.lineId, e.target.value)}
                        placeholder="e.g., No nuts, sauce on side..."
                        className="min-h-[40px] flex-1 rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setEditingNoteLineId(null)}
                        className="min-h-[40px] rounded-lg bg-surface-muted px-3 text-xs font-medium text-ink hover:bg-surface-warm"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Discounts & Totals */}
      <div className="border-t border-border-hair bg-canvas/45 px-5 py-4">
        {/* Happy Hour & Discount buttons */}
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onUpdateDraft({ happyHourApplied: !draft.happyHourApplied })}
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
              draft.happyHourApplied
                ? 'border-pine bg-pine-soft text-pine'
                : 'border-border-hair bg-surface text-ink hover:border-border-strong'
            }`}
          >
            {draft.happyHourApplied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Percent className="h-3.5 w-3.5" />
            )}
            <span>
              Happy Hour {Math.round(settings.happyHourRate * 100)}%
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowDiscountPanel((prev) => !prev)}
            className={`inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-lg border px-3.5 text-xs font-medium transition-colors ${
              draft.manualDiscountType !== 'none'
                ? 'border-ochre bg-ochre-soft text-ochre'
                : 'border-border-hair bg-surface text-ink hover:border-border-strong'
            }`}
          >
            {totals.manualDiscountLabel ? totals.manualDiscountLabel : 'Discount'}
          </button>
        </div>

        {showDiscountPanel && (
          <div className="mb-3 rounded-lg border border-border-hair bg-surface p-3">
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 15, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyManualDiscount('percent', pct)}
                  className={`min-h-[40px] rounded-md text-xs font-medium transition-colors ${
                    draft.manualDiscountType === 'percent' && draft.manualDiscountValue === pct
                      ? 'bg-pine text-white'
                      : 'bg-surface-muted text-ink hover:bg-surface-warm'
                  }`}
                >
                  {pct}% off
                </button>
              ))}
              <button
                type="button"
                onClick={() => applyManualDiscount('none', 0)}
                className="min-h-[40px] rounded-md bg-surface-muted text-xs font-medium text-ink-muted hover:bg-rust-soft hover:text-rust"
              >
                None
              </button>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <div className="flex rounded-md border border-border-hair bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setCustomDiscountMode('percent')}
                  className={`h-8 w-8 rounded text-xs font-medium ${
                    customDiscountMode === 'percent' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => setCustomDiscountMode('fixed')}
                  className={`h-8 w-8 rounded text-xs font-medium ${
                    customDiscountMode === 'fixed' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  $
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.5"
                value={customDiscountInput}
                onChange={(e) => setCustomDiscountInput(e.target.value)}
                placeholder="Custom"
                className="min-h-[38px] w-full flex-1 rounded-md border border-border-hair bg-surface px-2.5 text-sm text-ink tabular-nums"
              />
              <button
                type="button"
                onClick={handleApplyCustomDiscount}
                className="min-h-[38px] whitespace-nowrap rounded-md bg-pine px-3 text-xs font-medium text-white hover:bg-pine-hover"
              >
                Apply
              </button>
            </div>
          </div>
        )}

        <input
          type="text"
          value={draft.orderNote}
          onChange={(e) => onUpdateDraft({ orderNote: e.target.value })}
          placeholder="Kitchen note for entire ticket (optional)"
          className="mb-3 min-h-[40px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle"
        />

        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-ink-muted">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal)}</span>
          </div>
          {totals.happyHourDiscount > 0 && (
            <div className="flex justify-between text-pine">
              <span>Happy hour ({Math.round(settings.happyHourRate * 100)}%)</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(totals.happyHourDiscount)}
              </span>
            </div>
          )}
          {totals.manualDiscount > 0 && (
            <div className="flex justify-between text-ochre">
              <span>Discount ({totals.manualDiscountLabel})</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(totals.manualDiscount)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-ink-muted">
            <span>Tax ({(settings.taxRate * 100).toFixed(1)}%)</span>
            <span className="font-mono tabular-nums">{formatCurrency(totals.taxAmount)}</span>
          </div>
          <div className="flex items-baseline justify-between border-t border-border-hair pt-2.5 text-ink">
            <span className="font-display text-lg font-medium">Total</span>
            <span className="font-mono text-xl font-medium tabular-nums">
              {formatCurrency(totals.totalBeforeTip)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2.5">
          <button
            type="button"
            disabled={draft.items.length === 0}
            onClick={onSendToKitchen}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
            <span>Fire</span>
          </button>
          <button
            type="button"
            disabled={draft.items.length === 0}
            onClick={openCheckout}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-pine px-5 text-sm font-medium text-white transition-colors hover:bg-pine-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CreditCard className="h-4 w-4" />
            <span>Take Payment</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1480px] pb-32 md:pb-8 lg:grid lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[1fr_400px] lg:pb-0 xl:grid-cols-[1fr_430px]">
      {/* Left: Menu catalog */}
      <section className={`px-4 py-6 sm:px-6 lg:px-8 lg:py-8 ${receiptOrder ? 'print:hidden' : ''}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              Menu Register
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Tap a dish photo to add it to {draft.tableLabel} · Happy hour {settings.happyHourLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onUpdateDraft({ happyHourApplied: !draft.happyHourApplied })}
            className={`inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 self-start whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors sm:self-auto ${
              draft.happyHourApplied
                ? 'border-pine bg-pine text-white'
                : 'border-border-hair bg-surface text-ink hover:border-border-strong'
            }`}
          >
            <Percent className="h-4 w-4" />
            <span>
              {draft.happyHourApplied
                ? `Happy Hour Active (-${Math.round(settings.happyHourRate * 100)}%)`
                : `Apply Happy Hour`}
            </span>
          </button>
        </div>

        {/* Category tabs + search */}
        <div className="mt-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div
            role="tablist"
            aria-label="Menu categories"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1"
          >
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition-colors ${
                    active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes..."
              aria-label="Search dishes"
              className="min-h-[46px] w-full rounded-lg border border-border-hair bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle"
            />
          </div>
        </div>

        {/* Dish Photo Grid */}
        {filteredMenu.length === 0 ? (
          <div className="mt-10 rounded-xl border border-border-hair bg-surface p-10 text-center">
            <p className="font-display text-xl text-ink">No dishes match your filter</p>
            <p className="mt-1 text-sm text-ink-muted">
              Try a different category or clear your search term.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-border-hair px-4 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Show All Dishes
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMenu.map((item) => {
              const qtyInOrder = itemQtyByMenuId.get(item.id) ?? 0;
              const isSoldOut = !item.available;
              const hhPrice =
                draft.happyHourApplied && item.happyHourEligible
                  ? roundMoney(item.price * (1 - settings.happyHourRate))
                  : null;
              const isLowStock =
                item.available && item.trackStock && item.stockCount <= item.lowStockThreshold;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => onAddItem(item)}
                  className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-150 ${
                    isSoldOut
                      ? 'cursor-not-allowed border-border-hair bg-surface/70 opacity-75'
                      : qtyInOrder > 0
                        ? 'border-pine bg-surface ring-1 ring-pine active:scale-[0.985]'
                        : 'border-border-hair bg-surface hover:border-border-strong active:scale-[0.985]'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                    <div
                      className={`h-full w-full transition-transform duration-300 ${
                        isSoldOut ? 'grayscale' : 'group-hover:scale-[1.03]'
                      }`}
                    >
                      <DishMedia item={item} />
                    </div>

                    {isSoldOut && (
                      <div className="absolute inset-0 flex items-center justify-center bg-ink/45">
                        <span className="font-display text-lg font-medium tracking-wide text-white">
                          Sold out
                        </span>
                      </div>
                    )}

                    {qtyInOrder > 0 && !isSoldOut && (
                      <span
                        aria-label={`${qtyInOrder} in current order`}
                        className="absolute top-3 right-3 flex h-8 min-w-[32px] items-center justify-center rounded-md bg-pine px-2 font-mono text-sm font-medium text-white tabular-nums"
                      >
                        {qtyInOrder}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-[19px] font-medium leading-snug text-ink">
                          {item.name}
                        </h3>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          {hhPrice !== null ? (
                            <>
                              <span className="text-[15px] font-medium text-pine">
                                {formatCurrency(hhPrice)}
                              </span>
                              <span className="block text-[11px] text-ink-subtle line-through">
                                {formatCurrency(item.price)}
                              </span>
                            </>
                          ) : (
                            <span className="text-[15px] font-medium text-ink">
                              {formatCurrency(item.price)}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">
                        {item.shortDesc}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-border-hair pt-2.5 text-xs text-ink-subtle">
                      <span>{item.category}</span>
                      {item.happyHourEligible && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={draft.happyHourApplied ? 'font-medium text-pine' : ''}>
                            Happy hour
                          </span>
                        </>
                      )}
                      {isSoldOut ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-rust">Unavailable</span>
                        </>
                      ) : isLowStock ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-ochre tabular-nums">
                            {item.stockCount} left
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Desktop docked order ticket */}
      <aside className={`hidden border-l border-border-hair bg-surface lg:sticky lg:top-16 lg:block lg:h-[calc(100vh-4rem)] ${receiptOrder ? 'print:hidden' : ''}`}>
        {renderOrderPanelContent(false)}
      </aside>

      {/* Mobile / Tablet floating order summary trigger */}
      <div className="no-print fixed right-4 bottom-18 left-4 z-30 md:bottom-5 lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileOrder(true)}
          className="flex min-h-[54px] w-full items-center justify-between rounded-xl bg-pine px-5 text-white shadow-lg transition-transform active:scale-[0.98]"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <ShoppingBag className="h-4 w-4" />
            <span>
              {totals.itemCount === 0
                ? 'View Order'
                : `${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'} · ${draft.tableLabel}`}
            </span>
          </span>
          <span className="font-mono text-base font-medium tabular-nums">
            {formatCurrency(totals.totalBeforeTip)}
          </span>
        </button>
      </div>

      {/* Mobile / Tablet order slide-over drawer */}
      {showMobileOrder && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/45 backdrop-blur-[2px] lg:hidden">
          <div className="h-[88vh] w-full overflow-hidden rounded-t-2xl bg-surface shadow-2xl">
            {renderOrderPanelContent(true)}
          </div>
        </div>
      )}

      {/* Checkout / Take Payment Modal */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px] print:static print:bg-white print:p-0 print:backdrop-blur-none"
          role="dialog"
          aria-modal="true"
          aria-label="Take payment"
        >
          <div className="print-sheet max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border-hair bg-surface shadow-2xl print:max-h-none print:overflow-visible">
            {receiptOrder ? (
              <div className="p-6 sm:p-8">
                <p className="mb-3 hidden text-center font-display text-xl text-ink print:block">
                  {settings.restaurantName} · {settings.address}
                </p>
                <div className="text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pine-soft text-pine">
                    <Check className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 font-display text-3xl font-medium text-ink">
                    Payment Recorded
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted tabular-nums">
                    Ticket #{receiptOrder.ticketNumber} · {receiptOrder.tableLabel} ·{' '}
                    {formatTimeShort(receiptOrder.paidAt)}
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-border-hair bg-canvas/55 p-4 text-sm">
                  <ul className="space-y-1.5 border-b border-border-hair pb-3">
                    {receiptOrder.items.map((line) => (
                      <li key={line.lineId} className="flex justify-between gap-3">
                        <span className="text-ink">
                          {line.quantity}× {line.name}
                        </span>
                        <span className="font-mono text-ink-muted tabular-nums">
                          {formatCurrency(line.unitPrice * line.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 space-y-1">
                    {receiptOrder.discountTotal > 0 && (
                      <div className="flex justify-between text-pine">
                        <span>Discounts applied</span>
                        <span className="font-mono tabular-nums">
                          -{formatCurrency(receiptOrder.discountTotal)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-ink-muted">
                      <span>Tax</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(receiptOrder.taxAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Tip</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(receiptOrder.tipAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-border-hair pt-2 text-base font-medium text-ink">
                      <span>Total Paid ({receiptOrder.paymentMethod})</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(receiptOrder.totalAmount)}
                      </span>
                    </div>
                    {receiptOrder.paymentMethod === 'Cash' &&
                      receiptOrder.changeDue !== undefined && (
                        <div className="flex justify-between pt-1 text-pine">
                          <span>Change Due</span>
                          <span className="font-mono font-medium tabular-nums">
                            {formatCurrency(receiptOrder.changeDue)}
                          </span>
                        </div>
                      )}
                  </div>
                </div>

                <div className="no-print mt-6 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-border-hair bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      setReceiptOrder(null);
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-pine px-4 text-sm font-medium text-white hover:bg-pine-hover"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4 border-b border-border-hair pb-4">
                  <div>
                    <h2 className="font-display text-2xl font-medium text-ink">Take Payment</h2>
                    <p className="mt-0.5 text-sm text-ink-muted tabular-nums">
                      Ticket #{nextTicketNumber} · {draft.tableLabel} · {totals.itemCount} items
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close payment modal"
                    onClick={() => setCheckoutOpen(false)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Payment Method */}
                <div className="mt-5">
                  <label className="text-xs font-medium text-ink-muted">Payment method</label>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(['Card', 'Cash', 'Split'] as PaymentMethod[]).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`min-h-[48px] rounded-lg border text-sm font-medium transition-colors ${
                          paymentMethod === method
                            ? 'border-pine bg-pine text-white'
                            : 'border-border-hair bg-surface text-ink hover:border-border-strong'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tip selection */}
                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-ink-muted">Gratuity / Tip</label>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {formatCurrency(computedTip)}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-2">
                    {TIP_PERCENT_OPTIONS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          setUseCustomTip(false);
                          setTipPercent(pct);
                        }}
                        className={`min-h-[46px] rounded-lg border text-sm font-medium tabular-nums transition-colors ${
                          !useCustomTip && tipPercent === pct
                            ? 'border-pine bg-pine-soft text-pine'
                            : 'border-border-hair bg-surface text-ink hover:border-border-strong'
                        }`}
                      >
                        {pct === 0 ? 'None' : `${pct}%`}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setUseCustomTip(true)}
                      className={`min-h-[46px] rounded-lg border text-sm font-medium transition-colors ${
                        useCustomTip
                          ? 'border-pine bg-pine-soft text-pine'
                          : 'border-border-hair bg-surface text-ink hover:border-border-strong'
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                  {useCustomTip && (
                    <input
                      type="number"
                      min="0"
                      step="0.50"
                      value={customTipInput}
                      onChange={(e) => setCustomTipInput(e.target.value)}
                      placeholder="Enter custom tip amount ($)"
                      className="mt-2.5 min-h-[44px] w-full rounded-lg border border-border-hair bg-surface px-3 font-mono text-sm text-ink tabular-nums"
                      autoFocus
                    />
                  )}
                </div>

                {/* Cash tender helper */}
                {paymentMethod === 'Cash' && (
                  <div className="mt-5 rounded-xl border border-border-hair bg-canvas/55 p-4">
                    <label className="text-xs font-medium text-ink-muted">Cash tendered</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={cashTenderedInput}
                      onChange={(e) => setCashTenderedInput(e.target.value)}
                      placeholder={grandTotal.toFixed(2)}
                      className="mt-2 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 font-mono text-base text-ink tabular-nums"
                    />
                    <div className="mt-2.5 grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => setCashTenderedInput(grandTotal.toFixed(2))}
                        className="min-h-[40px] rounded-md border border-border-hair bg-surface text-xs font-medium text-ink hover:bg-surface-muted"
                      >
                        Exact
                      </button>
                      {[20, 50, 100].map((bill) => (
                        <button
                          key={bill}
                          type="button"
                          onClick={() => setCashTenderedInput(bill.toFixed(2))}
                          className="min-h-[40px] rounded-md border border-border-hair bg-surface font-mono text-xs font-medium text-ink tabular-nums hover:bg-surface-muted"
                        >
                          ${bill}
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-border-hair pt-2.5 text-sm">
                      <span className={cashShort ? 'text-rust' : 'text-ink-muted'}>
                        {cashShort ? 'Amount short' : 'Change due'}
                      </span>
                      <span
                        className={`font-mono font-medium tabular-nums ${
                          cashShort ? 'text-rust' : 'text-pine'
                        }`}
                      >
                        {cashShort
                          ? formatCurrency(grandTotal - effectiveCashTendered)
                          : formatCurrency(changeDue)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Summary */}
                <div className="mt-5 space-y-1.5 border-t border-border-hair pt-4 text-sm">
                  <div className="flex justify-between text-ink-muted">
                    <span>Order subtotal</span>
                    <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal)}</span>
                  </div>
                  {totals.discountTotal > 0 && (
                    <div className="flex justify-between text-pine">
                      <span>Discounts</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(totals.discountTotal)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-ink-muted">
                    <span>Tax</span>
                    <span className="font-mono tabular-nums">{formatCurrency(totals.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Tip</span>
                    <span className="font-mono tabular-nums">{formatCurrency(computedTip)}</span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-border-hair pt-3 text-ink">
                    <span className="font-display text-xl font-medium">Amount Due</span>
                    <span className="font-mono text-2xl font-medium tabular-nums">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={cashShort}
                  onClick={handleConfirmPayment}
                  className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center rounded-lg bg-pine px-5 text-base font-medium text-white transition-colors hover:bg-pine-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Complete {paymentMethod} Payment · {formatCurrency(grandTotal)}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
