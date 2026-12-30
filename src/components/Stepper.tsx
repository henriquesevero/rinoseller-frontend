import { Minus, Plus, Trash2 } from 'lucide-react'

export function Stepper({ value, onChange, min = 0, label }: { value: number; onChange: (v: number) => void; min?: number; label: string }) {
  const Lower = value <= 1 && min === 0 ? Trash2 : Minus
  const button = 'flex size-10 items-center justify-center rounded-full text-muted hover:bg-ink/5 disabled:opacity-30'
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-line bg-alt" role="group" aria-label={label}>
      <button type="button" aria-label={`Diminuir ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={button}><Lower className="size-4" /></button>
      <span className="min-w-6 text-center text-[15px] font-medium tabular-nums">{value}</span>
      <button type="button" aria-label={`Aumentar ${label}`} onClick={() => onChange(value + 1)} className={button}><Plus className="size-4" /></button>
    </span>
  )
}
