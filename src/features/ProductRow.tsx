import { Check } from 'lucide-react'
import { cx, useMoney } from '../components/ui'
import { LOW_STOCK } from '../lib/sales'
import type { Product } from '../types'

export function ProductRow({ product: p, stock, note, checked, onOpen, onStock }: {
  product: Product; stock: number; note?: string; checked?: boolean; onOpen: () => void; onStock: () => void
}) {
  const money = useMoney()
  const selecting = checked !== undefined
  const label = stock <= 0 ? 'Esgotado' : stock <= LOW_STOCK ? `Restam ${stock}` : `${stock} un.`
  const stockStyle = cx('whitespace-nowrap text-[13px] tabular-nums sm:w-24 sm:text-right sm:text-sm', stock <= 0 ? 'text-danger' : stock <= LOW_STOCK ? 'text-warn' : 'text-subtle')
  return (
    <li className={cx('relative flex min-h-[52px] items-center gap-3 px-4 py-1.5 transition-colors sm:min-h-11 sm:px-5', checked ? 'bg-accent/10' : 'hover:bg-ink/5')}>
      {selecting && (
        <span className={cx('flex size-6 shrink-0 items-center justify-center rounded-full border-2', checked ? 'border-accent bg-accent text-onaccent' : 'border-line')}>
          {checked && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      )}
      <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2.5">
        <button type="button" aria-pressed={selecting ? checked : undefined} onClick={onOpen} title={p.name}
          className="line-clamp-2 text-left text-[15px] leading-snug sm:line-clamp-1 tracking-[-0.01em] after:absolute after:inset-0">{p.name}</button>
        {note && <p className="truncate text-[13px] text-subtle sm:max-w-[45%] sm:shrink-0">{note}</p>}
      </div>
      <div className="flex shrink-0 flex-col-reverse items-end gap-0.5 sm:flex-row sm:items-center sm:gap-4">
        {p.is_kit || selecting ? <span className={stockStyle}>{label}</span> : (
          <button type="button" aria-label={`Mudar estoque de ${p.name}: ${label}`} title="Mudar estoque" onClick={onStock}
            className={cx('relative z-10 decoration-dotted underline-offset-4 before:absolute before:-inset-x-3 before:-inset-y-2 hover:text-accent hover:underline', stockStyle)}>{label}</button>
        )}
        <span className="text-[15px] font-medium tabular-nums sm:w-28 sm:text-right">{money(p.price)}</span>
      </div>
    </li>
  )
}
