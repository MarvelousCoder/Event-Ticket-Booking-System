import { useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { TicketEvent } from '../api/types';
import { formatDateTime, formatPrice } from '../lib/format';
import { Button, ErrorNote, Modal } from './ui';

export function BookDialog({ event, onClose, onBooked }: { event: TicketEvent; onClose: () => void; onBooked: () => void }) {
  const [tickets, setTickets] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const max = event.seatsAvailable;
  const clamp = (n: number) => Math.min(Math.max(Number.isFinite(n) ? Math.trunc(n) : 1, 1), max);
  const total = event.ticketPriceMinor * tickets;

  async function confirm() {
    setLoading(true);
    setError(null);
    try {
      await api.book(event.id, tickets);
      setDone(true);
      onBooked();              // refresh the list behind the dialog so seat counts update at once
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Booking failed. Please try again.');
      if (e instanceof ApiError && e.code === 'SEATS_UNAVAILABLE') onBooked();   // someone else took seats: refresh
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <Modal title="You're going!" onClose={onClose}>
        <div className="py-4 text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-success-soft text-success">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 13l4 4L19 7" strokeDasharray="40" className="animate-check" />
            </svg>
          </div>
          <p className="font-semibold">{tickets} ticket{tickets > 1 ? 's' : ''} confirmed for {event.name}</p>
          <p className="mt-1 text-sm text-muted">Total paid: {formatPrice(total)}. You can find it under My Bookings.</p>
          <Button className="mt-6 w-full" onClick={onClose}>Done</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={`Book · ${event.name}`} onClose={onClose}>
      <p className="mb-5 text-sm text-muted">{formatDateTime(event.startsAt)} · {event.venue}</p>

      <div className="mb-5 flex items-center justify-between rounded-2xl bg-surface-2 p-4">
        <div>
          <p className="text-sm font-semibold">Tickets</p>
          <p className="text-xs text-muted">{max} available · {formatPrice(event.ticketPriceMinor)} each</p>
        </div>
        <div className="flex items-center gap-2">
          <button aria-label="Fewer tickets" disabled={tickets <= 1} onClick={() => setTickets((n) => clamp(n - 1))}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface transition hover:border-brand hover:text-brand active:scale-90 disabled:opacity-40"><Minus size={16} /></button>
          <input aria-label="Number of tickets" inputMode="numeric" value={tickets}
            onChange={(e) => setTickets(clamp(Number(e.target.value.replace(/\D/g, ''))))}
            className="w-12 rounded-lg bg-transparent text-center font-display text-xl font-bold outline-none focus:ring-2 focus:ring-brand/30" />
          <button aria-label="More tickets" disabled={tickets >= max} onClick={() => setTickets((n) => clamp(n + 1))}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface transition hover:border-brand hover:text-brand active:scale-90 disabled:opacity-40"><Plus size={16} /></button>
        </div>
      </div>

      <div className="mb-5 flex items-baseline justify-between">
        <span className="text-sm text-muted">Total</span>
        <span key={total} className="animate-pop font-display text-3xl font-bold text-brand">{formatPrice(total)}</span>
      </div>

      <ErrorNote message={error} />
      <div className="mt-4 flex gap-3">
        <Button variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
        <Button className="flex-1" loading={loading} onClick={confirm}><Check size={16} />Confirm booking</Button>
      </div>
    </Modal>
  );
}
