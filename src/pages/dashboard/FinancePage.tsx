import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { Button, LoadError, Loading, Page, Tabs } from '../../components/ui'
import { Overview, type FinanceTab } from '../../features/finance/Overview'
import { Payable } from '../../features/finance/Payable'
import { Receivable } from '../../features/finance/Receivable'
import { ReportSheet } from '../../features/finance/ReportSheet'
import { Statement } from '../../features/finance/Statement'
import { cashOf, isPaymentDue, pendingExpenses } from '../../lib/finance'
import { dayKey, dueDayKey, monthKey } from '../../lib/format'
import { ledgerOf } from '../../lib/ledger'
import { revenueEvents, sum } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'

const TABS: FinanceTab[] = ['resumo', 'receber', 'pagar', 'extrato']

export function FinancePage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(t => t === params.get('aba')) ?? 'resumo'
  const [month, setMonth] = useState(monthKey(new Date()))
  const [reporting, setReporting] = useState(false)
  const quotes = useCollection('quotes')
  const clients = useCollection('clients')
  const products = useCollection('products')
  const payments = useCollection('payments')
  const expenses = useCollection('expenses')
  const contributions = useCollection('contributions')
  const orders = useCollection('orders')
  const all = [quotes, clients, products, payments, expenses, contributions, orders]
  const ready = !all.some(c => c.loading || c.failed)

  const cash = useMemo(() => cashOf(quotes.rows, payments.rows, orders.rows, expenses.rows, contributions.rows), [quotes.rows, payments.rows, orders.rows, expenses.rows, contributions.rows])
  const entries = useMemo(() => ledgerOf({ quotes: quotes.rows, payments: payments.rows, orders: orders.rows, expenses: expenses.rows, contributions: contributions.rows, clients: clients.rows }),
    [quotes.rows, payments.rows, orders.rows, expenses.rows, contributions.rows, clients.rows])
  const stock = products.rows.filter(p => !p.is_kit)
  const today = dayKey(new Date())
  const open = (t: FinanceTab) => { setParams({ aba: t }, { replace: true }); window.scrollTo(0, 0) }

  return (
    <Page title="Financeiro" desktopWidth="lg:max-w-6xl" actions={ready && <Button variant="secondary" icon={FileText} onClick={() => setReporting(true)}>Relatório</Button>}>
      <Tabs value={tab} onChange={open} options={[
        { value: 'resumo', label: 'Resumo' },
        { value: 'receber', label: 'A receber', count: clients.rows.filter(c => isPaymentDue(c, payments.rows)).length },
        { value: 'pagar', label: 'A pagar', count: expenses.rows.filter(e => e.status !== 'Pago' && e.due_date && dueDayKey(e.due_date) <= today).length },
        { value: 'extrato', label: 'Extrato' },
      ]} />
      {all.some(c => c.failed) ? <LoadError onRetry={() => refresh('quotes', 'clients', 'products', 'payments', 'expenses', 'contributions', 'orders')} /> : !ready ? <Loading /> : (
        <>
          {tab === 'resumo' && <Overview cash={cash} entries={entries} clients={clients.rows} payments={payments.rows} expenses={expenses.rows} products={products.rows} month={month} onMonth={setMonth} onTab={open} />}
          {tab === 'receber' && <Receivable clients={clients.rows} payments={payments.rows} quotes={quotes.rows} />}
          {tab === 'pagar' && <Payable expenses={expenses.rows} />}
          {tab === 'extrato' && <Statement cash={cash} entries={entries} expenses={expenses.rows} contributions={contributions.rows} month={month} onMonth={setMonth} />}
        </>
      )}
      {reporting && (
        <ReportSheet events={revenueEvents(quotes.rows, payments.rows, orders.rows)} expenses={expenses.rows} contributions={contributions.rows} onClose={() => setReporting(false)}
          current={{
            capitalDisponivel: cash.available, estoqueCusto: sum(stock.map(p => p.stock_quantity * p.cost_price)), estoqueVenda: sum(stock.map(p => p.stock_quantity * p.price)),
            totalAReceber: sum(clients.rows.filter(c => c.debt > 0).map(c => c.debt)), totalPendente: sum(pendingExpenses(expenses.rows).map(e => e.amount)),
          }} />
      )}
    </Page>
  )
}
