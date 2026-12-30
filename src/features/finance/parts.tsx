import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cx, IconButton, useMoney } from '../../components/ui'
import { monthKey, monthLabel } from '../../lib/format'
import { shiftMonth } from '../../lib/ledger'

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month >= monthKey(new Date())
  return (
    <div className="flex items-center rounded-full border border-line bg-surface">
      <IconButton icon={ChevronLeft} label="Mês anterior" className="!size-9" onClick={() => onChange(shiftMonth(month, -1))} />
      <span className="min-w-[8.5rem] text-center text-sm font-medium" aria-live="polite">{monthLabel(month)}</span>
      <IconButton icon={ChevronRight} label="Próximo mês" className="!size-9" disabled={isCurrent} onClick={() => onChange(shiftMonth(month, 1))} />
    </div>
  )
}

export interface MonthFlow { month: string; in: number; out: number }

const Key = ({ className, label }: { className: string; label: string }) => (
  <span className="inline-flex items-center gap-1.5"><span className={cx('size-2.5 rounded-[3px]', className)} />{label}</span>
)

export function FlowChart({ data, month, onPick }: { data: MonthFlow[]; month: string; onPick: (m: string) => void }) {
  const money = useMoney()
  const [hover, setHover] = useState<string | null>(null)
  const max = Math.max(...data.flatMap(d => [d.in, d.out]), 1)
  const shown = data.find(d => d.month === (hover ?? month))
  const height = (v: number) => ({ height: v > 0 ? `max(3px, ${(v / max) * 100}%)` : 0 })
  const short = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
  return (
    <div role="group" aria-label="Entradas e saídas dos últimos 12 meses">
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-subtle">
        <span aria-live="polite">{shown && <>{monthLabel(shown.month)}: <span className="font-medium tabular-nums text-ink">+{money(shown.in)}</span> e <span className="font-medium tabular-nums text-ink">−{money(shown.out)}</span></>}</span>
        <span className="flex gap-3"><Key className="bg-accent" label="Entrou" /><Key className="bg-flowout" label="Saiu" /></span>
      </div>
      <div className="mt-3 flex" onMouseLeave={() => setHover(null)}>
        {data.map(d => (
          <button key={d.month} type="button" aria-pressed={d.month === month} aria-label={`${monthLabel(d.month)}: entrou ${money(d.in)}, saiu ${money(d.out)}`}
            onClick={() => onPick(d.month)} onMouseEnter={() => setHover(d.month)} onFocus={() => setHover(d.month)} onBlur={() => setHover(null)}
            className={cx('min-w-0 flex-1 rounded-xl px-0.5 pt-2 transition-colors', d.month === month ? 'bg-accent/10' : 'hover:bg-ink/5')}>
            <span className="flex h-36 items-end justify-center gap-0.5 border-b border-line">
              <span className="w-full max-w-3.5 rounded-t bg-accent" style={height(d.in)} />
              <span className="w-full max-w-3.5 rounded-t bg-flowout" style={height(d.out)} />
            </span>
            <span className={cx('block py-1.5 text-center text-[11px]', d.month === month ? 'font-medium text-accent' : 'text-subtle')}>{short(d.month)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
