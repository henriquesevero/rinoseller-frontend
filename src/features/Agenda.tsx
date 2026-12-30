import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, CircleCheck, ClipboardCheck, HandCoins, MessageCircle, Receipt, Truck, type LucideIcon } from 'lucide-react'
import { Button, Card, IconBadge, IconButton, Section, Tabs, useMoney, type Tone } from '../components/ui'
import { isPaymentDue, pendingExpenses } from '../lib/finance'
import { addDays, dayKey, dayLabel, dueDayKey, whatsappUrl } from '../lib/format'
import { nextPaymentDay, saleCode, stageOf, type Stage } from '../lib/sales'
import { useCollection } from '../lib/store'
import { useIsDesktop } from '../lib/useIsDesktop'
import type { Client, Quote } from '../types'
import { dueText, usePayExpense } from './finance/Payable'
import { reminder } from './finance/Receivable'
import { PaymentSheet } from './PaymentSheet'
import { SaleSheet } from './SaleDetail'
import { useSaleActions } from './useSaleActions'

type Kind = 'deliver' | 'invoice' | 'approve' | 'collect' | 'pay'
interface Task { key: string; kind: Kind; urgent: boolean; title: string; detail: string; phone?: string; client?: Client; open: () => void; act: () => void }

const KINDS: Record<Kind, { label: string; action: string; icon: LucideIcon; tone: Tone }> = {
  deliver: { label: 'Entregar', action: 'Entreguei', icon: Truck, tone: 'accent' },
  collect: { label: 'Cobrar', action: 'Receber', icon: HandCoins, tone: 'danger' },
  pay: { label: 'Pagar', action: 'Já paguei', icon: CalendarClock, tone: 'warn' },
  invoice: { label: 'Faturar', action: 'Faturar', icon: Receipt, tone: 'info' },
  approve: { label: 'Aprovar', action: 'Aprovar', icon: ClipboardCheck, tone: 'neutral' },
}
const ORDER = Object.keys(KINDS) as Kind[]
const PAGE = 7

export function Agenda() {
  const navigate = useNavigate()
  const money = useMoney()
  const isDesktop = useIsDesktop()
  const actions = useSaleActions()
  const pay = usePayExpense()
  const { rows: quotes } = useCollection('quotes')
  const { rows: clients } = useCollection('clients')
  const { rows: payments } = useCollection('payments')
  const { rows: expenses } = useCollection('expenses')
  const [kind, setKind] = useState<Kind | 'all'>('all')
  const [limit, setLimit] = useState(PAGE)
  const [saleId, setSaleId] = useState<string | null>(null)
  const [receiving, setReceiving] = useState<Client | null>(null)

  const today = dayKey(new Date())
  const week = dayKey(addDays(new Date(), 7))
  const openSale = (q: Quote) => (isDesktop ? setSaleId(q.id) : navigate(`/dashboard/vendas/${q.id}`))

  const tasks: Task[] = [
    ...pendingExpenses(expenses).filter(e => e.due_date && dueDayKey(e.due_date) <= week).map((e): Task => ({
      key: e.id, kind: 'pay', urgent: dueDayKey(e.due_date!) <= today, title: e.description, detail: `${money(e.amount)} · ${dueText(e)}`,
      open: () => navigate('/dashboard/financeiro?aba=pagar'), act: () => void pay(e),
    })),
    ...clients.filter(c => isPaymentDue(c, payments)).map((c): Task => ({
      key: c.id, kind: 'collect', urgent: true, title: c.name, detail: `Deve ${money(c.debt)} · combinado para ${dayLabel(nextPaymentDay(c, payments)!)}`, phone: c.phone, client: c,
      open: () => navigate(`/dashboard/clientes/${c.id}`), act: () => setReceiving(c),
    })),
    ...quotes.filter(q => ['deliver', 'invoice', 'approve'].includes(stageOf(q))).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).map((q): Task => ({
      key: q.id, kind: stageOf(q) as Extract<Stage, Kind>, urgent: false, title: q.client_name, detail: `${money(q.total)} · Pedido ${saleCode(q)}`,
      open: () => openSale(q), act: () => void actions.advance(q),
    })),
  ]
  const counts = useMemo(() => new Map(ORDER.map(k => [k, tasks.filter(t => t.kind === k).length])), [tasks])
  const current = kind !== 'all' && !counts.get(kind) ? 'all' : kind
  const list = tasks.filter(t => current === 'all' || t.kind === current).sort((a, b) => Number(b.urgent) - Number(a.urgent) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  const sale = quotes.find(q => q.id === saleId)

  return (
    <Section title="Para fazer">
      {tasks.length === 0 ? (
        <Card className="flex items-center gap-3 p-4">
          <IconBadge icon={CircleCheck} tone="success" />
          <div><p className="text-[15px] font-medium">Tudo em dia por aqui</p><p className="text-[13px] text-subtle">Vendas, cobranças e contas a pagar aparecem aqui quando precisarem de você.</p></div>
        </Card>
      ) : (
        <>
          <Tabs value={current} onChange={v => { setKind(v); setLimit(PAGE) }} options={[
            { value: 'all', label: 'Tudo', count: tasks.length }, ...ORDER.filter(k => counts.get(k)).map(k => ({ value: k, label: KINDS[k].label, count: counts.get(k) })),
          ]} />
          <Card>
            <div className="divide-y divide-line">
              {list.slice(0, limit).map(t => {
                const info = KINDS[t.kind]
                return (
                  <div key={`${t.kind}-${t.key}`} className="flex items-center pr-3">
                    <button type="button" onClick={t.open} className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 pr-2 text-left hover:bg-ink/5">
                      <IconBadge icon={info.icon} tone={t.kind === 'pay' && t.urgent ? 'danger' : info.tone} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium tracking-[-0.01em]"><span className="font-normal text-subtle">{info.label}</span> {t.title}</span>
                        <span className="mt-0.5 block truncate text-[13px] tabular-nums text-subtle">{t.detail}</span>
                      </span>
                    </button>
                    {t.phone && t.client && <IconButton icon={MessageCircle} label={`Cobrar ${t.title} no WhatsApp`} onClick={() => window.open(whatsappUrl(t.phone!, reminder(t.client!)), '_blank', 'noopener')} />}
                    <Button small variant="secondary" className="min-w-[5.5rem] !text-accent" aria-label={`${info.action}: ${t.title}`} onClick={t.act}>{info.action}</Button>
                  </div>
                )
              })}
            </div>
            {list.length > limit && <button type="button" onClick={() => setLimit(l => l + 20)} className="h-11 w-full border-t border-line text-sm font-medium text-accent hover:bg-ink/5">Mostrar mais {list.length - limit}</button>}
          </Card>
        </>
      )}
      {sale && <SaleSheet quote={sale} actions={actions} onClose={() => setSaleId(null)} />}
      {receiving && <PaymentSheet client={receiving} onClose={() => setReceiving(null)} />}
    </Section>
  )
}
