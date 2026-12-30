import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronRight, MoreHorizontal, Search, X, type LucideIcon } from 'lucide-react'
import { useSettings } from '../contexts/SettingsContext'
import { brl } from '../lib/format'

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

export type Tone = 'neutral' | 'accent' | 'success' | 'warn' | 'danger' | 'info'

const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-muted', accent: 'text-accent', success: 'text-success', warn: 'text-warn', danger: 'text-danger', info: 'text-info',
}
const TONE_SOFT: Record<Tone, string> = {
  neutral: 'bg-ink/5', accent: 'bg-accent/10', success: 'bg-success/10', warn: 'bg-warn/10', danger: 'bg-danger/10', info: 'bg-info/10',
}

/* ── Página ─────────────────────────────────────────────────────────── */

export function Page({ title, back, actions, children, narrow, wide, desktopWidth }: {
  title: string; back?: string; actions?: ReactNode; children: ReactNode; narrow?: boolean; wide?: boolean; desktopWidth?: string
}) {
  const navigate = useNavigate()
  return (
    <div className={cx('mx-auto w-full px-4 pb-10 pt-4 sm:px-6 lg:pt-8', narrow ? 'max-w-2xl' : wide ? 'max-w-3xl lg:max-w-[1600px] lg:px-8' : desktopWidth ? cx('max-w-2xl', desktopWidth) : 'max-w-3xl')}>
      <header className="mb-4 flex min-h-11 items-center gap-2">
        {back && <IconButton icon={ArrowLeft} label="Voltar" onClick={() => navigate(back)} className="-ml-2" />}
        <h1 className="line-clamp-2 min-w-0 flex-1 text-[26px] font-medium leading-tight tracking-[-0.04em]">{title}</h1>
        {actions}
      </header>
      <div className="space-y-5">{children}</div>
    </div>
  )
}

