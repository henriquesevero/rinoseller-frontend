import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, Package, Plus, UserPlus, X } from 'lucide-react'
import { approveQuote, createQuote, updateCostPrice, updatePrice, updateQuote, updateStock } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Stepper } from '../../components/Stepper'
import { Button, Card, cx, Empty, Field, IconButton, Initial, List, LoadError, Loading, MoneyField, Options, Page, Row, SearchField, Section, Sheet, TextArea, useMoney } from '../../components/ui'
import { ClientForm } from '../../features/ClientForm'
import { ProductForm } from '../../features/ProductForm'
import { errorText, maskPhone, moneyInput, parseMoney, plural } from '../../lib/format'
import { availableStock, byName, GRADUAL, shortagesFor, stageOf, sum, type Shortage } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import type { Client, Product, Quote } from '../../types'
import { searchByText } from '../../utils/search'

interface Item { product_id: string; name: string; price: number; quantity: number }
interface StockQuestion { product: Product; quantity: number; shortages: Shortage[] }

const PAYMENTS = [
  { value: 'PIX', label: 'PIX' },
  { value: 'Dinheiro', label: 'Dinheiro' },
  { value: 'Cartão de Débito', label: 'Débito' },
  { value: 'Cartão de Crédito', label: 'Crédito' },
  { value: GRADUAL, label: 'Na conta do cliente' },
]
const STEPS = ['Cliente', 'Produtos', 'Pagamento']
const PAGE = 30

const isBlocked = (c: Client) => c.debt_limit > 0 && c.debt >= c.debt_limit

export function SaleFormPage() {
  const { id } = useParams()
  const quotes = useCollection('quotes')
  const clients = useCollection('clients')
  const products = useCollection('products')
  const quote = id ? quotes.rows.find(q => q.id === id) : undefined
  const loading = clients.loading || products.loading || quotes.loading

  if (clients.failed || products.failed || (id && quotes.failed)) {
    return <Page title="Venda" back="/dashboard/vendas" narrow><LoadError onRetry={() => refresh('quotes', 'clients', 'products')} /></Page>
  }
  if (loading) return <Page title="Venda" back="/dashboard/vendas" narrow><Loading /></Page>
  if (id && !quote) return <Page title="Venda" back="/dashboard/vendas" narrow><Empty icon={Package} title="Venda não encontrada" /></Page>
  return <SaleForm key={id ?? 'new'} quote={quote} quotes={quotes.rows} clients={clients.rows} products={products.rows} />
}

