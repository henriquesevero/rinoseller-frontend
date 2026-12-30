import { useState } from 'react'
import { updateCostPrice, updatePrice } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { Button, Field, List, Row, Select, Sheet, useMoney } from '../components/ui'
import { parseMoney, plural } from '../lib/format'
import { refresh } from '../lib/store'
import type { Product } from '../types'

const ALL = '*'

/** `selection`: reajusta só estes produtos, sem perguntar a marca. */
export function AdjustSheet({ products, brands, initialBrand, selection, onClose, onDone }: {
  products: Product[]; brands: string[]; initialBrand: string; selection?: Product[]; onClose: () => void; onDone: () => void
}) {
  const { toast } = useFeedback()
  const [brand, setBrand] = useState(initialBrand)
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const targets = selection ?? (brand === ALL ? products : products.filter(p => p.brand?.trim() === brand))
  const percent = (v: string) => parseMoney(v.replace('%', ''))
  const adjust = (value: number, by: number) => Math.round(value * (1 + by / 100) * 100) / 100
  const valid = targets.length > 0 && (percent(price) !== 0 || percent(cost) !== 0) && percent(price) > -100 && percent(cost) > -100
  const money = useMoney()

  const apply = async () => {
    let failures = 0
    for (const [i, p] of targets.entries()) {
      setProgress(i)
      try {
        if (percent(cost) !== 0 && p.cost_price > 0) await updateCostPrice(p.id, adjust(p.cost_price, percent(cost)))
        if (percent(price) !== 0) await updatePrice(p.id, adjust(p.price, percent(price)))
      } catch { failures++ }
    }
    await refresh('products')
    toast(failures ? `${plural(failures, 'produto não foi reajustado', 'produtos não foram reajustados')}` : 'Preços reajustados', failures > 0)
    onDone()
  }

  return (
    <Sheet title="Reajustar preços" onClose={progress === null ? onClose : () => undefined}
      footer={<Button className="flex-1" disabled={!valid} busy={progress !== null} onClick={apply}>{progress !== null ? `${progress + 1} de ${targets.length}` : targets.length ? `Reajustar ${plural(targets.length, 'produto', 'produtos')}` : 'Reajustar'}</Button>}>
      {selection ? <p className="text-[15px] text-muted">O reajuste vale para {plural(selection.length, 'produto selecionado', 'produtos selecionados')}.</p> : (
        <Select label="Quais produtos" value={brand} onValue={setBrand}>
          <option value="">Escolha</option>
          <option value={ALL}>Todos os produtos ({products.length})</option>
          {brands.map(b => <option key={b} value={b}>{b}</option>)}
        </Select>
      )}
      <div className="flex gap-3">
        <Field label="Preço de venda (%)" placeholder="Ex.: 10" value={price} onValue={v => setPrice(v.replace(/[^\d.,-]/g, ''))} />
        <Field label="Custo (%)" placeholder="Ex.: 8" value={cost} onValue={v => setCost(v.replace(/[^\d.,-]/g, ''))} />
      </div>
      <p className="text-[13px] text-subtle">Para diminuir, use o sinal de menos. Ex.: -5</p>
      {valid && percent(price) !== 0 && (
        <div className="space-y-2">
          <p className="text-[13px] font-medium text-muted">Como fica o preço de venda</p>
          <List>
            {targets.slice(0, 4).map(p => (
              <Row key={p.id} title={p.name} detail={`Hoje ${money(p.price)}`} value={money(adjust(p.price, percent(price)))} valueTone={percent(price) > 0 ? 'success' : 'warn'} />
            ))}
          </List>
          {targets.length > 4 && <p className="text-center text-[13px] text-subtle">e mais {targets.length - 4}</p>}
        </div>
      )}
    </Sheet>
  )
}
