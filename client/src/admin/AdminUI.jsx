import React from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { bn, cx } from './adminUtils.js';

export const inputClass =
  'w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-[#141518] outline-none transition-colors placeholder:text-neutral-400 focus:border-[#c98e0b] focus:ring-2 focus:ring-[#f4c41c]/20 disabled:bg-neutral-100 disabled:text-neutral-500';

export const textareaClass =
  'w-full px-3.5 py-3 rounded-xl border border-neutral-300 bg-white text-sm text-[#141518] outline-none transition-colors placeholder:text-neutral-400 focus:border-[#c98e0b] focus:ring-2 focus:ring-[#f4c41c]/20 resize-y';

export const selectClass =
  'h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-[#141518] outline-none transition-colors focus:border-[#c98e0b] focus:ring-2 focus:ring-[#f4c41c]/20';

export function Card({ className = '', children }) {
  return (
    <section className={cx('bg-white text-[#141518] rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.08)]', className)}>
      {children}
    </section>
  );
}

export function Field({ label, hint, required, className = '', children }) {
  return (
    <label className={cx('block', className)}>
      {label && (
        <span className="mb-1.5 block text-xs font-bold text-neutral-700">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </span>
      )}
      {children}
      {hint && <span className="mt-1.5 block text-[11px] leading-relaxed text-neutral-400">{hint}</span>}
    </label>
  );
}

export function SectionTitle({ icon: Icon, title, subtitle, action, iconTone = 'yellow' }) {
  const tones = {
    yellow: 'bg-[#f4c41c] text-[#111317]',
    amber: 'bg-[#fdf1d2] text-[#b87e06]',
    soft: 'bg-[#f4c41c]/15 text-[#a97606]',
  };
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon && (
          <span
            className={cx(
              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
              tones[iconTone] || tones.yellow,
            )}
          >
            <Icon className="w-5 h-5" />
          </span>
        )}
        <div>
          <h2 className="font-display text-lg font-extrabold leading-tight">{title}</h2>
          {subtitle && <p className="mt-1 text-xs leading-relaxed text-neutral-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function Button({
  variant = 'yellow',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const variants = {
    yellow:
      'bg-[#f4c41c] hover:bg-[#e5b510] text-[#111317] border border-transparent shadow-sm',
    dark: 'bg-[#141518] hover:bg-[#25262b] text-white border border-transparent',
    outline:
      'bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-300',
    ghost: 'bg-transparent hover:bg-neutral-100 text-neutral-600 border border-transparent',
    danger: 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-200',
    green: 'bg-[#16a34a] hover:bg-[#15803d] text-white border border-transparent',
  };
  const sizes = {
    sm: 'h-9 px-3 text-xs rounded-lg',
    md: 'h-11 px-4 text-sm rounded-xl',
    lg: 'h-12 px-5 text-sm rounded-xl',
    icon: 'w-9 h-9 rounded-xl',
  };
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant] || variants.yellow,
        sizes[size] || sizes.md,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, label, description, disabled = false, tone = 'yellow' }) {
  const active = tone === 'green' ? 'bg-[#16a34a]' : 'bg-[#f4c41c]';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cx(
        'flex items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60',
        label ? 'w-full' : '',
      )}
    >
      <span
        className={cx(
          'relative w-10 h-5.5 rounded-full shrink-0 transition-colors',
          checked ? active : 'bg-neutral-300',
        )}
        style={{ height: 22 }}
      >
        <span
          className={cx(
            'absolute top-0.5 w-[18px] h-[18px] rounded-full bg-white shadow transition-all',
            checked ? 'left-[20px]' : 'left-0.5',
          )}
        />
      </span>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-xs font-bold text-neutral-700">{label}</span>}
          {description && (
            <span className="mt-0.5 block text-[11px] leading-relaxed text-neutral-400">
              {description}
            </span>
          )}
        </span>
      )}
    </button>
  );
}

