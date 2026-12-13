import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Ticket } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { MyBooking } from '../api/types';
import { Button, ConfirmDialog, EmptyState, ErrorNote, SkeletonCard } from '../components/ui';
import { useToast } from '../components/Toast';
import { formatDateTime, formatPrice } from '../lib/format';

export function MyBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<MyBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<MyBooking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setBookings(await api.myBookings());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load your bookings.');
      setBookings((current) => current ?? []);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function confirmCancel() {
    if (!toCancel) return;
    setCancelling(true);
    setCancelError(null);
    try {
      await api.cancelBooking(toCancel.id);
      toast('success', `Booking for ${toCancel.event.name} cancelled. Your seats were released.`);
      setToCancel(null);
      await load();
    } catch (e) {
      setCancelError(e instanceof ApiError ? e.message : 'Could not cancel this booking.');
      await load();     // the booking may have changed (e.g. the event just started), so refresh the Cancel buttons
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="animate-rise pt-4">
        <h1 className="font-display text-4xl font-bold">My bookings</h1>
        <p className="mt-2 text-muted">Everything you've booked, newest first.</p>
      </section>

      <ErrorNote message={error} />

      {bookings === null ? (
        <div className="grid gap-6 md:grid-cols-2">{Array.from({ length: 2 }, (_, i) => <SkeletonCard key={i} />)}</div>
      ) : bookings.length === 0 ? (
        <EmptyState icon={<Ticket size={26} />} title="No bookings yet" text="When you book an event, your tickets will show up here."
          action={<Link to="/"><Button>Browse events</Button></Link>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {bookings.map((b, i) => {
            const cancelled = b.status === 'cancelled';
            return (
              <article key={b.id} style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
                className={`animate-rise rounded-3xl border border-line bg-surface p-5 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift ${cancelled ? 'opacity-75' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">{b.event.name}</h2>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{b.event.code}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${cancelled ? 'bg-accent-soft text-accent' : 'bg-success-soft text-success'}`}>{b.status}</span>
                </div>

                <ul className="mt-4 space-y-1.5 text-sm text-muted">
                  <li className="flex items-center gap-2"><CalendarDays size={15} className="text-brand" />{formatDateTime(b.event.startsAt)}</li>
                  <li className="flex items-center gap-2"><MapPin size={15} className="text-brand" />{b.event.venue}</li>
                </ul>

                {/* Ticket-stub look: dashed divider like a perforated edge */}
                <div className="my-4 border-t border-dashed border-line" />
                <div className="flex items-end justify-between gap-3">
                  <div className="text-sm">
                    <p className="text-muted">{b.tickets} ticket{b.tickets > 1 ? 's' : ''} × {formatPrice(b.unitPriceMinor)}</p>
                    <p className="font-display text-2xl font-bold">{formatPrice(b.totalPriceMinor)}</p>
                    <p className="mt-0.5 text-xs text-muted">Booked {formatDateTime(b.bookedAt)}</p>
                  </div>
                  {b.cancellable && <Button variant="danger" onClick={() => { setCancelError(null); setToCancel(b); }}>Cancel</Button>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {toCancel && (
        <ConfirmDialog title="Cancel this booking?" confirmLabel="Yes, cancel" loading={cancelling} error={cancelError}
          message={`${toCancel.tickets} ticket${toCancel.tickets > 1 ? 's' : ''} for ${toCancel.event.name} will be cancelled and the seats released.`}
          onConfirm={() => void confirmCancel()} onClose={() => setToCancel(null)} />
      )}
    </div>
  );
}
