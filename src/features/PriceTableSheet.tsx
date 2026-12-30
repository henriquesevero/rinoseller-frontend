import { useState } from 'react'
import { Check, FileDown, Send } from 'lucide-react'
import { useFeedback } from '../components/Feedback'
import { Button, Card, cx, Sheet, Switch, useMoney } from '../components/ui'
import { plural } from '../lib/format'
import { availableStock, byName } from '../lib/sales'
import type { Product } from '../types'
import { downloadPriceTablePDF } from '../utils/priceTableDocument'

export interface PriceTable { name: string; products: Product[] }
export const NO_BRAND = 'Sem marca'
export const brandOf = (p: Product) => p.brand?.trim() || NO_BRAND

/** Nome que o cliente vê: "Sem marca" é organização interna e não aparece. */
export function tableName(brands: string[]) {
  const names = brands.filter(b => b !== NO_BRAND)
  if (names.length === 0) return 'Nossos produtos'
  if (names.length < brands.length) return `${names.join(', ')} e outros`
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0]
}

/** Mostra a tabela antes de enviar e deixa escolher marcas, esconder esgotados e tirar produtos. */
export function PriceTableSheet({ products, brands, initialBrands, onSend, onClose }: {
  products: Product[]; brands: string[]; initialBrands: string[]; onSend: (t: PriceTable) => void; onClose: () => void
}) {
  const money = useMoney()
  const { run } = useFeedback()
  const [picked, setPicked] = useState(initialBrands)
  const [inStock, setInStock] = useState(false)
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const everything = brands.length > 0 && picked.length === brands.length
  const choosing = initialBrands.length !== 1
  const rows = byName(products.filter(p => picked.includes(brandOf(p)) && (!inStock || availableStock(p, products) > 0)))
  const included = rows.filter(p => !removed.has(p.id))
  const table: PriceTable = { name: everything && picked.length > 1 ? 'Todos os produtos' : tableName(picked), products: included }

  const toggleProduct = (id: string) => setRemoved(prev => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })

  return (
    <Sheet title={choosing ? 'Montar tabela de preços' : `Tabela de preços: ${initialBrands[0]}`} onClose={onClose} footer={
      <>
        <Button variant="secondary" icon={FileDown} disabled={included.length === 0} onClick={() => void run(() => downloadPriceTablePDF(included, table.name), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' })}>Baixar</Button>
        <Button className="flex-1" icon={Send} disabled={included.length === 0} onClick={() => onSend(table)}>Enviar</Button>
      </>
    }>
      {choosing && brands.length > 1 && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[13px]">
            <span className="font-medium text-muted">Marcas</span>
            <button type="button" className="h-8 font-medium text-accent" onClick={() => setPicked(everything ? [] : brands)}>{everything ? 'Limpar' : 'Todas'}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {brands.map(b => {
              const on = picked.includes(b)
              return (
                <button key={b} type="button" aria-pressed={on} onClick={() => setPicked(p => (on ? p.filter(x => x !== b) : brands.filter(x => x === b || p.includes(x))))}
                  className={cx('h-9 rounded-full border px-3.5 text-sm font-medium transition-colors', on ? 'border-accent bg-accent text-onaccent' : 'border-line text-muted hover:bg-ink/5')}>{b}</button>
              )
            })}
          </div>
        </div>
      )}
      <Switch label="Só o que tem em estoque" detail="Deixa os esgotados de fora" checked={inStock} onChange={setInStock} />
      <div>
        <p className="mb-2 text-[13px] text-subtle">{plural(included.length, 'produto', 'produtos')} na tabela{rows.length > 0 && ' · toque para tirar ou pôr de volta'}</p>
        {rows.length > 0 && (
          <Card>
            <div className="divide-y divide-line">
              {rows.map(p => {
                const on = !removed.has(p.id)
                return (
                  <button key={p.id} type="button" aria-pressed={on} onClick={() => toggleProduct(p.id)} className={cx('flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-[15px] hover:bg-ink/5', !on && 'opacity-45')}>
                    <span className={cx('flex size-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent bg-accent text-onaccent' : 'border-line')}>{on && <Check className="size-3" strokeWidth={3} />}</span>
                    <span className={cx('min-w-0 flex-1 truncate', !on && 'line-through')}>{p.name}</span>
                    <span className="shrink-0 font-medium tabular-nums">{money(p.price)}</span>
                  </button>
                )
              })}
            </div>
          </Card>
        )}
      </div>
    </Sheet>
  )
}
