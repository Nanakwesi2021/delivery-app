import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Loader2, X } from 'lucide-react';
import { useT } from '../../../i18n';

/** Same width and side padding on every Account screen so everything lines up. */
// Layout follows the app column's own width (it stays phone-sized inside a wide window).
export const PAGE = 'acct-page mx-auto w-full max-w-2xl px-4';

export const ghs = (n: number) => `GHS ${(Math.round(n * 100) / 100).toFixed(2)}`;

export function timeAgo(isoOrMs: string | number): string {
  const t = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(t).toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: d > 300 ? 'numeric' : undefined });
}

/** Full-screen page inside the Profile tab, with a back button. */
export const SubScreen: React.FC<{
  title: string;
  /** Left out when the page is a tab of its own. */
  onBack?: () => void;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, onBack, action, footer, children }) => {
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [title]);
  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden animate-fadeIn min-h-0">
      <header className="shrink-0 border-b border-black/[0.06] bg-white">
        <div className={`${PAGE} h-14 flex items-center gap-2`}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="-ml-2 w-10 h-10 rounded-full flex items-center justify-center text-black hover:bg-black/[0.05] apple-press"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" aria-hidden />
            </button>
          )}
          <h2 className="flex-1 min-w-0 truncate text-[17px] font-extrabold text-black">{t(title)}</h2>
          {action}
        </div>
      </header>
      <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar min-h-0">
        <div className={`${PAGE} py-5 space-y-6`}>{children}</div>
      </div>
      {footer && (
        <div className="shrink-0 border-t border-black/[0.06] bg-white pb-[env(safe-area-inset-bottom)]">
          <div className={`${PAGE} py-3`}>{footer}</div>
        </div>
      )}
    </div>
  );
};

/** Bottom sheet over the Profile tab for short forms and confirmations. */
export const Sheet: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ title, onClose, children, footer }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="absolute inset-0 !m-0 z-50 bg-black/50 flex items-end sm:items-center justify-center animate-fadeIn"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full sm:max-w-lg bg-white rounded-t-[24px] sm:rounded-[24px] shadow-2xl animate-slideUp flex flex-col max-h-[92%]"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 shrink-0">
          <h3 className="text-[17px] font-extrabold text-black">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F3F3F5] flex items-center justify-center text-black apple-press"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>
        <div className="px-5 pb-4 overflow-y-auto no-scrollbar space-y-4 min-h-0">{children}</div>
        {footer && <div className="px-5 pt-2 pb-5 shrink-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
};

export const SectionTitle: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3 mb-2">
      <h3 className="text-[16px] font-semibold text-black">{t(children)}</h3>
      {action}
    </div>
  );
};

/** Questions that open to show their answer. */
export const FaqList: React.FC<{ items: { q: string; a: string }[] }> = ({ items }) => {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card className="px-4">
      <RowList>
        {items.map((f) => (
          <div key={f.q}>
            <button
              type="button"
              onClick={() => setOpen(open === f.q ? null : f.q)}
              aria-expanded={open === f.q}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left"
            >
              <span className="text-[15px] font-semibold text-black">{f.q}</span>
              <ChevronDown className={`w-4 h-4 shrink-0 text-[#6E6E73] transition-transform ${open === f.q ? 'rotate-180' : ''}`} aria-hidden />
            </button>
            {open === f.q && <p className="pb-4 -mt-1 text-[14px] text-[#3A3A3C] leading-relaxed">{f.a}</p>}
          </div>
        ))}
      </RowList>
    </Card>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-[18px] bg-[#F6F6F8] border border-black/[0.03] ${className}`}>{children}</div>
);

/** A tappable row with an icon column, title, optional subtitle and a trailing element. */
export const Row: React.FC<{
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  chevron?: boolean;
}> = ({ icon, title, subtitle, trailing, onClick, href, danger, chevron = !!(onClick || href) }) => {
  const t = useT();
  const inner = (
    <>
      {icon && <span className={`w-6 shrink-0 flex justify-center ${danger ? 'text-red-600' : 'text-black'}`}>{icon}</span>}
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-semibold leading-snug ${danger ? 'text-red-600' : 'text-black'}`}>{t(title)}</span>
        {subtitle && <span className="block text-[13px] text-[#6E6E73] leading-snug mt-0.5">{subtitle}</span>}
      </span>
      {trailing}
      {chevron && !trailing && <ChevronRight className="w-4 h-4 text-[#AEAEB2] shrink-0" aria-hidden />}
    </>
  );
  const cls = 'w-full min-h-[60px] py-3 flex items-center gap-4 text-left';
  if (href) {
    return (
      <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className={`${cls} hover:opacity-75`}>
        {inner}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cls} hover:opacity-75 transition-opacity`}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
};

export const RowList: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="divide-y divide-black/[0.06]">{children}</div>
);

