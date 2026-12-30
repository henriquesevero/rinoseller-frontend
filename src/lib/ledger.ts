import type { CapitalContribution, Client, ClientPayment, Expense, Order, Quote } from '../types'
import { monthKey } from './format'
import { isGradual, isSold, saleCode, sum } from './sales'

export type EntryKind = 'sale' | 'payment' | 'expense' | 'movement'

/** `amount` positivo entrou no caixa, negativo saiu. */
export interface Entry { id: string; kind: EntryKind; date: string; title: string; detail: string; amount: number; to?: string }

export interface LedgerSource { quotes: Quote[]; payments: ClientPayment[]; orders: Order[]; expenses: Expense[]; contributions: CapitalContribution[]; clients: Client[] }

export const movementName = (c: CapitalContribution) => c.description || (c.type === 'retirada' ? 'Dinheiro retirado' : 'Dinheiro colocado')
const signed = (c: CapitalContribution) => (c.type === 'retirada' ? -c.amount : c.amount)

/** Tudo que mexe no caixa, menos os ajustes de "zerar", que não são dinheiro de verdade. */
export function ledgerOf({ quotes, payments, orders, expenses, contributions, clients }: LedgerSource): Entry[] {
  const names = new Map(clients.map(c => [c.id, c.name]))
  const entries: Entry[] = [
    ...quotes.filter(q => isSold(q) && !isGradual(q)).map((q): Entry => ({
      id: q.id, kind: 'sale', date: q.invoiced_at ?? q.created_at, title: q.client_name, detail: `Pedido ${saleCode(q)}`, amount: q.total, to: `/dashboard/vendas/${q.id}`,
    })),
    ...orders.map((o): Entry => ({ id: o.id, kind: 'sale', date: o.created_at, title: o.client_name, detail: 'Catálogo antigo', amount: o.total })),
    ...payments.filter(p => p.count_as_revenue).map((p): Entry => ({
      id: p.id, kind: 'payment', date: p.created_at, title: names.get(p.client_id) ?? 'Cliente excluído', detail: ['Pagamento de dívida', p.notes].filter(Boolean).join(' · '),
      amount: p.amount, to: names.has(p.client_id) ? `/dashboard/clientes/${p.client_id}` : undefined,
    })),
    ...expenses.filter(e => e.status === 'Pago').map((e): Entry => ({
      id: e.id, kind: 'expense', date: e.paid_at ?? e.created_at, title: e.description, detail: ['Conta paga', e.supplier].filter(Boolean).join(' · '), amount: -e.amount,
    })),
    ...contributions.filter(c => !c.hidden).map((c): Entry => ({
      id: c.id, kind: 'movement', date: c.created_at, title: movementName(c), detail: c.type === 'retirada' ? 'Retirada' : 'Entrada', amount: signed(c),
    })),
  ]
  return entries.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}

export const adjustmentsOf = (contributions: CapitalContribution[]) => sum(contributions.filter(c => c.hidden).map(signed))

export interface Flow { sales: number; added: number; expenses: number; withdrawn: number; in: number; out: number; result: number }

export function flowOf(entries: Entry[]): Flow {
  const total = (match: (e: Entry) => boolean) => sum(entries.filter(match).map(e => Math.abs(e.amount)))
  const sales = total(e => e.kind === 'sale' || e.kind === 'payment')
  const added = total(e => e.kind === 'movement' && e.amount > 0)
  const expenses = total(e => e.kind === 'expense')
  const withdrawn = total(e => e.kind === 'movement' && e.amount < 0)
  return { sales, added, expenses, withdrawn, in: sales + added, out: expenses + withdrawn, result: sales + added - expenses - withdrawn }
}

export const inMonth = (entries: Entry[], month: string) => entries.filter(e => monthKey(e.date) === month)

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + by, 1))
}
