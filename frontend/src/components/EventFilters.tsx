import { RotateCcw, Search } from 'lucide-react';
import { EVENT_CATEGORIES, type EventCategory } from '../api/types';
import { categoryStyle } from './categories';
import { Input } from './ui';

/** Raw form values (strings), exactly as typed. Conversion to API params happens in the page. */
export interface FilterValues {
  name: string; venue: string; category: EventCategory | '';
  from: string; to: string; minPrice: string; maxPrice: string;
}
export const emptyFilters: FilterValues = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export function EventFilters({ values, onChange }: { values: FilterValues; onChange: (next: FilterValues) => void }) {
  const set = (patch: Partial<FilterValues>) => onChange({ ...values, ...patch });
  const dirty = JSON.stringify(values) !== JSON.stringify(emptyFilters);

  return (
    <section aria-label="Search and filter events" className="animate-rise space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input aria-label="Event name" placeholder="Search by event name" className="pl-10" value={values.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <Input aria-label="Venue" placeholder="Venue" value={values.venue} onChange={(e) => set({ venue: e.target.value })} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {EVENT_CATEGORIES.map((c) => {
          const active = values.category === c;
          const Icon = categoryStyle[c].icon;
          return (
            <button key={c} type="button" aria-pressed={active} onClick={() => set({ category: active ? '' : c })}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition active:scale-95 ${
                active ? 'border-transparent bg-gradient-to-br from-brand to-accent text-white shadow-card' : 'border-line bg-surface text-muted hover:border-brand hover:text-brand'}`}>
              <Icon size={14} />{categoryStyle[c].label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input aria-label="From date" type="date" value={values.from} onChange={(e) => set({ from: e.target.value })} />
        <Input aria-label="To date" type="date" value={values.to} onChange={(e) => set({ to: e.target.value })} />
        <Input aria-label="Minimum price in rupees" type="number" min="0" placeholder="Min price ₹" value={values.minPrice} onChange={(e) => set({ minPrice: e.target.value })} />
        <Input aria-label="Maximum price in rupees" type="number" min="0" placeholder="Max price ₹" value={values.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} />
        <button type="button" disabled={!dirty} onClick={() => onChange(emptyFilters)}
          className="flex items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-muted transition hover:border-brand hover:text-brand disabled:opacity-40">
          <RotateCcw size={14} />Reset
        </button>
      </div>
    </section>
  );
}
