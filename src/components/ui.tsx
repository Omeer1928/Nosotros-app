import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { useNavigate } from 'react-router';

import { cx } from '@/lib/cx';

import { IconBack, IconClose } from './icons';


const PAGE_WIDTH = {
  md: 'md:max-w-md',
  lg: 'md:max-w-lg',
  '2xl': 'md:max-w-2xl',
  full: 'md:max-w-none',
  wide: 'md:max-w-none lg:max-w-6xl',
} as const;

/**
 * Columna principal: ancho de celular en el teléfono.
 * Las pantallas de pestañas usan todo el ancho del escritorio (size "wide") junto a la barra lateral.
 */
export function Page({
  children,
  tabs = false,
  size,
  className,
}: {
  children: ReactNode;
  tabs?: boolean;
  size?: keyof typeof PAGE_WIDTH;
  className?: string;
}) {
  const width = PAGE_WIDTH[size ?? (tabs ? 'wide' : '2xl')];
  return (
    <main
      className={cx(
        'pt-safe mx-auto flex w-full max-w-xl flex-col gap-4 px-5',
        width,
        tabs ? 'pb-32 md:px-8 md:pt-8 md:pb-12 lg:px-10' : 'pb-safe md:px-8',
        className,
      )}>
      {children}
    </main>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      {sub ? <p className="text-[13px] font-semibold text-muted first-letter:uppercase">{sub}</p> : null}
      <h1 className="text-[26px] leading-tight font-extrabold tracking-tight md:text-3xl">{children}</h1>
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-[22px] bg-surface p-4 shadow-card dark:shadow-none', className)}>{children}</div>;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'dark' | 'soft' | 'plum'; loading?: boolean };

export function Button({ kind = 'primary', loading, className, children, disabled, ...rest }: BtnProps) {
  const styles = {
    primary: 'bg-accent text-white',
    dark: 'bg-inverse text-white',
    soft: 'bg-soft text-ink',
    plum: 'bg-plum text-white',
  }[kind];
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx('flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition active:scale-[0.98] disabled:opacity-60', styles, className)}
      {...rest}>
      {loading ? <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-label="Cargando" /> : children}
    </button>
  );
}

const fieldClass =
  'w-full rounded-[14px] border border-line bg-surface px-4 text-[15px] text-ink placeholder:text-muted outline-none focus:border-accent-fg';

export function Field({ label, hint, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-muted">
        {label} {hint ? <span className="font-normal">({hint})</span> : null}
      </label>
      <input id={id} className={cx(fieldClass, 'h-[50px]')} {...rest} />
    </div>
  );
}

export function TextArea({ label, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-muted">{label}</label>
      <textarea id={id} rows={3} className={cx(fieldClass, 'resize-none py-3')} {...rest} />
    </div>
  );
}

export function Chip({ label, selected, onClick }: { label: string; selected?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'h-[38px] shrink-0 snap-start rounded-xl px-4 text-[13px] transition',
        selected ? 'bg-inverse font-bold text-white dark:bg-accent' : 'border border-line bg-surface font-semibold text-ink',
      )}>
      {label}
    </button>
  );
}

export function Avatar({ name, src, size = 40, tone = 'accent' }: { name?: string | null; src?: string | null; size?: number; tone?: 'accent' | 'plum' }) {
  return (
    <div
      className={cx('flex shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-surface font-bold text-white', tone === 'accent' ? 'bg-accent' : 'bg-plum')}
      style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {src ? <img src={src} alt="" className="size-full object-cover" /> : (name ?? '?').trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function IconBadge({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'plum' | 'amber' | 'red' | 'soft' }) {
  const bg = { accent: 'bg-accent-soft text-accent-fg', plum: 'bg-plum-soft text-plum-fg', amber: 'bg-amber-soft text-amber-text', red: 'bg-red-soft text-red-text', soft: 'bg-soft text-ink' }[tone];
  return <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-xl', bg)}>{children}</span>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-off')}>
      <span className={cx('absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-[left]', checked ? 'left-[23px]' : 'left-[3px]')} />
    </button>
  );
}

export function Row({ icon, label, right, onClick, danger, last }: { icon?: ReactNode; label: string; right?: ReactNode; onClick?: () => void; danger?: boolean; last?: boolean }) {
  const content = (
    <>
      {icon}
      <span className={cx('flex-1 text-left text-[15px] font-semibold', danger ? 'text-red-text' : 'text-ink')}>{label}</span>
      {right}
    </>
  );
  const cls = cx('flex w-full items-center gap-3.5 py-3', !last && 'border-b border-line');
  return onClick ? <button type="button" onClick={onClick} className={cls}>{content}</button> : <div className={cls}>{content}</div>;
}

export function Steps({ current, total = 3 }: { current: number; total?: number }) {
  return (
    <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-label={`Paso ${current} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx('h-1 flex-1 rounded-full', i < current ? 'bg-accent' : 'bg-line')} />
      ))}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <Card className="py-7 text-center text-[13px] font-semibold text-muted">{text}</Card>;
}

/** Cabecera de pantallas secundarias: volver/cerrar + título centrado. */
export function TopBar({ title, close }: { title: string; close?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        aria-label={close ? 'Cerrar' : 'Volver'}
        onClick={() => (history.length > 1 ? navigate(-1) : navigate('/'))}
        className="flex size-11 items-center justify-center rounded-full bg-surface text-ink shadow-card dark:shadow-none">
        {close ? <IconClose /> : <IconBack />}
      </button>
      <h1 className="text-[17px] font-bold">{title}</h1>
      <span className="size-11" />
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Cargando">
      <span className="size-8 animate-spin rounded-full border-[3px] border-accent border-t-transparent" />
    </div>
  );
}

