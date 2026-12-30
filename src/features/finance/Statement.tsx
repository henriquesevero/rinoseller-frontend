import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HandCoins, Receipt, ShoppingBag, Wallet, type LucideIcon } from 'lucide-react'
import { addCapitalContribution, deleteCapitalContribution } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Button, Card, cx, Empty, Field, IconBadge, MoneyField, Options, Row, Sheet, Tabs, useMoney } from '../../components/ui'
import type { Cash } from '../../lib/finance'
import { brl, dayKey, errorText, parseMoney } from '../../lib/format'
import { adjustmentsOf, flowOf, inMonth, movementName, type Entry, type EntryKind } from '../../lib/ledger'
import { sum } from '../../lib/sales'
import { refresh } from '../../lib/store'
import type { CapitalContribution, Expense } from '../../types'
import { MonthPicker } from './parts'
import { ExpenseSheet } from './Payable'

type Direction = 'all' | 'in' | 'out'
const ICONS: Record<EntryKind, LucideIcon> = { sale: ShoppingBag, payment: HandCoins, expense: Receipt, movement: Wallet }

function dayTitle(key: string) {
  const today = dayKey(new Date())
  if (key === today) return 'Hoje'
  const label = new Date(`${key}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function Statement({ cash, entries, expenses, contributions, month, onMonth }: {
  cash: Cash; entries: Entry[]; expenses: Expense[]; contributions: CapitalContribution[]; month: string; onMonth: (m: string) => void
}) {
  const money = useMoney()
  const navigate = useNavigate()
  const { confirm, run } = useFeedback()
  const [direction, setDirection] = useState<Direction>('all')
  const [moving, setMoving] = useState(false)
  const [expenseId, setExpenseId] = useState<string | null>(null)
  const inPeriod = useMemo(() => inMonth(entries, month), [entries, month])
  const flow = flowOf(inPeriod)
  const days = useMemo(() => {
    const groups = new Map<string, Entry[]>()
    inPeriod.filter(e => direction === 'all' || (direction === 'in') === e.amount > 0).forEach(e => {
      const key = dayKey(e.date)
      groups.set(key, [...(groups.get(key) ?? []), e])
    })
    return [...groups]
  }, [inPeriod, direction])
  const adjustments = adjustmentsOf(contributions)
  const total = flowOf(entries)
  const expense = expenses.find(e => e.id === expenseId)
  const signed = (v: number) => `${v < 0 ? '−' : '+'} ${money(Math.abs(v))}`

  const removeMovement = async (id: string) => {
    const c = contributions.find(x => x.id === id)
    if (!c) return
    const ok = await confirm({ title: 'Excluir movimentação?', message: `"${movementName(c)}" de ${brl(c.amount)} será apagada e o caixa será recalculado.`, label: 'Excluir', danger: true })
    if (ok) await run(async () => { await deleteCapitalContribution(c.id); await refresh('contributions') }, { busy: 'Excluindo…', done: 'Movimentação excluída', fail: 'Não foi possível excluir' })
  }
  const open = (e: Entry) => {
    if (e.kind === 'expense') setExpenseId(e.id)
    else if (e.kind === 'movement') void removeMovement(e.id)
    else if (e.to) navigate(e.to)
  }

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6 lg:space-y-0">
      <Card className="lg:order-2">
        <div className="p-5">
          <p className="text-sm text-subtle">No caixa agora</p>
          <p className={cx('mt-1 text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums', cash.available < 0 && 'text-danger')}>{money(cash.available)}</p>
          <Button className="mt-4 w-full" icon={Wallet} onClick={() => setMoving(true)}>Colocar ou tirar</Button>
        </div>
        <details className="group border-t border-line">
          <summary className="flex h-11 cursor-pointer list-none items-center justify-center text-sm font-medium text-accent hover:bg-ink/5 [&::-webkit-details-marker]:hidden">De onde vem este valor</summary>
          <dl className="divide-y divide-line border-t border-line text-sm">
            {([['Vendas recebidas', total.sales], ['Dinheiro colocado', total.added], ['Contas pagas', -total.expenses], ['Dinheiro retirado', -total.withdrawn], ...(adjustments ? [['Ajustes de zerar o caixa', adjustments]] : [])] as [string, number][]).map(([label, v]) => (
              <div key={label} className="flex justify-between gap-3 px-5 py-2.5"><dt className="text-subtle">{label}</dt><dd className="whitespace-nowrap font-medium tabular-nums">{signed(v)}</dd></div>
            ))}
          </dl>
        </details>
      </Card>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MonthPicker month={month} onChange={onMonth} />
          <div className="min-w-0"><Tabs value={direction} onChange={setDirection} options={[{ value: 'all', label: 'Tudo' }, { value: 'in', label: 'Entradas' }, { value: 'out', label: 'Saídas' }]} /></div>
        </div>
        <Card>
          <dl className="grid grid-cols-3 divide-x divide-line">
            {[{ label: 'Entrou', value: flow.in }, { label: 'Saiu', value: flow.out }, { label: flow.result < 0 ? 'Faltou' : 'Sobrou', value: Math.abs(flow.result), tone: flow.result < 0 ? 'text-danger' : flow.result > 0 ? 'text-success' : '' }].map(f => (
              <div key={f.label} className="min-w-0 px-3 py-3.5 sm:px-5">
                <dt className="text-[13px] text-subtle">{f.label}</dt>
                <dd className={cx('mt-0.5 truncate text-[15px] font-medium tracking-[-0.02em] tabular-nums sm:text-[17px]', f.tone)}>{money(f.value)}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {days.length === 0 ? <Empty icon={HandCoins} title="Nada neste mês" text="Vendas faturadas, pagamentos de clientes e contas pagas aparecem aqui sozinhos." /> : (
          <Card>
            {days.map(([key, rows]) => (
              <section key={key} className="border-t border-line first:border-t-0">
                <div className="flex items-center justify-between gap-3 bg-alt px-4 py-2 text-[13px] font-medium text-subtle">
                  <h3>{dayTitle(key)}</h3>
                  {rows.length > 1 && <span className="tabular-nums">{signed(sum(rows.map(e => e.amount)))}</span>}
                </div>
                <div className="divide-y divide-line">
                  {rows.map(e => (
                    <Row key={`${e.kind}-${e.id}`} left={<IconBadge icon={ICONS[e.kind]} tone={e.amount > 0 ? 'accent' : 'neutral'} />} title={e.title} detail={e.detail}
                      value={signed(e.amount)} valueTone={e.amount > 0 ? 'success' : 'neutral'} onClick={e.kind === 'expense' || e.kind === 'movement' || e.to ? () => open(e) : undefined} />
                  ))}
                </div>
              </section>
            ))}
          </Card>
        )}
      </div>
      {moving && <MovementSheet available={cash.available} onClose={() => setMoving(false)} />}
      {expense && <ExpenseSheet expense={expense} onClose={() => setExpenseId(null)} />}
    </div>
  )
}

function MovementSheet({ available, onClose }: { available: number; onClose: () => void }) {
  const money = useMoney()
  const { toast } = useFeedback()
  const [kind, setKind] = useState<'aporte' | 'retirada' | 'zerar'>('aporte')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const reset = kind === 'zerar'
  const value = reset ? Math.round(Math.abs(available) * 100) / 100 : parseMoney(amount)
  const tooMuch = kind === 'retirada' && value > available

  const save = async () => {
    setSaving(true)
    try {
      await addCapitalContribution({
        description: description.trim() || (reset ? 'Zerar capital disponível' : ''), amount: value,
        type: reset ? (available >= 0 ? 'retirada' : 'aporte') : kind, hidden: reset,
      })
      await refresh('contributions')
      toast(reset ? 'Caixa zerado' : 'Movimentação registrada')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível registrar'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title="Movimentar caixa" onClose={onClose} footer={
      <Button className="flex-1" disabled={value <= 0 || tooMuch} busy={saving} onClick={save}>{reset ? 'Zerar caixa' : kind === 'aporte' ? 'Colocar no caixa' : 'Tirar do caixa'}</Button>
    }>
      <Options value={kind} onChange={setKind} options={[{ value: 'aporte', label: 'Colocar' }, { value: 'retirada', label: 'Tirar' }, { value: 'zerar', label: 'Zerar' }]} />
      <p className="text-[15px] text-muted">
        {kind === 'aporte' ? 'Dinheiro que você está pondo no negócio, como investimento ou empréstimo.'
          : kind === 'retirada' ? 'Dinheiro que você está tirando do negócio, como o seu pagamento.'
            : `O caixa passa de ${money(available)} para zero. Vendas e contas não mudam.`}
      </p>
      {!reset && <MoneyField label="Valor (R$)" value={amount} onValue={setAmount} hint={tooMuch ? `O caixa tem ${money(available)}.` : undefined} />}
      {!reset && <Field label="Descrição" value={description} onValue={setDescription} />}
    </Sheet>
  )
}
