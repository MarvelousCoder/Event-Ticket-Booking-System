import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { EventSearchParams, TicketEvent } from '../api/types';
import { BookDialog } from '../components/BookDialog';
import { EventCard } from '../components/EventCard';
import { emptyFilters, EventFilters, type FilterValues } from '../components/EventFilters';
import { EmptyState, ErrorNote, SkeletonCard } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { rupeesToPaise } from '../lib/format';

/** Turn the raw form into API params. Returns an error text when the form itself is contradictory. */
function toParams(f: FilterValues): { params: EventSearchParams } | { problem: string } {
  const params: EventSearchParams = {};
  if (f.name.trim()) params.name = f.name.trim();
  if (f.venue.trim()) params.venue = f.venue.trim();
  if (f.category) params.category = f.category;
  if (f.from) params.from = new Date(`${f.from}T00:00:00`).toISOString();
  if (f.to) params.to = new Date(`${f.to}T23:59:59.999`).toISOString();   // "to" includes the whole day
  if (f.minPrice !== '') params.minPriceMinor = rupeesToPaise(f.minPrice);
  if (f.maxPrice !== '') params.maxPriceMinor = rupeesToPaise(f.maxPrice);
  if (params.from && params.to && params.from > params.to) return { problem: '"From" date must be before the "To" date.' };
  if (params.minPriceMinor !== undefined && params.maxPriceMinor !== undefined && params.minPriceMinor > params.maxPriceMinor)
    return { problem: 'Minimum price cannot be higher than the maximum price.' };
  return { params };
}

export function EventsPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<FilterValues>(emptyFilters);
  const [events, setEvents] = useState<TicketEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<TicketEvent | null>(null);
  const latestRequest = useRef(0);   // lets us ignore slow responses that arrive out of order

  const load = useCallback(async (values: FilterValues) => {
    const parsed = toParams(values);
    if ('problem' in parsed) { setError(parsed.problem); return; }
    const requestId = ++latestRequest.current;
    try {
      const result = await api.searchEvents(parsed.params);
      if (requestId !== latestRequest.current) return;
      setEvents(result);
      setError(null);
    } catch (e) {
      if (requestId !== latestRequest.current) return;
      setError(e instanceof ApiError ? e.message : 'Could not load events.');
      setEvents((current) => current ?? []);
    }
  }, []);

  // Debounce so typing doesn't fire a request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => void load(filters), 300);
    return () => window.clearTimeout(timer);
  }, [filters, load]);

  const filtered = JSON.stringify(filters) !== JSON.stringify(emptyFilters);

  return (
    <div className="space-y-8">
      <section className="animate-rise pt-4">
        <p className="text-sm font-semibold text-brand">Hello, {user?.name.split(' ')[0]} 👋</p>
        <h1 className="mt-1 font-display text-4xl font-bold leading-tight sm:text-5xl">Find your next <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">live experience</span></h1>
        <p className="mt-2 max-w-xl text-muted">Browse upcoming events, filter by what you love, and book in seconds.</p>
      </section>

      <EventFilters values={filters} onChange={setFilters} />
      <ErrorNote message={error} />

      {events === null ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}</div>
      ) : events.length === 0 ? (
        <EmptyState icon={<CalendarX size={26} />} title={filtered ? 'No events match your filters' : 'No upcoming events yet'}
          text={filtered ? 'Try widening the dates or price range.' : 'Check back soon. New events are added regularly.'} />
      ) : (
        <>
          <p className="text-sm text-muted">{events.length} upcoming event{events.length > 1 ? 's' : ''}</p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event, i) => <EventCard key={event.id} event={event} index={i} onBook={setBooking} />)}
          </div>
        </>
      )}

      {booking && <BookDialog event={booking} onClose={() => setBooking(null)} onBooked={() => void load(filters)} />}
    </div>
  );
}
