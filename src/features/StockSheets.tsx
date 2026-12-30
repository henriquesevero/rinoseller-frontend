import { useMemo, useState } from 'react'
import { getProducts, updateStock } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { Button, Card, cx, Empty, Field, Options, SearchField, Select, Sheet } from '../components/ui'
import { errorText, plural } from '../lib/format'
import { byName, LOW_STOCK, sum } from '../lib/sales'
import { refresh } from '../lib/store'
import type { Product } from '../types'
import { searchByText } from '../utils/search'
import { PackageOpen } from 'lucide-react'

const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6)

/** Soma sobre o estoque do servidor, que pode ter mudado por uma entrega feita em outro aparelho. */
async function addStock(entries: [string, number][]) {
  const current = new Map((await getProducts()).map(p => [p.id, p.stock_quantity]))
  const failed: string[] = []
  for (const [id, quantity] of entries) {
    const stock = current.get(id)
    try {
      if (stock === undefined) throw new Error()
      await updateStock(id, stock + quantity)
    } catch { failed.push(id) }
  }
  await refresh('products')
  return failed
}

export function StockSheet({ product, sold, onClose }: { product: Product; sold: number; onClose: () => void }) {
  const { toast } = useFeedback()
  const [mode, setMode] = useState<'add' | 'set'>('add')
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const quantity = parseInt(value, 10)
  const valid = mode === 'add' ? quantity > 0 : quantity >= 0
  const result = mode === 'add' ? product.stock_quantity + (quantity || 0) : quantity

  const save = async () => {
    if (!valid || saving) return
    setSaving(true)
    try {
      if (mode === 'add') { if ((await addStock([[product.id, quantity]])).length) throw new Error('Não foi possível mudar o estoque') }
      else { await updateStock(product.id, quantity); await refresh('products') }
      toast('Estoque atualizado')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível mudar o estoque'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title="Estoque" onClose={onClose} footer={<Button className="flex-1" onClick={save} busy={saving} disabled={!valid}>Salvar</Button>}>
      <div>
        <p className="text-[15px] font-medium">{product.name}</p>
        <p className="mt-0.5 text-[13px] text-subtle">{plural(product.stock_quantity, 'unidade', 'unidades')} hoje{sold > 0 && ` · ${plural(sold, 'vendida', 'vendidas')} em 30 dias`}</p>
      </div>
      <Options value={mode} onChange={v => { setMode(v); setValue('') }} options={[{ value: 'add', label: 'Chegou mais' }, { value: 'set', label: 'Corrigir total' }]} />
      <Field key={mode} label={mode === 'add' ? 'Quantas chegaram?' : 'Quantas existem agora?'} inputMode="numeric" placeholder="0" autoFocus value={value}
        onValue={v => setValue(onlyDigits(v))} onKeyDown={e => { if (e.key === 'Enter') void save() }} />
      {mode === 'add' && (
        <div className="flex gap-2">
          {[1, 6, 12, 24].map(n => <Button key={n} small variant="secondary" onClick={() => setValue(String((quantity || 0) + n))}>+{n}</Button>)}
        </div>
      )}
      {valid && <p className="text-[15px] text-muted">Fica com <span className="font-medium text-ink">{plural(result, 'unidade', 'unidades')}</span>.</p>}
    </Sheet>
  )
}

export function RestockSheet({ products, brands, initialBrand, onClose }: { products: Product[]; brands: string[]; initialBrand: string; onClose: () => void }) {
  const { toast, confirm } = useFeedback()
  const [brand, setBrand] = useState(initialBrand)
  const [search, setSearch] = useState('')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const entries = Object.entries(amounts).map(([id, v]): [string, number] => [id, parseInt(v, 10) || 0]).filter(([, n]) => n > 0)
  const total = sum(entries.map(([, n]) => n))
  const list = useMemo(() => {
    const rows = byName(products.filter(p => !p.is_kit && (!brand || p.brand?.trim() === brand)))
    return search.trim() ? searchByText(rows, search, p => `${p.name} ${p.code ?? ''} ${p.brand ?? ''}`) : rows
  }, [products, brand, search])

  const close = async () => {
    if (saving) return
    if (total === 0 || await confirm({ title: 'Descartar entrada?', message: 'As quantidades digitadas serão perdidas.', label: 'Descartar', danger: true })) onClose()
  }
  const save = async () => {
    setSaving(true)
    try {
      const failed = await addStock(entries)
      if (failed.length === 0) {
        toast(`Entrada de ${plural(total, 'unidade', 'unidades')} registrada`)
        onClose()
        return
      }
      setAmounts(Object.fromEntries(failed.map(id => [id, amounts[id]])))
      toast(`${plural(failed.length, 'produto não foi atualizado', 'produtos não foram atualizados')}. Tente de novo.`, true)
    } catch (e) {
      toast(errorText(e, 'Não foi possível registrar a entrada'), true)
    }
    setSaving(false)
  }

  return (
    <Sheet title="Chegou mercadoria" onClose={() => void close()}
      footer={<Button className="flex-1" onClick={save} busy={saving} disabled={total === 0}>{total ? `Dar entrada em ${plural(total, 'unidade', 'unidades')}` : 'Dar entrada'}</Button>}>
      <p className="text-[15px] text-muted">Digite quantas unidades chegaram de cada produto. Elas são somadas ao estoque.</p>
      {brands.length > 1 && (
        <Select label="Marca" value={brand} onValue={setBrand}>
          <option value="">Todas</option>
          {brands.map(b => <option key={b} value={b}>{b}</option>)}
        </Select>
      )}
      <SearchField value={search} onChange={setSearch} placeholder="Buscar produto" />
      {list.length === 0 ? <Empty icon={PackageOpen} title="Nenhum produto encontrado" /> : (
        <Card>
          <div className="divide-y divide-line">
            {list.slice(0, 80).map(p => {
              const added = parseInt(amounts[p.id], 10) || 0
              return (
                <label key={p.id} className="flex min-h-[60px] cursor-text items-center gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{p.name}</span>
                    <span className={cx('block text-[13px]', added ? 'text-accent' : p.stock_quantity <= LOW_STOCK ? 'text-warn' : 'text-subtle')}>
                      {added ? `${p.stock_quantity} → ${p.stock_quantity + added} em estoque` : `${p.stock_quantity} em estoque`}
                    </span>
                  </span>
                  <input type="text" inputMode="numeric" placeholder="0" aria-label={`Quantas chegaram de ${p.name}`} value={amounts[p.id] ?? ''} disabled={saving}
                    onChange={e => setAmounts(a => ({ ...a, [p.id]: onlyDigits(e.target.value) }))}
                    className={cx('h-11 w-20 shrink-0 rounded-xl border bg-alt text-center text-[15px] font-medium tabular-nums outline-none focus:border-accent', added ? 'border-accent' : 'border-line')} />
                </label>
              )
            })}
          </div>
        </Card>
      )}
      {list.length > 80 && <p className="text-center text-[13px] text-subtle">Use a busca para achar os outros {list.length - 80}.</p>}
    </Sheet>
  )
}
