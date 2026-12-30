import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, FileDown } from 'lucide-react'
import { useFeedback } from '../../components/Feedback'
import { Button, Card, cx, IconBadge, List, Row, Section, useMoney } from '../../components/ui'
import { isPaymentDue, pendingExpenses, type Cash } from '../../lib/finance'
import { addDays, dayKey, dueDayKey, monthKey, monthLabel, plural } from '../../lib/format'
import { flowOf, inMonth, shiftMonth, type Entry } from '../../lib/ledger'
import { sum } from '../../lib/sales'
import type { Client, ClientPayment, Expense, Product } from '../../types'
import { exportStockValuationPDF } from '../../utils/productDocument'
import { FlowChart, MonthPicker } from './parts'

export type FinanceTab = 'resumo' | 'receber' | 'pagar' | 'extrato'

export function Overview({ cash, entries, clients, payments, expenses, products, month, onMonth, onTab }: {
  cash: Cash; entries: Entry[]; clients: Client[]; payments: ClientPayment[]; expenses: Expense[]; products: Product[]
  month: string; onMonth: (m: string) => void; onTab: (t: FinanceTab) => void
}) {
  const money = useMoney()
  const navigate = useNavigate()
  const { run } = useFeedback()
  const today = dayKey(new Date())
  const debtors = clients.filter(c => c.debt > 0)
  const receivable = sum(debtors.map(c => c.debt))
  const pending = pendingExpenses(expenses)
  const payable = sum(pending.map(e => e.amount))

  const flow = useMemo(() => flowOf(inMonth(entries, month)), [entries, month])
  const chart = useMemo(() => {
    const last = monthKey(new Date())
    const end = month < shiftMonth(last, -11) ? month : last
    return Array.from({ length: 12 }, (_, i) => {
      const key = shiftMonth(end, i - 11)
      const f = flowOf(inMonth(entries, key))
      return { month: key, in: f.in, out: f.out }
    })
  }, [entries, month])

  const due = debtors.filter(c => isPaymentDue(c, payments))
  const week = dayKey(addDays(new Date(), 7))
  const bills = pending.filter(e => e.due_date && dueDayKey(e.due_date) <= week)
  const late = bills.filter(e => dueDayKey(e.due_date!) < today)

  const weekStart = dayKey(addDays(new Date(), -((new Date().getDay() + 6) % 7)))
  const sales = entries.filter(e => e.kind === 'sale' || e.kind === 'payment')
  const sold = (match: (key: string) => boolean) => money(sum(sales.filter(e => match(dayKey(e.date))).map(e => e.amount)))

  const stock = products.filter(p => !p.is_kit)
  const stockCost = sum(stock.map(p => p.stock_quantity * p.cost_price))
  const stockPrice = sum(stock.map(p => p.stock_quantity * p.price))
  const stockPdf = (kind: 'custo' | 'venda') => void run(async () => exportStockValuationPDF(stock, kind), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' })

  return (
    <>
      <Card>
        <div className="grid grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1.15fr]">
          <button type="button" onClick={() => onTab('extrato')} className="col-span-2 bg-accent p-5 text-left text-onaccent transition hover:opacity-95 lg:col-span-1">
            <span className="flex items-center justify-between text-sm">No caixa agora<ChevronRight className="size-4" /></span>
            <span className="mt-1 block text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums lg:text-[28px] xl:text-[34px]">{money(cash.available)}</span>
          </button>
          <Balance label="A receber" value={`+ ${money(receivable)}`} detail={plural(debtors.length, 'cliente', 'clientes')} onClick={() => onTab('receber')} />
          <Balance label="A pagar" value={`− ${money(payable)}`} detail={plural(pending.length, 'conta', 'contas')} onClick={() => onTab('pagar')} className="border-l border-line" />
          <div className="col-span-2 flex items-center justify-between gap-3 border-t border-line p-5 lg:col-span-1 lg:block lg:border-l lg:border-t-0">
            <p className="text-sm text-subtle">Após receber e pagar</p>
            <p className={cx('text-[20px] font-medium leading-tight tracking-[-0.03em] tabular-nums lg:mt-1.5 xl:text-[22px]', cash.available + receivable - payable < 0 && 'text-danger')}>{money(cash.available + receivable - payable)}</p>
          </div>
        </div>
      </Card>

      {(due.length > 0 || bills.length > 0) && (
        <div className="grid gap-3 lg:grid-cols-2">
          {due.length > 0 && <List><Row left={<IconBadge icon={ArrowDownLeft} tone="accent" />} title={`Cobrar ${plural(due.length, 'cliente', 'clientes')}`} detail={due.map(c => c.name).join(', ')} value={money(sum(due.map(c => c.debt)))} chevron onClick={() => onTab('receber')} /></List>}
          {bills.length > 0 && <List><Row left={<IconBadge icon={ArrowUpRight} tone={late.length ? 'danger' : 'warn'} />} title={late.length ? plural(late.length, 'conta vencida', 'contas vencidas') : `${plural(bills.length, 'conta vence', 'contas vencem')} em 7 dias`} detail={(late.length ? late : bills).map(e => e.description).join(', ')} value={money(sum((late.length ? late : bills).map(e => e.amount)))} chevron onClick={() => onTab('pagar')} /></List>}
        </div>
      )}

      <Section title="Como foi o mês" right={<MonthPicker month={month} onChange={onMonth} />}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <Card className="p-5"><FlowChart data={chart} month={month} onPick={onMonth} /></Card>
          <Card className="flex flex-col">
            <div className="p-5">
              <p className="text-sm text-subtle">{flow.result >= 0 ? 'Sobrou' : 'Faltou'}</p>
              <p className={cx('mt-0.5 text-[30px] font-medium leading-tight tracking-[-0.04em] tabular-nums', flow.result < 0 ? 'text-danger' : flow.result > 0 && 'text-success')}>{money(Math.abs(flow.result))}</p>
            </div>
            <dl className="flex-1 divide-y divide-line border-t border-line text-[15px]">
              <Line label="Vendas recebidas" value={`+ ${money(flow.sales)}`} />
              {flow.added > 0 && <Line label="Dinheiro colocado" value={`+ ${money(flow.added)}`} />}
              <Line label="Contas pagas" value={`− ${money(flow.expenses)}`} />
              {flow.withdrawn > 0 && <Line label="Dinheiro retirado" value={`− ${money(flow.withdrawn)}`} />}
            </dl>
            <button type="button" onClick={() => onTab('extrato')} className="flex h-11 items-center justify-center gap-1 border-t border-line text-sm font-medium text-accent hover:bg-ink/5">
              Ver extrato de {monthLabel(month).split(' ')[0].toLowerCase()}<ChevronRight className="size-4" />
            </button>
          </Card>
        </div>
      </Section>

      <Section title="Vendas recebidas">
        <Card>
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            <Figure label="Hoje" value={sold(k => k === today)} />
            <Figure label="Esta semana" value={sold(k => k >= weekStart && k <= today)} className="border-l" />
            <Figure label="Este mês" value={sold(k => k.startsWith(today.slice(0, 7)))} className="border-t lg:border-l lg:border-t-0" />
            <Figure label="Este ano" value={sold(k => k.startsWith(today.slice(0, 4)))} className="border-l border-t lg:border-t-0" />
          </dl>
        </Card>
      </Section>

      <Section title="Dinheiro parado em estoque" right={<Button variant="ghost" small onClick={() => navigate('/dashboard/produtos')}>Ver produtos</Button>}>
        <Card>
          <dl className="grid sm:grid-cols-3">
            <Figure label="Quanto custou" value={money(stockCost)} action={<PdfButton label="PDF do estoque pelo custo" onClick={() => stockPdf('custo')} />} />
            <Figure label="Vendendo tudo" value={money(stockPrice)} className="border-t sm:border-l sm:border-t-0" action={<PdfButton label="PDF do estoque pelo preço de venda" onClick={() => stockPdf('venda')} />} />
            <Figure label="Lucro previsto" value={money(stockPrice - stockCost)} className="border-t sm:border-l sm:border-t-0" />
          </dl>
        </Card>
      </Section>
    </>
  )
}

const Balance = ({ label, value, detail, onClick, className }: { label: string; value: string; detail: string; onClick: () => void; className?: string }) => (
  <button type="button" onClick={onClick} className={cx('min-w-0 p-4 text-left transition-colors sm:p-5 lg:px-4 xl:px-5 hover:bg-ink/5', className)}>
    <span className="flex items-center justify-between text-sm text-subtle">{label}<ChevronRight className="size-4" /></span>
    <span className="mt-1.5 block truncate text-[17px] font-medium leading-tight tracking-[-0.03em] tabular-nums xl:text-[22px]">{value}</span>
    <span className="mt-0.5 block text-[13px] text-subtle">{detail}</span>
  </button>
)

const Line = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between gap-3 px-5 py-3"><dt className="text-subtle">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>
)

const Figure = ({ label, value, action, className }: { label: string; value: string; action?: React.ReactNode; className?: string }) => (
  <div className={cx('flex min-w-0 items-center gap-2 border-line px-5 py-4', className)}>
    <div className="min-w-0 flex-1">
      <dt className="text-[13px] text-subtle">{label}</dt>
      <dd className="mt-0.5 truncate text-[17px] font-medium tracking-[-0.02em] tabular-nums">{value}</dd>
    </div>
    {action}
  </div>
)

const PdfButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="ghost" small icon={FileDown} aria-label={label} onClick={onClick} className="!px-2.5 text-accent">PDF</Button>
)
