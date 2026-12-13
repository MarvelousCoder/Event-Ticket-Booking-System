import type { Booking, EventInput, EventSearchParams, MyBooking, TicketEvent, User } from './types';

const TOKEN_KEY = 'etb.token';
const USER_KEY = 'etb.user';

/** Backend errors always look like { error: { code, message } }; we keep both parts. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

// ---- session storage (kept in one place so the rest of the app never touches localStorage) ----
export const session = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser(): User | null {
    try { return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as User | null; } catch { return null; }
  },
  save(token: string, user: User) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

// When the server says our token is no good, the AuthProvider logs the user out and sends them to login.
const TOKEN_ERRORS = new Set(['TOKEN_EXPIRED', 'INVALID_TOKEN', 'MISSING_TOKEN']);
let onSessionInvalid: (code: string) => void = () => {};
export function setSessionInvalidHandler(handler: (code: string) => void) { onSessionInvalid = handler; }

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = session.getToken();
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Is the backend running?');
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const code = data?.error?.code ?? 'UNKNOWN_ERROR';
    const message = data?.error?.message ?? 'Something went wrong. Please try again.';
    if (TOKEN_ERRORS.has(code)) onSessionInvalid(code);
    throw new ApiError(response.status, code, message);
  }
  return data as T;
}

function toQuery(params: EventSearchParams): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body }),

  searchEvents: (params: EventSearchParams) =>
    request<{ events: TicketEvent[] }>(`/events/search${toQuery(params)}`).then((r) => r.events),
  listEvents: () => request<{ events: TicketEvent[] }>('/events').then((r) => r.events),
  createEvent: (body: EventInput & { seatsAvailable: number }) =>
    request<{ event: TicketEvent }>('/events', { method: 'POST', body }).then((r) => r.event),
  updateEvent: (id: string, body: EventInput) =>
    request<{ event: TicketEvent }>(`/events/${id}`, { method: 'PUT', body }).then((r) => r.event),
  deleteEvent: (id: string) => request<void>(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id: string, seats: number) =>
    request<{ event: TicketEvent }>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }).then((r) => r.event),

  book: (eventId: string, tickets: number) =>
    request<{ booking: Booking }>(`/events/${eventId}/book`, { method: 'POST', body: { tickets } }).then((r) => r.booking),
  myBookings: () => request<{ bookings: MyBooking[] }>('/bookings/me').then((r) => r.bookings),
  cancelBooking: (id: string) =>
    request<{ booking: Booking }>(`/bookings/${id}/cancel`, { method: 'POST' }).then((r) => r.booking),
};
