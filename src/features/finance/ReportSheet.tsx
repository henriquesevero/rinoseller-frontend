import { useState } from 'react'
import { ReceiptText } from 'lucide-react'
import { useFeedback } from '../../components/Feedback'
import { Button, Field, Options, Sheet } from '../../components/ui'
import { dayKey, dayLabel, monthKey, monthLabel } from '../../lib/format'
import { sum, type RevenueEvent } from '../../lib/sales'
import type { CapitalContribution, Expense } from '../../types'
import { exportFinancialReportPDF, type FinancialReportData } from '../../utils/financialReportDocument'

export function ReportSheet({ events, expenses, contributions, current, onClose }: {
  events: RevenueEvent[]; expenses: Expense[]; contributions: CapitalContribution[]; onClose: () => void
  current: Pick<FinancialReportData, 'capitalDisponivel' | 'estoqueCusto' | 'estoqueVenda' | 'totalAReceber' | 'totalPendente'>
}) {
  const { run } = useFeedback()
  const now = new Date()
  const [kind, setKind] = useState<'mes' | 'ano' | 'outro'>('mes')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const year = now.getFullYear()
  const lastDay = dayKey(new Date(year, now.getMonth() + 1, 0))
  const [start, end] = kind === 'mes' ? [`${monthKey(now)}-01`, lastDay] : kind === 'ano' ? [`${year}-01-01`, `${year}-12-31`] : [from, to]
  const valid = !!start && !!end && start <= end

  const generate = () => {
    const inside = (iso: string) => dayKey(iso) >= start && dayKey(iso) <= end
    const paid = expenses.filter(e => e.status === 'Pago' && e.paid_at && inside(e.paid_at))
    const movements = contributions.filter(c => !c.hidden && inside(c.created_at))
    const data = {
      ...current,
      periodLabel: kind === 'mes' ? `Relatório Mensal: ${monthLabel(monthKey(now))}` : kind === 'ano' ? `Relatório Anual: ${year}` : 'Relatório Personalizado',
      rangeLabel: `${dayLabel(start)} – ${dayLabel(end)}`,
      faturamento: sum(events.filter(e => inside(e.date)).map(e => e.amount)),
      despesasPagas: sum(paid.map(e => e.amount)),
      aportes: sum(movements.filter(c => c.type !== 'retirada').map(c => c.amount)),
      retiradas: sum(movements.filter(c => c.type === 'retirada').map(c => c.amount)),
      expensesInPeriod: paid, movementsInPeriod: movements,
    }
    void run(async () => exportFinancialReportPDF(data), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' }).then(ok => { if (ok) onClose() })
  }

  return (
    <Sheet title="Relatório financeiro" onClose={onClose} footer={<Button className="flex-1" icon={ReceiptText} disabled={!valid} onClick={generate}>Gerar PDF</Button>}>
      <Options label="Período" value={kind} onChange={setKind} options={[{ value: 'mes', label: 'Este mês' }, { value: 'ano', label: 'Este ano' }, { value: 'outro', label: 'Escolher datas' }]} />
      {kind === 'outro' && (
        <div className="flex gap-3">
          <Field label="De" type="date" value={from} onValue={setFrom} />
          <Field label="Até" type="date" value={to} onValue={setTo} />
        </div>
      )}
    </Sheet>
  )
}
