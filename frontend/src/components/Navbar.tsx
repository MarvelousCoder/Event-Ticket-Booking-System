import { NavLink, Link } from 'react-router-dom';
import { LogOut, Ticket } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ThemeToggle } from '../theme/ThemeToggle';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `relative rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-brand-soft text-brand-strong' : 'text-muted hover:text-ink'}`;

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-accent text-white shadow-card transition group-hover:rotate-[-8deg] group-hover:scale-105">
            <Ticket size={18} />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">Tickr</span>
        </Link>

        {user && (
          <nav className="order-last flex w-full items-center gap-1 sm:order-none sm:w-auto" aria-label="Main">
            <NavLink to="/" end className={linkClass}>Events</NavLink>
            <NavLink to="/bookings" className={linkClass}>My Bookings</NavLink>
            {user.role === 'admin' && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {user && (
            <span className="hidden text-right text-sm leading-tight md:block">
              <span className="block font-semibold">{user.name}</span>
              <span className="block text-xs capitalize text-muted">{user.role}</span>
            </span>
          )}
          <ThemeToggle />
          {user && (
            <button onClick={logout} aria-label="Log out" title="Log out"
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-muted shadow-card transition hover:border-accent hover:text-accent active:scale-95">
              <LogOut size={17} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