function SaleForm({ quote, quotes, clients, products }: { quote?: Quote; quotes: Quote[]; clients: Client[]; products: Product[] }) {
  const navigate = useNavigate()
  const { confirm, toast } = useFeedback()
  const money = useMoney()
  const [params, setParams] = useSearchParams()

  const preset = params.get('cliente') ?? ''
  const [clientId, setClientId] = useState(quote?.client_id ?? (clients.some(c => c.id === preset && !isBlocked(c)) ? preset : ''))
  const [items, setItems] = useState<Item[]>(() => quote?.items.map(i => ({ product_id: i.product_id, name: i.product_name, price: i.unit_price, quantity: i.quantity })) ?? [])
  const [payment, setPayment] = useState(quote?.payment_type ?? '')
  const [installments, setInstallments] = useState(quote?.installments || 1)
  const [discountType, setDiscountType] = useState<'%' | 'R$'>(quote?.discount_type === 'R$' ? 'R$' : '%')
  const [discount, setDiscount] = useState(quote?.discount_value ? String(quote.discount_value).replace('.', ',') : '')
  const [notes, setNotes] = useState(quote?.notes ?? '')
  const [stockQuestion, setStockQuestion] = useState<StockQuestion | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [saving, setSaving] = useState<'' | 'draft' | 'sale'>('')
  const [touched, setTouched] = useState(false)

  const client = clients.find(c => c.id === clientId)
  const debtCharged = !!quote && quote.payment_type === GRADUAL && !!quote.invoiced_at
  const stockGone = !!quote && stageOf(quote) === 'done'
  const base = quote ? `/dashboard/vendas/${quote.id}` : '/dashboard/vendas'

  const wanted = Number(params.get('passo')) || (quote || clientId ? 2 : 1)
  const step = !clientId ? 1 : items.length === 0 ? Math.min(wanted, 2) : Math.min(Math.max(wanted, 1), 3)
  const goTo = (n: number) => {
    setParams({ passo: String(n) }, { replace: n < step })
    window.scrollTo(0, 0)
  }

  const productOf = (id: string) => products.find(p => p.id === id)
  // Em venda nova a API usa o preço atual do produto; na edição vale o preço combinado na venda.
  const priceOf = (i: Item) => (quote ? i.price : productOf(i.product_id)?.price ?? i.price)
  const subtotal = sum(items.map(i => priceOf(i) * i.quantity))
  const discountValue = parseMoney(discount)
  const discountAmount = discountType === '%' ? (discountValue <= 100 ? subtotal * discountValue / 100 : 0) : Math.min(discountValue, subtotal)
  const total = subtotal - discountAmount
  const count = sum(items.map(i => i.quantity))

  const dirty = touched && (!!quote || items.length > 0)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const leave = async () => {
    if (dirty && !await confirm({ title: 'Sair sem salvar?', message: 'O que você preencheu nesta venda será perdido.', label: 'Sair', danger: true })) return
    navigate(base, { replace: true })
  }

  const applyQuantity = (product: Pick<Product, 'id' | 'name' | 'price'>, quantity: number) => {
    setTouched(true)
    setItems(list => {
      if (quantity <= 0) return list.filter(i => i.product_id !== product.id)
      return list.some(i => i.product_id === product.id)
        ? list.map(i => (i.product_id === product.id ? { ...i, quantity } : i))
        : [...list, { product_id: product.id, name: product.name, price: product.price, quantity }]
    })
  }

  const setQuantity = (id: string, quantity: number) => {
    const product = productOf(id)
    const current = items.find(i => i.product_id === id)
    if (!product) {
      if (current) applyQuantity({ id, name: current.name, price: current.price }, quantity)
      return
    }
    const shortages = quantity > (current?.quantity ?? 0) && !stockGone ? shortagesFor(product, quantity, products) : []
    if (shortages.length > 0) setStockQuestion({ product, quantity, shortages })
    else applyQuantity(product, quantity)
  }

  const save = async (close: boolean) => {
    if (saving || !clientId || items.length === 0) return
    setSaving(close ? 'sale' : 'draft')
    const common = {
      client_id: clientId, notes: notes.trim(), payment_type: payment, installments: payment === 'Cartão de Crédito' ? installments : 1,
      discount_type: discountAmount > 0 ? discountType : undefined, discount_value: discountAmount > 0 ? discountValue : undefined,
    }
    try {
      let id = quote?.id
      if (quote) {
        await updateQuote(quote.id, { ...common, items: items.map(i => ({ product_id: i.product_id, quantity: i.quantity, unit_price: i.price })) })
        toast('Venda atualizada')
      } else {
        id = (await createQuote({ ...common, items: items.map(i => ({ product_id: i.product_id, quantity: i.quantity })) })).id
        if (close) {
          await approveQuote(id).then(() => toast('Venda criada'), () => toast('A venda foi salva como orçamento. Toque em aprovar para continuar.', true))
        } else toast('Orçamento salvo')
      }
      await refresh('quotes')
      navigate(`/dashboard/vendas/${id}`, { replace: true })
    } catch (e) {
      toast(errorText(e, 'Não foi possível salvar a venda'), true)
      setSaving('')
    }
  }

  const itemInEdit = items.find(i => i.product_id === editing)

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-40 pt-3 sm:px-6 lg:pt-8">
      <header className="mb-4 flex items-center gap-1">
        {step > 1
          ? <IconButton icon={ArrowLeft} label="Passo anterior" onClick={() => goTo(step - 1)} className="-ml-2" />
          : <IconButton icon={X} label="Fechar" onClick={leave} className="-ml-2" />}
        <h1 className="flex-1 text-xl font-medium tracking-[-0.03em]">{quote ? 'Editar venda' : 'Nova venda'}</h1>
        {step > 1 && <Button variant="ghost" small onClick={leave}>Sair</Button>}
      </header>

      <ol className="mb-5 grid grid-cols-3 gap-2">
        {STEPS.map((label, i) => {
          const n = i + 1
          const enabled = n === 1 || (!!clientId && (n === 2 || items.length > 0))
          return (
            <li key={label}>
              <button type="button" disabled={!enabled} aria-current={n === step ? 'step' : undefined} onClick={() => goTo(n)} className="w-full py-1 text-left">
                <span className={cx('block h-1 rounded-full', n <= step ? 'bg-accent' : 'bg-line')} />
                <span className={cx('mt-1.5 block text-xs', n === step ? 'font-semibold text-ink' : 'text-subtle')}>{label}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {step === 1 && (
        <ClientStep clients={clients} quotes={quotes} selected={clientId} locked={debtCharged}
          onPick={id => { setTouched(true); setClientId(id); goTo(2) }} />
      )}
      {step === 2 && (
        <ProductStep items={items} products={products} priceOf={priceOf} setQuantity={setQuantity} onEdit={setEditing} />
      )}
      {step === 3 && (
        <div className="space-y-5">
          {debtCharged && <Notice>Esta venda já virou dívida do cliente. Se o total mudar, ajuste a dívida na ficha do cliente.</Notice>}
          {stockGone && <Notice>Os produtos já foram entregues. Mudar as quantidades não altera o estoque.</Notice>}
          <Card className="space-y-4 p-5">
            <Options label="Como o cliente paga" value={payment} onChange={v => { setTouched(true); setPayment(v === payment ? '' : v) }}
              options={PAYMENTS.filter(p => !quote?.invoiced_at || (p.value === GRADUAL) === (quote.payment_type === GRADUAL))} />
            {payment === GRADUAL && <p className="text-sm text-subtle">O valor vira dívida do cliente e entra no faturamento conforme ele for pagando.</p>}
            {payment === 'Cartão de Crédito' && (
              <Options label="Parcelas" value={String(installments)} onChange={v => { setTouched(true); setInstallments(Number(v)) }}
                options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />
            )}
          </Card>
          <Card className="space-y-4 p-5">
            <div className="flex items-end gap-3">
              <MoneyField label="Desconto" value={discount} onValue={v => { setTouched(true); setDiscount(v) }} />
              <Options value={discountType} onChange={v => { setTouched(true); setDiscountType(v) }} options={[{ value: '%', label: '%' }, { value: 'R$', label: 'R$' }]} />
            </div>
            {discountType === '%' && discountValue > 100 && <p className="text-sm text-danger">O desconto não pode passar de 100%.</p>}
            <TextArea label="Observações" value={notes} onValue={v => { setTouched(true); setNotes(v) }} />
          </Card>
          <Card>
            <Row left={<Initial name={client?.name ?? quote?.client_name ?? ''} />} title={client?.name ?? quote?.client_name} detail={plural(count, 'item', 'itens')} />
            <dl className="space-y-1.5 border-t border-line px-4 py-3 text-sm">
              {items.map(i => (
                <div key={i.product_id} className="flex justify-between gap-3 text-muted">
                  <dt className="truncate">{i.quantity}× {i.name}</dt><dd className="tabular-nums">{money(priceOf(i) * i.quantity)}</dd>
                </div>
              ))}
              {discountAmount > 0 && <div className="flex justify-between text-success"><dt>Desconto</dt><dd className="tabular-nums">− {money(discountAmount)}</dd></div>}
            </dl>
          </Card>
        </div>
      )}

      {step > 1 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface lg:left-60">
          <div className="mx-auto max-w-2xl px-4 pt-3 sm:px-6 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="mb-2.5 flex items-baseline justify-between">
              <span className="text-sm text-subtle">{count ? plural(count, 'item', 'itens') : 'Nenhum produto'}</span>
              <span className="text-xl font-medium tracking-[-0.03em] tabular-nums">{money(total)}</span>
            </div>
            {step === 2 ? (
              <Button className="w-full" disabled={items.length === 0} onClick={() => goTo(3)}>Continuar</Button>
            ) : quote ? (
              <Button className="w-full" busy={!!saving} onClick={() => save(false)}>Salvar alterações</Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" busy={saving === 'draft'} disabled={!!saving} onClick={() => save(false)}>Só orçamento</Button>
                <Button className="flex-1" icon={Check} busy={saving === 'sale'} disabled={!!saving} onClick={() => save(true)}>Fechar venda</Button>
              </div>
            )}
          </div>
        </div>
      )}

      {stockQuestion && (
        <StockSheet question={stockQuestion} onClose={() => setStockQuestion(null)}
          onDone={() => { applyQuantity(stockQuestion.product, stockQuestion.quantity); setStockQuestion(null) }} />
      )}
      {itemInEdit && (
        <ItemSheet item={{ ...itemInEdit, price: priceOf(itemInEdit) }} product={productOf(itemInEdit.product_id)} onClose={() => setEditing(null)}
          onRemove={() => { setQuantity(itemInEdit.product_id, 0); setEditing(null) }}
          onSaved={(price, quantity) => {
            setTouched(true)
            setItems(list => list.map(i => (i.product_id === itemInEdit.product_id ? { ...i, price } : i)))
            setEditing(null)
            if (quantity !== itemInEdit.quantity) setQuantity(itemInEdit.product_id, quantity)
          }} />
      )}
    </div>
  )
}

const Notice = ({ children }: { children: string }) => <p className="rounded-2xl bg-warn/10 px-4 py-3 text-sm text-warn">{children}</p>

function ClientStep({ clients, quotes, selected, locked, onPick }: {
  clients: Client[]; quotes: Quote[]; selected: string; locked: boolean; onPick: (id: string) => void
}) {
  const money = useMoney()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const sorted = useMemo(() => {
    const last = new Map<string, number>()
    quotes.forEach(q => last.set(q.client_id, Math.max(last.get(q.client_id) ?? 0, Date.parse(q.created_at))))
    return byName(clients).sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0))
  }, [clients, quotes])

  if (locked) {
    return (
      <div className="space-y-4">
        <Notice>Esta venda já virou dívida do cliente, por isso não dá para trocar o cliente.</Notice>
        <Button className="w-full" onClick={() => onPick(selected)}>Continuar</Button>
      </div>
    )
  }
  const list = searchByText(sorted, search, c => c.name)
  return (
    <div className="space-y-3">
      <SearchField value={search} onChange={setSearch} placeholder="Buscar cliente" />
      <List>
        <Row left={<span className="flex size-10 items-center justify-center rounded-full bg-accent/10 text-accent"><UserPlus className="size-[18px]" /></span>}
          title={search.trim() ? `Cadastrar "${search.trim()}"` : 'Cadastrar cliente'} onClick={() => setCreating(true)} />
        {list.slice(0, limit).map(c => {
          const blocked = isBlocked(c) && c.id !== selected
          return (
            <Row key={c.id} left={<Initial name={c.name} tone={c.id === selected ? 'accent' : 'neutral'} />} title={c.name} dim={blocked}
              detail={blocked ? `Limite de dívida atingido (${money(c.debt)})` : c.debt > 0 ? `Deve ${money(c.debt)}` : maskPhone(c.phone) || undefined}
              onClick={blocked ? undefined : () => onPick(c.id)} below={c.id === selected ? <Check className="size-5 text-accent" /> : undefined} chevron={!blocked && c.id !== selected} />
          )
        })}
      </List>
      {list.length > limit && <Button variant="secondary" className="w-full" onClick={() => setLimit(l => l + PAGE)}>Mostrar mais</Button>}
      {creating && <ClientForm initialName={search.trim()} onClose={() => setCreating(false)} onSaved={c => onPick(c.id)} />}
    </div>
  )
}

