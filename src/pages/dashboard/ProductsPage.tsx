import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileDown, FileUp, ListChecks, Package, PackagePlus, Percent, Plus, Trash2, X } from 'lucide-react'
import { deleteProduct } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Button, Card, cx, Empty, IconButton, LoadError, Loading, MoreMenu, Page, SearchField, Section, Tabs, useMoney } from '../../components/ui'
import { AdjustSheet } from '../../features/PriceAdjustSheet'
import { brandsOf, categoriesOf, ProductForm } from '../../features/ProductForm'
import { ImportSheet, readProductsFile, type NewProduct } from '../../features/ProductImport'
import { ProductRow } from '../../features/ProductRow'
import { RestockSheet, StockSheet } from '../../features/StockSheets'
import { plural } from '../../lib/format'
import { availableStock, byName, isLowStock, soldRecently, sum } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import type { Product } from '../../types'
import { exportProductsPDF } from '../../utils/productDocument'
import { searchByText } from '../../utils/search'

const SHORT = 10
const PAGE = 30
const NO_BRAND = 'Sem marca'

type View = 'all' | 'low' | 'out' | 'kit'
type Sort = 'brand' | 'name' | 'sold' | 'stock' | 'price'
type Editing = { product?: Product; template?: Product }
interface Item { product: Product; stock: number; sold: number; low: boolean }

const SORTS: { value: Sort; label: string }[] = [
  { value: 'sold', label: 'Mais vendidos' }, { value: 'name', label: 'Nome' }, { value: 'brand', label: 'Por marca' },
  { value: 'stock', label: 'Menor estoque' }, { value: 'price', label: 'Maior preço' },
]
const brandOf = (p: Product) => p.brand?.trim() || NO_BRAND
const categoryOf = (i: Item) => i.product.category?.trim() || ''
const COMPARE: Record<Sort, (a: Item, b: Item) => number> = {
  name: () => 0,
  brand: (a, b) => Number(brandOf(a.product) === NO_BRAND) - Number(brandOf(b.product) === NO_BRAND) || brandOf(a.product).localeCompare(brandOf(b.product), 'pt-BR'),
  sold: (a, b) => b.sold - a.sold,
  stock: (a, b) => a.stock - b.stock,
  price: (a, b) => b.product.price - a.product.price,
}