export function Pill({ active, children, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap',
        active
          ? 'bg-[#141518] text-[#f4c41c]'
          : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function StatusBadge({ children, className = '' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ children, className = '' }) {
  return (
    <div className={cx('py-12 text-center text-sm text-neutral-500', className)}>{children}</div>
  );
}

export function Spinner({ className = '' }) {
  return <Loader2 className={cx('w-5 h-5 animate-spin', className)} />;
}

export function PageLoading() {
  return (
    <div className="flex items-center justify-center py-24 text-neutral-500">
      <Spinner className="w-7 h-7" />
    </div>
  );
}

export function Skeleton({ className = '', dark = false }) {
  return (
    <div
      className={cx(dark ? 'bg-white/5 animate-pulse' : 'skeleton', 'rounded-xl', className)}
      aria-hidden="true"
    />
  );
}

export function PageSkeleton({ dark = false }) {
  return (
    <div className="space-y-4" aria-label="লোড হচ্ছে">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} dark={dark} className="h-24" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Skeleton dark={dark} className="xl:col-span-2 h-80" />
        <Skeleton dark={dark} className="h-80" />
      </div>
      <Skeleton dark={dark} className="h-56" />
    </div>
  );
}

export function Pagination({ page, pageCount, total, onChange, className = '' }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (value) => value === 1 || value === pageCount || Math.abs(value - page) <= 1,
  );
  return (
    <div
      className={cx(
        'mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3',
        className,
      )}
    >
      <span className="text-[11px] text-neutral-400">
        মোট {bn(total)} · পৃষ্ঠা {bn(page)}/{bn(pageCount)}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="আগের পৃষ্ঠা"
          className="w-8 h-8 rounded-lg border border-neutral-200 text-neutral-500 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {pages.map((value, index) => (
          <React.Fragment key={value}>
            {index > 0 && value - pages[index - 1] > 1 && (
              <span className="px-0.5 text-[11px] text-neutral-400">…</span>
            )}
            <button
              type="button"
              onClick={() => onChange(value)}
              aria-current={value === page ? 'page' : undefined}
              className={cx(
                'min-w-8 h-8 px-1.5 rounded-lg text-[11px] font-bold transition-colors',
                value === page
                  ? 'bg-[#141518] text-white'
                  : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-50',
              )}
            >
              {bn(value)}
            </button>
          </React.Fragment>
        ))}
        <button
          type="button"
          onClick={() => onChange(Math.min(pageCount, page + 1))}
          disabled={page >= pageCount}
          aria-label="পরের পৃষ্ঠা"
          className="w-8 h-8 rounded-lg border border-neutral-200 text-neutral-500 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  const error = toast.tone === 'error';
  return (
    <div className="fixed bottom-5 right-4 left-4 sm:left-auto z-[120] flex justify-center sm:justify-end pointer-events-none">
      <div
        role="status"
        className={cx(
          'pointer-events-auto flex items-start gap-2.5 max-w-md px-4 py-3 rounded-xl shadow-2xl border text-sm font-semibold animate-toast-in',
          error
            ? 'bg-red-950 text-red-100 border-red-500/50'
            : 'bg-[#14161b] text-white border-[#f4c41c]/40',
        )}
      >
        {error ? (
          <AlertCircle className="w-4.5 h-4.5 mt-0.5 shrink-0 text-red-300" />
        ) : (
          <CheckCircle2 className="w-4.5 h-4.5 mt-0.5 shrink-0 text-[#f4c41c]" />
        )}
        <span className="leading-relaxed">{toast.message}</span>
        <button
          type="button"
          onClick={onClose}
          className="ml-1 text-current/60 hover:text-current shrink-0"
          aria-label="বন্ধ করুন"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({ state, onResolve }) {
  if (!state) return null;
  const danger = state.tone === 'danger';
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={state.title || 'নিশ্চিত করুন'}
      className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => onResolve(false)}
    >
      <div
        className="w-full max-w-sm bg-white text-[#141518] rounded-2xl p-5 shadow-2xl animate-modal-pop"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className={cx(
            'w-11 h-11 rounded-xl flex items-center justify-center mb-3',
            danger ? 'bg-red-50 text-red-600' : 'bg-[#f4c41c]/20 text-[#a97606]',
          )}
        >
          <AlertCircle className="w-5 h-5" />
        </div>
        <h3 className="font-display text-lg font-extrabold">{state.title || 'নিশ্চিত করুন'}</h3>
        {state.message && (
          <p className="mt-1.5 text-sm leading-relaxed text-neutral-500">{state.message}</p>
        )}
        <div className="mt-5 flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={() => onResolve(false)}>
            {state.cancelLabel || 'বাতিল'}
          </Button>
          <Button
            variant={danger ? 'danger' : 'dark'}
            size="sm"
            onClick={() => onResolve(true)}
          >
            {state.confirmLabel || 'নিশ্চিত করুন'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children, width = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={cx('w-full bg-white text-[#141518] rounded-2xl shadow-2xl animate-modal-pop max-h-[90dvh] flex flex-col', width)}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-neutral-100">
          <div>
            <h3 className="font-display text-lg font-extrabold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-neutral-100 text-neutral-500 flex items-center justify-center"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto thin-scroll">{children}</div>
      </div>
    </div>
  );
}

export function Sparkline({ values = [], stroke = '#f4c41c', id = 'spark' }) {
  const width = 104;
  const height = 46;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = (index / Math.max(1, values.length - 1)) * (width - 6) + 3;
    const y = height - 6 - ((value - min) / span) * (height - 14);
    return [x, y];
  });
  const path = points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const area = `${path} L${width - 3},${height} L3,${height} Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.26" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id}-fill)`} />
      <path d={path} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