function ProductStep({ items, products, priceOf, setQuantity, onEdit }: {
  items: Item[]; products: Product[]; priceOf: (i: Item) => number; setQuantity: (id: string, q: number) => void; onEdit: (id: string) => void
}) {
  const money = useMoney()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<string | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const sorted = useMemo(() => byName(products), [products])
  const searching = !!search.trim()
  const list = searching ? searchByText(sorted, search, p => p.name) : sorted.filter(p => !items.some(i => i.product_id === p.id))

  useEffect(() => {
    if (created && products.some(p => p.id === created)) {
      setCreated(null)
      setQuantity(created, 1)
    }
  }, [created, products, setQuantity])

  return (
    <div className="space-y-5">
      <SearchField value={search} onChange={v => { setSearch(v); setLimit(PAGE) }} placeholder="Buscar produto" />
      {!searching && items.length > 0 && (
        <Section title="Nesta venda">
          <Card>
            <div className="divide-y divide-line">
              {items.map(i => (
                <div key={i.product_id} className="flex items-center gap-2 py-2.5 pl-4 pr-3">
                  <button type="button" onClick={() => onEdit(i.product_id)} aria-label={`Editar ${i.name}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-1 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[15px] font-medium leading-snug">{i.name}</span>
                      <span className="mt-0.5 flex items-center gap-0.5 text-[13px] tabular-nums text-subtle">
                        {money(priceOf(i) * i.quantity)}{i.quantity > 1 && ` · ${money(priceOf(i))} cada`}<ChevronRight className="size-3.5" />
                      </span>
                    </span>
                  </button>
                  <Stepper label={i.name} value={i.quantity} onChange={q => setQuantity(i.product_id, q)} />
                </div>
              ))}
            </div>
          </Card>
        </Section>
      )}
      <Section title={searching ? undefined : items.length > 0 ? 'Adicionar mais' : 'Produtos'}>
        <List>
          <Row left={<span className="flex size-10 items-center justify-center rounded-full bg-accent/10 text-accent"><Plus className="size-[18px]" /></span>}
            title={searching ? `Cadastrar "${search.trim()}"` : 'Cadastrar produto'} onClick={() => setCreating(true)} />
          {list.slice(0, limit).map(p => {
            const inCart = items.find(i => i.product_id === p.id)
            const stock = availableStock(p, products)
            return (
              <div key={p.id} className="flex min-h-[64px] items-center gap-3 py-2.5 pl-4 pr-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[15px] font-medium leading-snug">{p.name}</p>
                  <p className="mt-0.5 text-[13px] tabular-nums text-subtle">
                    {money(p.price)} · <span className={stock <= 0 ? 'text-danger' : undefined}>{stock <= 0 ? 'sem estoque' : `${stock} em estoque`}</span>
                  </p>
                </div>
                {inCart
                  ? <Stepper label={p.name} value={inCart.quantity} onChange={q => setQuantity(p.id, q)} />
                  : <IconButton icon={Plus} label={`Adicionar ${p.name}`} className="bg-accent/10 text-accent hover:bg-accent/20" onClick={() => setQuantity(p.id, 1)} />}
              </div>
            )
          })}
        </List>
        {list.length > limit && <Button variant="secondary" className="w-full" onClick={() => setLimit(l => l + PAGE)}>Mostrar mais</Button>}
      </Section>
      {creating && <ProductForm initialName={search.trim()} onClose={() => setCreating(false)} onSaved={p => { setSearch(''); setCreated(p.id) }} />}
    </div>
  )
}

function StockSheet({ question, onClose, onDone }: { question: StockQuestion; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback()
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(question.shortages.map(s => [s.product.id, String(s.required)])))
  const [saving, setSaving] = useState(false)
  const valid = question.shortages.every(s => (parseInt(values[s.product.id], 10) || 0) >= s.required)

  const save = async () => {
    setSaving(true)
    try {
      for (const s of question.shortages) await updateStock(s.product.id, parseInt(values[s.product.id], 10))
      await refresh('products')
      onDone()
    } catch (e) {
      toast(errorText(e, 'Não foi possível atualizar o estoque'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title="Falta estoque" onClose={onClose} footer={
      <>
        <Button variant="secondary" className="flex-1" onClick={onClose}>Voltar</Button>
        <Button className="flex-1" busy={saving} disabled={!valid} onClick={save}>Atualizar estoque</Button>
      </>
    }>
      <p className="text-[15px] text-muted">
        Para vender {question.quantity} de {question.product.name}, informe quanto você tem hoje{question.product.is_kit ? ' de cada produto do kit' : ''}.
      </p>
      {question.shortages.map(s => (
        <Field key={s.product.id} label={s.product.name} inputMode="numeric" hint={`No sistema: ${s.product.stock_quantity}. Precisa de pelo menos ${s.required}.`}
          value={values[s.product.id]} onValue={v => setValues(all => ({ ...all, [s.product.id]: v.replace(/\D/g, '') }))} />
      ))}
    </Sheet>
  )
}

function ItemSheet({ item, product, onClose, onRemove, onSaved }: {
  item: Item; product?: Product; onClose: () => void; onRemove: () => void; onSaved: (price: number, quantity: number) => void
}) {
  const { toast } = useFeedback()
  const [price, setPrice] = useState(moneyInput(item.price))
  const [cost, setCost] = useState(moneyInput(product?.cost_price))
  const [quantity, setQuantity] = useState(String(item.quantity))
  const [saving, setSaving] = useState(false)
  const newPrice = parseMoney(price)
  const newCost = parseMoney(cost)
  const newQuantity = parseInt(quantity, 10) || 0

  const save = async () => {
    setSaving(true)
    try {
      const priceChanged = Math.abs(newPrice - item.price) > 0.001
      const costChanged = newCost > 0 && Math.abs(newCost - (product?.cost_price ?? 0)) > 0.001
      if (product && priceChanged) await updatePrice(product.id, newPrice)
      if (product && costChanged) await updateCostPrice(product.id, newCost)
      if (product && (priceChanged || costChanged)) await refresh('products')
      onSaved(newPrice, newQuantity)
    } catch (e) {
      toast(errorText(e, 'Não foi possível salvar o preço'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title={item.name} onClose={onClose} footer={
      <>
        <Button variant="secondary" className="text-danger" onClick={onRemove}>Remover</Button>
        <Button className="flex-1" busy={saving} disabled={newPrice <= 0 || newQuantity <= 0} onClick={save}>Salvar</Button>
      </>
    }>
      <Field label="Quantidade" inputMode="numeric" value={quantity} onValue={v => setQuantity(v.replace(/\D/g, ''))} />
      <div className="flex gap-3">
        <MoneyField label="Preço por unidade (R$)" value={price} onValue={setPrice} />
        {product && <MoneyField label="Custo (R$)" value={cost} onValue={setCost} />}
      </div>
      {product && <p className="!mt-2 text-[13px] text-subtle">O preço e o custo também mudam no cadastro do produto.</p>}
    </Sheet>
  )
}
