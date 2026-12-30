import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, ReceiptText } from 'lucide-react'
import { Badge, Button, Empty, List, LoadError, Loading, Page, Row, SearchField, Section, Tabs, useMoney } from '../../components/ui'
import { SaleCard } from '../../features/SaleCard'
import { SaleSheet } from '../../features/SaleDetail'
import { useSaleActions } from '../../features/useSaleActions'
import { useIsDesktop } from '../../lib/useIsDesktop'
import { date, monthKey, monthLabel, plural, shortDate } from '../../lib/format'
import { byNewest, isOpen, saleCode, STAGES, stageOf, sum, type Stage } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import type { Quote } from '../../types'
import { searchByText } from '../../utils/search'

type Filter = 'open' | 'approve' | 'invoice' | 'deliver' | 'done' | 'all'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'open', label: 'Em aberto' },
  { value: 'approve', label: 'Aprovar' },
  { value: 'invoice', label: 'Faturar' },
  { value: 'deliver', label: 'Entregar' },
  { value: 'done', label: 'Concluídas' },
  { value: 'all', label: 'Todas' },
]
const matches = (q: Quote, f: Filter) => f === 'all' || (f === 'open' ? isOpen(q) : stageOf(q) === (f as Stage))
const PAGE = 60

export const SaleRow = ({ quote, onClick, hideClient }: { quote: Quote; onClick: () => void; hideClient?: boolean }) => {
  const money = useMoney()
  const stage = STAGES[stageOf(quote)]
  const items = plural(sum(quote.items.map(i => i.quantity)), 'item', 'itens')
  return (
    <Row onClick={onClick} dim={stageOf(quote) === 'cancelled'}
      title={hideClient ? `${date(quote.created_at)} · Pedido ${saleCode(quote)}` : quote.client_name}
      detail={hideClient
        ? <>{items} <span className="text-xs opacity-75">· {quote.items.map(i => i.product_name).join(', ')}</span></>
        : `${shortDate(quote.created_at)} · Pedido ${saleCode(quote)} · ${items}`}
      value={money(quote.total)} below={<Badge tone={stage.tone}>{stage.label}</Badge>} />
  )
}

export function SalesPage() {
  const navigate = useNavigate()
  const money = useMoney()
  const isDesktop = useIsDesktop()
  const actions = useSaleActions()
  const [params, setParams] = useSearchParams()
  const filter = (FILTERS.find(f => f.value === params.get('ver'))?.value ?? 'open') as Filter
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [openId, setOpenId] = useState<string | null>(null)
  const { rows: quotes, loading, failed } = useCollection('quotes')
  const opened = quotes.find(q => q.id === openId)

  const list = useMemo(
    () => {
      if (!search.trim()) return byNewest(quotes.filter(q => matches(q, filter)))
      const code = search.trim().replace(/^(#|(orc|ped)-)/i, '').toUpperCase()
      const byCode = code.length >= 3 ? quotes.filter(q => saleCode(q).includes(code)) : []
      return byNewest([...new Set([...byCode, ...searchByText(quotes, search, q => q.client_name)])])
    },
    [quotes, filter, search],
  )
  const months = useMemo(() => {
    const groups = new Map<string, Quote[]>()
    list.slice(0, limit).forEach(q => {
      const key = monthKey(q.created_at)
      groups.set(key, [...(groups.get(key) ?? []), q])
    })
    return [...groups]
  }, [list, limit])

  const newSale = <Button icon={Plus} onClick={() => navigate('/dashboard/vendas/nova')}>Nova venda</Button>

  return (
    <Page wide title="Vendas" actions={newSale}>
      {failed ? <LoadError onRetry={() => refresh('quotes')} /> : loading ? <Loading /> : (
        <>
          <div className="lg:max-w-md"><SearchField value={search} onChange={setSearch} placeholder="Buscar por cliente ou código" /></div>
          {!search.trim() && (
            <Tabs value={filter} onChange={v => { setLimit(PAGE); setParams({ ver: v }, { replace: true }) }}
              options={FILTERS.map(f => ({ ...f, count: ['done', 'all'].includes(f.value) ? undefined : quotes.filter(q => matches(q, f.value)).length }))} />
          )}
          {list.length === 0 ? (
            search.trim()
              ? <Empty icon={ReceiptText} title="Nenhuma venda encontrada" text="Confira o nome do cliente ou o código." />
              : quotes.length === 0
                ? <Empty icon={ReceiptText} title="Nenhuma venda ainda" text="Escolha o cliente, os produtos e pronto." action={newSale} />
                : <Empty icon={ReceiptText} title="Nada por aqui" text={filter === 'open' ? 'Todas as vendas foram concluídas.' : 'Nenhuma venda nesta situação.'} />
          ) : months.map(([key, rows]) => (
            <Section key={key} title={monthLabel(key)} right={
              <span className="text-[13px] tabular-nums text-subtle">{money(sum(list.filter(q => monthKey(q.created_at) === key && stageOf(q) !== 'cancelled').map(q => q.total)))}</span>
            }>
              {isDesktop ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
                  {rows.map(q => <SaleCard key={q.id} quote={q} actions={actions} onOpen={() => setOpenId(q.id)} />)}
                </div>
              ) : <List>{rows.map(q => <SaleRow key={q.id} quote={q} onClick={() => navigate(`/dashboard/vendas/${q.id}`)} />)}</List>}
            </Section>
          ))}
          {list.length > limit && <Button variant="secondary" className="w-full" onClick={() => setLimit(l => l + PAGE)}>Mostrar mais</Button>}
        </>
      )}
      {opened && <SaleSheet quote={opened} actions={actions} onClose={() => setOpenId(null)} />}
    </Page>
  )
}