export function Section({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      {(title || right) && (
        <div className="flex min-h-8 items-center justify-between gap-3 px-1">
          <h2 className="text-[17px] font-medium tracking-[-0.02em]">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-hidden rounded-[18px] border border-white/60 bg-surface shadow-card dark:border-line lg:rounded-3xl', className)}>
      {children}
    </div>
  )
}

export const List = ({ children }: { children: ReactNode }) => <Card><div className="divide-y divide-line">{children}</div></Card>

export function Row({ title, detail, value, valueTone = 'neutral', below, left, onClick, chevron, dim }: {
  title: ReactNode; detail?: ReactNode; value?: ReactNode; valueTone?: Tone; below?: ReactNode
  left?: ReactNode; onClick?: () => void; chevron?: boolean; dim?: boolean
}) {
  const body = (
    <>
      {left}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium tracking-[-0.01em]">{title}</span>
        {detail && <span className="mt-0.5 block truncate text-[13px] text-subtle">{detail}</span>}
      </span>
      {(value !== undefined || below) && (
        <span className="flex shrink-0 flex-col items-end gap-1">
          {value !== undefined && (
            <span className={cx('text-[15px] font-medium tabular-nums', valueTone === 'neutral' ? 'text-ink' : TONE_TEXT[valueTone])}>{value}</span>
          )}
          {below}
        </span>
      )}
      {chevron && <ChevronRight className="size-4 shrink-0 text-subtle" />}
    </>
  )
  const base = cx('flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left', dim && 'opacity-55')
  return onClick
    ? <button type="button" onClick={onClick} className={cx(base, 'transition-colors hover:bg-ink/5 active:bg-ink/5')}>{body}</button>
    : <div className={base}>{body}</div>
}

export const Initial = ({ name, tone = 'neutral' }: { name: string; tone?: Tone }) => (
  <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-full text-[15px] font-medium', TONE_SOFT[tone], TONE_TEXT[tone])}>
    {name.trim().charAt(0).toUpperCase() || '?'}
  </span>
)

export const IconBadge = ({ icon: Icon, tone = 'neutral' }: { icon: LucideIcon; tone?: Tone }) => (
  <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-full', TONE_SOFT[tone], TONE_TEXT[tone])}>
    <Icon className="size-[18px]" />
  </span>
)

export const Badge = ({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) => (
  <span className={cx('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', TONE_SOFT[tone], TONE_TEXT[tone])}>{children}</span>
)

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <Icon className="mb-1 size-6 text-subtle" />
      <p className="font-medium">{title}</p>
      {text && <p className="max-w-xs text-sm text-subtle">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </Card>
  )
}

export function Loading() {
  return (
    <div role="status" aria-label="Carregando" className="space-y-3">
      {[0, 1, 2].map(i => <div key={i} className="h-16 animate-pulse rounded-[18px] bg-ink/5" />)}
    </div>
  )
}

export const LoadError = ({ onRetry }: { onRetry: () => void }) => (
  <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
    <p className="font-medium">Não foi possível carregar</p>
    <p className="text-sm text-subtle">Confira sua internet e tente de novo.</p>
    <Button variant="secondary" onClick={onRetry}>Tentar de novo</Button>
  </Card>
)

/** Valor em dinheiro que respeita a opção "ocultar valores". */
export function useMoney() {
  const { hideValues } = useSettings()
  return (v: number) => (hideValues ? 'R$ ••••' : brl(v))
}

/* ── Botões ─────────────────────────────────────────────────────────── */

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-onaccent hover:opacity-90',
  secondary: 'border border-line bg-surface text-ink hover:bg-ink/5',
  danger: 'bg-red-600 text-white hover:opacity-90',
  ghost: 'text-muted hover:bg-ink/5',
}

export function Button({ variant = 'primary', icon: Icon, busy, small, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; icon?: LucideIcon; busy?: boolean; small?: boolean
}) {
  return (
    <button type="button" {...rest} disabled={disabled || busy}
      className={cx('inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition disabled:opacity-40',
        small ? 'h-9 px-3.5 text-sm' : 'h-11 px-5 text-[15px]', VARIANTS[variant], className)}>
      {busy ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : Icon && <Icon className="size-[18px]" />}
      {children}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest}
      className={cx('inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-ink/5 disabled:opacity-40', className)}>
      <Icon className="size-5" />
    </button>
  )
}

/* ── Filtros ────────────────────────────────────────────────────────── */

export function Tabs<T extends string>({ value, onChange, options, children }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; children?: ReactNode
}) {
  return (
    <div className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      {options.map(o => {
        const active = o.value === value
        return (
          <button key={o.value} type="button" aria-pressed={active} onClick={() => onChange(o.value)}
            className={cx('flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
              active ? 'border-accent bg-accent text-onaccent' : 'border-line text-muted hover:bg-ink/5')}>
            {o.label}
            {!!o.count && <span className="tabular-nums opacity-80">{o.count}</span>}
          </button>
        )
      })}
      {children}
    </div>
  )
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-subtle" />
      <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" aria-label={placeholder} placeholder={placeholder}
        value={value} onChange={e => onChange(e.target.value)}
        className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-11 text-[15px] outline-none focus:border-accent" />
      {value && <IconButton icon={X} label="Limpar busca" onClick={() => onChange('')} className="absolute right-0.5 top-0.5" />}
    </div>
  )
}

/* ── Formulários ────────────────────────────────────────────────────── */

const FIELD = 'w-full rounded-xl border border-line bg-alt px-3.5 text-[15px] text-ink outline-none focus:border-accent disabled:opacity-60'

function FieldShell({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-muted">{label}</label>
      {children}
      {hint && <p className="text-xs text-subtle">{hint}</p>}
    </div>
  )
}

export function Field({ label, hint, onValue, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string; hint?: string; onValue?: (v: string) => void
}) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hint={hint}>
      <input id={id} type="text" {...rest} onChange={e => onValue?.(e.target.value)} className={cx(FIELD, 'h-12')} />
    </FieldShell>
  )
}

