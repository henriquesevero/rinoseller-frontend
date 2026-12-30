import type { CapitalContribution, Client, ClientPayment, Expense, Order, Quote } from '../types'
import { dayKey, digits, dueDayKey } from './format'
import { isSold, nextPaymentDay, revenueEvents, sum } from './sales'

export interface Cash { revenue: number; paid: number; added: number; withdrawn: number; available: number }

export function cashOf(quotes: Quote[], payments: ClientPayment[], orders: Order[], expenses: Expense[], contributions: CapitalContribution[]): Cash {
  const revenue = sum(revenueEvents(quotes, payments, orders).map(e => e.amount))
  const paid = sum(expenses.filter(e => e.status === 'Pago').map(e => e.amount))
  const added = sum(contributions.filter(c => c.type !== 'retirada').map(c => c.amount))
  const withdrawn = sum(contributions.filter(c => c.type === 'retirada').map(c => c.amount))
  return { revenue, paid, added, withdrawn, available: revenue - paid + added - withdrawn }
}

export const ordersOf = (client: Client, orders: Order[]) => {
  const phone = digits(client.phone)
  return phone ? orders.filter(o => digits(o.client_phone) === phone) : []
}

export const purchasesOf = (client: Client, quotes: Quote[], orders: Order[]) =>
  sum(quotes.filter(q => q.client_id === client.id && isSold(q)).map(q => q.total)) + sum(ordersOf(client, orders).map(o => o.total))

/** Cliente com dívida cuja data combinada de pagamento já chegou. */
export function isPaymentDue(client: Client, payments: ClientPayment[]) {
  const day = client.debt > 0 ? nextPaymentDay(client, payments) : null
  return !!day && day <= dayKey(new Date())
}

export const pendingExpenses = (expenses: Expense[]) =>
  expenses.filter(e => e.status !== 'Pago').sort((a, b) => (a.due_date ? dueDayKey(a.due_date) : '9').localeCompare(b.due_date ? dueDayKey(b.due_date) : '9'))

export function lastPurchaseOf(client: Client, quotes: Quote[], orders: Order[]): string | null {
  const dates = [
    ...quotes.filter(q => q.client_id === client.id && isSold(q)).map(q => q.invoiced_at ?? q.created_at),
    ...ordersOf(client, orders).map(o => o.created_at),
  ]
  return dates.length ? dates.reduce((a, b) => (Date.parse(a) > Date.parse(b) ? a : b)) : null
}
