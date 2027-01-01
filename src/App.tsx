import { useEffect, useMemo, useRef, useState } from 'react';
import { BookingsView } from './components/BookingsView';
import { EndOfDayReport } from './components/EndOfDayReport';
import { InventoryView } from './components/InventoryView';
import { KitchenDisplay } from './components/KitchenDisplay';
import { PosRegister } from './components/PosRegister';
import { TopNav } from './components/TopNav';
import { createSeedState, EMPTY_DRAFT_ORDER, getTodayKey } from './data/seed';
import {
  calculateDraftTotals,
  generateId,
  loadPosState,
  roundMoney,
  savePosState,
} from './lib/storage';
import {
  ActiveTab,
  ArchivedReport,
  CompletedOrder,
  DraftOrder,
  KitchenTicket,
  MenuItem,
  PaymentMethod,
  PosState,
  Reservation,
  ReservationStatus,
  TicketStatus,
  WaitlistEntry,
  WaitlistStatus,
} from './types/pos';

export default function App() {
  const [state, setState] = useState<PosState>(() => loadPosState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('register');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    savePosState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  };

  const openTicketCount = useMemo(
    () => state.tickets.filter((t) => t.status !== 'completed').length,
    [state.tickets]
  );

  const soldOutCount = useMemo(
    () => state.menu.filter((m) => !m.available).length,
    [state.menu]
  );

  // Register actions
  const handleAddItem = (item: MenuItem) => {
    if (!item.available) {
      showToast(`${item.name} is sold out.`);
      return;
    }

    setState((prev) => {
      const existing = prev.draftOrder.items.find(
        (l) => l.menuItemId === item.id && !l.note
      );
      const nextItems = existing
        ? prev.draftOrder.items.map((l) =>
            l.lineId === existing.lineId ? { ...l, quantity: l.quantity + 1 } : l
          )
        : [
            ...prev.draftOrder.items,
            {
              lineId: generateId('line'),
              menuItemId: item.id,
              name: item.name,
              category: item.category,
              unitPrice: item.price,
              quantity: 1,
              happyHourEligible: item.happyHourEligible,
            },
          ];
      return {
        ...prev,
        draftOrder: { ...prev.draftOrder, items: nextItems },
      };
    });
  };

  const handleUpdateQty = (lineId: string, delta: number) => {
    setState((prev) => {
      const nextItems = prev.draftOrder.items
        .map((l) => (l.lineId === lineId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0);
      return {
        ...prev,
        draftOrder: { ...prev.draftOrder, items: nextItems },
      };
    });
  };

  const handleUpdateItemNote = (lineId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      draftOrder: {
        ...prev.draftOrder,
        items: prev.draftOrder.items.map((l) =>
          l.lineId === lineId ? { ...l, note: note || undefined } : l
        ),
      },
    }));
  };

  const handleRemoveItem = (lineId: string) => {
    setState((prev) => ({
      ...prev,
      draftOrder: {
        ...prev.draftOrder,
        items: prev.draftOrder.items.filter((l) => l.lineId !== lineId),
      },
    }));
  };

  const handleUpdateDraft = (patch: Partial<DraftOrder>) => {
    setState((prev) => ({
      ...prev,
      draftOrder: { ...prev.draftOrder, ...patch },
    }));
  };

  const handleClearDraft = () => {
    setState((prev) => ({
      ...prev,
      draftOrder: { ...EMPTY_DRAFT_ORDER, items: [] },
    }));
    showToast('Order cleared');
  };

  const handleNewOrder = () => {
    setState((prev) => ({
      ...prev,
      draftOrder: { ...EMPTY_DRAFT_ORDER, items: [] },
    }));
    setActiveTab('register');
  };

  const decrementInventoryForItems = (
    menu: MenuItem[],
    items: { menuItemId: string; quantity: number }[]
  ): MenuItem[] => {
    const qtyMap = new Map<string, number>();
    for (const line of items) {
      qtyMap.set(line.menuItemId, (qtyMap.get(line.menuItemId) ?? 0) + line.quantity);
    }
    return menu.map((dish) => {
      const used = qtyMap.get(dish.id);
      if (!used || !dish.trackStock) return dish;
      const nextCount = Math.max(0, dish.stockCount - used);
      return {
        ...dish,
        stockCount: nextCount,
        available: nextCount === 0 ? false : dish.available,
      };
    });
  };

  const handleSendToKitchen = () => {
    if (state.draftOrder.items.length === 0) return;
    const nowIso = new Date().toISOString();
    const ticketNum = state.nextTicketNumber;
    const newTicket: KitchenTicket = {
      id: generateId('tkt'),
      ticketNumber: ticketNum,
      orderType: state.draftOrder.orderType,
      tableLabel: state.draftOrder.tableLabel,
      guestName: state.draftOrder.guestName.trim(),
      covers: state.draftOrder.covers,
      items: state.draftOrder.items.map((l) => ({ ...l })),
      orderNote: state.draftOrder.orderNote.trim() || undefined,
      status: 'new',
      createdAt: nowIso,
      updatedAt: nowIso,
      isPaid: false,
    };

    setState((prev) => ({
      ...prev,
      nextTicketNumber: prev.nextTicketNumber + 1,
      menu: decrementInventoryForItems(prev.menu, prev.draftOrder.items),
      tickets: [newTicket, ...prev.tickets],
      draftOrder: {
        ...prev.draftOrder,
        linkedTicketId: newTicket.id,
      },
    }));

    showToast(`Ticket #${ticketNum} sent to kitchen`);
  };

  const handleCompletePayment = (payload: {
    paymentMethod: PaymentMethod;
    tipAmount: number;
    cashTendered?: number;
    changeDue?: number;
  }): CompletedOrder => {
    const totals = calculateDraftTotals(state.draftOrder, state.settings);
    const nowIso = new Date().toISOString();
    const linkedTicket = state.draftOrder.linkedTicketId
      ? state.tickets.find((t) => t.id === state.draftOrder.linkedTicketId)
      : undefined;
    const ticketNumber = linkedTicket ? linkedTicket.ticketNumber : state.nextTicketNumber;

    const completed: CompletedOrder = {
      id: generateId('ord'),
      ticketNumber,
      dateKey: getTodayKey(),
      createdAt: linkedTicket ? linkedTicket.createdAt : nowIso,
      paidAt: nowIso,
      orderType: state.draftOrder.orderType,
      tableLabel: state.draftOrder.tableLabel,
      guestName: state.draftOrder.guestName.trim(),
      covers: state.draftOrder.covers,
      items: state.draftOrder.items.map((l) => ({ ...l })),
      happyHourApplied: state.draftOrder.happyHourApplied,
      happyHourRate: state.settings.happyHourRate,
      happyHourDiscount: totals.happyHourDiscount,
      manualDiscountLabel: totals.manualDiscountLabel,
      manualDiscount: totals.manualDiscount,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      netSales: totals.netSales,
      taxRate: state.settings.taxRate,
      taxAmount: totals.taxAmount,
      tipAmount: roundMoney(payload.tipAmount),
      totalAmount: roundMoney(totals.totalBeforeTip + payload.tipAmount),
      paymentMethod: payload.paymentMethod,
      cashTendered: payload.cashTendered,
      changeDue: payload.changeDue,
      note: state.draftOrder.orderNote.trim() || undefined,
    };

    setState((prev) => {
      const nextTickets = linkedTicket
        ? prev.tickets.map((t) =>
            t.id === linkedTicket.id ? { ...t, isPaid: true, updatedAt: nowIso } : t
          )
        : [
            {
              id: generateId('tkt'),
              ticketNumber,
              orderType: prev.draftOrder.orderType,
              tableLabel: prev.draftOrder.tableLabel,
              guestName: prev.draftOrder.guestName.trim(),
              covers: prev.draftOrder.covers,
              items: prev.draftOrder.items.map((l) => ({ ...l })),
              orderNote: prev.draftOrder.orderNote.trim() || undefined,
              status: 'new' as TicketStatus,
              createdAt: nowIso,
              updatedAt: nowIso,
              isPaid: true,
            },
            ...prev.tickets,
          ];

      return {
        ...prev,
        nextTicketNumber: linkedTicket ? prev.nextTicketNumber : prev.nextTicketNumber + 1,
        menu: linkedTicket
          ? prev.menu
          : decrementInventoryForItems(prev.menu, prev.draftOrder.items),
        tickets: nextTickets,
        orders: [completed, ...prev.orders],
        draftOrder: { ...EMPTY_DRAFT_ORDER, items: [] },
      };
    });

    showToast(`Payment saved · Ticket #${ticketNumber}`);
    return completed;
  };

  // Kitchen actions
  const handleUpdateTicketStatus = (ticketId: string, status: TicketStatus) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              updatedAt: nowIso,
              completedAt: status === 'completed' ? nowIso : t.completedAt,
            }
          : t
      ),
    }));
  };

  // Bookings actions
  const handleAddReservation = (data: Omit<Reservation, 'id' | 'status' | 'createdAt'>) => {
    const next: Reservation = {
      ...data,
      id: generateId('res'),
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      reservations: [next, ...prev.reservations],
    }));
    showToast(`Reservation saved for ${next.guestName}`);
  };

  const handleUpdateReservationStatus = (id: string, status: ReservationStatus) => {
    setState((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) => (r.id === id ? { ...r, status } : r)),
    }));
  };

  const handleAddWaitlist = (data: Omit<WaitlistEntry, 'id' | 'status' | 'joinedAt'>) => {
    const next: WaitlistEntry = {
      ...data,
      id: generateId('wl'),
      status: 'waiting',
      joinedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      waitlist: [...prev.waitlist, next],
    }));
    showToast(`${next.guestName} added to waitlist`);
  };

  const handleUpdateWaitlistStatus = (id: string, status: WaitlistStatus) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      waitlist: prev.waitlist.map((w) =>
        w.id === id
          ? {
              ...w,
              status,
              notifiedAt: status === 'notified' ? nowIso : w.notifiedAt,
              seatedAt: status === 'seated' ? nowIso : w.seatedAt,
            }
          : w
      ),
    }));
  };

  const handleSeatIntoRegister = (guestName: string, tableLabel: string, covers: number) => {
    setState((prev) => ({
      ...prev,
      draftOrder: {
        ...EMPTY_DRAFT_ORDER,
        orderType: tableLabel.startsWith('Bar') ? 'Bar' : 'Dine-In',
        tableLabel,
        guestName,
        covers,
        items: [],
      },
    }));
    setActiveTab('register');
    showToast(`Seated ${guestName} at ${tableLabel}`);
  };

  // Inventory actions
  const handleToggleAvailability = (menuItemId: string) => {
    let targetName = '';
    let nextAvailable = true;
    setState((prev) => ({
      ...prev,
      menu: prev.menu.map((item) => {
        if (item.id !== menuItemId) return item;
        targetName = item.name;
        nextAvailable = !item.available;
        return {
          ...item,
          available: nextAvailable,
          stockCount: nextAvailable && item.trackStock && item.stockCount === 0 ? 5 : item.stockCount,
        };
      }),
    }));
    if (targetName) {
      showToast(`${targetName} marked ${nextAvailable ? 'available' : 'sold out'}`);
    }
  };

  const handleAdjustStock = (menuItemId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      menu: prev.menu.map((item) => {
        if (item.id !== menuItemId) return item;
        const nextCount = Math.max(0, item.stockCount + delta);
        return {
          ...item,
          stockCount: nextCount,
          available: nextCount === 0 ? false : delta > 0 ? true : item.available,
        };
      }),
    }));
  };

  const handleToggleTrackStock = (menuItemId: string) => {
    setState((prev) => ({
      ...prev,
      menu: prev.menu.map((item) =>
        item.id === menuItemId ? { ...item, trackStock: !item.trackStock } : item
      ),
    }));
  };

  const handleToggleHappyHourEligibility = (menuItemId: string) => {
    setState((prev) => ({
      ...prev,
      menu: prev.menu.map((item) =>
        item.id === menuItemId ? { ...item, happyHourEligible: !item.happyHourEligible } : item
      ),
    }));
  };

  // Report actions
  const handleUpdateOpeningFloat = (amount: number) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, openingFloat: amount },
    }));
  };

  const handleCloseOutDay = (snapshot: Omit<ArchivedReport, 'id' | 'closedAt'>) => {
    const archived: ArchivedReport = {
      ...snapshot,
      id: generateId('rep'),
      closedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      archivedReports: [archived, ...prev.archivedReports].slice(0, 30),
    }));
    showToast(`End-of-day snapshot saved for ${snapshot.dateKey}`);
  };

  const handleResetSampleData = () => {
    setState(createSeedState());
    showToast('Sample restaurant data restored');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onNewOrder={handleNewOrder}
        openTicketCount={openTicketCount}
        soldOutCount={soldOutCount}
      />

      <main>
        {activeTab === 'register' && (
          <PosRegister
            menu={state.menu}
            draft={state.draftOrder}
            settings={state.settings}
            nextTicketNumber={state.nextTicketNumber}
            onAddItem={handleAddItem}
            onUpdateQty={handleUpdateQty}
            onUpdateItemNote={handleUpdateItemNote}
            onRemoveItem={handleRemoveItem}
            onUpdateDraft={handleUpdateDraft}
            onClearDraft={handleClearDraft}
            onSendToKitchen={handleSendToKitchen}
            onCompletePayment={handleCompletePayment}
          />
        )}

        {activeTab === 'kitchen' && (
          <KitchenDisplay
            tickets={state.tickets}
            onUpdateStatus={handleUpdateTicketStatus}
            onGoToRegister={() => setActiveTab('register')}
          />
        )}

        {activeTab === 'bookings' && (
          <BookingsView
            reservations={state.reservations}
            waitlist={state.waitlist}
            onAddReservation={handleAddReservation}
            onUpdateReservationStatus={handleUpdateReservationStatus}
            onAddWaitlist={handleAddWaitlist}
            onUpdateWaitlistStatus={handleUpdateWaitlistStatus}
            onSeatIntoRegister={handleSeatIntoRegister}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            menu={state.menu}
            onToggleAvailability={handleToggleAvailability}
            onAdjustStock={handleAdjustStock}
            onToggleTrackStock={handleToggleTrackStock}
            onToggleHappyHour={handleToggleHappyHourEligibility}
          />
        )}

        {activeTab === 'report' && (
          <EndOfDayReport
            orders={state.orders}
            archivedReports={state.archivedReports}
            settings={state.settings}
            openTicketCount={openTicketCount}
            soldOutCount={soldOutCount}
            onUpdateOpeningFloat={handleUpdateOpeningFloat}
            onCloseOutDay={handleCloseOutDay}
            onResetSampleData={handleResetSampleData}
          />
        )}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