export const MoneyField = (props: Parameters<typeof Field>[0]) => (
  <Field inputMode="decimal" placeholder="0,00" autoComplete="off" {...props}
    onValue={v => props.onValue?.(v.replace(/[^\d.,]/g, ''))} />
)

export function TextArea({ label, onValue, ...rest }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & { label: string; onValue: (v: string) => void }) {
  const id = useId()
  return (
    <FieldShell id={id} label={label}>
      <textarea id={id} rows={2} {...rest} onChange={e => onValue(e.target.value)} className={cx(FIELD, 'py-3')} />
    </FieldShell>
  )
}

export function Select({ label, onValue, children, ...rest }: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { label: string; onValue: (v: string) => void }) {
  const id = useId()
  return (
    <FieldShell id={id} label={label}>
      <select id={id} {...rest} onChange={e => onValue(e.target.value)} className={cx(FIELD, 'h-12')}>{children}</select>
    </FieldShell>
  )
}

export function Switch({ label, detail, checked, onChange, disabled }: {
  label: string; detail?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className="flex min-h-[56px] w-full items-center gap-3 text-left disabled:opacity-50">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        {detail && <span className="mt-0.5 block text-[13px] text-subtle">{detail}</span>}
      </span>
      <span className={cx('flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors', checked ? 'bg-accent' : 'bg-ink/20')}>
        <span className={cx('size-6 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </span>
    </button>
  )
}

export function Options<T extends string>({ label, value, onChange, options }: {
  label?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]
}) {
  return (
    <div className="space-y-1.5">
      {label && <p className="text-[13px] font-medium text-muted">{label}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
            className={cx('h-11 rounded-full border px-4 text-sm font-medium transition-colors',
              o.value === value ? 'border-accent bg-accent text-onaccent' : 'border-line text-muted hover:bg-ink/5')}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ── Janelas ────────────────────────────────────────────────────────── */

let openSheets = 0

export function Sheet({ title, onClose, children, footer, actions, wide }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; actions?: ReactNode; wide?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const level = ++openSheets
    document.body.style.overflow = 'hidden'
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (level !== openSheets) return
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, textarea, a[href]')]
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      openSheets--
      if (openSheets === 0) document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div className="animate-fade fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-6" onClick={onClose}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={e => e.stopPropagation()}
        className={cx('animate-sheet flex max-h-[92dvh] w-full flex-col rounded-t-3xl border-line outline-none sm:rounded-3xl dark:border', wide ? 'bg-bg sm:max-w-5xl' : 'bg-surface sm:max-w-lg')}>
        <div className="flex items-center gap-3 py-2 pl-5 pr-2">
          <h2 className="min-w-0 flex-1 truncate text-lg font-medium tracking-[-0.02em]">{title}</h2>
          {actions}
          <IconButton icon={X} label="Fechar" onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-5 pt-1">{children}</div>
        {footer
          ? <div className="flex gap-2 border-t border-line px-5 pt-3 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>
          : <div className="pb-safe" />}
      </div>
    </div>,
    document.body,
  )
}

export interface MenuItem { label: string; detail?: string; icon: LucideIcon; onClick: () => void; danger?: boolean; disabled?: boolean }

export function MoreMenu({ title = 'Mais opções', items }: { title?: string; items: (MenuItem | false | null | undefined)[] }) {
  const [open, setOpen] = useState(false)
  const visible = items.filter((i): i is MenuItem => !!i)
  return (
    <>
      <IconButton icon={MoreHorizontal} label={title} onClick={() => setOpen(true)} />
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          <div className="-mx-2">
            {visible.map(({ label, detail, icon: Icon, onClick, danger, disabled }) => (
              <button key={label} type="button" disabled={disabled} onClick={() => { setOpen(false); onClick() }}
                className={cx('flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-3 py-2 text-left hover:bg-ink/5 disabled:opacity-40', danger && 'text-danger')}>
                <Icon className="size-5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium">{label}</span>
                  {detail && <span className="block text-[13px] text-subtle">{detail}</span>}
                </span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}
