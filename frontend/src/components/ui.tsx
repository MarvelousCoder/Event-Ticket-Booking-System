import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { X } from 'lucide-react';

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');

type Variant = 'primary' | 'ghost' | 'danger' | 'soft';
const variants: Record<Variant, string> = {
  primary: 'bg-gradient-to-br from-brand to-accent text-white shadow-card hover:shadow-lift hover:-translate-y-0.5 disabled:from-line disabled:to-line disabled:text-muted',
  soft: 'bg-brand-soft text-brand-strong hover:brightness-95',
  ghost: 'border border-line bg-surface text-ink hover:border-brand hover:text-brand',
  danger: 'border border-accent/40 bg-accent-soft text-accent hover:bg-accent hover:text-white',
};

export function Button({ variant = 'primary', loading, className, children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200',
        'active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:shadow-none disabled:hover:translate-y-0',
        variants[variant], className,
      )}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

const fieldBase = 'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(fieldBase, props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(fieldBase, 'appearance-none', props.className)} />;
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="animate-pop rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent">
      {message}
    </p>
  );
}

/** Centered dialog: closes on Esc or backdrop click, locks page scroll while open. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-md animate-pop overflow-y-auto rounded-3xl border border-line bg-surface p-6 shadow-lift">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-muted transition hover:bg-surface-2 hover:text-ink"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel, loading, error, onConfirm, onClose }: {
  title: string; message: string; confirmLabel: string; loading: boolean; error: string | null;
  onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-sm leading-relaxed text-muted">{message}</p>
      <ErrorNote message={error} />
      <div className="mt-5 flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>Keep it</Button>
        <Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

export function SkeletonCard() {
  return (
    <div className="animate-shimmer overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="h-28 bg-surface-2" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-3/4 rounded-lg bg-surface-2" />
        <div className="h-4 w-1/2 rounded-lg bg-surface-2" />
        <div className="h-4 w-2/3 rounded-lg bg-surface-2" />
        <div className="h-10 rounded-xl bg-surface-2" />
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="animate-rise rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">{icon}</div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
