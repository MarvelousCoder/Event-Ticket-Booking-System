import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { TicketEvent } from '../api/types';
import { Button, ErrorNote, Field, Input, Modal } from './ui';

export function AddSeatsDialog({ event, onClose, onSaved }: { event: TicketEvent; onClose: () => void; onSaved: () => void }) {
  const [seats, setSeats] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.addSeats(event.id, Number(seats));
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add seats.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal title={`Add seats · ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">Currently <strong className="text-ink">{event.seatsAvailable}</strong> seats available.</p>
        <Field label="Seats to add"><Input required autoFocus type="number" min="1" step="1" value={seats} onChange={(e) => setSeats(e.target.value)} /></Field>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Add seats</Button>
        </div>
      </form>
    </Modal>
  );
}