export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({
  checked,
  onChange,
  label,
  disabled
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      onChange(!checked);
    }}
    className={`relative w-[51px] h-[31px] shrink-0 rounded-full transition-colors disabled:opacity-40 ${
      checked ? 'bg-[#34C759]' : 'bg-[#E5E5EA]'
    }`}
  >
    <span
      className={`absolute top-[2px] left-[2px] w-[27px] h-[27px] rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

export const Field: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string | null; textarea?: boolean; rows?: number }
> = ({ label, hint, error, textarea, rows = 3, className = '', ...rest }) => (
  <label className="block space-y-1.5">
    <span className="block text-[13px] font-bold text-[#3A3A3C]">{useT()(label)}</span>
    {textarea ? (
      <textarea
        rows={rows}
        {...(rest as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
        className={`w-full text-base px-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] text-black focus:outline-none focus:border-forest resize-none ${className}`}
      />
    ) : (
      <input
        {...rest}
        className={`w-full text-base px-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] text-black focus:outline-none focus:border-forest ${className}`}
      />
    )}
    {error ? (
      <span role="alert" className="block text-[13px] text-red-600 font-medium">
        {error}
      </span>
    ) : hint ? (
      <span className="block text-[12px] text-[#6E6E73]">{hint}</span>
    ) : null}
  </label>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'green'; busy?: boolean }
> = ({ variant = 'primary', busy, children, className = '', disabled, ...rest }) => {
  const t = useT();
  const styles = {
    primary: 'bg-forest text-white',
    secondary: 'bg-[#F3F3F5] text-black',
    danger: 'bg-red-50 text-red-700 border border-red-100',
    green: 'bg-[#34C759] text-black'
  }[variant];
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      className={`w-full min-h-[50px] px-4 rounded-[14px] text-[15px] font-bold flex items-center justify-center gap-2 apple-press disabled:opacity-40 ${styles} ${className}`}
    >
      {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
      {t(children)}
    </button>
  );
};

export const Badge: React.FC<{ children: React.ReactNode; tone?: 'blue' | 'green' | 'gray' | 'amber' | 'black' }> = ({ children, tone = 'blue' }) => {
  const styles = {
    blue: 'bg-[#007AFF] text-white',
    green: 'bg-[#34C759]/15 text-[#0B7A4B]',
    gray: 'bg-black/[0.06] text-[#3A3A3C]',
    amber: 'bg-amber-100 text-amber-800',
    black: 'bg-forest text-white'
  }[tone];
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${styles}`}>{children}</span>;
};

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }> = ({ icon, title, body, action }) => (
  <div className="text-center py-10 px-4 space-y-3">
    <div className="w-14 h-14 rounded-full bg-[#F3F3F5] mx-auto flex items-center justify-center text-black">{icon}</div>
    <div>
      <p className="text-[15px] font-bold text-black">{title}</p>
      <p className="text-[13px] text-[#6E6E73] mt-1 max-w-xs mx-auto">{body}</p>
    </div>
    {action && <div className="max-w-xs mx-auto">{action}</div>}
  </div>
);

export const ErrorBox: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div role="alert" className="rounded-[14px] bg-red-50 border border-red-100 p-3.5 flex items-center justify-between gap-3">
    <p className="text-[13px] text-red-700 font-medium">{message}</p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="text-[13px] font-bold text-red-700 underline shrink-0">
        Try again
      </button>
    )}
  </div>
);

export const Loading: React.FC = () => (
  <div role="status" aria-label="Loading" className="py-12 flex justify-center">
    <span className="w-6 h-6 rounded-full border-2 border-black/10 border-t-black animate-spin" />
  </div>
);

/** Load data once (and on demand) with loading and error state. */
export function useLoad<T>(load: () => Promise<T>, deps: React.DependencyList = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadRef.current());
    } catch (e) {
      setError((e as Error).message || 'Could not load this. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    reload();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, setData, error, loading, reload };
}

/** Copy text, falling back to a hidden textarea for older browsers. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Native share sheet when available; otherwise copy. Returns what happened. */
export async function shareOrCopy(data: { title: string; text: string; url?: string }): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'failed';
    }
  }
  return (await copyText([data.text, data.url].filter(Boolean).join(' '))) ? 'copied' : 'failed';
}

/** Save a file the user asked for (data export, statement). */
export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
