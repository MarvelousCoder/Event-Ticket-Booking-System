import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Armchair } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { TicketEvent } from '../api/types';
import { AddSeatsDialog } from '../components/AddSeatsDialog';
import { categoryStyle } from '../components/categories';
import { EventFormDialog } from '../components/EventFormDialog';
import { useToast } from '../components/Toast';
import { Button, ConfirmDialog, EmptyState, ErrorNote } from '../components/ui';
import { formatDateTime, formatPrice } from '../lib/format';

type Dialog =
  | { kind: 'form'; event?: TicketEvent }
  | { kind: 'seats'; event: TicketEvent }
  | { kind: 'delete'; event: TicketEvent }
  | null;

export function AdminPage() {
  const toast = useToast();
  const [events, setEvents] = useState<TicketEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setEvents(await api.listEvents());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load events.');
      setEvents((current) => current ?? []);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const saved = (message: string) => { setDialog(null); toast('success', message); void load(); };

  async function confirmDelete(event: TicketEvent) {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteEvent(event.id);
      saved(`"${event.name}" was deleted.`);
    } catch (e) {
      // e.g. EVENT_HAS_BOOKINGS: events with bookings can't be deleted, so we show the server's message
      setDeleteError(e instanceof ApiError ? e.message : 'Could not delete the event.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="flex animate-rise flex-wrap items-end justify-between gap-4 pt-4">
        <div>
          <h1 className="font-display text-4xl font-bold">Manage events</h1>
          <p className="mt-2 text-muted">Create events, edit details, add seats or remove them.</p>
        </div>
        <Button onClick={() => setDialog({ kind: 'form' })}><Plus size={17} />New event</Button>
      </section>

      <ErrorNote message={error} />

      {events === null ? (
        <div className="h-48 animate-shimmer rounded-3xl border border-line bg-surface" />
      ) : events.length === 0 ? (
        <EmptyState icon={<Plus size={26} />} title="No upcoming events" text="Create your first event to get started."
          action={<Button onClick={() => setDialog({ kind: 'form' })}>New event</Button>} />
      ) : (
        <div className="animate-rise overflow-x-auto rounded-3xl border border-line bg-surface shadow-card">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="border-b border-line bg-surface-2 text-xs uppercase tracking-wide text-muted">
              <tr>{['Event', 'When', 'Price', 'Seats', ''].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {events.map((e) => {
                const Icon = categoryStyle[e.category].icon;
                return (
                  <tr key={e.id} className="border-b border-line/70 transition last:border-0 hover:bg-brand-soft/40">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${categoryStyle[e.category].gradient} text-white`}><Icon size={18} /></span>
                        <div><p className="font-semibold">{e.name}</p><p className="text-xs text-muted">{e.code} · {e.venue}</p></div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-muted">{formatDateTime(e.startsAt)}</td>
                    <td className="px-5 py-4 font-semibold">{formatPrice(e.ticketPriceMinor)}</td>
                    <td className="px-5 py-4">{e.seatsAvailable === 0 ? <span className="font-semibold text-accent">Sold out</span> : e.seatsAvailable}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <IconButton label="Add seats" onClick={() => setDialog({ kind: 'seats', event: e })}><Armchair size={16} /></IconButton>
                        <IconButton label="Edit event" onClick={() => setDialog({ kind: 'form', event: e })}><Pencil size={16} /></IconButton>
                        <IconButton label="Delete event" danger onClick={() => { setDeleteError(null); setDialog({ kind: 'delete', event: e }); }}><Trash2 size={16} /></IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">Only upcoming events are listed. Events that already have bookings cannot be deleted.</p>

      {dialog?.kind === 'form' && <EventFormDialog {...(dialog.event ? { event: dialog.event } : {})} onClose={() => setDialog(null)} onSaved={() => saved(dialog.event ? 'Event updated.' : 'Event created.')} />}
      {dialog?.kind === 'seats' && <AddSeatsDialog event={dialog.event} onClose={() => setDialog(null)} onSaved={() => saved('Seats added.')} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title="Delete this event?" confirmLabel="Delete" loading={deleting} error={deleteError}
          message={`"${dialog.event.name}" will be removed permanently.`}
          onConfirm={() => void confirmDelete(dialog.event)} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function IconButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={`grid h-9 w-9 place-items-center rounded-xl border border-line text-muted transition active:scale-90 ${danger ? 'hover:border-accent hover:bg-accent-soft hover:text-accent' : 'hover:border-brand hover:bg-brand-soft hover:text-brand'}`}>
      {children}
    </button>
  );
}
