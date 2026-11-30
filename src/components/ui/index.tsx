import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { useNotice } from '../../store/notice';

type Variant = 'primary' | 'quiet' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-graphite px-4 font-semibold text-paper disabled:opacity-60',
  quiet:
    'px-2 text-graphite underline decoration-rule underline-offset-4 hover:decoration-graphite',
  danger: 'px-2 text-stamp underline decoration-stamp/40 underline-offset-4 hover:decoration-stamp',
};

export function Button({
  variant = 'quiet',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded text-base',
        variants[variant],
        className,
      )}
    />
  );
}

const paths = {
  gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7.4-2.1.1-1.4-.1-1.4 2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.4-1.4L14.2 2h-4.4l-.4 2.7A7.6 7.6 0 0 0 7 6.1l-2.4-1-2 3.4 2 1.6-.1 1.4.1 1.4-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.4 1.4l.4 2.7h4.4l.4-2.7a7.6 7.6 0 0 0 2.4-1.4l2.4 1 2-3.4-2-1.6Z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6 6 18',
};

/** Line icons. Direction icons mirror in right-to-left layouts. */
export function Icon({ name, className }: { name: keyof typeof paths; className?: string }) {
  const dots = name === 'more' || name === 'grip';
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cx(
        'size-5 shrink-0',
        (name === 'back' || name === 'forward') && 'rtl:-scale-x-100',
        className,
      )}
      fill="none"
      stroke="currentColor"
      strokeWidth={dots ? 3.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

/** A row of radio buttons that reads as one control. */
export function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
  name,
}: {
  legend: ReactNode;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm text-graphite-soft">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 cursor-pointer items-center rounded border border-rule px-3 text-sm has-[:checked]:border-graphite has-[:checked]:bg-graphite has-[:checked]:text-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ballpoint"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-graphite-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-graphite-soft">{hint}</span>}
    </label>
  );
}

/** The latest status line. Stays readable for a few seconds, then clears. */
export function Notice() {
  const { text, key } = useNotice();
  const [shown, setShown] = useState('');
  useEffect(() => {
    setShown(text);
    if (!text) return;
    const id = setTimeout(() => setShown(''), 4000);
    return () => clearTimeout(id);
  }, [text, key]);
  return (
    <p role="status" className={cx('mx-auto max-w-2xl px-4 text-sm', shown ? 'pt-2' : 'sr-only')}>
      {shown}
    </p>
  );
}
