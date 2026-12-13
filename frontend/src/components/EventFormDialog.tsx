import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { EVENT_CATEGORIES, type EventCategory, type TicketEvent } from '../api/types';
import { paiseToRupees, rupeesToPaise, toLocalInputValue } from '../lib/format';
import { categoryStyle } from './categories';
import { Button, ErrorNote, Field, Input, Modal, Select } from './ui';

/** Create (no `event`) or edit (with `event`). Seats are set on create only; later changes use "Add seats". */
export function EventFormDialog({ event, onClose, onSaved }: { event?: TicketEvent; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(event?.code ?? '');
  const [name, setName] = useState(event?.name ?? '');
  const [venue, setVenue] = useState(event?.venue ?? '');
  const [category, setCategory] = useState<EventCategory>(event?.category ?? 'concert');
  const [startsAt, setStartsAt] = useState(event ? toLocalInputValue(event.startsAt) : '');
  const [price, setPrice] = useState(event ? paiseToRupees(event.ticketPriceMinor) : '');
  const [seats, setSeats] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!startsAt) { setError('Please choose a date and time.'); return; }
    const input = {
      code: code.trim(), name: name.trim(), venue: venue.trim(), category,
      startsAt: new Date(startsAt).toISOString(),          // local input -> UTC ISO string
      ticketPriceMinor: rupeesToPaise(price),
    };
    setLoading(true);
    try {
      if (event) await api.updateEvent(event.id, input);
      else await api.createEvent({ ...input, seatsAvailable: Number(seats) });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the event.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal title={event ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Event code"><Input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="ROCK-24" /></Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
              {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{categoryStyle[c].label}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Name"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Arijit Singh Live" /></Field>
        <Field label="Venue"><Input required value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Jio World Garden, Mumbai" /></Field>
        <Field label="Date & time"><Input required type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ticket price (₹)"><Input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          {!event && <Field label="Seats"><Input required type="number" min="1" step="1" value={seats} onChange={(e) => setSeats(e.target.value)} /></Field>}
        </div>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>{event ? 'Save changes' : 'Create event'}</Button>
        </div>
      </form>
    </Modal>
  );
}
