import { useState } from 'react'
import { Check, CircleCheck, Plus, Trash2 } from 'lucide-react'
import { createExpense, deleteExpense, payExpense } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Button, Card, Empty, Field, List, MoneyField, Row, Section, Select, Sheet, Switch, TextArea, useMoney } from '../../components/ui'
import { pendingExpenses } from '../../lib/finance'
import { addDays, brl, date, dayKey, dayLabel, dayToIso, dueDayKey, errorText, monthKey, parseMoney, plural } from '../../lib/format'
import { sum } from '../../lib/sales'
import { refresh } from '../../lib/store'
import type { Expense } from '../../types'

const METHODS = ['PIX', 'Dinheiro', 'Boleto', 'Cartão de Crédito', 'Cartão de Débito', 'Transferência']
const PAID_PAGE = 10

export function dueText(e: Expense) {
  if (e.status === 'Pago') return `Paga em ${date(e.paid_at ?? e.created_at)}`
  if (!e.due_date) return 'Sem vencimento'
  const key = dueDayKey(e.due_date)
  const today = dayKey(new Date())
  if (key === today) return 'Vence hoje'
  if (key === dayKey(addDays(new Date(), 1))) return 'Vence amanhã'
  return `${key < today ? 'Venceu' : 'Vence'} em ${dayLabel(key)}`
}

export function usePayExpense() {
  const { confirm, run } = useFeedback()
  return async (e: Expense) => {
    const ok = await confirm({ title: 'Marcar como paga?', message: `${brl(e.amount)} de "${e.description}" saem do caixa hoje.`, label: 'Já paguei' })
    return ok && run(async () => { await payExpense(e.id); await refresh('expenses') }, { busy: 'Registrando…', done: 'Conta paga', fail: 'Não foi possível registrar o pagamento' })
  }
}

export function Payable({ expenses }: { expenses: Expense[] }) {
  const money = useMoney()
  const pay = usePayExpense()
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [paidLimit, setPaidLimit] = useState(PAID_PAGE)
  const today = dayKey(new Date())
  const week = dayKey(addDays(new Date(), 7))
  const pending = pendingExpenses(expenses)
  const total = (rows: Expense[]) => sum(rows.map(e => e.amount))
  const between = (from: string, to: string) => pending.filter(e => e.due_date && dueDayKey(e.due_date) >= from && dueDayKey(e.due_date) <= to)
  const late = between('', dayKey(addDays(new Date(), -1)))
  const soon = between(today, week)
  const later = between(dayKey(addDays(new Date(), 8)), '9999')
  const undated = pending.filter(e => !e.due_date)
  const paid = expenses.filter(e => e.status === 'Pago').sort((a, b) => Date.parse(b.paid_at ?? b.created_at) - Date.parse(a.paid_at ?? a.created_at))
  const paidThisMonth = paid.filter(e => monthKey(e.paid_at ?? e.created_at) === monthKey(new Date()))
  const opened = expenses.find(e => e.id === openId)

  const row = (e: Expense) => (
    <div key={e.id} className="flex items-center pl-4">
      {e.status === 'Pago'
        ? <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><Check className="size-4" /></span>
        : (
          <button type="button" aria-label={`Marcar ${e.description} como paga`} title="Marcar como paga" onClick={() => void pay(e)}
            className="group relative flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-accent/50 text-accent transition before:absolute before:-inset-2 hover:border-accent hover:bg-accent hover:text-onaccent">
            <Check className="size-4 opacity-40 group-hover:opacity-100" />
          </button>
        )}
      <div className="min-w-0 flex-1"><Row title={e.description} detail={[dueText(e), e.supplier].filter(Boolean).join(' · ')} value={money(e.amount)} dim={e.status === 'Pago'} onClick={() => setOpenId(e.id)} /></div>
    </div>
  )
  const group = (title: string, rows: Expense[], danger?: boolean) => rows.length > 0 && (
    <Section title={title} right={<span className={danger ? 'text-sm font-medium tabular-nums text-danger' : 'text-sm tabular-nums text-subtle'}>{money(total(rows))}</span>}>
      <List>{rows.map(row)}</List>
    </Section>
  )

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6 lg:space-y-0">
      <Card className="p-5 lg:order-2">
        <p className="text-sm text-subtle">A pagar</p>
        <p className="mt-1 text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums">{money(total(pending))}</p>
        <p className="mt-1 text-sm text-subtle">{pending.length ? plural(pending.length, 'conta em aberto', 'contas em aberto') : 'Nenhuma conta em aberto'} · {money(total(paidThisMonth))} pagos este mês</p>
        <Button icon={Plus} className="mt-4 w-full" onClick={() => setCreating(true)}>Nova conta</Button>
      </Card>
      <div className="space-y-5">
        {pending.length === 0 && <Empty icon={CircleCheck} title="Nenhuma conta em aberto" text="Cadastre aluguel, fornecedores e outras contas para não esquecer o vencimento." />}
        {group('Vencidas', late, true)}
        {group('Próximos 7 dias', soon)}
        {group('Mais para frente', later)}
        {group('Sem vencimento', undated)}
        {paid.length > 0 && (
          <Section title="Pagas">
            <List>{paid.slice(0, paidLimit).map(row)}</List>
            {paid.length > paidLimit && <Button variant="secondary" className="w-full" onClick={() => setPaidLimit(l => l + 30)}>Mostrar mais</Button>}
          </Section>
        )}
      </div>
      {creating && <ExpenseForm onClose={() => setCreating(false)} />}
      {opened && <ExpenseSheet expense={opened} onClose={() => setOpenId(null)} />}
    </div>
  )
}

