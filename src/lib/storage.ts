import { createSeedState } from '../data/seed';
import { CompletedOrder, DraftOrder, PosSettings, PosState } from '../types/pos';

export const STORAGE_KEY = 'alder_grain_pos_state_v1';

export function loadPosState(): PosState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<PosState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.menu)) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      version: 1,
      nextTicketNumber: typeof parsed.nextTicketNumber === 'number' ? parsed.nextTicketNumber : seed.nextTicketNumber,
      settings: { ...seed.settings, ...(parsed.settings ?? {}) },
      menu: parsed.menu,
      draftOrder: parsed.draftOrder ? { ...seed.draftOrder, ...parsed.draftOrder } : seed.draftOrder,
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : seed.tickets,
      orders: Array.isArray(parsed.orders) ? parsed.orders : seed.orders,
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : seed.reservations,
      waitlist: Array.isArray(parsed.waitlist) ? parsed.waitlist : seed.waitlist,
      archivedReports: Array.isArray(parsed.archivedReports) ? parsed.archivedReports : [],
    };
  } catch {
    return createSeedState();
  }
}

export function savePosState(state: PosState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage quota issues
  }
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatTimeShort(isoOrHHmm: string): string {
  if (/^\d{2}:\d{2}$/.test(isoOrHHmm)) {
    const [hStr, mStr] = isoOrHHmm.split(':');
    const h = Number(hStr);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${mStr} ${suffix}`;
  }
  const date = new Date(isoOrHHmm);
  if (Number.isNaN(date.getTime())) return isoOrHHmm;
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDateLong(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getElapsedMinutes(isoString: string, nowMs: number = Date.now()): number {
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((nowMs - ts) / 60_000));
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export interface OrderTotals {
  subtotal: number;
  happyHourEligibleSubtotal: number;
  happyHourDiscount: number;
  manualDiscount: number;
  manualDiscountLabel?: string;
  discountTotal: number;
  netSales: number;
  taxAmount: number;
  totalBeforeTip: number;
  itemCount: number;
}

export function calculateDraftTotals(draft: DraftOrder, settings: PosSettings): OrderTotals {
  const subtotal = roundMoney(draft.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
  const itemCount = draft.items.reduce((sum, item) => sum + item.quantity, 0);
  const happyHourEligibleSubtotal = roundMoney(
    draft.items
      .filter((item) => item.happyHourEligible)
      .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );
  const happyHourDiscount = draft.happyHourApplied
    ? roundMoney(happyHourEligibleSubtotal * settings.happyHourRate)
    : 0;

  const afterHappyHour = Math.max(0, roundMoney(subtotal - happyHourDiscount));

  let manualDiscount = 0;
  let manualDiscountLabel: string | undefined;
  if (draft.manualDiscountType === 'percent' && draft.manualDiscountValue > 0) {
    const pct = Math.min(100, Math.max(0, draft.manualDiscountValue));
    manualDiscount = roundMoney(afterHappyHour * (pct / 100));
    manualDiscountLabel = `${pct}% off`;
  } else if (draft.manualDiscountType === 'fixed' && draft.manualDiscountValue > 0) {
    manualDiscount = roundMoney(Math.min(afterHappyHour, draft.manualDiscountValue));
    manualDiscountLabel = `${formatCurrency(manualDiscount)} off`;
  }

  const discountTotal = roundMoney(Math.min(subtotal, happyHourDiscount + manualDiscount));
  const netSales = roundMoney(Math.max(0, subtotal - discountTotal));
  const taxAmount = roundMoney(netSales * settings.taxRate);
  const totalBeforeTip = roundMoney(netSales + taxAmount);

  return {
    subtotal,
    happyHourEligibleSubtotal,
    happyHourDiscount,
    manualDiscount,
    manualDiscountLabel,
    discountTotal,
    netSales,
    taxAmount,
    totalBeforeTip,
    itemCount,
  };
}

export function exportOrdersCsv(orders: CompletedOrder[], dateKey: string): void {
  const headers = [
    'Ticket #',
    'Paid At',
    'Order Type',
    'Table',
    'Guest',
    'Covers',
    'Items',
    'Happy Hour Discount',
    'Manual Discount',
    'Gross Subtotal',
    'Net Sales',
    'Tax',
    'Tip',
    'Total',
    'Payment Method',
  ];

  const escapeCsv = (value: string | number) => {
    const str = String(value);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = orders.map((o) =>
    [
      o.ticketNumber,
      formatTimeShort(o.paidAt),
      o.orderType,
      o.tableLabel,
      o.guestName || 'Walk-in',
      o.covers,
      o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
      o.happyHourDiscount.toFixed(2),
      o.manualDiscount.toFixed(2),
      o.subtotal.toFixed(2),
      o.netSales.toFixed(2),
      o.taxAmount.toFixed(2),
      o.tipAmount.toFixed(2),
      o.totalAmount.toFixed(2),
      o.paymentMethod,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `alder-and-grain-eod-${dateKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
