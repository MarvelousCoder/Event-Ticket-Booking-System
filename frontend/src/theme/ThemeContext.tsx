import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';
interface ThemeState { theme: Theme; toggle: (origin?: { x: number; y: number }) => void }

const ThemeContext = createContext<ThemeState | null>(null);
const STORAGE_KEY = 'etb.theme';

const currentTheme = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

export function ThemeProvider({ children }: { children: ReactNode }) {
  // index.html already applied the saved/OS theme before React started; we just read it.
  const [theme, setTheme] = useState<Theme>(currentTheme);

  const toggle = useCallback((origin?: { x: number; y: number }) => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;
    const apply = () => {
      root.classList.toggle('dark', next === 'dark');
      setTheme(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch { /* private mode: ignore */ }
    };

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) { apply(); return; }

    if (typeof document.startViewTransition === 'function' && origin) {
      // Circular reveal growing from the toggle button until it covers the whole screen.
      const radius = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
      const transition = document.startViewTransition(apply);
      transition.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${radius}px at ${origin.x}px ${origin.y}px)`] },
          { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
        );
      }).catch(() => {});
      return;
    }

    // Fallback (Firefox etc.): briefly turn on a colour cross-fade, then switch.
    root.classList.add('theme-fade');
    apply();
    window.setTimeout(() => root.classList.remove('theme-fade'), 450);
  }, []);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