export function ProductsPage() {
  const money = useMoney()
  const { confirm, run, toast } = useFeedback()
  const [params, setParams] = useSearchParams()
  const view = (['low', 'out', 'kit'].find(v => v === params.get('ver')) ?? 'all') as View
  const [search, setSearch] = useState('')
  const [brand, setBrand] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<Sort>('sold')
  const [extra, setExtra] = useState(0)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [stocking, setStocking] = useState<Item | null>(null)
  const [restocking, setRestocking] = useState(false)
  const [adjusting, setAdjusting] = useState(false)
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [importRows, setImportRows] = useState<NewProduct[] | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const { rows: products, loading, failed } = useCollection('products')
  const { rows: quotes } = useCollection('quotes')

  const items = useMemo<Item[]>(() => {
    const sold = soldRecently(quotes, products)
    return byName(products).map(product => ({ product, stock: availableStock(product, products), sold: sold.get(product.id) ?? 0, low: isLowStock(product, products) }))
  }, [products, quotes])
  const inView = (i: Item, v: View) => v === 'all' || (v === 'low' ? i.low : v === 'out' ? i.stock <= 0 : !!i.product.is_kit)
  const text = search.trim()
  const limit = (text || brand || category || view !== 'all' ? PAGE : SHORT) + extra
  const list = useMemo(() => {
    const filtered = items.filter(i => inView(i, view) && (!brand || brandOf(i.product) === brand) && (!category || categoryOf(i) === category))
    return text ? searchByText(filtered, text, i => `${i.product.name} ${i.product.code ?? ''} ${i.product.brand ?? ''}`) : [...filtered].sort(COMPARE[sort])
  }, [items, view, brand, category, sort, text])

  const brands = brandsOf(products)
  const hasCategories = categoriesOf(products).length > 1
  const brandOptions = countBy(items.filter(i => !category || categoryOf(i) === category), i => brandOf(i.product))
  const categoryOptions = countBy(items.filter(i => !brand || brandOf(i.product) === brand), categoryOf)
  const kits = items.filter(i => i.product.is_kit).length
  const grouped = sort === 'brand' && !text && brands.length > 0
  const shelves = useMemo(() => {
    const groups = new Map<string, Item[]>()
    list.slice(0, limit).forEach(i => {
      const key = grouped ? brandOf(i.product) : ''
      groups.set(key, [...(groups.get(key) ?? []), i])
    })
    return [...groups]
  }, [list, limit, grouped])
  const units = sum(list.filter(i => !i.product.is_kit).map(i => i.product.stock_quantity))
  const worth = sum(list.filter(i => !i.product.is_kit).map(i => i.product.stock_quantity * i.product.price))
  const chosen = products.filter(p => selected?.has(p.id))
  const allChosen = list.length > 0 && list.every(i => selected?.has(i.product.id))
  const noteOf = (i: Item) => [i.product.is_kit && 'Kit', !grouped && !brand && i.product.brand?.trim(), sort === 'sold' && !text && i.sold > 0 && `${plural(i.sold, 'vendida', 'vendidas')} em 30 dias`].filter(Boolean).join(' · ')
  const exported = brand && brand !== NO_BRAND ? brand : ''

  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setExtra(0) }
  const toggle = (id: string) => setSelected(prev => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })

  const removeSelected = async () => {
    const ids = chosen.map(p => p.id)
    const ok = await confirm({ title: `Excluir ${plural(ids.length, 'produto', 'produtos')}?`, message: 'As vendas já feitas continuam guardadas. Isso não pode ser desfeito.', label: 'Excluir', danger: true })
    if (!ok) return
    const done = await run(async () => {
      let failures = 0
      for (const id of ids) await deleteProduct(id).catch(() => { failures++ })
      await refresh('products')
      if (failures) throw new Error(`${plural(failures, 'produto não foi excluído', 'produtos não foram excluídos')}`)
    }, { busy: 'Excluindo…', done: 'Produtos excluídos', fail: 'Não foi possível excluir' })
    if (done) setSelected(null)
  }

  const readFile = async (f: File | undefined) => {
    if (!f) return
    const rows = await readProductsFile(f, products)
    if (rows.length === 0) toast('O arquivo está vazio', true)
    else setImportRows(rows)
  }

  return (
    <Page desktopWidth="lg:max-w-5xl" title={selected ? `${chosen.length} ${chosen.length === 1 ? 'selecionado' : 'selecionados'}` : 'Produtos'} actions={
      selected ? <IconButton icon={X} label="Sair da seleção" onClick={() => setSelected(null)} /> : (
        <>
          <MoreMenu items={[
            { label: 'Chegou mercadoria', detail: 'Dê entrada no estoque de vários produtos', icon: PackagePlus, disabled: products.length === 0, onClick: () => setRestocking(true) },
            { label: 'Reajustar preços', detail: 'Todos os produtos ou por marca', icon: Percent, disabled: products.length === 0, onClick: () => setAdjusting(true) },
            { label: 'Selecionar vários', detail: 'Para reajustar ou excluir', icon: ListChecks, disabled: products.length === 0, onClick: () => setSelected(new Set()) },
            { label: 'Importar planilha', detail: 'Arquivo CSV', icon: FileUp, onClick: () => file.current?.click() },
            { label: 'Exportar em PDF', detail: exported || 'Todos os produtos', icon: FileDown, disabled: products.length === 0, onClick: () => void run(async () => exportProductsPDF(exported ? products.filter(p => p.brand?.trim() === exported) : products, exported || 'Total'), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' }) },
          ]} />
          {products.length > 0 && <Button variant="secondary" icon={PackagePlus} className="hidden lg:inline-flex" onClick={() => setRestocking(true)}>Chegou mercadoria</Button>}
          <Button icon={Plus} onClick={() => setEditing({})}>Novo</Button>
        </>
      )
    }>
      <input ref={file} type="file" accept=".csv,.txt" hidden onChange={e => { void readFile(e.target.files?.[0]); e.target.value = '' }} />
      {failed ? <LoadError onRetry={() => refresh('products')} /> : loading ? <Loading /> : products.length === 0 ? (
        <Empty icon={Package} title="Nenhum produto ainda" text="Cadastre um por um ou traga todos de uma planilha." action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button icon={Plus} onClick={() => setEditing({})}>Cadastrar</Button>
            <Button variant="secondary" icon={FileUp} onClick={() => file.current?.click()}>Importar</Button>
          </div>
        } />
      ) : (
        <div className="xl:flex xl:items-start xl:gap-8">
          {(brands.length > 1 || hasCategories) && (
            <aside className="scrollbar-hide sticky top-8 hidden max-h-[calc(100dvh-4rem)] w-52 shrink-0 space-y-5 overflow-y-auto xl:block">
              {brands.length > 1 && <Rail title="Marcas" value={brand} onChange={change(setBrand)} options={brandOptions} />}
              {hasCategories && <Rail title="Categorias" value={category} onChange={change(setCategory)} options={categoryOptions} />}
            </aside>
          )}
          <div className="min-w-0 flex-1 space-y-5">
            <div className="space-y-3">
              <SearchField value={search} onChange={change(setSearch)} placeholder="Buscar por nome, marca ou código" />
              <div className="space-y-3 xl:flex xl:items-center xl:justify-between xl:gap-3 xl:space-y-0">
              <Tabs value={view} onChange={v => { setExtra(0); setParams(v === 'all' ? {} : { ver: v }, { replace: true }) }} options={[
                { value: 'all', label: 'Todos', count: items.length },
                { value: 'low', label: 'Acabando', count: items.filter(i => i.low).length },
                { value: 'out', label: 'Esgotados', count: items.filter(i => i.stock <= 0).length },
                ...(kits ? [{ value: 'kit' as const, label: 'Kits', count: kits }] : []),
              ]} />
                <div className="flex gap-2">
                  {brands.length > 1 && <Pick label="Marca" value={brand} onChange={change(setBrand)} options={brandOptions.map(([b]) => ({ value: b, label: b }))} empty="Marca" className="xl:hidden" />}
                  {hasCategories && <Pick label="Categoria" value={category} onChange={change(setCategory)} options={categoryOptions.map(([c]) => ({ value: c, label: c }))} empty="Categoria" className="xl:hidden" />}
                  {!text && <Pick label="Ordenar produtos" value={sort} onChange={v => change(setSort)(v as Sort)} options={SORTS} />}
                </div>
              </div>
            </div>
            {list.length === 0 ? <Empty icon={Package} title={view === 'all' || text ? 'Nenhum produto encontrado' : view === 'kit' ? 'Nenhum kit nesta lista' : 'Nenhum produto em falta'} /> : shelves.map(([name, rows]) => (
              <Section key={name} title={name || undefined}>
                <Card>
                  <ul className="divide-y divide-line">
                    {rows.map(i => (
                      <ProductRow key={i.product.id} product={i.product} stock={i.stock} note={noteOf(i)} checked={selected ? selected.has(i.product.id) : undefined}
                        onOpen={() => (selected ? toggle(i.product.id) : setEditing({ product: i.product }))} onStock={() => setStocking(i)} />
                    ))}
                  </ul>
                </Card>
              </Section>
            ))}
            {list.length > limit && <Button variant="secondary" className="w-full" onClick={() => setExtra(e => e + PAGE)}>Mostrar mais ({list.length - limit})</Button>}
            {list.length > 0 && (
              <p className="text-center text-[13px] text-subtle">
                {plural(list.length, 'produto', 'produtos')} · {plural(units, 'unidade', 'unidades')} · <span className="tabular-nums">{money(worth)}</span> em estoque
              </p>
            )}
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-x-0 bottom-0 z-[45] border-t border-line bg-surface px-4 pt-3 lg:left-60 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-3xl gap-2">
            <Button variant="secondary" className="flex-1 !px-3" onClick={() => setSelected(allChosen ? new Set() : new Set(list.map(i => i.product.id)))}>{allChosen ? 'Limpar' : 'Todos'}</Button>
            <Button icon={Percent} className="flex-1 !px-3" disabled={chosen.length === 0} onClick={() => setAdjusting(true)}>Reajustar</Button>
            <Button variant="danger" icon={Trash2} className="flex-1 !px-3" disabled={chosen.length === 0} onClick={removeSelected}>Excluir</Button>
          </div>
        </div>
      )}
      {editing && (
        <ProductForm key={editing.product?.id ?? `new-${editing.template?.id ?? ''}`} product={editing.product} template={editing.template} initialName={editing.product ? '' : text}
          sold={items.find(i => i.product.id === editing.product?.id)?.sold}
          onClose={() => setEditing(null)} onOpenProduct={product => setEditing({ product })} onDuplicate={template => setEditing({ template })} />
      )}
      {stocking && <StockSheet product={stocking.product} sold={stocking.sold} onClose={() => setStocking(null)} />}
      {restocking && <RestockSheet products={products} brands={brands} initialBrand={exported} onClose={() => setRestocking(false)} />}
      {adjusting && <AdjustSheet products={products} brands={brands} initialBrand={exported} selection={selected ? chosen : undefined} onClose={() => setAdjusting(false)} onDone={() => { setAdjusting(false); setSelected(null) }} />}
      {importRows && <ImportSheet rows={importRows} onClose={() => setImportRows(null)} />}
    </Page>
  )
}

