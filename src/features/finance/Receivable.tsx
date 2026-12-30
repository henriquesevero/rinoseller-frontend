import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleCheck, HandCoins, MessageCircle, Receipt } from 'lucide-react'
import { Button, Card, Empty, IconBadge, Initial, List, Row, Section, useMoney } from '../../components/ui'
import { isPaymentDue } from '../../lib/finance'
import { brl, dayKey, dayLabel, plural, whatsappUrl } from '../../lib/format'
import { nextPaymentDay, stageOf, sum } from '../../lib/sales'
import type { Client, ClientPayment, Quote } from '../../types'
import { PaymentSheet } from '../PaymentSheet'

export const reminder = (c: Client) =>
  `Oi, ${c.name.trim().split(/\s+/)[0]}! Tudo bem? Passando para lembrar do valor em aberto de ${brl(c.debt)}. Quando fica bom para você acertar?`

export function Receivable({ clients, payments, quotes }: { clients: Client[]; payments: ClientPayment[]; quotes: Quote[] }) {
  const money = useMoney()
  const navigate = useNavigate()
  const [receiving, setReceiving] = useState<Client | null>(null)
  const debtors = clients.filter(c => c.debt > 0).map(client => ({ client, day: nextPaymentDay(client, payments), due: isPaymentDue(client, payments) }))
  const total = (rows: typeof debtors) => sum(rows.map(r => r.client.debt))
  const due = debtors.filter(r => r.due).sort((a, b) => a.day!.localeCompare(b.day!))
  const planned = debtors.filter(r => !r.due && r.day).sort((a, b) => a.day!.localeCompare(b.day!))
  const undated = debtors.filter(r => !r.day).sort((a, b) => b.client.debt - a.client.debt)
  const toInvoice = quotes.filter(q => stageOf(q) === 'invoice')
  const today = dayKey(new Date())

  const group = (title: string, rows: typeof debtors, danger?: boolean) => rows.length > 0 && (
    <Section title={title} right={<span className={danger ? 'text-sm font-medium tabular-nums text-danger' : 'text-sm tabular-nums text-subtle'}>{money(total(rows))}</span>}>
      <Card>
        <div className="divide-y divide-line">
          {rows.map(({ client: c, day }) => (
            <div key={c.id} className="sm:flex sm:items-center sm:pr-4">
              <div className="min-w-0 flex-1">
                <Row left={<Initial name={c.name} tone={danger ? 'danger' : 'neutral'} />} title={c.name}
                  detail={day ? `${day === today ? 'Combinado para hoje' : `Combinado para ${dayLabel(day)}`}${c.payment_cycle_amount > 0 ? ` · ${money(c.payment_cycle_amount)}` : ''}` : 'Sem data combinada'}
                  value={money(c.debt)} onClick={() => navigate(`/dashboard/clientes/${c.id}`)} />
              </div>
              <div className="flex gap-2 px-4 pb-3 sm:p-0">
                {c.phone && <Button small variant="secondary" icon={MessageCircle} className="flex-1" onClick={() => window.open(whatsappUrl(c.phone, reminder(c)), '_blank', 'noopener')}>Cobrar</Button>}
                <Button small icon={HandCoins} className="flex-1" onClick={() => setReceiving(c)}>Receber</Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </Section>
  )

  return (
    <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start xl:gap-6 xl:space-y-0">
      <div className="grid gap-4 md:grid-cols-2 xl:order-2 xl:grid-cols-1">
        <Card className="p-5">
          <p className="text-sm text-subtle">A receber de clientes</p>
          <p className="mt-1 text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums">{money(total(debtors))}</p>
          <p className="mt-1 text-sm text-subtle">{plural(debtors.length, 'cliente', 'clientes')}{due.length > 0 && <> · <span className="font-medium text-danger">{money(total(due))} para cobrar</span></>}</p>
        </Card>
        {toInvoice.length > 0 && (
          <List><Row left={<IconBadge icon={Receipt} tone="info" />} title={`${plural(toInvoice.length, 'venda', 'vendas')} a faturar`} detail={`Mais ${money(sum(toInvoice.map(q => q.total)))} para entrar`} chevron onClick={() => navigate('/dashboard/vendas?ver=invoice')} /></List>
        )}
      </div>
      <div className="space-y-5">
        {debtors.length === 0 && <Empty icon={CircleCheck} title="Ninguém está devendo" />}
        {group('Passou da data', due, true)}
        {group('Combinados', planned)}
        {group('Sem data combinada', undated)}
      </div>
      {receiving && <PaymentSheet client={receiving} onClose={() => setReceiving(null)} />}
    </div>
  )
}
