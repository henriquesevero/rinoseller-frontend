import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FileDown, UserPlus, Users } from 'lucide-react'
import { useFeedback } from '../../components/Feedback'
import { Badge, Button, cx, Empty, Initial, List, LoadError, Loading, MoreMenu, Page, Row, SearchField, Tabs, useMoney } from '../../components/ui'
import { ClientForm } from '../../features/ClientForm'
import { isPaymentDue, lastPurchaseOf, purchasesOf } from '../../lib/finance'
import { date, digits, maskPhone, plural } from '../../lib/format'
import { byName, sum } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import { useIsDesktop } from '../../lib/useIsDesktop'
import type { Client } from '../../types'
import { exportClientsPDF } from '../../utils/clientDocument'
import { searchByText } from '../../utils/search'
import { ClientDetail, ClientPage } from './ClientPage'

type ClientSort = 'debt' | 'name' | 'last' | 'bought'
interface ClientRow { client: Client; bought: number; last: string | null; due: boolean }

type Filter = 'all' | 'debt' | 'due' | 'clear'
const FILTERS: Filter[] = ['debt', 'due', 'clear']
const SORTS: Record<ClientSort, (a: ClientRow, b: ClientRow) => number> = {
  name: () => 0,
  debt: (a, b) => Math.max(b.client.debt, 0) - Math.max(a.client.debt, 0),
  bought: (a, b) => b.bought - a.bought,
  last: (a, b) => Date.parse(b.last ?? '1970-01-01') - Date.parse(a.last ?? '1970-01-01'),
}
const FILTER_LABELS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' }, { value: 'debt', label: 'Devendo' }, { value: 'due', label: 'Cobrar' }, { value: 'clear', label: 'Em dia' },
]
const PAGE = 60