function countBy(items: Item[], key: (i: Item) => string): [string, number][] {
  const counts = new Map<string, number>()
  items.forEach(i => { const k = key(i); if (k) counts.set(k, (counts.get(k) ?? 0) + 1) })
  return [...counts].sort(([a], [b]) => Number(a === NO_BRAND) - Number(b === NO_BRAND) || a.localeCompare(b, 'pt-BR'))
}

const Rail = ({ title, value, onChange, options }: { title: string; value: string; onChange: (v: string) => void; options: [string, number][] }) => (
  <nav aria-label={title}>
    <h2 className="mb-1 px-3 text-[13px] font-medium text-subtle">{title}</h2>
    {options.map(([name, count]) => (
      <button key={name} type="button" aria-pressed={value === name} onClick={() => onChange(value === name ? '' : name)}
        className={cx('flex h-9 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium transition-colors', value === name ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-ink/5')}>
        <span className="min-w-0 flex-1 truncate" title={name}>{name}</span>
        {value === name ? <X className="size-4" /> : <span className="text-xs tabular-nums text-subtle">{count}</span>}
      </button>
    ))}
  </nav>
)

const Pick = ({ label, value, onChange, options, empty, className }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; empty?: string; className?: string
}) => (
  <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}
    className={cx('h-10 min-w-0 flex-1 cursor-pointer truncate rounded-full border bg-transparent pl-3 pr-1 text-sm font-medium outline-none focus:border-accent sm:max-w-44 sm:pr-2', empty && value ? 'border-accent text-accent' : 'border-line text-muted', className)}>
    {empty && <option value="">{empty}</option>}
    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
)
