import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, HandCoins, PackagePlus, Plus, Printer, Receipt, UserPlus, type LucideIcon } from 'lucide-react'
import { useFeedback } from '../../components/Feedback'
import { Badge, Button, Card, IconButton, List, LoadError, Loading, Page, Row, Section, Sheet, useMoney } from '../../components/ui'
import { useAuth } from '../../contexts/AuthContext'
import { useSettings } from '../../contexts/SettingsContext'
import { Agenda } from '../../features/Agenda'
import { ClientForm } from '../../features/ClientForm'
import { ExpenseForm } from '../../features/finance/Payable'
import { brandsOf } from '../../features/ProductForm'
import { RestockSheet, StockSheet } from '../../features/StockSheets'
import { ordersOf, purchasesOf } from '../../lib/finance'
import { addDays, dayKey, monthKey, plural } from '../../lib/format'
import { isLowStock, isSold, revenueEvents, soldRecently, stageOf, sum } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import type { Product } from '../../types'
import { printClientRanking } from '../../utils/rankingDocument'

type Ranking = 'buyers' | 'products' | 'debtors' | 'frequent' | 'leastBuyers' | 'leastProducts'
const RANKINGS: { value: Ranking; label: string }[] = [
  { value: 'buyers', label: 'Compram mais' },
  { value: 'products', label: 'Mais vendidos' },
  { value: 'debtors', label: 'Devem mais' },
  { value: 'frequent', label: 'Mais pedidos' },
  { value: 'leastBuyers', label: 'Compram menos' },
  { value: 'leastProducts', label: 'Menos vendidos' },
]

type Opened = 'client' | 'restock' | 'expense' | null

