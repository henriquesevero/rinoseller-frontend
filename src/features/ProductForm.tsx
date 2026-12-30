import { useId, useRef, useState } from 'react'
import { Copy, Trash2 } from 'lucide-react'
import { createProduct, deleteProduct, updateProduct } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { Stepper } from '../components/Stepper'
import { Button, Field, IconButton, List, MoneyField, Row, SearchField, Sheet, Switch, useMoney } from '../components/ui'
import { errorText, moneyInput, parseMoney, plural } from '../lib/format'
import { nextProductCode, sum } from '../lib/sales'
import { refresh, useCollection } from '../lib/store'
import type { KitItem, Product } from '../types'
import { searchByText } from '../utils/search'

const uniqueSorted = (values: (string | undefined)[]) =>
  [...new Set(values.map(v => v?.trim()).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

export const brandsOf = (products: Product[]) => uniqueSorted(products.map(p => p.brand))
export const categoriesOf = (products: Product[]) => uniqueSorted(products.map(p => p.category))

export function ProductForm({ product, template, initialName = '', sold = 0, onClose, onSaved, onOpenProduct, onDuplicate }: {
  product?: Product; template?: Product; initialName?: string; sold?: number; onDuplicate?: (p: Product) => void; onClose: () => void; onSaved?: (p: Product) => void; onOpenProduct?: (p: Product) => void
}) {
  const { toast, confirm, run } = useFeedback()
  const money = useMoney()
  const { rows: products } = useCollection('products')
  const listId = useId()
  const nameField = useRef<HTMLDivElement>(null)
  const source = product ?? template
  const [name, setName] = useState(source?.name ?? initialName)
  const [brand, setBrand] = useState(source?.brand ?? '')
  const [category, setCategory] = useState(source?.category ?? '')
  const [price, setPrice] = useState(moneyInput(source?.price))
  const [priceTouched, setPriceTouched] = useState(!!template)
  const [cost, setCost] = useState(moneyInput(source?.cost_price))
  const [stock, setStock] = useState(product ? String(product.stock_quantity) : '')
  const [code, setCode] = useState(product?.code ?? nextProductCode(products))
  const [isKit, setIsKit] = useState(!!source?.is_kit)
  const [kit, setKit] = useState<KitItem[]>(source?.kit_items ?? [])
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)

  const changeKit = (items: KitItem[]) => {
    setKit(items)
    if (!priceTouched) setPrice(moneyInput(sum(items.map(i => (products.find(p => p.id === i.product_id)?.price ?? 0) * i.quantity))))
  }
  const found = search.trim()
    ? searchByText(products.filter(p => !p.is_kit && !kit.some(i => i.product_id === p.id)), search, p => p.name).slice(0, 6)
    : []
  const valid = !!name.trim() && parseMoney(price) > 0 && (!!product || !isKit || kit.length > 0)

  const save = async (another = false) => {
    if (!valid || saving) return
    setSaving(true)
    const data = {
      name: name.trim(), brand: brand.trim(), category: category.trim() || 'Outros', code: code.trim(),
      price: parseMoney(price), cost_price: parseMoney(cost), stock_quantity: isKit ? 0 : parseInt(stock, 10) || 0,
      is_kit: isKit, kit_items: isKit ? kit : undefined,
    }
    try {
      const saved = product ? await updateProduct(product.id, data) : await createProduct(data)
      await refresh('products')
      toast(product ? 'Produto atualizado' : 'Produto cadastrado')
      onSaved?.(saved)
      if (!another) return onClose()
      setName(''); setPrice(''); setCost(''); setStock(''); setKit([]); setPriceTouched(false); setSaving(false)
      setCode(String((parseInt(data.code, 10) || 0) + 1).padStart(3, '0'))
      nameField.current?.querySelector('input')?.focus()
    } catch (e) {
      toast(errorText(e, 'Não foi possível salvar o produto'), true)
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!product) return
    const ok = await confirm({ title: 'Excluir produto?', message: `"${product.name}" sai da sua lista. As vendas já feitas continuam guardadas.`, label: 'Excluir', danger: true })
    if (ok && await run(async () => { await deleteProduct(product.id); await refresh('products') }, { busy: 'Excluindo…', done: 'Produto excluído', fail: 'Não foi possível excluir' })) onClose()
  }

  const profit = parseMoney(price) - parseMoney(cost)

  return (
    <Sheet title={product ? (isKit ? 'Kit' : 'Produto') : 'Novo produto'} onClose={onClose}
      actions={product && onDuplicate && <IconButton icon={Copy} label="Duplicar produto" onClick={() => onDuplicate(product)} />}
      footer={
        <>
          {product && <Button variant="secondary" icon={Trash2} onClick={remove} className="text-danger">Excluir</Button>}
          {!product && !onSaved && <Button variant="secondary" onClick={() => void save(true)} disabled={!valid || saving}>Salvar e criar outro</Button>}
          <Button className="flex-1" onClick={() => void save()} busy={saving} disabled={!valid}>{product ? 'Salvar' : onSaved ? 'Cadastrar produto' : 'Cadastrar'}</Button>
        </>
      }>
      <div ref={nameField}><Field label="Nome" value={name} onValue={setName} autoFocus={!product} autoComplete="off" /></div>
      {sold > 0 && <p className="!mt-2 text-[13px] text-subtle">{plural(sold, 'unidade vendida', 'unidades vendidas')} nos últimos 30 dias</p>}
      <div className="flex gap-3">
        <Field label="Marca" list={`${listId}-b`} value={brand} onValue={setBrand} autoComplete="off" />
        <Field label="Categoria" list={`${listId}-c`} value={category} onValue={setCategory} autoComplete="off" />
      </div>
      {!product && <Switch label="É um kit" detail="Junta outros produtos em um preço só" checked={isKit} onChange={setIsKit} />}
      {isKit && (
        <div className="space-y-2.5">
          {!product && <SearchField value={search} onChange={setSearch} placeholder="Buscar produto para o kit" />}
          {found.length > 0 && (
            <List>
              {found.map(p => <Row key={p.id} title={p.name} value={money(p.price)} onClick={() => {
                changeKit([...kit, { product_id: p.id, product_name: p.name, quantity: 1 }])
                setSearch('')
              }} />)}
            </List>
          )}
          {kit.length > 0 && (
            <List>
              {kit.map(i => {
                const component = products.find(p => p.id === i.product_id)
                return (
                  <Row key={i.product_id} title={i.product_name} detail={`${component?.stock_quantity ?? 0} em estoque`}
                    onClick={product && component && onOpenProduct ? () => onOpenProduct(component) : undefined}
                    value={product ? `${i.quantity}×` : undefined}
                    below={!product && (
                      <Stepper label={i.product_name} value={i.quantity} onChange={q =>
                        changeKit(q === 0 ? kit.filter(x => x.product_id !== i.product_id) : kit.map(x => (x.product_id === i.product_id ? { ...x, quantity: q } : x)))} />
                    )} />
                )
              })}
            </List>
          )}
        </div>
      )}
      <div className="flex gap-3">
        <MoneyField label="Preço de venda (R$)" value={price} onValue={v => { setPrice(v); setPriceTouched(true) }} />
        <MoneyField label="Custo (R$)" value={cost} onValue={setCost} />
      </div>
      {parseMoney(cost) > 0 && parseMoney(price) > 0 && (
        <p className="!mt-2 text-[13px] text-subtle">
          Lucro por unidade: <span className={profit >= 0 ? 'font-medium text-success' : 'font-medium text-danger'}>{money(profit)}</span> ({Math.round((profit / parseMoney(price)) * 100)}% do preço)
        </p>
      )}
      {!isKit && <Field label="Quantidade em estoque" inputMode="numeric" placeholder="0" value={stock} onValue={v => setStock(v.replace(/\D/g, ''))} />}
      <Field label="Código" value={code} onValue={setCode} />
      <datalist id={`${listId}-b`}>{brandsOf(products).map(b => <option key={b} value={b} />)}</datalist>
      <datalist id={`${listId}-c`}>{categoriesOf(products).map(c => <option key={c} value={c} />)}</datalist>
    </Sheet>
  )
}