/** Mesmo dia nos meses seguintes; dia 31 vira o último dia dos meses mais curtos. */
function monthlyDue(day: string, months: number) {
  const [y, m, d] = day.split('-').map(Number)
  const lastDay = new Date(y, m + months, 0).getDate()
  return dayKey(new Date(y, m - 1 + months, Math.min(d, lastDay), 12))
}

export function ExpenseForm({ initiallyPaid = false, onClose }: { initiallyPaid?: boolean; onClose: () => void }) {
  const { toast } = useFeedback()
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [alreadyPaid, setAlreadyPaid] = useState(initiallyPaid)
  const [due, setDue] = useState('')
  const [months, setMonths] = useState('1')
  const [supplier, setSupplier] = useState('')
  const [method, setMethod] = useState(METHODS[0])
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const valid = !!description.trim() && parseMoney(amount) > 0
  const count = !alreadyPaid && due ? Number(months) : 1

  const save = async () => {
    setSaving(true)
    let created = 0
    try {
      for (let i = 0; i < count; i++) {
        const expense = await createExpense({
          description: count > 1 ? `${description.trim()} (${i + 1}/${count})` : description.trim(), supplier: supplier.trim(), amount: parseMoney(amount),
          payment_method: method, due_date: !alreadyPaid && due ? dayToIso(monthlyDue(due, i)) : undefined, notes: notes.trim(),
        })
        created++
        if (alreadyPaid) await payExpense(expense.id)
      }
      await refresh('expenses')
      toast(alreadyPaid ? 'Gasto registrado' : count > 1 ? `${count} contas cadastradas` : 'Conta cadastrada')
      onClose()
    } catch (e) {
      if (created > 0) {
        await refresh('expenses')
        toast(alreadyPaid ? 'A conta foi cadastrada, mas ficou em aberto. Marque como paga na lista.' : `Só ${created} de ${count} contas foram cadastradas. Confira a lista.`, true)
        onClose()
        return
      }
      toast(errorText(e, 'Não foi possível salvar a conta'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title={alreadyPaid ? 'Novo gasto' : 'Nova conta'} onClose={saving ? () => undefined : onClose} footer={<Button className="flex-1" disabled={!valid} busy={saving} onClick={save}>{alreadyPaid ? 'Registrar gasto' : count > 1 ? `Cadastrar ${count} contas` : 'Cadastrar conta'}</Button>}>
      <Field label="O que é" placeholder="Ex.: Aluguel, compra de produtos" value={description} onValue={setDescription} autoFocus autoComplete="off" />
      <MoneyField label={count > 1 ? 'Valor de cada mês (R$)' : 'Valor (R$)'} value={amount} onValue={setAmount} />
      <Switch label="Já paguei" detail="O valor sai do caixa hoje" checked={alreadyPaid} onChange={setAlreadyPaid} />
      {!alreadyPaid && (
        <div className="flex gap-3">
          <Field label="Vencimento" type="date" value={due} onValue={setDue} />
          <Select label="Repetir" value={months} onValue={setMonths} disabled={!due}>
            <option value="1">Só uma vez</option>
            {Array.from({ length: 23 }, (_, i) => i + 2).map(n => <option key={n} value={n}>Por {n} meses</option>)}
          </Select>
        </div>
      )}
      {count > 1 && <p className="!mt-2 text-[13px] text-subtle">De {dayLabel(due)} até {dayLabel(monthlyDue(due, count - 1))}, somando {brl(parseMoney(amount) * count)}.</p>}
      <div className="flex gap-3">
        <Field label="Fornecedor" value={supplier} onValue={setSupplier} />
        <Select label="Pagamento" value={method} onValue={setMethod}>{METHODS.map(m => <option key={m}>{m}</option>)}</Select>
      </div>
      <TextArea label="Observações" value={notes} onValue={setNotes} />
    </Sheet>
  )
}

export function ExpenseSheet({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const money = useMoney()
  const { confirm, run } = useFeedback()
  const pay = usePayExpense()
  const paid = expense.status === 'Pago'

  const remove = async () => {
    const ok = await confirm({ title: 'Excluir conta?', message: `"${expense.description}" será apagada${paid ? ' e o valor volta para o caixa' : ''}. Isso não pode ser desfeito.`, label: 'Excluir', danger: true })
    if (ok && await run(async () => { await deleteExpense(expense.id); await refresh('expenses') }, { busy: 'Excluindo…', done: 'Conta excluída', fail: 'Não foi possível excluir' })) onClose()
  }

  return (
    <Sheet title={expense.description} onClose={onClose} footer={
      <>
        <Button variant="secondary" icon={Trash2} className={paid ? 'flex-1 text-danger' : 'text-danger'} onClick={remove}>Excluir</Button>
        {!paid && <Button className="flex-1" onClick={async () => { if (await pay(expense)) onClose() }}>Marcar como paga</Button>}
      </>
    }>
      <div>
        <p className="text-[34px] font-medium leading-tight tracking-[-0.04em] tabular-nums">{money(expense.amount)}</p>
        <p className="mt-1 text-sm text-subtle">{[dueText(expense), expense.supplier, expense.payment_method].filter(Boolean).join(' · ')}</p>
      </div>
      {expense.notes && <p className="whitespace-pre-wrap text-[15px] text-muted">{expense.notes}</p>}
    </Sheet>
  )
}