export function ClientsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const money = useMoney()
  const { run } = useFeedback()
  const [params, setParams] = useSearchParams()
  const view = params.get('ver')
  const filter: Filter = FILTERS.find(f => f === view) ?? 'all'
  const isDesktop = useIsDesktop()
  const [sort, setSort] = useState<ClientSort>('debt')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [creating, setCreating] = useState(false)
  const { rows: clients, loading, failed } = useCollection('clients')
  const { rows: payments } = useCollection('payments')
  const { rows: quotes, loading: loadingQuotes } = useCollection('quotes')
  const { rows: orders } = useCollection('orders')

  const debtors = clients.filter(c => c.debt > 0)
  const rows = useMemo<ClientRow[]>(() => byName(clients).map(client => ({
    client, bought: purchasesOf(client, quotes, orders), last: lastPurchaseOf(client, quotes, orders), due: isPaymentDue(client, payments),
  })), [clients, quotes, orders, payments])
  const list = useMemo(() => {
    const sorted = [...rows].sort(SORTS[sort])
    const text = search.trim()
    if (!text) return sorted.filter(r => filter === 'all' || (filter === 'due' ? r.due : (filter === 'debt') === r.client.debt > 0))
    const numbers = digits(text)
    const byPhone = numbers.length >= 4 ? sorted.filter(r => digits(r.client.phone).includes(numbers)) : []
    const byEmail = sorted.filter(r => r.client.email.toLowerCase().includes(text.toLowerCase()))
    return [...new Set([...searchByText(sorted, text, r => `${r.client.name} ${r.client.notes}`), ...byPhone, ...byEmail])]
  }, [rows, sort, filter, search])

  const open = (client: Client) => navigate({ pathname: `/dashboard/clientes/${client.id}`, search: filter === 'all' ? '' : `?ver=${filter}` })
  const pick = (v: Filter) => { setLimit(PAGE); setParams(v === 'all' ? {} : { ver: v }, { replace: true }) }
  const text = search.trim()
  const actions = (
    <>
      <MoreMenu items={[{ label: 'Exportar lista em PDF', icon: FileDown, disabled: clients.length === 0, onClick: () => void run(async () => exportClientsPDF(byName(clients)), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' }) }]} />
      <Button icon={UserPlus} onClick={() => setCreating(true)}>Novo</Button>
    </>
  )
  const form = creating && <ClientForm initialName={text} onClose={() => setCreating(false)} onSaved={open} />
  const empty = <Empty icon={Users} title={text ? 'Nenhum cliente encontrado' : 'Ninguém nesta lista'} />
  const debtTotal = !text && ['all', 'debt'].includes(filter) && debtors.length > 0 && (
    <p className="px-1 text-[15px] text-muted">{plural(debtors.length, 'cliente deve', 'clientes devem')} <span className="font-medium tabular-nums text-ink">{money(sum(debtors.map(c => c.debt)))}</span></p>
  )
  const more = list.length > limit && <Button variant="secondary" className="w-full" onClick={() => setLimit(l => l + PAGE)}>Mostrar mais</Button>
  const row = ({ client: c, last, due }: ClientRow) => ({
    left: <Initial name={c.name} />, title: c.name, detail: last ? `Comprou em ${date(last).replace(/\d\d(\d\d)$/, '$1')}` : maskPhone(c.phone) || c.notes || 'Ainda não comprou',
    value: c.debt > 0 ? money(c.debt) : undefined, below: due ? <Badge tone="danger">Cobrar</Badge> : undefined, onClick: () => open(c),
  })

  if (!isDesktop && id) return <ClientPage id={id} />

  if (!isDesktop || failed || loading || loadingQuotes || clients.length === 0) {
    return (
      <Page title="Clientes" actions={actions}>
        {failed ? <LoadError onRetry={() => refresh('clients')} /> : loading || loadingQuotes ? <Loading /> : clients.length === 0 ? (
          <Empty icon={Users} title="Nenhum cliente ainda" text="Basta o nome para começar. O resto pode ficar para depois." action={<Button icon={UserPlus} onClick={() => setCreating(true)}>Cadastrar cliente</Button>} />
        ) : (
          <>
            <SearchField value={search} onChange={setSearch} placeholder="Buscar por nome ou telefone" />
            {!text && (
              <Tabs value={filter} onChange={pick} options={[
                { value: 'all', label: 'Todos', count: clients.length },
                { value: 'debt', label: 'Devendo', count: debtors.length },
                { value: 'due', label: 'Cobrar', count: rows.filter(r => r.due).length },
                { value: 'clear', label: 'Em dia', count: clients.length - debtors.length },
              ]} />
            )}
            {debtTotal}
            {list.length === 0 ? empty : <List>{list.slice(0, limit).map(r => <Row key={r.client.id} {...row(r)} chevron />)}</List>}
            {more}
          </>
        )}
        {form}
      </Page>
    )
  }

  const listDebt = sum(list.map(r => Math.max(r.client.debt, 0)))
  const selected = id ? clients.find(c => c.id === id) : list[0]?.client
  return (
    <div className="flex h-dvh">
      <div className="flex w-[304px] shrink-0 flex-col border-r border-line xl:w-[380px]">
        <div className="space-y-3 border-b border-line px-4 pb-3 pt-6">
          <div className="flex items-center gap-1">
            <h1 className="flex-1 text-[26px] font-medium leading-tight tracking-[-0.04em]">Clientes</h1>
            {actions}
          </div>
          <SearchField value={search} onChange={v => { setLimit(PAGE); setSearch(v) }} placeholder="Buscar por nome ou telefone" />
          {!text && (
            <div className="grid grid-cols-4 gap-1 rounded-full border border-line p-1">
              {FILTER_LABELS.map(f => (
                <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => pick(f.value)}
                  className={cx('h-8 rounded-full text-[13px] font-medium transition-colors', filter === f.value ? 'bg-accent text-onaccent' : 'text-muted hover:bg-ink/5')}>{f.label}</button>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pl-1 text-[13px] text-subtle">
            <span className="whitespace-nowrap">{plural(list.length, 'cliente', 'clientes')}{!text && filter !== 'clear' && listDebt > 0 && <> · <span className="font-medium tabular-nums text-ink">{money(listDebt)}</span><span className="hidden xl:inline"> a receber</span></>}</span>
            <select aria-label="Ordenar clientes" value={sort} onChange={e => setSort(e.target.value as ClientSort)} className="h-8 cursor-pointer rounded-lg bg-transparent shrink-0 text-right font-medium text-accent">
              <option value="debt">Maior dívida</option>
              <option value="name">Nome</option>
              <option value="last">Última compra</option>
              <option value="bought">Mais comprou</option>
            </select>
          </div>
        </div>
        <nav aria-label="Lista de clientes" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {list.slice(0, limit).map(r => (
            <SplitRow key={r.client.id} active={r.client.id === selected?.id}><Row {...row(r)} /></SplitRow>
          ))}
          {list.length === 0 && <p className="px-4 py-10 text-center text-sm text-subtle">{text ? 'Nenhum cliente encontrado' : 'Ninguém nesta lista'}</p>}
          {more && <div className="p-2">{more}</div>}
        </nav>
      </div>
      <div key={selected?.id} className="min-w-0 flex-1 overflow-y-auto">
        {selected ? <ClientDetail split client={selected} /> : <div className="p-8"><Empty icon={Users} title={id ? 'Cliente não encontrado' : 'Escolha um cliente na lista'} /></div>}
      </div>
      {form}
    </div>
  )
}

function SplitRow({ active, children }: { active: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (active) ref.current?.scrollIntoView({ block: 'nearest' }) }, [active])
  return <div ref={ref} aria-current={active || undefined} className={cx('overflow-hidden rounded-2xl', active && 'bg-accent/10')}>{children}</div>
}
