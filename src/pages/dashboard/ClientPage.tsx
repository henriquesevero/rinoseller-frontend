import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Copy, Eraser, FileDown, HandCoins, IdCard, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, ReceiptText, StickyNote, Trash2, Users, Wallet, type LucideIcon } from 'lucide-react'
import { clearClientOrders, clearClientPaymentHistory, clearClientQuotes, deleteClient } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Badge, Button, Card, cx, Empty, IconButton, Initial, List, LoadError, Loading, MoreMenu, Page, Row, Section, Tabs, useMoney } from '../../components/ui'
import { ClientForm } from '../../features/ClientForm'
import { DebtSheet, PaymentSheet } from '../../features/PaymentSheet'
import { SaleSheet } from '../../features/SaleDetail'
import { useSaleActions } from '../../features/useSaleActions'
import { isPaymentDue, lastPurchaseOf, ordersOf, purchasesOf } from '../../lib/finance'
import { date, dayLabel, maskCpfCnpj, maskPhone, plural, whatsappUrl } from '../../lib/format'
import { byNewest, isOpen, nextPaymentDay, saleCode, sum } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import type { Client, Quote } from '../../types'
import { exportClientReportPDF } from '../../utils/clientDocument'
import { SaleRow } from './SalesPage'

type Tab = 'sales' | 'payments' | 'data'
const PAGE = 10
type Open = 'edit' | 'pay' | 'debt' | null

export function ClientPage({ id }: { id: string }) {
  const { rows, loading, failed } = useCollection('clients')
  const client = rows.find(c => c.id === id)
  return client ? <ClientDetail key={id} client={client} /> : (
    <Page title="Cliente" back="/dashboard/clientes" narrow>
      {failed ? <LoadError onRetry={() => refresh('clients')} /> : loading ? <Loading /> : <Empty icon={Users} title="Cliente não encontrado" />}
    </Page>
  )
}

