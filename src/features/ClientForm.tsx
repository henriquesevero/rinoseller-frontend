import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { createClient, updateClient } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { Button, Field, MoneyField, Options, Sheet, TextArea } from '../components/ui'
import { errorText, maskCpfCnpj, maskPhone, moneyInput, parseMoney } from '../lib/format'
import { refresh } from '../lib/store'
import type { Client } from '../types'

const CYCLES = [
  { value: '0', label: 'Sem data' },
  { value: '7', label: 'Toda semana' },
  { value: '14', label: 'A cada 14 dias' },
  { value: '30', label: 'Todo mês' },
  { value: 'other', label: 'Outro' },
]

export function ClientForm({ client, initialName = '', onClose, onSaved }: {
  client?: Client; initialName?: string; onClose: () => void; onSaved?: (c: Client) => void
}) {
  const { toast } = useFeedback()
  const [name, setName] = useState(client?.name ?? initialName)
  const [phone, setPhone] = useState(maskPhone(client?.phone ?? ''))
  const [email, setEmail] = useState(client?.email ?? '')
  const [document, setDocument] = useState(maskCpfCnpj(client?.cpf_cnpj ?? ''))
  const [address, setAddress] = useState(client?.address ?? '')
  const [notes, setNotes] = useState(client?.notes ?? '')
  const [limit, setLimit] = useState(moneyInput(client?.debt_limit))
  const days = client?.payment_cycle_days ?? 0
  const [cycle, setCycle] = useState(CYCLES.some(c => c.value === String(days)) ? String(days) : 'other')
  const [customDays, setCustomDays] = useState(days ? String(days) : '')
  const [cycleAmount, setCycleAmount] = useState(moneyInput(client?.payment_cycle_amount))
  const [more, setMore] = useState(!!client)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!name.trim() || saving) return
    setSaving(true)
    const cycleDays = cycle === 'other' ? parseInt(customDays, 10) || 0 : Number(cycle)
    const data = {
      name: name.trim(), phone, email: email.trim(), cpf_cnpj: document, address: address.trim(), notes: notes.trim(),
      debt_limit: parseMoney(limit), payment_cycle_days: cycleDays, payment_cycle_amount: cycleDays ? parseMoney(cycleAmount) : 0,
    }
    try {
      const saved = client ? await updateClient(client.id, data) : await createClient(data)
      await refresh('clients')
      toast(client ? 'Cliente atualizado' : 'Cliente cadastrado')
      onSaved?.(saved)
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível salvar o cliente'), true)
      setSaving(false)
    }
  }

  return (
    <Sheet title={client ? 'Editar cliente' : 'Novo cliente'} onClose={onClose}
      footer={<Button className="flex-1" onClick={save} busy={saving} disabled={!name.trim()}>{client ? 'Salvar' : 'Cadastrar cliente'}</Button>}>
      <Field label="Nome" value={name} onValue={setName} autoFocus={!client} autoComplete="off" />
      <Field label="WhatsApp" type="tel" inputMode="tel" placeholder="(11) 99999-9999" value={phone} onValue={v => setPhone(maskPhone(v))} />
      {!more && <Button variant="ghost" icon={ChevronDown} className="w-full" onClick={() => setMore(true)}>Endereço, documento, limite e mais</Button>}
      {more && (
        <>
          <Field label="Endereço" placeholder="Rua, número, bairro, cidade" value={address} onValue={setAddress} />
          <div className="flex flex-col gap-4 sm:flex-row">
            <Field label="CPF ou CNPJ" inputMode="numeric" value={document} onValue={v => setDocument(maskCpfCnpj(v))} />
            <Field label="E-mail" type="email" inputMode="email" autoCapitalize="none" value={email} onValue={setEmail} />
          </div>
          <MoneyField label="Limite de dívida (R$)" hint="Ao atingir o limite, o cliente não recebe vendas novas. Em branco, não há limite." value={limit} onValue={setLimit} />
          <Options label="Quando costuma pagar" value={cycle} onChange={setCycle} options={CYCLES} />
          {cycle !== '0' && (
            <div className="flex gap-3">
              {cycle === 'other' && <Field label="A cada quantos dias" inputMode="numeric" value={customDays} onValue={v => setCustomDays(v.replace(/\D/g, ''))} />}
              <MoneyField label="Valor combinado (R$)" value={cycleAmount} onValue={setCycleAmount} />
            </div>
          )}
          <TextArea label="Observações" value={notes} onValue={setNotes} />
        </>
      )}
    </Sheet>
  )
}
