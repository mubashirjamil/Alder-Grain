import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Bell, Plus, Users, X } from 'lucide-react';
import { getTodayKey, TABLE_OPTIONS } from '../data/seed';
import { formatTimeShort, getElapsedMinutes } from '../lib/storage';
import {
  Reservation,
  ReservationStatus,
  WaitlistEntry,
  WaitlistStatus,
} from '../types/pos';

interface BookingsViewProps {
  reservations: Reservation[];
  waitlist: WaitlistEntry[];
  onAddReservation: (data: Omit<Reservation, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateReservationStatus: (id: string, status: ReservationStatus) => void;
  onAddWaitlist: (data: Omit<WaitlistEntry, 'id' | 'status' | 'joinedAt'>) => void;
  onUpdateWaitlistStatus: (id: string, status: WaitlistStatus) => void;
  onSeatIntoRegister: (guestName: string, tableLabel: string, covers: number) => void;
}

const RESERVATION_STATUS_LABEL: Record<ReservationStatus, { label: string; color: string }> = {
  confirmed: { label: 'Confirmed', color: 'text-slate-info' },
  seated: { label: 'Seated', color: 'text-pine' },
  completed: { label: 'Completed', color: 'text-ink-muted' },
  'no-show': { label: 'No-show', color: 'text-rust' },
  cancelled: { label: 'Cancelled', color: 'text-ink-subtle' },
};

const WAITLIST_STATUS_LABEL: Record<WaitlistStatus, { label: string; color: string }> = {
  waiting: { label: 'Waiting', color: 'text-ochre' },
  notified: { label: 'Table Ready', color: 'text-pine' },
  seated: { label: 'Seated', color: 'text-ink-muted' },
  removed: { label: 'Removed', color: 'text-ink-subtle' },
};

export function BookingsView({
  reservations,
  waitlist,
  onAddReservation,
  onUpdateReservationStatus,
  onAddWaitlist,
  onUpdateWaitlistStatus,
  onSeatIntoRegister,
}: BookingsViewProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayKey());
  const [resFilter, setResFilter] = useState<'upcoming' | 'all'>('upcoming');
  const [showResModal, setShowResModal] = useState(false);
  const [showWaitModal, setShowWaitModal] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Reservation form state
  const [rName, setRName] = useState('');
  const [rParty, setRParty] = useState(2);
  const [rTime, setRTime] = useState('18:30');
  const [rDate, setRDate] = useState(getTodayKey());
  const [rPhone, setRPhone] = useState('');
  const [rTable, setRTable] = useState('Table 4');
  const [rNotes, setRNotes] = useState('');

  // Waitlist form state
  const [wName, setWName] = useState('');
  const [wParty, setWParty] = useState(2);
  const [wPhone, setWPhone] = useState('');
  const [wQuote, setWQuote] = useState(15);
  const [wPref, setWPref] = useState<WaitlistEntry['seatingPreference']>('Any');
  const [wNotes, setWNotes] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const dayReservations = useMemo(() => {
    return reservations
      .filter((r) => r.dateKey === selectedDate)
      .filter((r) => (resFilter === 'all' ? true : r.status === 'confirmed' || r.status === 'seated'))
      .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
  }, [reservations, selectedDate, resFilter]);

