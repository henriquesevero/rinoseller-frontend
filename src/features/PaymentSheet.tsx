import { useState } from 'react'
import { addDebt, registerPayment } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { Button, Field, MoneyField, Sheet, Switch, useMoney } from '../components/ui'
import { errorText, moneyInput, parseMoney } from '../lib/format'
import { refresh } from '../lib/store'
import type { Client } from '../types'

export function PaymentSheet({ client, onClose }: { client: Client; onClose: () => void }) {
  const { toast } = useFeedback()
  const money = useMoney()
  const [amount, setAmount] = useState(moneyInput(client.payment_cycle_amount ? Math.min(client.payment_cycle_amount, client.debt || Infinity) : 0))
  const [notes, setNotes] = useState('')
  const [revenue, setRevenue] = useState(true)
  const [saving, setSaving] = useState(false)
  const value = parseMoney(amount)

  const save = async () => {
    if (value <= 0 || saving) return
    setSaving(true)
    try {
      await registerPayment(client.id, value, notes.trim() || undefined, revenue)
      await refresh('clients', 'payments')
      toast('Pagamento registrado')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível registrar o pagamento'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title={`Receber de ${client.name}`} onClose={onClose}
      footer={<Button className="flex-1" onClick={save} busy={saving} disabled={value <= 0}>Registrar pagamento</Button>}>
      <MoneyField label="Valor recebido (R$)" value={amount} onValue={setAmount} autoFocus />
      {client.debt > 0 && (
        <div className="!mt-2 flex items-center justify-between gap-3 text-[13px] text-subtle">
          <span>Deve {money(client.debt)}{value > 0 && <> · depois: {money(Math.max(client.debt - value, 0))}</>}</span>
          <button type="button" className="h-9 font-medium text-accent" onClick={() => setAmount(moneyInput(client.debt))}>Pagou tudo</button>
        </div>
      )}
      <Field label="Observação" placeholder="Ex.: PIX, parcela 2" value={notes} onValue={setNotes} />
      <Switch label="Somar no faturamento" detail="Desligue se este valor já entrou no faturamento antes" checked={revenue} onChange={setRevenue} />
    </Sheet>
  )
}

export function DebtSheet({ client, onClose }: { client: Client; onClose: () => void }) {
  const { toast } = useFeedback()
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const value = parseMoney(amount)

  const save = async () => {
    if (value <= 0 || saving) return
    setSaving(true)
    try {
      await addDebt(client.id, value)
      await refresh('clients')
      toast('Dívida lançada')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível lançar a dívida'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title="Lançar dívida" onClose={onClose}
      footer={<Button className="flex-1" onClick={save} busy={saving} disabled={value <= 0}>Lançar dívida</Button>}>
      <p className="text-[15px] text-muted">Use para valores que {client.name} deve e que não vieram de uma venda feita aqui.</p>
      <MoneyField label="Valor (R$)" value={amount} onValue={setAmount} autoFocus />
    </Sheet>
  )
}