export function HomePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { hideValues, toggleHideValues } = useSettings()
  const money = useMoney()
  const quotes = useCollection('quotes')
  const clients = useCollection('clients')
  const products = useCollection('products')
  const payments = useCollection('payments')
  const expenses = useCollection('expenses')
  const orders = useCollection('orders')
  const [opened, setOpened] = useState<Opened>(null)
  const all = [quotes, clients, products, payments, expenses, orders]

  const events = useMemo(() => revenueEvents(quotes.rows, payments.rows, orders.rows), [quotes.rows, payments.rows, orders.rows])

  const now = new Date()
  const today = dayKey(now)
  const weekStart = dayKey(addDays(now, -((now.getDay() + 6) % 7)))
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const total = (match: (iso: string) => boolean) => sum(events.filter(e => match(e.date)).map(e => e.amount))
  const month = total(d => monthKey(d) === monthKey(now))
  const sameDaysBefore = total(d => monthKey(d) === monthKey(previous) && new Date(d).getDate() <= now.getDate())
  const previousName = previous.toLocaleDateString('pt-BR', { month: 'long' })
  const change = sameDaysBefore > 0 ? Math.round((month / sameDaysBefore - 1) * 100) : null

  const hour = now.getHours()
  const greeting = `${hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'}${user?.name ? `, ${user.name.trim().split(/\s+/)[0]}` : ''}`

  if (all.some(c => c.failed)) {
    return <Page title={greeting}><LoadError onRetry={() => refresh('quotes', 'clients', 'products', 'payments', 'expenses', 'orders')} /></Page>
  }

  const shortcuts: { label: string; icon: LucideIcon; onClick: () => void }[] = [
    { label: 'Receber', icon: HandCoins, onClick: () => navigate('/dashboard/financeiro?aba=receber') },
    { label: 'Novo cliente', icon: UserPlus, onClick: () => setOpened('client') },
    { label: 'Mercadoria', icon: PackagePlus, onClick: () => setOpened('restock') },
    { label: 'Novo gasto', icon: Receipt, onClick: () => setOpened('expense') },
  ]

  return (
    <Page title={greeting} desktopWidth="lg:max-w-6xl" actions={
      <>
        <IconButton icon={hideValues ? EyeOff : Eye} label={hideValues ? 'Mostrar valores' : 'Ocultar valores'} onClick={toggleHideValues} />
        <Button icon={Plus} onClick={() => navigate('/dashboard/vendas/nova')}>Nova venda</Button>
      </>
    }>
      {all.some(c => c.loading) ? <Loading /> : (
        <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
          <div className="min-w-0 space-y-6">
            <Card>
              <div className="bg-accent p-5 text-onaccent">
                <p className="text-sm">Faturamento de {now.toLocaleDateString('pt-BR', { month: 'long' })}</p>
                <p className="mt-1 text-[38px] font-medium leading-none tracking-[-0.045em] tabular-nums">{money(month)}</p>
                <p className="mt-2 min-h-5 text-sm">
                  {hideValues ? '' : change === null ? `Nada faturado em ${previousName} até este dia` : change === 0 ? `Igual a ${previousName} até este dia`
                    : `${Math.abs(change)}% ${change > 0 ? 'a mais' : 'a menos'} que ${previousName} até este dia`}
                </p>
              </div>
              <dl className="grid grid-cols-3 divide-x divide-line">
                {[['Hoje', total(d => dayKey(d) === today)], ['Esta semana', total(d => dayKey(d) >= weekStart && dayKey(d) <= today)], ['Este ano', total(d => dayKey(d).startsWith(today.slice(0, 4)))]].map(([label, v]) => (
                  <div key={label} className="min-w-0 px-3 py-3 sm:px-5">
                    <dt className="truncate text-[13px] text-subtle">{label}</dt>
                    <dd className="mt-0.5 truncate text-[15px] font-medium tracking-[-0.02em] tabular-nums xl:text-[17px]">{money(v as number)}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <div className="lg:hidden"><Shortcuts items={shortcuts} /></div>
            <Agenda />
          </div>
          <div className="min-w-0 space-y-6">
            <div className="hidden lg:block"><Shortcuts items={shortcuts} /></div>
            <LowStock />
            <Rankings />
          </div>
        </div>
      )}
      {opened === 'client' && <ClientForm onClose={() => setOpened(null)} onSaved={c => navigate(`/dashboard/clientes/${c.id}`)} />}
      {opened === 'restock' && <RestockSheet products={products.rows} brands={brandsOf(products.rows)} initialBrand="" onClose={() => setOpened(null)} />}
      {opened === 'expense' && <ExpenseForm initiallyPaid onClose={() => setOpened(null)} />}
    </Page>
  )
}

const Shortcuts = ({ items }: { items: { label: string; icon: LucideIcon; onClick: () => void }[] }) => (
  <nav aria-label="Atalhos" className="grid grid-cols-4 gap-2">
    {items.map(({ label, icon: Icon, onClick }) => (
      <button key={label} type="button" onClick={onClick} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-2 text-center text-xs font-medium text-muted hover:bg-ink/5">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent/10 text-accent"><Icon className="size-5" /></span>
        {label}
      </button>
    ))}
  </nav>
)

function LowStock() {
  const navigate = useNavigate()
  const { rows: products } = useCollection('products')
  const { rows: quotes } = useCollection('quotes')
  const [stocking, setStocking] = useState<Product | null>(null)
  const sold = useMemo(() => soldRecently(quotes, products), [quotes, products])
  const soldOf = (p: Product) => sold.get(p.id) ?? 0
  const low = products.filter(p => !p.is_kit && isLowStock(p, products)).sort((a, b) => soldOf(b) - soldOf(a) || a.stock_quantity - b.stock_quantity)
  if (low.length === 0) return null
  return (
    <Section title="Repor estoque" right={<Button variant="ghost" small onClick={() => navigate('/dashboard/produtos?ver=low')}>Ver {low.length > 4 ? `os ${low.length}` : 'produtos'}</Button>}>
      <List>
        {low.slice(0, 4).map(p => (
          <Row key={p.id} title={p.name} detail={soldOf(p) > 0 ? `${plural(soldOf(p), 'vendida', 'vendidas')} em 30 dias` : p.brand || p.category}
            below={<Badge tone={p.stock_quantity <= 0 ? 'danger' : 'warn'}>{p.stock_quantity <= 0 ? 'Esgotado' : `Restam ${p.stock_quantity}`}</Badge>} onClick={() => setStocking(p)} />
        ))}
      </List>
      {stocking && <StockSheet product={stocking} sold={soldOf(stocking)} onClose={() => setStocking(null)} />}
    </Section>
  )
}

function Rankings() {
  const { run } = useFeedback()
  const navigate = useNavigate()
  const money = useMoney()
  const { rows: quotes } = useCollection('quotes')
  const { rows: clients } = useCollection('clients')
  const { rows: orders } = useCollection('orders')
  const [kind, setKind] = useState<Ranking>('buyers')
  const [open, setOpen] = useState(false)

  const clientRows = useMemo(() => clients.map(c => ({
    id: c.id, name: c.name, debt: c.debt, revenue: purchasesOf(c, quotes, orders),
    orderCount: quotes.filter(q => q.client_id === c.id && (isSold(q) || stageOf(q) === 'invoice')).length + ordersOf(c, orders).length,
  })), [clients, quotes, orders])

  const productRows = useMemo(() => {
    const totals = new Map<string, { id: string; name: string; quantity: number }>()
    const add = (id: string, name: string, quantity: number) => {
      const row = totals.get(id) ?? { id, name, quantity: 0 }
      row.quantity += quantity
      totals.set(id, row)
    }
    quotes.filter(q => isSold(q) || stageOf(q) === 'invoice').forEach(q => q.items.forEach(i => add(i.product_id, i.product_name, i.quantity)))
    orders.forEach(o => o.items.forEach(i => add(i.product_id, i.product_name, i.quantity)))
    return [...totals.values()]
  }, [quotes, orders])

  const ranked = {
    buyers: () => clientRows.filter(c => c.revenue > 0).sort((a, b) => b.revenue - a.revenue),
    leastBuyers: () => clientRows.filter(c => c.revenue > 0).sort((a, b) => a.revenue - b.revenue),
    debtors: () => clientRows.filter(c => c.debt > 0).sort((a, b) => b.debt - a.debt),
    frequent: () => clientRows.filter(c => c.orderCount > 0).sort((a, b) => b.orderCount - a.orderCount),
  }
  const isProducts = kind === 'products' || kind === 'leastProducts'
  const clientList = isProducts ? [] : ranked[kind]()
  const rows = isProducts
    ? [...productRows].sort((a, b) => (kind === 'products' ? b.quantity - a.quantity : a.quantity - b.quantity)).map(p => ({ id: p.id, name: p.name, amount: p.quantity, value: plural(p.quantity, 'unidade', 'unidades') }))
    : clientList.map(c => ({ id: c.id, name: c.name, amount: kind === 'debtors' ? c.debt : kind === 'frequent' ? c.orderCount : c.revenue, value: kind === 'debtors' ? money(c.debt) : kind === 'frequent' ? plural(c.orderCount, 'pedido', 'pedidos') : money(c.revenue) }))
  const title = RANKINGS.find(r => r.value === kind)!.label

  const top = Math.max(...rows.map(r => r.amount), 1)
  const list = (max?: number) => (
    <Card>
      <ol className="divide-y divide-line">
        {rows.slice(0, max).map((r, i) => {
          const body = (
            <>
              <span className="flex items-baseline gap-2 text-[15px]">
                <span className="w-5 shrink-0 text-[13px] tabular-nums text-subtle">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
                <span className="shrink-0 text-sm tabular-nums text-muted">{r.value}</span>
              </span>
              <span className="ml-7 mt-1.5 block h-1 rounded-full bg-ink/5"><span className="block h-full rounded-full bg-accent" style={{ width: `${(r.amount / top) * 100}%` }} /></span>
            </>
          )
          return (
            <li key={r.id}>{isProducts ? <div className="px-4 py-3">{body}</div>
              : <button type="button" onClick={() => navigate(`/dashboard/clientes/${r.id}`)} className="w-full px-4 py-3 text-left hover:bg-ink/5">{body}</button>}</li>
          )
        })}
      </ol>
    </Card>
  )

  return (
    <Section title="Ranking" right={
      <select aria-label="Escolher ranking" value={kind} onChange={e => setKind(e.target.value as Ranking)} className="h-9 cursor-pointer rounded-lg bg-transparent text-right text-sm font-medium text-accent">
        {RANKINGS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    }>
      {rows.length === 0 ? <Card className="p-5 text-center text-sm text-subtle">Ainda não há dados para este ranking.</Card> : list(5)}
      {rows.length > 5 && <Button variant="secondary" small className="w-full" onClick={() => setOpen(true)}>Ver todos</Button>}
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}
          footer={isProducts ? undefined : <Button variant="secondary" icon={Printer} className="flex-1" onClick={() => void run(async () => printClientRanking(title, clientList), { busy: 'Preparando…', fail: 'Não foi possível imprimir' })}>Imprimir</Button>}>
          {list()}
        </Sheet>
      )}
    </Section>
  )
}