  const activeWaitlist = useMemo(() => {
    return waitlist
      .filter((w) => w.status === 'waiting' || w.status === 'notified')
      .sort((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime());
  }, [waitlist]);

  const totalCoversBooked = useMemo(
    () =>
      reservations
        .filter((r) => r.dateKey === selectedDate && (r.status === 'confirmed' || r.status === 'seated'))
        .reduce((sum, r) => sum + r.partySize, 0),
    [reservations, selectedDate]
  );

  const handleSubmitReservation = (e: FormEvent) => {
    e.preventDefault();
    if (!rName.trim()) return;
    onAddReservation({
      guestName: rName.trim(),
      partySize: Math.max(1, Number(rParty) || 2),
      dateKey: rDate,
      timeSlot: rTime,
      phone: rPhone.trim(),
      tableLabel: rTable,
      notes: rNotes.trim() || undefined,
    });
    setSelectedDate(rDate);
    setRName('');
    setRParty(2);
    setRPhone('');
    setRNotes('');
    setShowResModal(false);
  };

  const handleSubmitWaitlist = (e: FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    onAddWaitlist({
      guestName: wName.trim(),
      partySize: Math.max(1, Number(wParty) || 2),
      phone: wPhone.trim(),
      quotedMinutes: Math.max(5, Number(wQuote) || 15),
      seatingPreference: wPref,
      notes: wNotes.trim() || undefined,
    });
    setWName('');
    setWParty(2);
    setWPhone('');
    setWQuote(15);
    setWNotes('');
    setShowWaitModal(false);
  };

  return (
    <div className="mx-auto max-w-[1480px] px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8 lg:py-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Reservations &amp; Waitlist
          </h1>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {totalCoversBooked} covers booked · {activeWaitlist.length} waiting in queue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowWaitModal(true)}
            className="inline-flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
          >
            <Plus className="h-4 w-4" />
            <span>Add Walk-In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRDate(selectedDate);
              setShowResModal(true);
            }}
            className="inline-flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-pine px-4 text-sm font-medium text-white transition-colors hover:bg-pine-hover"
          >
            <Plus className="h-4 w-4" />
            <span>New Reservation</span>
          </button>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        {/* Reservations Book */}
        <section className="rounded-xl border border-border-hair bg-surface">
          <div className="flex flex-col gap-3 border-b border-border-hair px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-medium text-ink">Reservations Book</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Tap Seat to mark arrived and open the guest’s table in Register
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Filter reservations by date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-[42px] rounded-lg border border-border-hair bg-canvas/50 px-3 text-sm text-ink tabular-nums"
              />
              <div className="flex rounded-lg bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => setResFilter('upcoming')}
                  className={`min-h-[34px] whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                    resFilter === 'upcoming' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setResFilter('all')}
                  className={`min-h-[34px] whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                    resFilter === 'all' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  All
                </button>
              </div>
            </div>
          </div>

          {dayReservations.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-display text-xl text-ink">No reservations for this date</p>
              <p className="mt-1 text-sm text-ink-muted">
                Add a reservation above or switch to All to view completed entries.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border-hair">
              {dayReservations.map((res) => {
                const st = RESERVATION_STATUS_LABEL[res.status];
                return (
                  <li key={res.id} className="px-5 py-4 transition-colors hover:bg-canvas/35">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-4">
                        <div className="w-[74px] shrink-0 pt-0.5 font-mono text-sm font-medium text-ink tabular-nums">
                          {formatTimeShort(res.timeSlot)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[16px] font-medium text-ink">{res.guestName}</h3>
                          <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                            {res.partySize} {res.partySize === 1 ? 'guest' : 'guests'} ·{' '}
                            {res.tableLabel}
                            {res.phone ? ` · ${res.phone}` : ''} ·{' '}
                            <span className={`font-medium ${st.color}`}>{st.label}</span>
                          </p>
                          {res.notes && (
                            <p className="mt-1 text-xs italic text-ink-subtle">{res.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        {res.status === 'confirmed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateReservationStatus(res.id, 'seated');
                                onSeatIntoRegister(res.guestName, res.tableLabel, res.partySize);
                              }}
                              className="min-h-[42px] whitespace-nowrap rounded-lg bg-pine px-3.5 text-xs font-medium text-white hover:bg-pine-hover"
                            >
                              Seat Party
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateReservationStatus(res.id, 'no-show')}
                              className="min-h-[42px] whitespace-nowrap rounded-lg border border-border-hair bg-surface px-3 text-xs font-medium text-ink-muted hover:bg-rust-soft hover:text-rust"
                            >
                              No-show
                            </button>
                          </>
                        )}
                        {res.status === 'seated' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onSeatIntoRegister(res.guestName, res.tableLabel, res.partySize)
                              }
                              className="min-h-[42px] whitespace-nowrap rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-ink hover:bg-surface-muted"
                            >
                              Open Order
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateReservationStatus(res.id, 'completed')}
                              className="min-h-[42px] whitespace-nowrap rounded-lg bg-surface-muted px-3 text-xs font-medium text-ink hover:bg-surface-warm"
                            >
                              Finish
                            </button>
                          </>
                        )}
                        {(res.status === 'completed' ||
                          res.status === 'no-show' ||
                          res.status === 'cancelled') && (
                          <button
                            type="button"
                            onClick={() => onUpdateReservationStatus(res.id, 'confirmed')}
                            className="min-h-[40px] whitespace-nowrap rounded-lg border border-border-hair px-3 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Waitlist Column */}
        <section className="rounded-xl border border-border-hair bg-surface">
          <div className="border-b border-border-hair px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-medium text-ink">Waitlist Queue</h2>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {activeWaitlist.length} active
              </span>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Track walk-in parties and seat them as tables clear
            </p>
          </div>

          {activeWaitlist.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="mx-auto h-6 w-6 text-ink-subtle/60" strokeWidth={1.5} />
              <p className="mt-3 font-display text-xl text-ink">Waitlist is clear</p>
              <p className="mt-1 text-sm text-ink-muted">
                Walk-in guests added to the queue will appear here with live wait timers.
              </p>
              <button
                type="button"
                onClick={() => setShowWaitModal(true)}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-border-hair px-4 text-sm font-medium text-ink hover:bg-surface-muted"
              >
                Add Walk-In
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border-hair">
              {activeWaitlist.map((entry, idx) => {
                const waited = getElapsedMinutes(entry.joinedAt, nowMs);
                const overdue = waited > entry.quotedMinutes;
                const st = WAITLIST_STATUS_LABEL[entry.status];

                return (
                  <li key={entry.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-xs text-ink-subtle tabular-nums">
                            {idx + 1}.
                          </span>
                          <h3 className="text-[16px] font-medium text-ink">{entry.guestName}</h3>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                          {entry.partySize} {entry.partySize === 1 ? 'guest' : 'guests'} ·{' '}
                          {entry.seatingPreference}
                          {entry.phone ? ` · ${entry.phone}` : ''}
                        </p>
                        {entry.notes && (
                          <p className="mt-1 text-xs italic text-ink-subtle">{entry.notes}</p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <span className={`block text-xs font-medium ${st.color}`}>{st.label}</span>
                        <span
                          className={`mt-0.5 block font-mono text-xs tabular-nums ${
                            overdue ? 'font-medium text-rust' : 'text-ink-muted'
                          }`}
                        >
                          {waited}m / {entry.quotedMinutes}m
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {entry.status === 'waiting' && (
                        <button
                          type="button"
                          onClick={() => onUpdateWaitlistStatus(entry.id, 'notified')}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-border-hair bg-canvas/60 px-3.5 text-xs font-medium text-ink hover:bg-surface-muted"
                        >
                          <Bell className="h-3.5 w-3.5" />
                          <span>Notify</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateWaitlistStatus(entry.id, 'seated');
                          const preferredTable =
                            entry.seatingPreference === 'Bar'
                              ? 'Bar 2'
                              : entry.seatingPreference === 'Patio'
                                ? 'Patio 2'
                                : 'Table 3';
                          onSeatIntoRegister(entry.guestName, preferredTable, entry.partySize);
                        }}
                        className="min-h-[42px] rounded-lg bg-pine px-4 text-xs font-medium text-white hover:bg-pine-hover"
                      >
                        Seat Now
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateWaitlistStatus(entry.id, 'removed')}
                        className="min-h-[42px] rounded-lg px-3 text-xs font-medium text-ink-muted hover:bg-rust-soft hover:text-rust"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Add Reservation Modal */}
      {showResModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="New reservation"
        >
          <form
            onSubmit={handleSubmitReservation}
            className="w-full max-w-md rounded-2xl border border-border-hair bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border-hair pb-3">
              <h2 className="font-display text-2xl font-medium text-ink">New Reservation</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowResModal(false)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-ink-muted">Guest name</label>
                <input
                  required
                  type="text"
                  value={rName}
                  onChange={(e) => setRName(e.target.value)}
                  placeholder="Full name"
                  className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-ink-muted">Date</label>
                  <input
                    required
                    type="date"
                    value={rDate}
                    onChange={(e) => setRDate(e.target.value)}
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-muted">Time</label>
                  <input
                    required
                    type="time"
                    value={rTime}
                    onChange={(e) => setRTime(e.target.value)}
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-ink-muted">Party size</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={rParty}
                    onChange={(e) => setRParty(Number(e.target.value))}
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 font-mono text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-muted">Table</label>
                  <select
                    value={rTable}
                    onChange={(e) => setRTable(e.target.value)}
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                  >
                    {TABLE_OPTIONS.filter((t) => t !== 'Takeout').map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-ink-muted">Phone number</label>
                <input
                  type="tel"
                  value={rPhone}
                  onChange={(e) => setRPhone(e.target.value)}
                  placeholder="(503) 555-0100"
                  className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-ink-muted">Notes / occasion</label>
                <input
                  type="text"
                  value={rNotes}
                  onChange={(e) => setRNotes(e.target.value)}
                  placeholder="Allergies, high chair, celebration..."
                  className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                />
              </div>
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowResModal(false)}
                className="min-h-[48px] flex-1 rounded-lg border border-border-hair bg-surface text-sm font-medium text-ink hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-lg bg-pine text-sm font-medium text-white hover:bg-pine-hover"
              >
                Save Reservation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add to Waitlist Modal */}
      {showWaitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Add walk-in to waitlist"
        >
          <form
            onSubmit={handleSubmitWaitlist}
            className="w-full max-w-md rounded-2xl border border-border-hair bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border-hair pb-3">
              <h2 className="font-display text-2xl font-medium text-ink">Add to Waitlist</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowWaitModal(false)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-medium text-ink-muted">Guest name</label>
                <input
                  required
                  type="text"
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="First & last name"
                  className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-ink-muted">Party size</label>
                  <input
                    type="number"
                    min="1"
                    max="16"
                    value={wParty}
                    onChange={(e) => setWParty(Number(e.target.value))}
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 font-mono text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-muted">Quoted wait (min)</label>
                  <input
                    type="number"
                    min="5"
                    step="5"
                    value={wQuote}
                    onChange={(e) => setWQuote(Number(e.target.value))}
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 font-mono text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-ink-muted">Seating preference</label>
                  <select
                    value={wPref}
                    onChange={(e) =>
                      setWPref(e.target.value as WaitlistEntry['seatingPreference'])
                    }
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                  >
                    <option value="Any">Any area</option>
                    <option value="Dining Room">Dining Room</option>
                    <option value="Bar">Bar</option>
                    <option value="Patio">Patio</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-muted">Phone</label>
                  <input
                    type="tel"
                    value={wPhone}
                    onChange={(e) => setWPhone(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-ink-muted">Notes</label>
                <input
                  type="text"
                  value={wNotes}
                  onChange={(e) => setWNotes(e.target.value)}
                  placeholder="Optional seating notes"
                  className="mt-1 min-h-[46px] w-full rounded-lg border border-border-hair bg-surface px-3 text-sm text-ink"
                />
              </div>
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowWaitModal(false)}
                className="min-h-[48px] flex-1 rounded-lg border border-border-hair bg-surface text-sm font-medium text-ink hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-lg bg-pine text-sm font-medium text-white hover:bg-pine-hover"
              >
                Add to Queue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