/** `split`: ficha ao lado da lista, no PC. */
export function ClientDetail({ client, split }: { client: Client; split?: boolean }) {
  const navigate = useNavigate()
  const money = useMoney()
  const { confirm, run, toast } = useFeedback()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>('sales')
  const [saleId, setSaleId] = useState<string | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const saleActions = useSaleActions()
  const [open, setOpen] = useState<Open>(params.get('receber') ? 'pay' : null)
  const { rows: allQuotes, loading: loadingQuotes } = useCollection('quotes')
  const { rows: allPayments } = useCollection('payments')
  const { rows: allOrders } = useCollection('orders')

  const quotes = byNewest(allQuotes.filter(q => q.client_id === client.id))
  const payments = byNewest(allPayments.filter(p => p.client_id === client.id))
  const orders = byNewest(ordersOf(client, allOrders))
  const nextDay = nextPaymentDay(client, allPayments)
  const overLimit = client.debt_limit > 0 && client.debt >= client.debt_limit

  const close = () => { setOpen(null); if (params.get('receber')) setParams(p => { p.delete('receber'); return p }, { replace: true }) }

  const clear = async (what: string, action: () => Promise<unknown>, collection: 'quotes' | 'payments' | 'orders') => {
    const ok = await confirm({ title: `Apagar ${what}?`, message: `Todos os registros de ${what} de ${client.name} serão apagados e saem dos totais. Isso não pode ser desfeito.`, label: 'Apagar', danger: true })
    if (ok) await run(async () => { await action(); await refresh(collection) }, { busy: 'Apagando…', done: 'Histórico apagado', fail: 'Não foi possível apagar' })
  }
  const remove = async () => {
    const ok = await confirm({ title: 'Excluir cliente?', message: `${client.name} sai da sua lista${client.debt > 0 ? `, junto com a dívida de ${money(client.debt)}` : ''}.${payments.length > 0 ? ' Os pagamentos dele também saem do faturamento.' : ''} Isso não pode ser desfeito.`, label: 'Excluir', danger: true })
    if (ok && await run(async () => { await deleteClient(client.id); await refresh('clients', 'quotes', 'payments') }, { busy: 'Excluindo…', done: 'Cliente excluído', fail: 'Não foi possível excluir' })) {
      navigate('/dashboard/clientes', { replace: true })
    }
  }
  const copyAddress = () => navigator.clipboard.writeText(client.address).then(() => toast('Endereço copiado'), () => toast('Não foi possível copiar', true))

  const openWhatsapp = () => window.open(whatsappUrl(client.phone), '_blank', 'noopener')
  const running = quotes.filter(isOpen)
  const finished = quotes.filter(q => !isOpen(q))
  const last = lastPurchaseOf(client, allQuotes, allOrders)
  const sale = quotes.find(q => q.id === saleId)
  const missing = [
    !client.phone && 'WhatsApp', !client.address && 'endereço', !client.email && 'e-mail', !client.cpf_cnpj && 'CPF ou CNPJ',
  ].filter(Boolean)
  const hasData = missing.length < 4 || client.payment_cycle_days > 0 || !!client.notes
  const saleRow = (q: Quote) => <SaleRow key={q.id} quote={q} hideClient onClick={() => (split ? setSaleId(q.id) : navigate(`/dashboard/vendas/${q.id}`))} />
  const contact = (
    <Section title="Dados" right={<Button variant="secondary" small icon={Pencil} onClick={() => setOpen('edit')}>Editar</Button>}>
      {hasData && <Card className="divide-y divide-line">
        <Data icon={Phone} label="WhatsApp" value={maskPhone(client.phone)} actions={<IconButton icon={MessageCircle} label="Conversar no WhatsApp" className="!text-accent" onClick={openWhatsapp} />} />
        <Data icon={MapPin} label="Endereço" value={client.address} actions={
          <>
            <IconButton icon={Copy} label="Copiar endereço" onClick={copyAddress} />
            <IconButton icon={MapPin} label="Abrir no mapa" onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(client.address)}`, '_blank', 'noopener')} />
          </>
        } />
        <Data icon={Mail} label="E-mail" value={client.email} actions={<IconButton icon={Mail} label="Escrever e-mail" onClick={() => { window.location.href = `mailto:${client.email}` }} />} />
        <Data icon={IdCard} label="CPF ou CNPJ" value={maskCpfCnpj(client.cpf_cnpj)} />
        <Data icon={Wallet} label="Pagamento combinado" value={client.payment_cycle_days > 0 ? `A cada ${plural(client.payment_cycle_days, 'dia', 'dias')}${client.payment_cycle_amount > 0 ? `, ${money(client.payment_cycle_amount)}` : ''}` : ''} />
        <Data icon={StickyNote} label="Observações" value={client.notes} />
      </Card>}
      {missing.length > 0 && <p className="px-1 text-[13px] text-subtle">Não informado: {missing.join(', ')}.</p>}
      <p className="px-1 text-[13px] text-subtle">Cliente desde {date(client.created_at)}</p>
    </Section>
  )

  const menu = (
    <MoreMenu items={[
      { label: 'Editar cliente', icon: Pencil, onClick: () => setOpen('edit') },
      { label: 'Lançar dívida', icon: Wallet, onClick: () => setOpen('debt') },
      { label: 'Relatório em PDF', icon: FileDown, onClick: () => void run(async () => exportClientReportPDF(client, orders, quotes, payments), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' }) },
      payments.length > 0 && { label: 'Apagar pagamentos', icon: Eraser, danger: true, onClick: () => void clear('pagamentos', () => clearClientPaymentHistory(client.id), 'payments') },
      quotes.length > 0 && { label: 'Apagar vendas', icon: Eraser, danger: true, onClick: () => void clear('vendas', () => clearClientQuotes(client.id), 'quotes') },
      orders.length > 0 && { label: 'Apagar pedidos do catálogo antigo', icon: Eraser, danger: true, onClick: () => void clear('pedidos do catálogo antigo', () => clearClientOrders(client.id), 'orders') },
      { label: 'Excluir cliente', detail: quotes.length > 0 ? 'Apague as vendas deste cliente antes' : undefined, disabled: quotes.length > 0, icon: Trash2, danger: true, onClick: () => void remove() },
    ]} />
  )
  const status = overLimit ? <Badge tone="danger">Limite atingido</Badge> : isPaymentDue(client, allPayments) ? <Badge tone="danger">Cobrar</Badge> : null
  const facts = [
    { label: 'Última compra', value: last ? date(last) : loadingQuotes ? '…' : 'Nenhuma' },
    { label: 'Já comprou', value: money(purchasesOf(client, allQuotes, allOrders)) },
    nextDay && client.debt > 0
      ? { label: 'Próximo pagamento', value: dayLabel(nextDay), detail: client.payment_cycle_amount > 0 ? money(client.payment_cycle_amount) : undefined }
      : split && { label: 'Cliente desde', value: date(client.created_at) },
  ].filter(f => !!f)

  const content = (
    <>
      <Card>
        <div className={cx('p-5', split && 'flex flex-wrap items-center justify-between gap-x-6 gap-y-4')}>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm text-subtle">{client.debt > 0 ? 'Deve' : 'Situação'}</p>
              {status}
            </div>
            <p className="mt-0.5 text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums">{client.debt > 0 ? money(client.debt) : 'Em dia'}</p>
          </div>
          <div className={split ? 'flex gap-2' : 'mt-4 grid grid-cols-2 gap-2'}>
            <Button icon={HandCoins} variant={client.debt > 0 ? 'primary' : 'secondary'} onClick={() => setOpen('pay')}>Receber</Button>
            <Button icon={Plus} variant={client.debt > 0 ? 'secondary' : 'primary'} disabled={overLimit} onClick={() => navigate(`/dashboard/vendas/nova?cliente=${client.id}`)}>Nova venda</Button>
          </div>
          {client.debt_limit > 0 && (
            <div className={split ? 'w-full' : 'mt-4'}>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div className={cx('h-full rounded-full', overLimit ? 'bg-danger' : 'bg-accent')} style={{ width: `${Math.min(Math.max(client.debt, 0) / client.debt_limit, 1) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-[13px] text-subtle">{overLimit ? `Limite de ${money(client.debt_limit)}` : `Ainda pode comprar ${money(client.debt_limit - Math.max(client.debt, 0))} do limite de ${money(client.debt_limit)}`}</p>
            </div>
          )}
        </div>
        <dl className={cx('border-t border-line', split ? 'grid grid-cols-3 divide-x divide-line' : 'divide-y divide-line')}>
          {facts.map(f => (
            <div key={f.label} className={split ? 'min-w-0 px-4 py-3.5 xl:px-5' : 'flex items-center justify-between gap-3 px-5 py-3'}>
              <dt className={cx('text-subtle', split ? 'truncate text-[13px]' : 'text-[15px]')}>{f.label}</dt>
              <dd className={cx('text-[15px] font-medium tabular-nums', !split && 'text-right')}>
                {f.value}{f.detail && <span className={cx('whitespace-nowrap font-normal text-subtle', split ? 'block text-[13px] xl:ml-1.5 xl:inline xl:text-[15px]' : 'ml-1.5')}>{f.detail}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      {!split && client.phone && <Button icon={MessageCircle} variant="secondary" className="w-full" onClick={openWhatsapp}>WhatsApp</Button>}

      <Tabs value={tab} onChange={setTab} options={[
        { value: 'sales', label: 'Vendas', count: quotes.length },
        { value: 'payments', label: 'Pagamentos', count: payments.length },
        { value: 'data', label: 'Dados' },
      ]} />

      {tab === 'sales' && (
        <>
          {quotes.length === 0 ? <Empty icon={ReceiptText} title="Nenhuma venda para este cliente" /> : (
            <>
              {running.length > 0 && <Section title="Em andamento"><List>{running.map(saleRow)}</List></Section>}
              {finished.length > 0 && (
                <Section title={running.length > 0 ? 'Finalizadas' : undefined}>
                  <List>{finished.slice(0, limit).map(saleRow)}</List>
                  {finished.length > limit && <Button variant="secondary" className="w-full" onClick={() => setLimit(l => l + PAGE)}>Mostrar mais</Button>}
                </Section>
              )}
            </>
          )}
          {orders.length > 0 && (
            <Section title="Pedidos do catálogo antigo">
              <List>{orders.map(o => <Row key={o.id} title={`${date(o.created_at)} · Pedido ${saleCode(o)}`} detail={<>{plural(sum(o.items.map(i => i.quantity)), 'item', 'itens')} <span className="text-xs opacity-75">· {o.items.map(i => i.product_name).join(', ')}</span></>} value={money(o.total)} />)}</List>
            </Section>
          )}
        </>
      )}

      {tab === 'payments' && (payments.length === 0 ? <Empty icon={HandCoins} title="Nenhum pagamento registrado" /> : (
        <Section title="Recebido" right={<span className="text-[15px] font-medium tabular-nums">{money(sum(payments.map(p => p.amount)))}</span>}>
          <List>{payments.map(p => <Row key={p.id} title={date(p.created_at)} detail={[p.notes, !p.count_as_revenue && 'fora do faturamento'].filter(Boolean).join(' · ') || undefined} value={money(p.amount)} valueTone="success" />)}</List>
        </Section>
      ))}

      {tab === 'data' && contact}

      {sale && <SaleSheet hideClient quote={sale} actions={saleActions} onClose={() => setSaleId(null)} onReceive={() => { setSaleId(null); setOpen('pay') }} />}
      {open === 'edit' && <ClientForm client={client} onClose={close} />}
      {open === 'pay' && <PaymentSheet client={client} onClose={close} />}
      {open === 'debt' && <DebtSheet client={client} onClose={close} />}
    </>
  )

  if (!split) return <Page title={client.name} back="/dashboard/clientes" actions={menu}>{content}</Page>
  return (
    <article aria-label={client.name} className="mx-auto w-full max-w-5xl space-y-5 px-6 pb-10 pt-6 xl:px-8">
      <header className="flex items-center gap-3">
        <Initial name={client.name} tone="accent" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[22px] font-medium leading-tight tracking-[-0.03em]" title={client.name}>{client.name}</h2>
          <p className="mt-0.5 truncate text-sm text-subtle">{[maskPhone(client.phone), client.email].filter(Boolean).join(' · ') || 'Sem contato cadastrado'}</p>
        </div>
        {client.phone && <><Button icon={MessageCircle} variant="secondary" className="hidden xl:inline-flex" onClick={openWhatsapp}>WhatsApp</Button>
          <IconButton icon={MessageCircle} label="WhatsApp" className="!text-accent xl:hidden" onClick={openWhatsapp} /></>}
        {menu}
      </header>
      {content}
    </article>
  )
}

function Data({ icon: Icon, label, value, actions }: { icon: LucideIcon; label: string; value: string; actions?: React.ReactNode }) {
  if (!value) return null
  return (
    <div className="flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-2">
      <Icon className="size-[18px] shrink-0 text-subtle" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-subtle">{label}</p>
        <p className="whitespace-pre-wrap break-words text-[15px]">{value}</p>
      </div>
      {actions}
    </div>
  )
}
