import { CalendarDays, MapPin } from 'lucide-react';
import type { TicketEvent } from '../api/types';
import { formatDate, formatPrice, formatTime, hasStarted } from '../lib/format';
import { categoryStyle } from './categories';
import { Button } from './ui';

const LOW_SEATS = 10;

export function EventCard({ event, index, onBook }: { event: TicketEvent; index: number; onBook: (event: TicketEvent) => void }) {
  const style = categoryStyle[event.category];
  const Icon = style.icon;
  const soldOut = event.seatsAvailable === 0;
  const started = hasStarted(event.startsAt);
  const disabledReason = started ? 'Already started' : soldOut ? 'Sold out' : null;

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      className="group animate-rise overflow-hidden rounded-3xl border border-line bg-surface shadow-card transition duration-300 hover:-translate-y-1.5 hover:border-brand/50 hover:shadow-lift"
    >
      <div className={`relative flex h-28 items-end justify-between bg-gradient-to-br ${style.gradient} p-4 text-white`}>
        {/* Big faint icon: decorative depth, drifts slightly on hover. */}
        <Icon size={96} strokeWidth={1.2} className="absolute -right-3 -top-3 opacity-20 transition duration-500 group-hover:-rotate-6 group-hover:scale-110" />
        <span className="rounded-full bg-black/25 px-3 py-1 text-xs font-semibold backdrop-blur">{style.label}</span>
        <span className="font-display text-2xl font-bold drop-shadow">{formatPrice(event.ticketPriceMinor)}</span>
      </div>

      <div className="space-y-4 p-5">
        <div>
          <h3 className="font-display text-lg font-bold leading-snug">{event.name}</h3>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-muted">{event.code}</p>
        </div>

        <ul className="space-y-1.5 text-sm text-muted">
          <li className="flex items-center gap-2"><CalendarDays size={15} className="shrink-0 text-brand" />{formatDate(event.startsAt)} · {formatTime(event.startsAt)}</li>
          <li className="flex items-center gap-2"><MapPin size={15} className="shrink-0 text-brand" />{event.venue}</li>
        </ul>

        <div className="flex items-center justify-between gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
            soldOut ? 'bg-accent-soft text-accent' : event.seatsAvailable <= LOW_SEATS ? 'bg-brand-soft text-brand-strong' : 'bg-success-soft text-success'}`}>
            {soldOut ? 'Sold out' : event.seatsAvailable <= LOW_SEATS ? `Only ${event.seatsAvailable} left` : `${event.seatsAvailable} seats left`}
          </span>
          <Button disabled={disabledReason !== null} onClick={() => onBook(event)} title={disabledReason ?? 'Book tickets'}>
            {disabledReason ?? 'Book'}
          </Button>
        </div>
      </div>
    </article>
  );
}
