import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Ban, Check, ChevronDown, FileDown, Mail, MessageCircle, Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, Card, cx, Initial, List, MoreMenu, Row, Section, Sheet, useMoney } from '../components/ui'
import { date, plural } from '../lib/format'
import { documentKind, isGradual, paymentLabel, saleCode, STAGES, stageOf, sum } from '../lib/sales'
import type { Quote } from '../types'
import type { useSaleActions } from './useSaleActions'

type Actions = ReturnType<typeof useSaleActions>
const VISIBLE_ITEMS = 6

export const saleTitle = (quote: Quote) => `${documentKind(quote) === 'orcamento' ? 'Orçamento' : 'Pedido'} ${saleCode(quote)}`

function Progress({ quote }: { quote: Quote }) {
  const stage = stageOf(quote)
  const reached = { approve: 0, invoice: 1, deliver: 2, done: 3, cancelled: 0 }[stage]
  const steps = [
    { label: 'Aprovada', at: quote.approved_at },
    { label: 'Faturada', at: quote.invoiced_at },
    { label: 'Entregue', at: quote.delivered_at },
  ]
  return (
    <ol className="flex">
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex flex-1 flex-col items-center gap-1 text-center">
          {i > 0 && <span className={cx('absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2', i < reached ? 'bg-accent' : 'bg-line')} />}
          <span className={cx('relative z-10 flex size-6 items-center justify-center rounded-full',
            i < reached ? 'bg-accent text-onaccent' : cx('border-2 bg-surface', i === reached ? 'border-accent' : 'border-line'))}>
            {i < reached && <Check className="size-3.5" strokeWidth={3} />}
          </span>
          <span className={cx('text-xs', i <= reached ? 'font-medium text-ink' : 'text-subtle')}>{s.label}</span>
          <span className="h-4 text-[11px] text-subtle">{i < reached && s.at ? date(s.at) : ''}</span>
        </li>
      ))}
    </ol>
  )
}

function Items({ quote, showAll }: { quote: Quote; showAll?: boolean }) {
  const money = useMoney()
  const [open, setOpen] = useState(false)
  const collapsible = !showAll && quote.items.length > VISIBLE_ITEMS + 1
  const visible = collapsible && !open ? quote.items.slice(0, VISIBLE_ITEMS) : quote.items
  const subtotal = sum(quote.items.map(i => i.subtotal))
  const discount = subtotal - quote.total
  return (
    <Card>
      <div className="divide-y divide-line">
        {visible.map((i, n) => (
          <Row key={`${i.product_id}-${n}`} title={i.product_name} detail={`${i.quantity} × ${money(i.unit_price)}`} value={money(i.subtotal)} />
        ))}
      </div>
      {collapsible && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
          className="flex min-h-11 w-full items-center justify-center gap-1 border-t border-line text-sm font-medium text-accent hover:bg-ink/5">
          {open ? 'Mostrar menos' : `Mostrar mais ${plural(quote.items.length - VISIBLE_ITEMS, 'item', 'itens')}`}
          <ChevronDown className={cx('size-4 transition-transform', open && 'rotate-180')} />
        </button>
      )}
      {discount > 0.004 && (
        <dl className="space-y-1.5 border-t border-line px-4 py-3 text-sm">
          <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
          <div className="flex justify-between text-muted"><dt>Desconto</dt><dd className="tabular-nums">− {money(discount)}</dd></div>
          <div className="flex justify-between text-[15px] font-medium"><dt>Total</dt><dd className="tabular-nums">{money(quote.total)}</dd></div>
        </dl>
      )}
    </Card>
  )
}

export function SaleMenu({ quote, actions, onRemoved }: { quote: Quote; actions: Actions; onRemoved: () => void }) {
  const navigate = useNavigate()
  const client = actions.clientOf(quote)
  return (
    <MoreMenu items={[
      { label: 'Editar', icon: Pencil, onClick: () => navigate(`/dashboard/vendas/${quote.id}/editar`) },
      { label: 'Baixar PDF', icon: FileDown, onClick: () => void actions.pdf(quote) },
      { label: 'Enviar por e-mail', detail: client?.email || 'Cliente sem e-mail cadastrado', icon: Mail, disabled: !client?.email, onClick: () => void actions.email(quote) },
      stageOf(quote) === 'approve' && { label: 'Cancelar orçamento', icon: Ban, onClick: () => void actions.cancel(quote) },
      { label: 'Excluir', icon: Trash2, danger: true, onClick: async () => { if (await actions.remove(quote)) onRemoved() } },
    ]} />
  )
}

interface DetailProps { quote: Quote; actions: Actions; hideClient?: boolean; onReceive?: () => void }

export function SaleDetail({ quote, actions, showAll, hideClient, onReceive }: DetailProps & { showAll?: boolean }) {
  const navigate = useNavigate()
  const money = useMoney()
  const stage = stageOf(quote)
  const info = STAGES[stage]
  const client = actions.clientOf(quote)
  const canReceive = stage === 'done' && isGradual(quote) && !!client && client.debt > 0
  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0">
      <div className={cx('space-y-5 lg:sticky lg:order-2', showAll ? 'lg:top-0' : 'lg:top-8')}>
        <Card className="space-y-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums">{money(quote.total)}</p>
              <p className="mt-0.5 text-sm text-subtle">{date(quote.created_at)} · {paymentLabel(quote)}</p>
            </div>
            <Badge tone={info.tone}>{info.label}</Badge>
          </div>
          {stage !== 'cancelled' && <Progress quote={quote} />}
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            {info.next && <Button className="sm:flex-1 lg:flex-none" onClick={() => void actions.advance(quote)}>{info.next}</Button>}
            {canReceive && <Button className="sm:flex-1 lg:flex-none" onClick={onReceive ?? (() => navigate(`/dashboard/clientes/${client.id}?receber=1`))}>Receber pagamento</Button>}
            <Button variant="secondary" icon={MessageCircle} className="sm:flex-1 lg:flex-none" onClick={() => void actions.whatsapp(quote)}>Enviar no WhatsApp</Button>
          </div>
        </Card>
        {!hideClient && <List>
          <Row left={<Initial name={quote.client_name} />} title={quote.client_name}
            detail={client ? (client.debt > 0 ? `Deve ${money(client.debt)}` : 'Sem dívida') : 'Cliente excluído'}
            chevron={!!client} onClick={client ? () => navigate(`/dashboard/clientes/${client.id}`) : undefined} />
        </List>}
        {quote.notes && (
          <Section title="Observações"><Card className="whitespace-pre-wrap p-4 text-[15px] text-muted">{quote.notes}</Card></Section>
        )}
      </div>
      <Section title={`Produtos (${quote.items.length})`}><Items key={quote.id} quote={quote} showAll={showAll} /></Section>
    </div>
  )
}

export const SaleSheet = ({ onClose, ...detail }: DetailProps & { onClose: () => void }) => (
  <Sheet wide title={`${saleTitle(detail.quote)} · ${detail.quote.client_name}`} onClose={onClose}
    actions={<SaleMenu quote={detail.quote} actions={detail.actions} onRemoved={onClose} />}>
    <SaleDetail showAll {...detail} />
  </Sheet>
)
