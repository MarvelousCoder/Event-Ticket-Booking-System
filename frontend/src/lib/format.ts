const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

/** The API stores money as whole paise; only the UI turns it into rupees. */
export function formatPrice(minor: number): string {
  return minor === 0 ? 'Free' : inr.format(minor / 100).replace('.00', '');
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

export function hasStarted(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

/** ISO string -> value for <input type="datetime-local"> in the user's own time zone. */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function rupeesToPaise(rupees: string): number {
  return Math.round(Number(rupees) * 100);
}

export function paiseToRupees(minor: number): string {
  return String(minor / 100);
}
